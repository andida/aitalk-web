'use client';

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { askTutorAction } from '@/features/aitalk/actions';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/features/aitalk/constants';
import {
  DEFAULT_AITALK_SPEECH_STYLE,
  normalizeAitalkSpeechLang,
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
  toPlayableSpeechBlob,
} from '@/features/aitalk/lib/tts';
import { createAitalkBrowserClient } from '@/features/aitalk/supabase/browser';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  Keyboard,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { flushSync } from 'react-dom';

import { Link } from '@/core/i18n/navigation';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';
import { cn } from '@/shared/lib/utils';

import { displayLessonTitle } from '../data';
import {
  shouldCaptureSpeechAsWav,
  startWavCapture,
} from '../lib/speech-capture';
import { recordPractice } from '../lib/study-calendar';
import { readSuggestedReplies } from '../lib/suggested-replies';
import {
  buildPendingCriteria,
  getErrorMessage,
  mergeCriteriaStatuses,
  readCriteriaStatusFromTutor,
} from '../lib/tutor-report';
import type {
  FreeTalkTopic,
  LessonListDetail,
  PracticeMessage,
  PracticeMode,
  TutorCriteriaStatus,
  TutorPracticeReport,
} from '../types';
import { LineTools } from './line-tools';
import { MembershipButton } from './membership-card';
import { HowToTalkCard, SuggestedReply } from './suggested-reply';
import { useTabValue } from './tab-memory';
import { readTutor, rememberTutor } from './tutor-preference';

type AudioContextWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

const TTS_CACHE_DB = 'aitalk-tts-cache-v1';
const TTS_CACHE_STORE = 'audio';
const SILENT_WAV_URL =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

type SpeechInput = {
  lang: string;
  name: string;
  rate: string;
  style: string;
  text: string;
};

type SpeakOptions = {
  interrupt?: boolean;
  suppressError?: boolean;
  lang?: string;
};

type SpeakingPhase = 'loading' | 'playing';
type RecordingStatus = 'idle' | 'requesting' | 'recording' | 'transcribing';
type MobileInputMode = 'voice' | 'text';
type ErrorRecovery = 'quota' | 'auto-start' | 'tutor-turn' | null;

type FailedTutorTurn = {
  nextText: string;
  transcriptMessages: PracticeMessage[];
};

function criteriaProgress(criteriaStatus: TutorCriteriaStatus[]) {
  return criteriaStatus.filter((item) => item.status === 'met').length;
}

function toAssistantMessage(content: string, raw?: unknown): PracticeMessage {
  const suggestion = readSuggestedReplies(content, raw);
  return {
    role: 'assistant',
    content: suggestion.visibleText || content,
    suggestion: {
      hint: suggestion.hint,
      primary: suggestion.primary,
      formal: suggestion.formal,
      interesting: suggestion.interesting,
    },
  };
}

function isPracticeMessage(value: unknown): value is PracticeMessage {
  if (!value || typeof value !== 'object') return false;
  const record = value as PracticeMessage;
  return (
    (record.role === 'assistant' ||
      record.role === 'user' ||
      record.role === 'system') &&
    typeof record.content === 'string'
  );
}

function loadStoredMessages(key: string) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(isPracticeMessage);
  } catch {
    return null;
  }
}

function saveStoredMessages(key: string, messages: PracticeMessage[]) {
  try {
    if (messages.length === 0) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(messages));
  } catch {
    // Storage can be unavailable in private browsing; practice still works.
  }
}

type LegacyHistory =
  | { status: 'empty' | 'invalid' | 'unavailable' }
  | { status: 'ready'; messages: PracticeMessage[]; skipped: boolean };

const LEGACY_HISTORY_PAGE_SIZE = 20;

function readLegacyHistory(key: string): LegacyHistory {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return { status: 'unavailable' };
  }
  if (raw === null) return { status: 'empty' };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { status: 'invalid' };
    if (parsed.length === 0) return { status: 'empty' };
    const messages = parsed
      .filter(isPracticeMessage)
      .map(({ role, content }) => ({ role, content }));
    if (messages.length === 0) return { status: 'invalid' };
    return {
      status: 'ready',
      messages,
      skipped: messages.length !== parsed.length,
    };
  } catch {
    return { status: 'invalid' };
  }
}

function buildLessonTutorTopic(
  title: string,
  practiceMode: PracticeMode,
  lesson: LessonListDetail | null
) {
  const context = [
    `Target-language lesson: ${title}`,
    lesson?.lesson_subtitle || lesson?.subtitle
      ? `Lesson goal: ${lesson.lesson_subtitle || lesson.subtitle}`
      : '',
    lesson?.lesson_words ? `Target chunks: ${lesson.lesson_words}` : '',
    lesson?.lesson_sentence
      ? `Sample sentences: ${lesson.lesson_sentence}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (practiceMode === 'review') {
    return [
      context || title,
      'This is a completed lesson review. Revisit the same goal, keep the structure guided, and do not mark the lesson complete again.',
    ].join('\n\n');
  }

  if (practiceMode === 'completed_lesson_free') {
    return [
      context || title,
      'The learner already completed this lesson. Use the lesson as context, but keep the conversation open-ended and natural.',
    ].join('\n\n');
  }

  return context || title;
}

function resolveLessonMode(practiceMode: PracticeMode) {
  if (practiceMode === 'topic_free') return 'free_practice';
  if (practiceMode === 'completed_lesson_free') {
    return 'free_practice_after_complete';
  }
  return 'guided_practice';
}

function getModeLabel(practiceMode: PracticeMode) {
  if (practiceMode === 'topic_free') return 'Free conversation';
  if (practiceMode === 'review') return 'Review';
  if (practiceMode === 'completed_lesson_free') return 'Free talk';
  return 'Guided lesson';
}

function openTtsCache() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(TTS_CACHE_DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TTS_CACHE_STORE);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function getCachedAudio(key: string) {
  if (!('indexedDB' in window)) return null;
  const db = await openTtsCache();
  return new Promise<Blob | null>((resolve, reject) => {
    const request = db
      .transaction(TTS_CACHE_STORE, 'readonly')
      .objectStore(TTS_CACHE_STORE)
      .get(key);
    request.onerror = () => reject(request.error);
    request.onsuccess = () =>
      resolve((request.result as Blob | undefined) ?? null);
  }).finally(() => db.close());
}

async function setCachedAudio(key: string, value: Blob) {
  if (!('indexedDB' in window)) return;
  const db = await openTtsCache();
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(TTS_CACHE_STORE, 'readwrite')
      .objectStore(TTS_CACHE_STORE)
      .put(value, key);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  }).finally(() => db.close());
}

async function digestCacheKey(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function parseTranscriptResponse(response: Response) {
  const data = await response.json().catch(() => null);
  return {
    text: typeof data?.text === 'string' ? data.text.trim() : '',
    raw: data,
  };
}

function buildSpeechTranscriptFormData({
  audioBlob,
  language,
  prompt,
}: {
  audioBlob: Blob;
  language: string;
  prompt: string;
}) {
  const formData = new FormData();
  formData.set(
    'file',
    audioBlob,
    audioBlob.type.includes('mp4') ? 'speech.mp4' : 'speech.webm'
  );
  if (language) formData.set('language', language);
  if (prompt) formData.set('prompt', prompt);
  return formData;
}

type PracticeClientProps = {
  lessonTitle?: string;
  lessonOpening?: PracticeMessage;
  conversationTopic?: FreeTalkTopic | null;
  learnLanguage: string;
  learnerLevel: number;
  lesson: LessonListDetail | null;
  locale: string;
  nativeLanguage: string;
  nextLessonId?: number;
  planId?: number;
  practiceMode: PracticeMode;
  progressStatus?: string;
  returnHref: string;
  returnLabel: string;
  requiredTurns: number;
  speechLocale: string;
  successCriteria: string[];
  initialTutor?: number;
  teachers: {
    id: number;
    name: string;
    avatar?: string | null;
    description?: string | null;
    voice?: string | null;
    style?: string | null;
  }[];
  userId: string;
};

// The server and its first hydration pass render the same noninteractive shell.
// Mount the session only afterwards: its first storage read must precede saving.
const subscribeToClient = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function PracticeClient(props: PracticeClientProps) {
  const clientReady = useSyncExternalStore(
    subscribeToClient,
    getClientSnapshot,
    getServerSnapshot
  );
  // Input preference belongs to the page, not to an individual conversation.
  const [preferredInputMode, setPreferredInputMode] =
    useState<MobileInputMode>('voice');
  if (!clientReady) {
    return (
      <div role="status" className="mx-auto max-w-5xl px-4 py-10">
        {/^zh(?:-|$)/i.test(props.locale)
          ? '正在加载对话...'
          : 'Loading conversation...'}
      </div>
    );
  }

  const scope = JSON.stringify([
    props.userId ?? null,
    props.initialTutor,
    props.learnLanguage,
    props.nativeLanguage,
    props.practiceMode,
    props.lesson?.id ?? null,
    props.conversationTopic?.key ?? null,
    props.practiceMode === 'guided' ? (props.planId ?? null) : null,
  ]);
  return (
    <PracticeSession
      key={scope}
      {...props}
      preferredInputMode={preferredInputMode}
      setPreferredInputMode={setPreferredInputMode}
    />
  );
}

function PracticeSession({
  lessonTitle,
  lessonOpening,
  conversationTopic,
  learnLanguage,
  learnerLevel,
  lesson,
  locale,
  nativeLanguage,
  nextLessonId,
  planId,
  practiceMode,
  progressStatus,
  returnHref,
  returnLabel,
  requiredTurns,
  speechLocale,
  successCriteria,
  teachers,
  initialTutor,
  userId,
  preferredInputMode,
  setPreferredInputMode,
}: PracticeClientProps & {
  preferredInputMode: MobileInputMode;
  setPreferredInputMode: (mode: MobileInputMode) => void;
}) {
  const tutorScope = { userId, language: learnLanguage };
  const [preferredTutor, setPreferredTutor] = useState(() =>
    initialTutor ? String(initialTutor) : readTutor(tutorScope)
  );
  const teacher =
    teachers.find((t) => String(t.id) === preferredTutor) ?? teachers[0];
  const teacherName = teacher?.name;
  const teacherAvatarUrl = teacher?.avatar;
  const teacherDescription = teacher?.description;
  const voiceName = teacher?.voice;
  const speechStyle = teacher?.style || 'friendly';
  const activeTopic = conversationTopic ?? null;
  const activePracticeMode = practiceMode;
  const topicInitialPrompt = activeTopic?.openingPrompt ?? '';
  // Untagged history is available separately in the read-only legacy viewer.
  // Restore active messages only from this plan (or the explicit no-plan scope).
  const storagePlanSuffix =
    activePracticeMode === 'guided' ? `.plan.${planId ?? 'none'}` : '';
  const storageKey =
    userId && lesson && activePracticeMode !== 'topic_free'
      ? `aitalk.practice.${userId}.lesson.${lesson.id}.${activePracticeMode}${storagePlanSuffix}`
      : '';
  const [initialSession] = useState(() => {
    if (activeTopic) {
      return {
        messages: [{ role: 'assistant' as const, content: topicInitialPrompt }],
      };
    }
    const history = storageKey && loadStoredMessages(storageKey);
    if (history && history.length) return { messages: history };
    if (lessonOpening) {
      return { messages: [lessonOpening], autoplay: lessonOpening.content };
    }
    return { messages: [] };
  });
  const [messages, setMessages] = useState<PracticeMessage[]>(
    initialSession.messages
  );
  // Keep unsent text in this signed-in tab only. Separate topics and
  // course attempts so a draft cannot follow a user into another lesson.
  const [text, setText] = useTabValue<string>(
    JSON.stringify([
      'draft',
      userId,
      learnLanguage,
      nativeLanguage,
      storageKey,
      activeTopic?.key,
    ]),
    ''
  );
  const [resumeDraft] = useState(() => Boolean(text));
  const [recordingStatus, setRecordingStatus] =
    useState<RecordingStatus>('idle');
  const [speechSupported, setSpeechSupported] = useState(
    () =>
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
  );
  const mobileInputMode = speechSupported ? preferredInputMode : 'text';
  useEffect(() => {
    if (resumeDraft) setPreferredInputMode('text');
  }, [resumeDraft, setPreferredInputMode]);
  const [error, setError] = useState('');
  const [errorRecovery, setErrorRecovery] = useState<ErrorRecovery>(null);
  const [failedTutorTurn, setFailedTutorTurn] =
    useState<FailedTutorTurn | null>(null);
  const [autoStartAttempt, setAutoStartAttempt] = useState(0);
  const [autoStartFinished, setAutoStartFinished] = useState(false);
  const [pending, setPending] = useState(false);
  const [lessonCompletedInSession, setLessonCompletedInSession] =
    useState(false);
  const [criteriaStatus, setCriteriaStatus] = useState<TutorCriteriaStatus[]>(
    () =>
      activePracticeMode === 'guided'
        ? buildPendingCriteria(successCriteria)
        : []
  );
  const [practiceReport, setPracticeReport] =
    useState<TutorPracticeReport | null>(null);
  const [speakingMessageIndex, setSpeakingMessageIndex] = useState<
    number | null
  >(null);
  const [speakingPhase, setSpeakingPhase] = useState<SpeakingPhase>('loading');
  const supabase = useMemo(() => createAitalkBrowserClient(), []);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const wavCaptureRef = useRef<{
    capture: ReturnType<typeof startWavCapture>;
    draftRevision: number;
    signal: AbortSignal;
  } | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const sharedAudioUnlockedRef = useRef(false);
  const audioUnlockPromiseRef = useRef<Promise<void> | null>(null);
  const sessionAbortRef = useRef<AbortController | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);
  const recordingStartRef = useRef<AbortController | null>(null);
  const pressRef = useRef<{
    pointer: number;
    y: number;
    started: number;
  } | null>(null);
  const reviewRecordingRef = useRef(false);
  const [pressing, setPressing] = useState(false);
  const [cancelOnRelease, setCancelOnRelease] = useState(false);
  const draftRef = useRef(text);
  const draftRevisionRef = useRef(0);
  const autoStartRequestRef = useRef<ReturnType<typeof askTutorAction> | null>(
    null
  );
  const mobileTextRef = useRef<HTMLTextAreaElement>(null);
  function switchToText() {
    flushSync(() => setPreferredInputMode('text'));
    mobileTextRef.current?.focus({ preventScroll: true });
  }
  const practiceRootRef = useRef<HTMLDivElement | null>(null);
  const [showTools, setShowTools] = useState(false);
  const zh = locale === 'zh';
  const transcriptRef = useRef<HTMLDivElement | null>(null);

  const title = useMemo(
    () => activeTopic?.title ?? displayLessonTitle(lesson),
    [activeTopic, lesson]
  );
  const isLessonPractice = Boolean(
    lesson && activePracticeMode !== 'topic_free'
  );
  const autoStarting =
    isLessonPractice && messages.length === 0 && !autoStartFinished;
  const lessonCompleted =
    progressStatus === 'completed' ||
    activePracticeMode === 'review' ||
    activePracticeMode === 'completed_lesson_free' ||
    lessonCompletedInSession;
  const modeLabel = getModeLabel(activePracticeMode);
  const tutorName = teacherName || 'AITalk tutor';
  const tutorAvatarUrl = teacherAvatarUrl || '/logo.svg';
  const tutorDescription =
    teacherDescription ||
    [voiceName, speechStyle].filter(Boolean).join(' / ') ||
    learnLanguage;
  const tutorTopic = useMemo(() => {
    if (!activeTopic) {
      return buildLessonTutorTopic(title, activePracticeMode, lesson);
    }
    return activeTopic.context;
  }, [activePracticeMode, activeTopic, lesson, title]);

  useEffect(() => {
    if (storageKey) saveStoredMessages(storageKey, messages);
  }, [messages, storageKey]);

  // The composer occupies its own row. Only the transcript should scroll,
  // including when a mobile keyboard shrinks the visual viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = practiceRootRef.current;
    if (!viewport || !root) return;
    const resize = () => {
      if (viewport.scale !== 1) return;
      root.style.setProperty('--practice-height', viewport.height + 'px');
      root.style.setProperty('--practice-top', viewport.offsetTop + 'px');
      root.toggleAttribute(
        'data-compact',
        viewport.height < 480 && viewport.width < 768
      );
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, []);

  useEffect(() => {
    const pane = transcriptRef.current;
    if (!pane) return;
    const frame = requestAnimationFrame(() => {
      pane.scrollTop = pane.scrollHeight;
    });
    if (typeof ResizeObserver === 'undefined')
      return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(() => {
      pane.scrollTop = pane.scrollHeight;
    });
    observer.observe(pane);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [autoStarting, error, messages.length, mobileInputMode, pending]);

  function updateText(value: string) {
    draftRef.current = value;
    draftRevisionRef.current += 1;
    setText(value);
  }

  async function startListening() {
    const signal = sessionAbortRef.current?.signal;
    if (!signal || signal.aborted || recordingStartRef.current) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setSpeechSupported(false);
      return;
    }

    const request = new AbortController();
    recordingStartRef.current = request;
    setRecordingStatus('requesting');
    reviewRecordingRef.current = false;
    stopCurrentSpeech();
    setSpeakingMessageIndex(null);
    const draftRevision = draftRevisionRef.current;
    unlockAudioPlayback();
    primeSharedAudio();
    setError('');
    setErrorRecovery(null);
    const mimeType = resolveRecordingMimeType();
    const captureAsWav = shouldCaptureSpeechAsWav({
      userAgent: navigator.userAgent,
      mediaRecorderMimeType: mimeType,
    });
    let captureContext: AudioContext | null = null;
    try {
      if (captureAsWav) {
        captureContext = createCaptureContext();
        if (!captureContext) {
          setRecordingStatus('idle');
          setSpeechSupported(false);
          return;
        }
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted || request.signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        void captureContext?.close();
        return;
      }
      recordingStreamRef.current = stream;
      if (captureContext) {
        wavCaptureRef.current = {
          capture: startWavCapture(stream, captureContext),
          draftRevision,
          signal,
        };
        setRecordingStatus('recording');
        return;
      }
      recordingChunksRef.current = [];
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (!signal.aborted && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };
      recorder.onerror = () => {
        if (signal.aborted) return;
        setError('Recording failed. You can keep typing instead.');
        setErrorRecovery(null);
        setRecordingStatus('idle');
        stopRecordingStream();
      };
      recorder.onstop = () => {
        if (signal.aborted) return;
        const audioBlob = new Blob(recordingChunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        stopRecordingStream();
        void transcribeAudio(audioBlob, signal, draftRevision);
      };

      recorder.start();
      setRecordingStatus('recording');
    } catch (error) {
      void captureContext?.close();
      if (signal.aborted || request.signal.aborted) return;
      setError(
        getErrorMessage(error) ||
          'Microphone permission was denied. You can keep typing instead.'
      );
      setErrorRecovery(null);
      setRecordingStatus('idle');
      stopRecordingStream();
    } finally {
      if (recordingStartRef.current === request)
        recordingStartRef.current = null;
    }
  }

  function stopListening() {
    const wavCapture = wavCaptureRef.current;
    if (wavCapture) {
      wavCaptureRef.current = null;
      setRecordingStatus('transcribing');
      const audioBlob = wavCapture.capture.stop();
      stopRecordingStream();
      if (audioBlob.size <= 44) {
        setError('Recording is empty. Please try again.');
        setErrorRecovery(null);
        setRecordingStatus('idle');
        return;
      }
      void transcribeAudio(
        audioBlob,
        wavCapture.signal,
        wavCapture.draftRevision
      );
      return;
    }
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopRecordingStream();
      setRecordingStatus('idle');
      return;
    }
    setRecordingStatus('transcribing');
    recorder.stop();
  }

  function stopRecordingStream() {
    const wavCapture = wavCaptureRef.current;
    wavCaptureRef.current = null;
    wavCapture?.capture.cancel();
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder) {
      // Unmount must not turn the recorder's final events into a new STT call.
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    recordingStreamRef.current = null;
    recordingChunksRef.current = [];
    recordingStartRef.current?.abort();
    recordingStartRef.current = null;
  }

  function finishPress(
    event: React.PointerEvent<HTMLButtonElement>,
    interrupted = false
  ) {
    const press = pressRef.current;
    if (!press || press.pointer !== event.pointerId) return;
    pressRef.current = null;
    setPressing(false);
    setCancelOnRelease(false);
    const discard = interrupted || press.y - event.clientY >= 56;
    // A short tap leaves the recorder running until the second tap.
    if (!discard && event.timeStamp - press.started < 300) return;
    if (discard || recordingStartRef.current) {
      stopRecordingStream();
      setRecordingStatus('idle');
      return;
    }
    reviewRecordingRef.current = true;
    stopListening();
  }

  function createCaptureContext() {
    const audioWindow = window as AudioContextWindow;
    const AudioContextConstructor =
      audioWindow.AudioContext || audioWindow.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    const context = new AudioContextConstructor();
    void context.resume().catch(() => undefined);
    return context;
  }

  function resolveRecordingMimeType() {
    const supportedTypes = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
    ];
    return (
      supportedTypes.find((type) => MediaRecorder.isTypeSupported(type)) || ''
    );
  }

  function resolveSttLanguage() {
    const lang = normalizeAitalkSpeechLang(speechLocale);
    return lang.split('-')[0]?.toLowerCase() || '';
  }

  async function transcribeAudio(
    audioBlob: Blob,
    signal: AbortSignal,
    draftRevision: number
  ) {
    if (signal.aborted) return;
    if (audioBlob.size === 0) {
      setError('Recording is empty. Please try again.');
      setErrorRecovery(null);
      setRecordingStatus('idle');
      return;
    }

    setRecordingStatus('transcribing');
    setError('');
    setErrorRecovery(null);
    try {
      const result = await fetchSpeechTranscript(audioBlob, signal);
      if (signal.aborted) return;
      const transcriptText = result.text.trim();
      if (!transcriptText) {
        setError('No speech was detected. Please try again or type instead.');
        setErrorRecovery(null);
        return;
      }
      const draft = draftRef.current.trim();
      const nextText = draft ? `${draft} ${transcriptText}` : transcriptText;
      setRecordingStatus('idle');

      if (reviewRecordingRef.current) {
        updateText(nextText);
        setPreferredInputMode('text');
        return;
      }

      // A user may keep editing while transcription is in flight. Preserve
      // those edits for review instead of submitting a stale captured draft.
      if (
        draftRevisionRef.current !== draftRevision ||
        !submitText(nextText, { ignoreRecordingStatus: true })
      ) {
        updateText(nextText);
      }
    } catch (error) {
      if (signal.aborted) return;
      setError(getErrorMessage(error) || 'Speech transcription failed.');
      setErrorRecovery(null);
    } finally {
      if (!signal.aborted) setRecordingStatus('idle');
    }
  }

  function ensureSharedAudio() {
    const existing = audioRef.current;
    if (existing) return existing;

    const audio = document.createElement('audio');
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.preload = 'auto';
    audio.hidden = true;
    document.body.appendChild(audio);
    audioRef.current = audio;
    return audio;
  }

  function primeSharedAudio() {
    const audio = ensureSharedAudio();
    if (sharedAudioUnlockedRef.current || audioUnlockPromiseRef.current) return;

    audio.src = SILENT_WAV_URL;
    const pending = audio.play();
    audioUnlockPromiseRef.current = Promise.resolve(pending)
      .then(() => {
        if (audio.src === SILENT_WAV_URL) audio.pause();
        sharedAudioUnlockedRef.current = true;
      })
      .catch(() => {
        audioUnlockPromiseRef.current = null;
      });
  }

  const prime = useEffectEvent(primeSharedAudio);
  useEffect(() => {
    window.addEventListener('pointerdown', prime, true);
    return () => {
      window.removeEventListener('pointerdown', prime, true);
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.remove();
      audioRef.current = null;
    };
  }, []);

  function stopCurrentSpeech() {
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    const audio = audioRef.current;
    if (audio && audio.src !== SILENT_WAV_URL) audio.pause();
  }

  function unlockAudioPlayback() {
    if (audioUnlockedRef.current) return;
    const signal = sessionAbortRef.current?.signal;
    if (!signal || signal.aborted) return;
    audioUnlockedRef.current = true;
    let closeAudioContext: (() => void) | undefined;

    try {
      const audioWindow = window as AudioContextWindow;
      const AudioContextConstructor =
        audioWindow.AudioContext || audioWindow.webkitAudioContext;
      if (!AudioContextConstructor) return;

      const audioContext = new AudioContextConstructor();
      let closeTimer: number | undefined;
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        window.clearTimeout(closeTimer);
        signal.removeEventListener('abort', close);
        void audioContext.close().catch(() => undefined);
      };
      closeAudioContext = close;
      signal.addEventListener('abort', close, { once: true });
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      gain.gain.value = 0;
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.01);
      void audioContext.resume().then(() => {
        if (!signal.aborted) closeTimer = window.setTimeout(close, 100);
      }, close);
    } catch {
      closeAudioContext?.();
      audioUnlockedRef.current = false;
    }
  }

  async function speak(
    value: string,
    messageIndex: number,
    options: SpeakOptions = {}
  ) {
    const sessionSignal = sessionAbortRef.current?.signal;
    if (!sessionSignal || sessionSignal.aborted) return;
    const lang = normalizeAitalkSpeechLang(options.lang || speechLocale);
    const nextText = prepareAitalkSpeechText(value, lang);
    if (!nextText) return;
    if (speakingMessageIndex !== null && !options.interrupt) return;

    // Own the run before the first await, including hashing and cache reads.
    stopCurrentSpeech();
    primeSharedAudio();
    const controller = new AbortController();
    speechAbortRef.current = controller;
    const { signal } = controller;
    const abortSpeech = () => controller.abort();
    sessionSignal.addEventListener('abort', abortSpeech, { once: true });
    const selectedVoiceName = resolveAitalkVoiceName(
      lang,
      options.lang === 'en-GB'
        ? 'en-GB-SoniaNeural'
        : options.lang === 'en-US'
          ? undefined
          : voiceName
    );
    const selectedStyle = resolveAitalkSpeechStyle(
      selectedVoiceName,
      speechStyle || DEFAULT_AITALK_SPEECH_STYLE
    );
    const input: SpeechInput = {
      text: nextText,
      lang,
      name: selectedVoiceName,
      rate: 'default',
      style: selectedStyle,
    };
    setError('');
    setErrorRecovery(null);
    setSpeakingPhase('loading');
    setSpeakingMessageIndex(messageIndex);

    try {
      const cacheKey = await digestCacheKey(
        JSON.stringify({
          text: nextText,
          lang,
          name: selectedVoiceName,
          style: selectedStyle,
          rate: input.rate,
        })
      );
      signal.throwIfAborted();
      await playCachedOrGeneratedSpeechAudio(input, cacheKey, signal, () => {
        if (!signal.aborted) setSpeakingPhase('playing');
      });
    } catch (error: unknown) {
      if (signal.aborted) return;
      console.warn('aitalk_speech_playback_failed', error);
      const message = getErrorMessage(error) || 'Text-to-speech failed.';
      if (!options.suppressError) {
        setError(message);
        setErrorRecovery(null);
      }
    } finally {
      sessionSignal.removeEventListener('abort', abortSpeech);
      if (!signal.aborted && speechAbortRef.current === controller) {
        speechAbortRef.current = null;
        setSpeakingMessageIndex(null);
        setSpeakingPhase('loading');
      }
    }
  }

  async function playCachedOrGeneratedSpeechAudio(
    input: SpeechInput,
    cacheKey: string,
    signal: AbortSignal,
    onPlaybackStart?: () => void
  ) {
    const cachedAudio = await getCachedAudio(cacheKey).catch(() => null);
    signal.throwIfAborted();
    const audioBlob = cachedAudio || (await fetchSpeechAudio(input, signal));
    signal.throwIfAborted();
    if (!cachedAudio) {
      await setCachedAudio(cacheKey, audioBlob).catch(() => undefined);
      signal.throwIfAborted();
    }

    await playAudioBlob(audioBlob, signal, onPlaybackStart);
  }

  async function playAudioBlob(
    audioBlob: Blob,
    signal: AbortSignal,
    onPlaybackStart?: () => void
  ) {
    signal.throwIfAborted();
    const audioUrl = URL.createObjectURL(toPlayableSpeechBlob(audioBlob));
    try {
      const unlock = audioUnlockPromiseRef.current;
      if (unlock) await unlock.catch(() => undefined);
      signal.throwIfAborted();
    } catch (error) {
      URL.revokeObjectURL(audioUrl);
      throw error;
    }
    const audio = ensureSharedAudio();
    audio.pause();
    audio.src = audioUrl;

    await new Promise<void>((resolve, reject) => {
      let finished = false;
      const finish = (error?: unknown) => {
        if (finished) return;
        finished = true;
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        signal.removeEventListener('abort', onAbort);
        audio.pause();
        // This run owns this URL; an old event cannot revoke a newer run's URL.
        URL.revokeObjectURL(audioUrl);
        if (error) reject(error);
        else resolve();
      };
      const onAbort = () => finish();
      signal.addEventListener('abort', onAbort, { once: true });
      audio.onended = () => finish();
      audio.onerror = () => finish(new Error('Audio playback failed.'));
      audio.onplaying = () => {
        if (!signal.aborted) onPlaybackStart?.();
      };
      if (signal.aborted) finish();
      else {
        try {
          void audio.play().catch(finish);
        } catch (error) {
          finish(error);
        }
      }
    });
  }

  async function fetchSpeechAudio(input: SpeechInput, signal: AbortSignal) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    signal.throwIfAborted();

    const voiceName = typeof input.name === 'string' ? input.name : '';
    if (session?.access_token && !voiceName.includes('DragonHD')) {
      try {
        const directResponse = await fetch(
          `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/text-speech`,
          {
            method: 'POST',
            signal,
            headers: {
              Accept: 'audio/mpeg, application/octet-stream',
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ...input,
            }),
          }
        );

        if (directResponse.ok) {
          return directResponse.blob();
        }
      } catch (error) {
        if (signal.aborted) throw error;
      }
    }

    signal.throwIfAborted();
    const response = await fetch('/api/aitalk/text-speech', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...input,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'Text-to-speech failed.');
    }

    return response.blob();
  }

  async function fetchSpeechTranscript(audioBlob: Blob, signal: AbortSignal) {
    const language = resolveSttLanguage();
    const prompt = title
      ? `AITalk ${learnLanguage} speaking lesson: ${title}`
      : '';

    const response = await fetch('/api/aitalk/speech-to-text', {
      method: 'POST',
      signal,
      body: buildSpeechTranscriptFormData({
        audioBlob,
        language,
        prompt,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'Speech transcription failed.');
    }

    return parseTranscriptResponse(response);
  }

  async function runTutorTurn(
    nextText: string,
    nextMessages: PracticeMessage[]
  ) {
    const signal = sessionAbortRef.current?.signal;
    if (!signal || signal.aborted) return;
    let replyAdded = false;
    setPending(true);
    setError('');
    setErrorRecovery(null);
    setFailedTutorTurn(null);

    try {
      const result = await askTutorAction({
        chatTopic: tutorTopic,
        conversationMode: activePracticeMode,
        learnLanguage,
        learnerLevel,
        lessonCompleted:
          activePracticeMode !== 'guided' || Boolean(lessonCompleted),
        lessonId: activeTopic ? undefined : lesson?.id,
        lessonMode: resolveLessonMode(activePracticeMode),
        nativeLanguage,
        planId: activePracticeMode === 'guided' ? planId : undefined,
        requiredTurns: activeTopic ? 4 : requiredTurns,
        successCriteria: activeTopic ? [] : successCriteria,
        teacherName,
        text: nextText,
        topicContext: activeTopic?.context,
        topicKey: activeTopic?.key,
        topicTitle: activeTopic?.title,
        locale,
        messages: nextMessages,
      });
      if (signal.aborted) return;

      if ('error' in result && result.error) {
        setError(result.error);
        if ('code' in result && result.code === 'quota') {
          setMessages(nextMessages.slice(0, -1));
          updateText(nextText);
          setPreferredInputMode('text');
          setErrorRecovery('quota');
          return;
        }
        setErrorRecovery('tutor-turn');
        setFailedTutorTurn({
          nextText,
          transcriptMessages: nextMessages,
        });
        return;
      }

      setErrorRecovery(null);
      setFailedTutorTurn(null);
      const assistantReply =
        result.reply ||
        'Good. Try again with one more detail and clearer pronunciation.';
      const assistantMessage = toAssistantMessage(assistantReply, result.raw);
      const assistantIndex = nextMessages.length;
      replyAdded = true;
      setMessages((current) => [...current, assistantMessage]);

      if (
        userId &&
        result.reply &&
        result.reply !== 'free count is 0' &&
        !result.completionError
      )
        recordPractice(userId);
      if (result.completionError) {
        setError(result.completionError);
        setErrorRecovery('tutor-turn');
        setFailedTutorTurn({ nextText, transcriptMessages: nextMessages });
      }

      const tutorCompleted = Boolean(
        activePracticeMode === 'guided' &&
          lesson?.id &&
          !lessonCompleted &&
          result.completion
      );
      if (activePracticeMode === 'guided') {
        const nextCriteriaStatus = readCriteriaStatusFromTutor(
          result.raw,
          successCriteria,
          Boolean(tutorCompleted)
        );
        setCriteriaStatus((current) =>
          mergeCriteriaStatuses(current, nextCriteriaStatus, successCriteria)
        );
      }

      if (tutorCompleted && result.completion) {
        setCriteriaStatus(result.completion.criteria_status);
        setPracticeReport(result.completion);
        setLessonCompletedInSession(true);
      }

      void speak(assistantMessage.content, assistantIndex, { interrupt: true });
    } catch (error) {
      if (signal.aborted) return;
      if (!replyAdded) {
        setError(getErrorMessage(error) || 'Tutor is unavailable.');
        setErrorRecovery('tutor-turn');
        setFailedTutorTurn({
          nextText,
          transcriptMessages: nextMessages,
        });
      } else {
        setError(
          'Your tutor replied, but lesson progress could not be saved. Your conversation is still here.'
        );
        setErrorRecovery(null);
        setFailedTutorTurn(null);
      }
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }

  useEffect(() => {
    // A new controller for every setup prevents Strict Mode replay from
    // reviving work belonging to the previous setup.
    const controller = new AbortController();
    sessionAbortRef.current = controller;
    const discardHiddenRecording = () => {
      if (
        !document.hidden ||
        (!recordingStreamRef.current &&
          !recordingStartRef.current &&
          !pressRef.current)
      )
        return;
      pressRef.current = null;
      setPressing(false);
      setCancelOnRelease(false);
      stopRecordingStream();
      setRecordingStatus('idle');
    };
    document.addEventListener('visibilitychange', discardHiddenRecording);
    return () => {
      document.removeEventListener('visibilitychange', discardHiddenRecording);
      controller.abort();
      stopRecordingStream();
      stopCurrentSpeech();
    };
  }, []);

  const speakOpeningReply = useEffectEvent((reply: string) => {
    void speak(reply, 0, { interrupt: true, suppressError: true });
  });

  useEffect(() => {
    const reply = resumeDraft ? undefined : initialSession.autoplay;
    const signal = sessionAbortRef.current?.signal;
    if (!reply || !signal) return;
    // Skip Strict Mode's discarded mount and never replay restored history.
    queueMicrotask(() => {
      if (!signal.aborted) speakOpeningReply(reply);
    });
  }, [initialSession, resumeDraft]);

  useEffect(() => {
    if (!autoStarting) return;
    const signal = sessionAbortRef.current?.signal;
    if (!signal || signal.aborted) return;
    let cancelled = false;

    // Re-subscribe to the same attempt after Strict Mode cleanup or an
    // equivalent-props render; do not issue a second server action.
    const request = (autoStartRequestRef.current ??= askTutorAction({
      autoSend: true,
      chatTopic: tutorTopic,
      conversationMode: activePracticeMode,
      learnLanguage,
      learnerLevel,
      lessonCompleted: activePracticeMode !== 'guided',
      lessonId: lesson?.id,
      lessonMode: resolveLessonMode(activePracticeMode),
      nativeLanguage,
      planId: activePracticeMode === 'guided' ? planId : undefined,
      requiredTurns,
      successCriteria,
      teacherName,
      text: '',
      topicContext: activeTopic?.context,
      topicKey: activeTopic?.key,
      topicTitle: activeTopic?.title,
      locale,
      messages: [],
    }));
    request
      .then((result) => {
        if (cancelled || signal.aborted) return;
        if ('error' in result && result.error) {
          setError(result.error);
          setErrorRecovery(
            'code' in result && result.code === 'quota' ? 'quota' : 'auto-start'
          );
          return;
        }

        setErrorRecovery(null);
        const assistantReply =
          result.reply ||
          'Hi. Let us start this lesson. Answer in one clear sentence.';
        const assistantMessage = toAssistantMessage(assistantReply, result.raw);
        setMessages([assistantMessage]);
        speakOpeningReply(assistantMessage.content);
      })
      .catch((error) => {
        if (cancelled || signal.aborted) return;
        setError(getErrorMessage(error) || 'Tutor could not start the lesson.');
        setErrorRecovery('auto-start');
      })
      .finally(() => {
        if (!cancelled && !signal.aborted) setAutoStartFinished(true);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activePracticeMode,
    isLessonPractice,
    learnLanguage,
    learnerLevel,
    lesson?.id,
    locale,
    messages.length,
    nativeLanguage,
    planId,
    requiredTurns,
    successCriteria,
    teacherName,
    activeTopic,
    autoStartAttempt,
    autoStarting,
    tutorTopic,
  ]);

  function submitText(
    value: string,
    options: { ignoreRecordingStatus?: boolean } = {}
  ) {
    const nextText = value.trim();
    if (
      !nextText ||
      sessionAbortRef.current?.signal.aborted !== false ||
      pending ||
      autoStarting ||
      (!options.ignoreRecordingStatus && recordingStatus !== 'idle')
    ) {
      return false;
    }
    unlockAudioPlayback();
    primeSharedAudio();
    const nextMessages: PracticeMessage[] = [
      ...messages,
      { role: 'user', content: nextText },
    ];
    setMessages(nextMessages);
    updateText('');
    void runTutorTurn(nextText, nextMessages);
    return true;
  }

  function retryTutorRequest() {
    if (pending || autoStarting || recordingStatus !== 'idle') return;

    if (errorRecovery === 'auto-start') {
      setError('');
      setErrorRecovery(null);
      autoStartRequestRef.current = null;
      setAutoStartFinished(false);
      setAutoStartAttempt((attempt) => attempt + 1);
      return;
    }

    if (failedTutorTurn) {
      void runTutorTurn(
        failedTutorTurn.nextText,
        failedTutorTurn.transcriptMessages
      );
    }
  }

  function dismissError() {
    setError('');
    setErrorRecovery(null);
    setFailedTutorTurn(null);
  }

  function submit() {
    submitText(text);
  }

  const showGuidedChecklist =
    activePracticeMode === 'guided' && criteriaStatus.length > 0;
  const recordingBusy = recordingStatus !== 'idle';
  const canSubmit =
    !pending && !autoStarting && !recordingBusy && Boolean(text.trim());
  const micDisabled =
    !speechSupported ||
    autoStarting ||
    pending ||
    recordingStatus === 'transcribing';
  const mobileVoiceStatus = pending
    ? zh
      ? '发送中'
      : 'Sending'
    : autoStarting
      ? zh
        ? '准备中'
        : 'Starting'
      : recordingStatus === 'recording'
        ? zh
          ? '录音中'
          : 'Listening'
        : recordingStatus === 'transcribing'
          ? zh
            ? '转写中'
            : 'Transcribing'
          : text.trim()
            ? zh
              ? '已转写'
              : 'Transcript ready'
            : zh
              ? '点按说话'
              : 'Tap to talk';
  const mobileVoiceHint = pending
    ? zh
      ? '等待导师回复'
      : 'Waiting for tutor'
    : autoStarting
      ? zh
        ? '导师正在开场'
        : 'Starting lesson'
      : recordingStatus === 'recording'
        ? pressing
          ? zh
            ? '上滑取消'
            : 'Slide up to cancel'
          : zh
            ? '再点发送'
            : 'Tap again to send'
        : recordingStatus === 'transcribing'
          ? zh
            ? '正在转写'
            : 'Transcribing'
          : text.trim()
            ? zh
              ? '点键盘编辑'
              : 'Type to edit'
            : zh
              ? '长按可预览'
              : 'Hold to review';

  function renderStatusAlerts() {
    if (errorRecovery === 'quota' && error)
      return (
        <div
          role="alert"
          className="mb-1 flex items-center justify-between gap-1 rounded-xl bg-amber-50 pl-3 text-sm text-amber-950 dark:bg-amber-400/10 dark:text-amber-100"
        >
          <div className="flex flex-wrap items-center gap-x-2">
            <span>{zh ? '额度已用完' : 'No credits left'}</span>
            <MembershipButton onResolved={dismissError} />
          </div>
          <button
            type="button"
            onClick={dismissError}
            aria-label={zh ? '关闭' : 'Dismiss'}
            className="grid size-11 shrink-0 place-items-center"
          >
            <X className="size-4" />
          </button>
        </div>
      );
    return (
      <>
        {error ? (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
          >
            <p>{error}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {errorRecovery ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl border-red-200 bg-white px-3 text-red-700 hover:bg-red-100 dark:border-red-400/30 dark:bg-white/10 dark:text-red-100 dark:hover:bg-white/15"
                  onClick={retryTutorRequest}
                  disabled={pending || autoStarting}
                >
                  <RotateCcw className="size-4" />
                  {zh ? '重试' : 'Try again'}
                </Button>
              ) : null}
              {mobileInputMode === 'voice' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl border-red-200 bg-white px-3 text-red-700 hover:bg-red-100 md:hidden dark:border-red-400/30 dark:bg-white/10 dark:text-red-100 dark:hover:bg-white/15"
                  onClick={switchToText}
                >
                  <Keyboard className="size-4" />
                  {zh ? '文字输入' : 'Use text'}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-xl px-3 text-red-700 hover:bg-red-100 dark:text-red-100 dark:hover:bg-white/10"
                onClick={dismissError}
              >
                {zh ? '关闭' : 'Dismiss'}
              </Button>
            </div>
          </div>
        ) : null}
        {!speechSupported ? (
          <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
            {zh
              ? '麦克风不可用，可以打字练习。'
              : 'Mic unavailable. You can still type.'}
          </p>
        ) : null}
        {recordingStatus === 'requesting' && (
          <p role="status" className="mb-3 px-3 py-2 text-sm">
            {locale === 'zh'
              ? '正在等待麦克风授权…'
              : 'Waiting for microphone access…'}
          </p>
        )}
        {recordingStatus === 'recording' ? (
          <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100">
            {pressing
              ? cancelOnRelease
                ? 'Release to cancel.'
                : 'Release to review. Slide up to cancel.'
              : 'Recording. Tap the mic again to transcribe.'}
          </p>
        ) : null}
        {recordingStatus === 'transcribing' ? (
          <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100">
            {zh ? '正在转写你的回答…' : 'Transcribing your speech...'}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <div
      ref={practiceRootRef}
      className="group/practice fixed inset-x-0 top-[var(--practice-top,0px)] mx-auto flex h-[var(--practice-height,100dvh)] max-w-7xl flex-col gap-2 overflow-hidden px-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:static md:gap-4 md:p-5"
    >
      <div className="shrink-0 rounded-2xl border border-emerald-950/10 bg-white px-2 py-2 shadow-sm md:px-5 md:py-3 dark:border-white/10 dark:bg-white/5">
        <div className="flex items-center justify-between gap-1 md:gap-4">
          <div className="grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-1 md:block">
            <Button
              asChild
              variant="ghost"
              className="row-span-2 size-11 rounded-xl px-2 text-emerald-700 hover:bg-emerald-50 md:-ml-2 md:w-fit dark:text-emerald-200 dark:hover:bg-emerald-500/10"
            >
              <Link aria-label={returnLabel} href={returnHref}>
                <ArrowLeft className="size-4" />
                <span className="hidden md:inline">{returnLabel}</span>
              </Link>
            </Button>
            <div className="flex items-center gap-1">
              <span className="truncate text-xs font-bold text-emerald-700 md:text-sm dark:text-emerald-300">
                {zh
                  ? activePracticeMode === 'guided'
                    ? '引导练习'
                    : activePracticeMode === 'review'
                      ? '复习'
                      : '自由对话'
                  : modeLabel}
              </span>
              <Badge
                variant="secondary"
                className="rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-100"
              >
                {zh ? '级别' : 'Level'} {learnerLevel}
              </Badge>
            </div>
            <h1 className="mt-1 truncate text-base leading-tight font-bold tracking-tight md:text-2xl">
              {lessonTitle || title}
            </h1>
          </div>
          <div className="relative flex min-h-11 shrink-0 items-center gap-1 rounded-2xl border border-emerald-950/10 bg-emerald-50 p-1 focus-within:ring-2 focus-within:ring-emerald-600 sm:px-2.5 sm:py-2 dark:border-white/10 dark:bg-white/10">
            <img
              src={tutorAvatarUrl}
              alt={tutorName}
              className="size-9 rounded-full object-cover sm:size-11"
            />
            <div className="hidden min-w-0 sm:block">
              <div className="max-w-32 truncate text-sm font-black text-zinc-950 dark:text-zinc-50">
                {tutorName}
              </div>
              <div className="max-w-32 truncate text-xs text-zinc-600 dark:text-zinc-300">
                {tutorDescription}
              </div>
            </div>
            {teachers.length > 1 && (
              <>
                <ChevronDown className="size-4" />
                <select
                  className="absolute inset-0 size-full cursor-pointer text-base opacity-0 disabled:cursor-wait"
                  aria-label={locale === 'zh' ? '选择导师' : 'Choose tutor'}
                  value={teacher.id}
                  disabled={pending || autoStarting || recordingBusy}
                  onChange={(event) => {
                    const id = event.target.value;
                    stopCurrentSpeech();
                    setSpeakingMessageIndex(null);
                    setPreferredTutor(id);
                    rememberTutor(tutorScope, id);
                    const url = new URL(window.location.href);
                    if (url.searchParams.has('tutor')) {
                      url.searchParams.set('tutor', id);
                      window.history.replaceState(null, '', url);
                    }
                  }}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {[t.name, t.description].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 xl:grid xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[minmax(0,1fr)] xl:gap-4">
        <aside className="max-h-[40%] shrink-0 overflow-y-auto overscroll-contain group-data-compact/practice:hidden xl:col-start-2 xl:row-start-1 xl:max-h-full">
          <button
            type="button"
            aria-expanded={showTools}
            aria-controls="practice-tools"
            onClick={() => setShowTools(!showTools)}
            className="flex min-h-11 w-full items-center justify-between rounded-xl border border-emerald-950/10 bg-white px-4 text-sm font-bold text-emerald-800 xl:hidden dark:bg-zinc-900 dark:text-emerald-300"
          >
            {showGuidedChecklist
              ? (zh ? '本课目标' : 'Lesson goals') +
                ' · ' +
                criteriaProgress(criteriaStatus) +
                '/' +
                criteriaStatus.length
              : zh
                ? '练习提示'
                : 'Practice tips'}
            <ChevronDown className={cn('size-4', showTools && 'rotate-180')} />
          </button>
          <div
            id="practice-tools"
            className={cn(!showTools && 'hidden xl:block')}
          >
            {showGuidedChecklist && (
              <LessonChecklist criteriaStatus={criteriaStatus} zh={zh} />
            )}
            <HowToTalkCard />
            {userId && lesson && isLessonPractice ? (
              <LegacyGuidedHistory
                userId={userId}
                lessonId={lesson.id}
                locale={locale}
              />
            ) : null}
          </div>
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 xl:col-start-1 xl:row-start-1">
          <div
            ref={transcriptRef}
            role="log"
            aria-label={zh ? '练习对话' : 'Practice conversation'}
            aria-live="polite"
            aria-relevant="additions text"
            tabIndex={0}
            className="grid min-h-0 flex-1 scroll-py-4 content-start gap-4 overflow-y-auto overscroll-contain rounded-3xl border border-emerald-950/10 bg-white p-3 focus-visible:ring-2 focus-visible:ring-emerald-600 md:p-5 dark:border-white/10 dark:bg-white/5"
          >
            {messages.map((message, index) =>
              message.role === 'user' ? (
                <div
                  key={`${message.role}-${index}`}
                  className="ml-auto max-w-[88%] rounded-2xl bg-emerald-700 px-4 py-3 text-sm leading-6 wrap-anywhere text-white md:max-w-[82%]"
                >
                  <div className="whitespace-pre-wrap">{message.content}</div>
                </div>
              ) : (
                <div
                  key={`${message.role}-${index}`}
                  className="flex max-w-full min-w-0 items-start gap-2 md:max-w-[84%]"
                >
                  <img
                    src={tutorAvatarUrl}
                    alt={tutorName}
                    className="mt-1 size-9 shrink-0 rounded-full object-cover ring-2 ring-emerald-50 dark:ring-white/10"
                  />
                  <div className="min-w-0 rounded-2xl bg-zinc-100 px-3 py-3 text-sm leading-6 wrap-anywhere text-zinc-900 dark:bg-white/10 dark:text-zinc-50">
                    <div className="mb-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
                      {tutorName}
                    </div>
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    {index === messages.length - 1 ? (
                      <SuggestedReply
                        suggestion={
                          message.suggestion
                            ? {
                                ...message.suggestion,
                                visibleText: message.content,
                              }
                            : readSuggestedReplies(message.content)
                        }
                        onSpeak={(text, lang) =>
                          speak(text, index, { interrupt: true, lang })
                        }
                        speechLocale={speechLocale}
                        onUse={(value) => {
                          if (pressing || recordingBusy) return;
                          setShowTools(false);
                          updateText(value);
                          switchToText();
                        }}
                      />
                    ) : null}
                    <LineTools key={message.content} text={message.content}>
                      <button
                        type="button"
                        onClick={() => speak(message.content, index)}
                        disabled={speakingMessageIndex !== null}
                        className="mt-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                      >
                        {speakingMessageIndex === index ? (
                          speakingPhase === 'loading' ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="size-3.5" />
                          )
                        ) : (
                          <Volume2 className="size-3.5" />
                        )}
                        {speakingMessageIndex === index
                          ? speakingPhase === 'loading'
                            ? zh
                              ? '加载中'
                              : 'Loading'
                            : zh
                              ? '播放中'
                              : 'Playing'
                          : zh
                            ? '播放'
                            : 'Play'}
                      </button>
                    </LineTools>
                  </div>
                </div>
              )
            )}
            {lessonCompletedInSession ? (
              <PracticeReportCard
                criteriaStatus={criteriaStatus}
                lessonId={lesson?.id}
                nextLessonId={nextLessonId}
                report={practiceReport}
              />
            ) : null}

            {autoStarting ? (
              <div className="flex max-w-[82%] items-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3 text-sm text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                <Loader2 className="size-4 animate-spin" />
                {zh ? '导师正在准备开场' : 'Tutor is starting the lesson'}
              </div>
            ) : null}
            {pending ? (
              <div className="flex max-w-[82%] items-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3 text-sm text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                <Loader2 className="size-4 animate-spin" />
                {zh ? '导师正在阅读你的回答' : 'Tutor is reading your answer'}
              </div>
            ) : null}
            <div aria-hidden="true" className="h-px" />
          </div>

          <div className="hidden max-h-[45%] shrink-0 overflow-y-auto rounded-3xl border border-emerald-950/10 bg-white p-3 shadow-lg shadow-emerald-950/5 md:block dark:border-white/10 dark:bg-zinc-900">
            {renderStatusAlerts()}
            <div className="flex items-center gap-2">
              <Textarea
                value={text}
                onChange={(event) => updateText(event.target.value)}
                placeholder={
                  autoStarting
                    ? zh
                      ? '可先输入，导师开场后发送…'
                      : 'Draft your answer while the tutor starts...'
                    : recordingStatus === 'recording'
                      ? zh
                        ? '正在录音…'
                        : 'Recording your answer...'
                      : recordingStatus === 'transcribing'
                        ? zh
                          ? '正在转写…'
                          : 'Transcribing your speech...'
                        : zh
                          ? '输入回答或点击录音…'
                          : 'Type or dictate your answer...'
                }
                rows={1}
                className="h-12 min-h-12 flex-1 resize-none overflow-y-auto rounded-2xl py-[11px] leading-6"
                disabled={pending || recordingStatus === 'recording'}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    submit();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-12 rounded-2xl"
                onClick={
                  recordingStatus === 'recording' ||
                  recordingStatus === 'requesting'
                    ? stopListening
                    : startListening
                }
                disabled={micDisabled}
                aria-label={
                  recordingStatus === 'recording' ||
                  recordingStatus === 'requesting'
                    ? zh
                      ? '停止录音'
                      : 'Stop recording'
                    : zh
                      ? '开始录音'
                      : 'Start recording'
                }
              >
                {recordingStatus === 'transcribing' ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : recordingStatus === 'recording' ? (
                  <MicOff className="size-5" />
                ) : (
                  <Mic className="size-5" />
                )}
              </Button>
              <Button
                type="button"
                size="icon"
                className="size-12 rounded-2xl bg-emerald-700 text-white hover:bg-emerald-800"
                onClick={submit}
                disabled={!canSubmit}
                aria-label={zh ? '发送回答' : 'Send answer'}
              >
                {pending ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Send className="size-5" />
                )}
              </Button>
            </div>
          </div>

          <div className="max-h-[65%] shrink-0 overflow-y-auto md:hidden">
            <div className="mx-auto max-w-md pb-[calc(env(safe-area-inset-bottom)_+_0.75rem)] group-data-compact/practice:pb-1">
              <div className="rounded-[1.5rem] border border-emerald-950/10 bg-white/95 p-2.5 shadow-xl shadow-emerald-950/10 backdrop-blur dark:border-white/10 dark:bg-zinc-900/95">
                {renderStatusAlerts()}

                {mobileInputMode === 'voice' ? (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
                    <div aria-live="polite" className="min-w-0 text-center">
                      <div className="text-xs font-bold text-zinc-950 dark:text-zinc-50">
                        {mobileVoiceStatus}
                      </div>
                      <p className="mt-1 text-xs leading-4 text-zinc-600 dark:text-zinc-300">
                        {mobileVoiceHint}
                      </p>
                    </div>
                    <button
                      type="button"
                      onPointerDown={(event) => {
                        if (
                          !event.isPrimary ||
                          event.button !== 0 ||
                          pressRef.current
                        )
                          return;
                        if (recordingStatus === 'requesting') {
                          stopRecordingStream();
                          setRecordingStatus('idle');
                          return;
                        }
                        if (recordingStatus === 'recording') {
                          stopListening();
                          return;
                        }
                        event.currentTarget.setPointerCapture(event.pointerId);
                        pressRef.current = {
                          pointer: event.pointerId,
                          y: event.clientY,
                          started: event.timeStamp,
                        };
                        setPressing(true);
                        void startListening();
                      }}
                      onPointerMove={(event) => {
                        const press = pressRef.current;
                        if (press?.pointer === event.pointerId)
                          setCancelOnRelease(press.y - event.clientY >= 56);
                      }}
                      onPointerUp={(event) => finishPress(event)}
                      onPointerCancel={(event) => finishPress(event, true)}
                      onLostPointerCapture={(event) => finishPress(event, true)}
                      onContextMenu={(event) => event.preventDefault()}
                      onClick={(event) => {
                        // Keyboard and assistive technology synthesize a click.
                        if (event.detail === 0) {
                          if (
                            recordingStatus === 'recording' ||
                            recordingStatus === 'requesting'
                          )
                            stopListening();
                          else void startListening();
                        }
                      }}
                      disabled={micDisabled}
                      className={cn(
                        'relative flex size-16 touch-none items-center justify-center rounded-full text-white shadow-lg shadow-emerald-900/20 transition select-none active:scale-95 motion-reduce:transform-none motion-reduce:transition-none',
                        recordingStatus === 'recording'
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-emerald-700 hover:bg-emerald-800',
                        micDisabled && 'opacity-60'
                      )}
                      aria-label={
                        recordingStatus === 'recording' ||
                        recordingStatus === 'requesting'
                          ? zh
                            ? '停止录音'
                            : 'Stop recording'
                          : zh
                            ? '开始录音'
                            : 'Start recording'
                      }
                    >
                      {recordingStatus === 'transcribing' ? (
                        <Loader2 className="size-7 animate-spin" />
                      ) : recordingStatus === 'recording' ? (
                        <MicOff className="size-7" />
                      ) : (
                        <Mic className="size-8" />
                      )}
                      {recordingStatus === 'recording' ? (
                        <span className="absolute inset-0 rounded-full border-2 border-red-300/60" />
                      ) : null}
                    </button>

                    <div className="flex min-w-0 items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-11 rounded-2xl border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200"
                        onClick={switchToText}
                        disabled={pressing || recordingBusy}
                        aria-label={zh ? '键盘输入' : 'Type answer'}
                      >
                        <Keyboard className="size-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-end gap-2">
                    {speechSupported && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-11 shrink-0 rounded-2xl"
                        onClick={() => setPreferredInputMode('voice')}
                        disabled={!speechSupported}
                        aria-label={zh ? '使用语音输入' : 'Use voice input'}
                      >
                        <Mic className="size-5" />
                      </Button>
                    )}
                    <Textarea
                      ref={mobileTextRef}
                      aria-label={zh ? '输入回答' : 'Type your answer'}
                      enterKeyHint="send"
                      value={text}
                      onChange={(event) => updateText(event.target.value)}
                      placeholder={
                        autoStarting
                          ? zh
                            ? '可先输入，导师开场后发送…'
                            : 'Draft your answer while the tutor starts...'
                          : recordingStatus === 'recording'
                            ? zh
                              ? '正在录音…'
                              : 'Recording your answer...'
                            : recordingStatus === 'transcribing'
                              ? zh
                                ? '正在转写…'
                                : 'Transcribing your speech...'
                              : zh
                                ? '输入回答…'
                                : 'Type your answer...'
                      }
                      rows={1}
                      className="field-sizing-content max-h-28 min-h-11 min-w-0 resize-none rounded-2xl text-base leading-6"
                      readOnly={pending}
                      disabled={recordingStatus === 'recording'}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          submit();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      aria-label={zh ? '发送' : 'Send'}
                      size="icon"
                      className="size-11 shrink-0 rounded-2xl bg-emerald-700 text-white hover:bg-emerald-800"
                      onClick={submit}
                      disabled={!canSubmit}
                    >
                      {pending ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Send className="size-5" />
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LegacyGuidedHistory({
  userId,
  lessonId,
  locale,
}: {
  userId: string;
  lessonId: number;
  locale: string;
}) {
  // This child lives inside the keyed session. Scope changes discard its view;
  // it never shares state or callbacks with the active conversation.
  const [history, setHistory] = useState<LegacyHistory | null>(null);
  const [page, setPage] = useState(0);
  const chinese = /^zh(?:-|$)/i.test(locale);
  const title = chinese
    ? '历史对话 · 只读'
    : 'Earlier conversations · Read only';
  const roleLabels = chinese
    ? { user: '你', assistant: '导师', system: '系统' }
    : { user: 'You', assistant: 'Tutor', system: 'System' };
  const notices = chinese
    ? {
        empty: '本浏览器中没有当前账号、本课程的旧版聊天记录。',
        invalid: '旧记录格式损坏，暂无法显示。原始数据未改动。',
        unavailable:
          '浏览器暂不允许读取旧记录。请检查浏览器存储设置后重新展开。',
      }
    : {
        empty:
          'No legacy chat for this account and lesson is saved in this browser.',
        invalid:
          'The legacy record format is invalid and cannot be displayed. The original data is unchanged.',
        unavailable:
          'The browser could not read the legacy record. Check browser storage settings and reopen this section.',
      };

  return (
    <details
      data-legacy-history=""
      className="mt-4 min-w-0 rounded-2xl border border-zinc-200 bg-white text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100"
      onToggle={(event) => {
        if (!event.currentTarget.open) return;
        // Read only the exact current account/course key, on explicit open.
        // Never adopt, migrate, rewrite, or delete these untagged messages.
        setHistory(
          readLegacyHistory(
            `aitalk.practice.${userId}.lesson.${lessonId}.guided`
          )
        );
        setPage(0);
      }}
    >
      <summary className="min-h-11 cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
        {title}
      </summary>
      <div
        role="region"
        aria-label={title}
        className="border-t border-zinc-200 p-4 dark:border-white/10"
      >
        <p className="text-sm leading-6">
          {chinese
            ? '仅查看本浏览器中当前账号、本课程的旧版记录。记录未关联计划；不会自动加入当前对话、发给导师或改变学习进度。'
            : 'These legacy records are from this browser, for the current account and lesson. They are not linked to a plan. Viewing them does not add them to the current conversation, send them to the tutor, or change learning progress.'}
        </p>
        {history && history.status !== 'ready' ? (
          <p className="mt-3 text-sm" role="status">
            {notices[history.status]}
          </p>
        ) : null}
        {history?.status === 'ready' ? (
          <>
            {history.skipped ? (
              <p
                className="mt-3 text-sm text-amber-800 dark:text-amber-200"
                role="status"
              >
                {chinese
                  ? '部分记录格式损坏，已跳过无法显示的条目。原始数据未改动。'
                  : 'Some entries have an invalid format and were skipped. The original data is unchanged.'}
              </p>
            ) : null}
            <ol
              className="mt-3 grid min-w-0 gap-3"
              start={page * LEGACY_HISTORY_PAGE_SIZE + 1}
            >
              {history.messages
                .slice(
                  page * LEGACY_HISTORY_PAGE_SIZE,
                  (page + 1) * LEGACY_HISTORY_PAGE_SIZE
                )
                .map((message, index) => (
                  <li
                    key={page * LEGACY_HISTORY_PAGE_SIZE + index}
                    className="min-w-0 rounded-xl bg-zinc-100 p-3 dark:bg-white/10"
                  >
                    <p className="mb-1 text-xs font-bold">
                      {roleLabels[message.role]}
                    </p>
                    <p
                      className="text-sm leading-6 whitespace-pre-wrap"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {message.content}
                    </p>
                  </li>
                ))}
            </ol>
            {history.messages.length > LEGACY_HISTORY_PAGE_SIZE ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="min-h-11 rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  {chinese ? '上一页' : 'Previous page'}
                </button>
                <span className="text-sm" role="status">
                  {chinese
                    ? `第 ${page + 1} / ${Math.ceil(history.messages.length / LEGACY_HISTORY_PAGE_SIZE)} 页`
                    : `Page ${page + 1} of ${Math.ceil(history.messages.length / LEGACY_HISTORY_PAGE_SIZE)}`}
                </span>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
                  disabled={
                    (page + 1) * LEGACY_HISTORY_PAGE_SIZE >=
                    history.messages.length
                  }
                  onClick={() => setPage(page + 1)}
                >
                  {chinese ? '下一页' : 'Next page'}
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </details>
  );
}

function LessonChecklist({
  criteriaStatus,
  zh,
}: {
  zh: boolean;
  criteriaStatus: TutorCriteriaStatus[];
}) {
  const metCount = criteriaProgress(criteriaStatus);
  const total = criteriaStatus.length;

  return (
    <section className="mt-2 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm xl:mt-0 dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm font-black text-emerald-700 dark:text-emerald-300">
          <Sparkles className="size-4" />
          {zh ? '本课目标' : 'Lesson checklist'}
        </div>
        <Badge
          variant="secondary"
          className="w-fit rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100"
        >
          {metCount}/{total} {zh ? '已完成' : 'done'}
        </Badge>
      </div>
      <div className="mt-4 grid gap-2">
        {criteriaStatus.map((item) => (
          <div
            key={item.label}
            className={cn(
              'flex items-start gap-3 rounded-2xl border px-3 py-2 text-sm leading-5',
              item.status === 'met'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-50'
                : item.status === 'missed'
                  ? 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-50'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200'
            )}
          >
            {item.status === 'met' ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-current opacity-60" />
            )}
            <span className="min-w-0 flex-1">
              <span className="font-bold">{item.label}</span>
              {item.evidence ? (
                <span className="mt-1 block text-xs opacity-75">
                  {item.evidence}
                </span>
              ) : null}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function PracticeReportCard({
  criteriaStatus,
  lessonId,
  nextLessonId,
  report,
}: {
  criteriaStatus: TutorCriteriaStatus[];
  lessonId?: number;
  nextLessonId?: number;
  report: TutorPracticeReport | null;
}) {
  const score = report?.score ?? 82;
  const metItems = criteriaStatus.filter((item) => item.status === 'met');
  const weakPoints = report?.weak_points ?? [];
  const reviewItems = report?.review_items ?? [];
  const targetChunks = report?.target_chunks_used ?? [];

  return (
    <section className="mt-2 rounded-3xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 xl:mt-0 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-50">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600 dark:text-emerald-300" />
          <div>
            <div className="text-lg font-black">AI speaking report</div>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-emerald-900/75 dark:text-emerald-50/75">
              {report?.feedback_summary ||
                'You reached the lesson target. Review it, keep talking, or continue to the next lesson.'}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-left md:text-right">
          <div className="text-3xl font-black">{score}</div>
          <div className="text-xs font-bold text-emerald-900/60 uppercase dark:text-emerald-50/60">
            overall score
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 border-t border-emerald-200 pt-4 md:grid-cols-2 dark:border-emerald-400/20">
        <ReportList
          title="Completed goals"
          items={metItems.map((item) => item.label)}
        />
        <ReportList title="Review items" items={reviewItems} />
        <ReportList title="Weak points" items={weakPoints} />
        <ReportList title="Target chunks used" items={targetChunks} />
      </div>

      {report?.improved_sentence?.improved ? (
        <div className="mt-4 border-t border-emerald-200 pt-4 text-sm leading-6 dark:border-emerald-400/20">
          {report.improved_sentence.original ? (
            <div className="text-emerald-900/70 dark:text-emerald-50/70">
              Original: {report.improved_sentence.original}
            </div>
          ) : null}
          <div className="font-bold">
            Better: {report.improved_sentence.improved}
          </div>
          {report.improved_sentence.reason ? (
            <div className="text-emerald-900/70 dark:text-emerald-50/70">
              Why: {report.improved_sentence.reason}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2 border-t border-emerald-200 pt-4 dark:border-emerald-400/20">
        {lessonId ? (
          <>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-transparent dark:text-emerald-100 dark:hover:bg-emerald-500/10"
            >
              <Link href={`/practice?lesson=${lessonId}`}>
                <RotateCcw className="size-4" />
                Review again
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-transparent dark:text-emerald-100 dark:hover:bg-emerald-500/10"
            >
              <Link href={`/practice?lesson=${lessonId}&mode=free`}>
                <MessageCircle className="size-4" />
                Free talk
              </Link>
            </Button>
          </>
        ) : null}
        {nextLessonId ? (
          <Button
            asChild
            className="h-10 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
          >
            <Link href={`/practice?lesson=${nextLessonId}`}>
              <ArrowRight className="size-4" />
              Next lesson
            </Link>
          </Button>
        ) : null}
        <Button
          asChild
          variant="ghost"
          className="h-10 rounded-xl text-emerald-800 hover:bg-emerald-100 dark:text-emerald-100 dark:hover:bg-emerald-500/10"
        >
          <Link href="/lessons">Back to lessons</Link>
        </Button>
      </div>
    </section>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <div className="text-xs font-black text-emerald-900/60 uppercase dark:text-emerald-50/60">
        {title}
      </div>
      <ul className="mt-2 grid gap-1 text-sm leading-6">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <CheckCircle2 className="mt-1 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

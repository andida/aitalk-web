'use client';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  askTutorAction,
  refreshCompletedLessonAction,
} from '@/features/aitalk/actions';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/features/aitalk/constants';
import {
  DEFAULT_AITALK_SPEECH_STYLE,
  normalizeAitalkSpeechLang,
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
} from '@/features/aitalk/lib/tts';
import { createAitalkBrowserClient } from '@/features/aitalk/supabase/browser';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  AudioLines,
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
  Square,
  Target,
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
import { completionSaveNotice } from '../lib/completion-save';
import {
  createSpeechAuthorization,
  startLiveSpeech,
  warmLiveSpeech,
} from '../lib/live-speech';
import { createLocalTurns } from '../lib/local-turn';
import {
  addSuggestedReply,
  nearLatest,
  recordingGesture,
  speechSpeed,
} from '../lib/practice-controls';
import {
  recordingFilename,
  resolveSpeechCapture,
  startWavCapture,
  startWebmRecorder,
} from '../lib/speech-capture';
import { createSpeechConnection } from '../lib/speech-connection';
import { watchSpeech } from '../lib/speech-endpoint';
import {
  lookupSpeech,
  playSpeech,
  preferCachedSpeech,
  speechCacheKey,
} from '../lib/speech-playback';
import { recordPractice } from '../lib/study-calendar';
import { readSuggestedReplies } from '../lib/suggested-replies';
import { reserveTurnChannel } from '../lib/turn-channel';
import {
  buildPendingCriteria,
  getErrorMessage,
  mergeCriteriaStatuses,
  readCriteriaStatusFromTutor,
} from '../lib/tutor-report';
import { compactHistory, readVoiceResponse } from '../lib/voice-turn';
import type { TutorResult } from '../tutor-turn';
import type {
  FreeTalkTopic,
  LessonListDetail,
  PracticeMessage,
  PracticeMode,
  TutorCriteriaStatus,
  TutorPracticeReport,
} from '../types';
import { PlaybackControls, RecordingClock } from './conversation-controls';
import { LineTools } from './line-tools';
import { MembershipButton } from './membership-card';
import PracticeLoading from './practice-loading';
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
  streamedAudio?: Response;
  tutorTurn?: boolean;
  example?: string;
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
  if (!clientReady) return <PracticeLoading />;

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
  const [sendingVoice, setSendingVoice] = useState(false);
  const [recordingStatus, setRecordingStatus] =
    useState<RecordingStatus>('idle');
  const [speechCapture, setSpeechCapture] = useState(() =>
    resolveSpeechCapture(window)
  );
  const speechSupported = typeof speechCapture !== 'string';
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
  // Keep partial replies out of stored history and lesson progress until the
  // server has validated the rest of this turn.
  const [earlyLine, setEarlyLine] = useState('');
  const earlyLineRef = useRef('');
  const visibleMessages: PracticeMessage[] = earlyLine
    ? [...messages, { role: 'assistant', content: earlyLine }]
    : messages;
  const waitingForLine = pending && !earlyLine;
  const [queuedVoice, setQueuedVoice] = useState<number | null>(null);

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
  const [autoPlay, setAutoPlay] = useTabValue<boolean>('practice:auto', true);
  const [storedSpeed, setStoredSpeed] = useTabValue<string>(
    'practice:speed',
    '1'
  );
  const prefs = useRef({ auto: autoPlay, rate: speechSpeed(storedSpeed) });
  const [playingExample, setPlayingExample] = useState<string | null>(null);
  const [speakingPhase, setSpeakingPhase] = useState<SpeakingPhase>('loading');
  const supabase = useMemo(() => createAitalkBrowserClient(), []);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const wavCaptureRef = useRef<{
    capture: ReturnType<typeof startWavCapture>;
    draftRevision: number;
    signal: AbortSignal;
  } | null>(null);
  const [autoSend, setAutoSend] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeRef = useRef(false);
  const [localTurns] = useState(createLocalTurns);
  const [authorizeSpeech] = useState(createSpeechAuthorization);
  const channelRef = useRef<ReturnType<typeof reserveTurnChannel>>(undefined);
  const liveRef = useRef<ReturnType<typeof startLiveSpeech> | null>(null);
  const tapRef = useRef<ReturnType<typeof startWavCapture> | null>(null);
  const [caption, setCaption] = useState('');
  const [speechConnection] = useState(createSpeechConnection);
  const [replyEnded, setReplyEnded] = useState(false);
  const [heardSpeech, setHeardSpeech] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const monitorRef = useRef<ReturnType<typeof watchSpeech> | null>(null);
  const captureContextRef = useRef<AudioContext | null>(null);
  const [heldClip, setHeldClip] = useState<{
    blob: Blob;
    live?: Promise<string>;
    revision: number;
    signal: AbortSignal;
  } | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Scoped to this practice session. Safari may decline IndexedDB Blob
  // writes, but repeating the last line should still work immediately.
  const lastClipRef = useRef<{ key: string; blob: Blob } | null>(null);
  const audioUnlockedRef = useRef(false);
  const sharedAudioUnlockedRef = useRef(false);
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
  const desktopTextRef = useRef<HTMLTextAreaElement>(null);
  const mobileTextRef = useRef<HTMLTextAreaElement>(null);
  function switchToText() {
    leaveHandsFree();
    flushSync(() => setPreferredInputMode('text'));
    const field = mobileTextRef.current?.offsetWidth
      ? mobileTextRef.current
      : desktopTextRef.current;
    field?.focus({ preventScroll: true });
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
  const tutorDescription = teacherDescription || learnLanguage;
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

  const followLatest = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  function jumpToLatest() {
    followLatest.current = true;
    setShowLatest(false);
    const pane = transcriptRef.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }

  // Keep the last reply in view while the keyboard resizes, but do not
  // pull a learner away from an earlier sentence they are listening to.
  useLayoutEffect(() => {
    const pane = transcriptRef.current;
    if (!pane) return;
    const follow = () => {
      if (followLatest.current) pane.scrollTop = pane.scrollHeight;
    };
    follow();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(follow);
    observer?.observe(pane);
    return () => {
      observer?.disconnect();
    };
  }, [autoStarting, error, visibleMessages.length, mobileInputMode, pending]);

  function updateText(value: string) {
    draftRef.current = value;
    draftRevisionRef.current += 1;
    setText(value);
  }

  function closeCaptureContext() {
    const context = captureContextRef.current;
    captureContextRef.current = null;
    if (context && context.state !== 'closed')
      void context.close().catch(() => undefined);
  }

  function closeTurnChannel() {
    channelRef.current?.close();
    channelRef.current = undefined;
  }

  function leaveHandsFree() {
    localTurns.close();
    closeTurnChannel();
    setHeldClip(null);
    if (!recordingStreamRef.current) closeCaptureContext();
    handsFreeRef.current = false;
    setHandsFree(false);
    setReplyEnded(false);
  }

  function prepareHandsFree() {
    const signal = sessionAbortRef.current?.signal;
    if (signal && !handsFreeRef.current && !document.hidden)
      warmLiveSpeech(authorizeSpeech, signal);
  }

  function toggleHandsFree() {
    if (handsFreeRef.current) {
      leaveHandsFree();
      if (recordingStreamRef.current || recordingStartRef.current)
        cancelRecording();
      if (queuedVoice !== null) {
        setQueuedVoice(null);
        switchToText();
      }
      stopPlayback();
      return;
    }
    if (document.hidden || draftRef.current.trim() || pending) return;
    prepareHandsFree();
    handsFreeRef.current = true;
    setHandsFree(true);
    void startListening();
  }

  async function startListening() {
    const signal = sessionAbortRef.current?.signal;
    if (
      !signal ||
      signal.aborted ||
      document.hidden ||
      recordingStartRef.current ||
      recordingStreamRef.current
    )
      return;
    setVoiceNotice('');
    setHeardSpeech(false);
    setCaption('');
    setReplyEnded(false);
    const automatic = autoSend || handsFreeRef.current;
    const capture = resolveSpeechCapture(window);
    if (typeof capture === 'string') {
      leaveHandsFree();
      setSpeechCapture(capture);
      return;
    }

    const request = new AbortController();
    recordingStartRef.current = request;
    setRecordingStatus('requesting');
    reviewRecordingRef.current = false;
    stopPlayback(true);
    const draftRevision = draftRevisionRef.current;
    primeSharedAudio();
    setError('');
    setErrorRecovery(null);
    const { mimeType } = capture;
    const captureAsWav = capture.format === 'wav';
    let captureContext: AudioContext | null = null;
    try {
      if (captureAsWav || automatic) {
        captureContext = createCaptureContext();
        if (!captureContext) {
          leaveHandsFree();
          setAutoSend(false);
          setRecordingStatus('idle');
          if (captureAsWav) setSpeechCapture('no-recorder');
          else
            setVoiceNotice(
              zh
                ? '此浏览器请使用手动录音'
                : 'Use manual recording in this browser.'
            );
          return;
        }
      }
      // On iOS the WAV capture context is already resumed in the gesture.
      // Avoid spinning up a second AudioContext on the first recording.
      const permission = navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (!captureContext) unlockAudioPlayback();
      const stream = await permission;
      if (signal.aborted || request.signal.aborted || document.hidden) {
        if (!signal.aborted && !request.signal.aborted) cancelRecording();
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      recordingStreamRef.current = stream;
      if (handsFreeRef.current) speechConnection.warm(signal);
      const recorder = captureAsWav
        ? null
        : startWebmRecorder(stream, mimeType);
      mediaRecorderRef.current = recorder;
      if (!recorder && !captureContext) captureContext = createCaptureContext();
      if (captureContext && captureContext.state !== 'running')
        void captureContext.resume().catch(() => undefined);
      const local =
        handsFreeRef.current && captureContext && captureContext.sampleRate >= 16000
          ? localTurns.begin(normalizeAitalkSpeechLang(speechLocale))
          : undefined;
      if (automatic && captureContext) {
        if (
          handsFreeRef.current &&
          captureContext.sampleRate >= 16000 &&
          typeof WebSocket !== 'undefined'
        ) {
          const live = startLiveSpeech(
            normalizeAitalkSpeechLang(speechLocale),
            authorizeSpeech,
            signal,
            (text) => {
              if (recordingStreamRef.current === stream) setCaption(text);
            }
          );
          liveRef.current = live;
          if (
            !pending &&
            mobileInputMode === 'voice' &&
            !desktopTextRef.current?.offsetWidth
          ) {
            channelRef.current = reserveTurnChannel(
              channelRef.current,
              JSON.stringify(replyContext(messages.slice(-99), true)),
              signal
            );
          } else closeTurnChannel();
        }
        // Use the same 16 kHz tap for Azure and the local worker. With WAV,
        // startWavCapture below already provides these samples.
        const live = liveRef.current;
        if (recorder && (live || local)) {
          try {
            tapRef.current = startWavCapture(
              stream,
              captureContext,
              (samples) => {
                live?.write(samples);
                local?.write(samples);
              },
              false
            );
          } catch {
            live?.cancel();
            liveRef.current = null;
            localTurns.stop();
          }
        }
        audioUnlockedRef.current = true;
        monitorRef.current = watchSpeech(
          stream,
          captureContext,
          (reason) => {
            if (signal.aborted || recordingStreamRef.current !== stream) return;
            // Never submit while a long press is waiting for review or discard.
            if (reason === 'send' && pressRef.current) return;
            if (reason === 'send' && !document.hidden) {
              stopListening(true);
              return;
            }
            if (
              reason === 'timeout' &&
              !pressRef.current &&
              !document.hidden &&
              monitorRef.current?.heard()
            ) {
              // Preserve a long answer as an editable draft. Never auto-submit
              // continuous noise or a sentence cut off by the time limit.
              leaveHandsFree();
              reviewRecordingRef.current = true;
              stopListening();
              return;
            }
            cancelRecording();
            setVoiceNotice(
              reason === 'silent'
                ? zh
                  ? '未听到说话，已关闭麦克风'
                  : 'No speech heard. Mic off.'
                : reason === 'timeout'
                  ? zh
                    ? '录音超时，已取消'
                    : 'Recording timed out and was discarded.'
                  : zh
                    ? '录音中断，请重新开始'
                    : 'Recording interrupted. Tap to restart.'
            );
          },
          () => {
            liveRef.current?.heard();
            setHeardSpeech(true);
          },
          handsFreeRef.current,
          local && { current: local.current, beginner: learnerLevel <= 2 }
        );
      }
      if (!recorder) {
        if (!captureContext) throw new Error('No audio context');
        audioUnlockedRef.current = true;
        const live = liveRef.current;
        wavCaptureRef.current = {
          capture: startWavCapture(stream, captureContext, (samples) => {
            live?.write(samples);
            local?.write(samples);
          }),
          draftRevision,
          signal,
        };
        setRecordingStatus('recording');
        return;
      }
      recordingChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (!signal.aborted && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };
      recorder.onerror = () => {
        if (signal.aborted) return;
        leaveHandsFree();
        setError(
          zh
            ? '录音失败，可切换到键盘输入。'
            : 'Recording failed. You can keep typing instead.'
        );
        setErrorRecovery(null);
        setRecordingStatus('idle');
        stopRecordingStream();
      };
      recorder.onstop = () => {
        if (signal.aborted) return;
        if (monitorRef.current || document.hidden) {
          cancelRecording();
          return;
        }
        const audioBlob = new Blob(recordingChunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        const live = finishLiveSpeech();
        stopRecordingStream();
        finishClip(audioBlob, signal, draftRevision, live);
      };

      setRecordingStatus('recording');
    } catch (error) {
      if (signal.aborted || request.signal.aborted) return;
      leaveHandsFree();
      setError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? zh
            ? '请在浏览器设置中允许使用麦克风，也可以改用文字。'
            : 'Allow microphone access in your browser settings or switch to typing.'
          : zh
            ? '麦克风暂时不可用，可改用文字。'
            : 'Microphone unavailable. You can keep typing.'
      );
      setErrorRecovery(null);
      setRecordingStatus('idle');
      stopRecordingStream();
    } finally {
      if (recordingStartRef.current === request)
        recordingStartRef.current = null;
    }
  }

  function cancelRecording() {
    leaveHandsFree();
    pressRef.current = null;
    setCancelOnRelease(false);
    setPressing(false);
    stopRecordingStream();
    setRecordingStatus('idle');
  }

  function stopMonitoring() {
    localTurns.stop();
    monitorRef.current?.dispose();
    monitorRef.current = null;
  }

  function stopListening(trimQuiet = false) {
    if (
      recordingStartRef.current ||
      (monitorRef.current &&
        !monitorRef.current.heard() &&
        !reviewRecordingRef.current)
    ) {
      cancelRecording();
      return;
    }
    stopMonitoring();
    const wavCapture = wavCaptureRef.current;
    if (wavCapture) {
      wavCaptureRef.current = null;
      setRecordingStatus('transcribing');
      const audioBlob = wavCapture.capture.stop(trimQuiet);
      const live = finishLiveSpeech();
      stopRecordingStream();
      if (audioBlob.size <= 44) {
        setError(
          zh
            ? '没有录到声音，请再试一次。'
            : 'Recording is empty. Please try again.'
        );
        setErrorRecovery(null);
        setRecordingStatus('idle');
        return;
      }
      finishClip(audioBlob, wavCapture.signal, wavCapture.draftRevision, live);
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

  function finishLiveSpeech() {
    if (!handsFreeRef.current || reviewRecordingRef.current) return;
    const live = liveRef.current;
    liveRef.current = null;
    return live?.finish();
  }

  function stopRecordingStream() {
    liveRef.current?.cancel();
    liveRef.current = null;
    tapRef.current?.cancel();
    tapRef.current = null;
    stopMonitoring();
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
    if (!handsFreeRef.current) closeCaptureContext();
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
    const gesture = recordingGesture(
      event.timeStamp - press.started,
      press.y - event.clientY,
      interrupted
    );
    // A short tap leaves the recorder running until the second tap.
    if (gesture === 'continue') return;
    leaveHandsFree();
    if (gesture === 'discard' || recordingStartRef.current) {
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
    // A new context created by the playback-ended timer may stay suspended
    // on Safari. Retain only the gesture-resumed context, never a live track.
    const previous = captureContextRef.current;
    const context =
      previous && previous.state !== 'closed'
        ? previous
        : new AudioContextConstructor();
    captureContextRef.current = context;
    if (context.state !== 'running')
      void context.resume().catch(() => undefined);
    return context;
  }

  function resolveSttLanguage() {
    const lang = normalizeAitalkSpeechLang(speechLocale);
    return lang.split('-')[0]?.toLowerCase() || '';
  }

  // A short tutor reply can finish playing while grading is in flight.
  // Listen immediately, but keep the next clip local until the previous
  // turn commits. Use the latest history when starting the combined call.
  function finishClip(
    blob: Blob,
    signal: AbortSignal,
    revision: number,
    live?: Promise<string>
  ) {
    if (pending && handsFreeRef.current && !reviewRecordingRef.current) {
      setRecordingStatus('idle');
      setHeldClip({ blob, signal, revision, live });
      return;
    }
    void transcribeAudio(blob, signal, revision, live);
  }

  async function transcribeAudio(
    audioBlob: Blob,
    signal: AbortSignal,
    draftRevision: number,
    live?: Promise<string>
  ) {
    if (signal.aborted) return;
    if (audioBlob.size === 0) {
      setError(
        zh
          ? '没有录到声音，请再试一次。'
          : 'Recording is empty. Please try again.'
      );
      setErrorRecovery(null);
      setRecordingStatus('idle');
      return;
    }

    setRecordingStatus('transcribing');
    setError('');
    setErrorRecovery(null);
    try {
      const confirmed = live ? await live : '';
      if (
        signal.aborted ||
        (live && (document.hidden || !handsFreeRef.current))
      )
        return;
      // Recheck edits and cancellation after waiting for the last phrase.
      // Keep the transcript editable for previews and concurrent draft edits.
      const combined =
        !pending &&
        !reviewRecordingRef.current &&
        draftRevision === draftRevisionRef.current &&
        !draftRef.current.trim() &&
        !desktopTextRef.current?.offsetWidth &&
        mobileInputMode === 'voice' &&
        typeof ReadableStream !== 'undefined';
      setSendingVoice(combined);
      if (!confirmed || !combined) closeTurnChannel();
      const result = confirmed
        ? {
            text: confirmed,
            reply: combined
              ? sendTypedTurn(
                  confirmed,
                  [...messages, { role: 'user', content: confirmed }],
                  signal,
                  true
                )
              : undefined,
          }
        : await fetchSpeechTranscript(audioBlob, signal, combined);
      if (signal.aborted) {
        void result.reply?.catch(() => undefined);
        return;
      }
      const transcriptText = result.text.trim();
      if (!transcriptText) {
        setError(
          zh
            ? '没有听清，请再说一次或改用文字。'
            : 'No speech was detected. Please try again or type instead.'
        );
        setErrorRecovery(null);
        return;
      }
      if (result.reply) {
        const nextMessages: PracticeMessage[] = [
          ...messages,
          { role: 'user', content: transcriptText },
        ];
        jumpToLatest();
        setMessages(nextMessages);
        updateText('');
        setRecordingStatus('idle');
        void runTutorTurn(transcriptText, nextMessages, result.reply);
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
      const edited = draftRevisionRef.current !== draftRevision;
      if (
        edited ||
        !latestSubmit.current(nextText, { ignoreRecordingStatus: true })
      ) {
        updateText(nextText);
        if (
          !edited &&
          pending &&
          mobileInputMode === 'voice' &&
          !document.hidden
        ) {
          setQueuedVoice(draftRevisionRef.current);
        } else setPreferredInputMode('text');
      }
    } catch (error) {
      if (signal.aborted) return;
      setError(
        zh
          ? '语音转写失败，请重试或改用文字。'
          : getErrorMessage(error) || 'Speech transcription failed.'
      );
      setErrorRecovery(null);
    } finally {
      if (!signal.aborted) {
        setSendingVoice(false);
        setRecordingStatus('idle');
      }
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
    // Safari can leave the silent clip's play promise pending indefinitely.
    // Prime from a gesture, but never wait for it or replace a real reply.
    if (
      sharedAudioUnlockedRef.current ||
      (audio.src && audio.src !== SILENT_WAV_URL)
    )
      return;
    if (audio.src !== SILENT_WAV_URL) audio.src = SILENT_WAV_URL;
    void audio
      .play()
      .then(() => {
        if (audio.src === SILENT_WAV_URL) audio.pause();
        sharedAudioUnlockedRef.current = true;
      })
      .catch(() => undefined);
  }

  const prime = useEffectEvent(primeSharedAudio);
  useEffect(() => {
    window.addEventListener('click', prime, true);
    return () => {
      window.removeEventListener('click', prime, true);
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.remove();
      audioRef.current = null;
    };
  }, []);

  function stopPlayback(keepConversation = false) {
    if (!keepConversation && handsFreeRef.current) {
      if (recordingStreamRef.current || recordingStartRef.current)
        cancelRecording();
      else leaveHandsFree();
    }
    stopCurrentSpeech();
    setSpeakingMessageIndex(null);
    setPlayingExample(null);
  }
  function changeSpeed(value: string) {
    const rate = speechSpeed(value);
    prefs.current.rate = rate;
    setStoredSpeed(rate);
    if (audioRef.current) audioRef.current.playbackRate = Number(rate);
  }
  function toggleAutoPlay() {
    const auto = !prefs.current.auto;
    prefs.current.auto = auto;
    setAutoPlay(auto);
    if (!auto) stopPlayback();
  }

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

  function playbackVoice(lang: string, override?: string) {
    const selectedVoiceName = resolveAitalkVoiceName(
      lang,
      override === 'en-GB'
        ? 'en-GB-SoniaNeural'
        : override === 'en-US'
          ? undefined
          : voiceName
    );
    const selectedStyle = resolveAitalkSpeechStyle(
      selectedVoiceName,
      speechStyle || DEFAULT_AITALK_SPEECH_STYLE
    );
    return { lang, name: selectedVoiceName, style: selectedStyle };
  }

  async function speak(
    value: string,
    messageIndex: number,
    options: SpeakOptions = {}
  ) {
    const sessionSignal = sessionAbortRef.current?.signal;
    if (!sessionSignal || sessionSignal.aborted || document.hidden) return;
    const lang = normalizeAitalkSpeechLang(options.lang || speechLocale);
    const nextText = prepareAitalkSpeechText(value, lang);
    if (!nextText) {
      if (options.tutorTurn) leaveHandsFree();
      return;
    }
    if (recordingStartRef.current || recordingStreamRef.current) return;

    if (!options.tutorTurn && handsFreeRef.current) leaveHandsFree();
    if (!options.suppressError && !errorRecovery) setError('');
    // Own the run before the first await, including hashing and cache reads.
    stopCurrentSpeech();
    if (!options.suppressError) primeSharedAudio();
    const controller = new AbortController();
    speechAbortRef.current = controller;
    const { signal } = controller;
    const abortSpeech = () => controller.abort();
    sessionSignal.addEventListener('abort', abortSpeech, { once: true });
    const { name: selectedVoiceName, style: selectedStyle } = playbackVoice(
      lang,
      options.lang
    );
    const input: SpeechInput = {
      text: nextText,
      lang,
      name: selectedVoiceName,
      rate: 'default',
      style: selectedStyle,
    };
    setPlayingExample(options.example ?? null);
    setSpeakingPhase('loading');
    setSpeakingMessageIndex(messageIndex);

    try {
      const clipKey = JSON.stringify({
        text: nextText,
        lang,
        name: selectedVoiceName,
        style: selectedStyle,
        rate: input.rate,
      });
      const cacheKey = speechCacheKey(clipKey);
      signal.throwIfAborted();
      const cached =
        lastClipRef.current?.key === clipKey
          ? Promise.resolve(lastClipRef.current.blob)
          : lookupSpeech(cacheKey, getCachedAudio);
      const inputAudio = options.streamedAudio
        ? await preferCachedSpeech(options.streamedAudio, cached)
        : ((await cached) ?? (await fetchSpeechAudio(input, signal)));
      signal.throwIfAborted();
      await playSpeech(inputAudio, {
        audio: ensureSharedAudio(),
        signal,
        rate: () => Number(prefs.current.rate),
        onPlaying: () => {
          sharedAudioUnlockedRef.current = true;
          setSpeakingPhase('playing');
          // A short first answer can finish before a cold token request.
          // Overlap that request with the opening line on mobile, without
          // loading the SDK, starting a recognizer or opening the mic.
          if (
            messageIndex === 0 &&
            !options.example &&
            mobileInputMode === 'voice' &&
            speechSupported &&
            typeof WebSocket !== 'undefined' &&
            window.matchMedia('(max-width: 767px)').matches
          ) {
            void authorizeSpeech(sessionSignal).catch(() => undefined);
          }
        },
        cache: (blob) => {
          if (blob.size <= 1024 * 1024)
            lastClipRef.current = { key: clipKey, blob };
          void cacheKey
            .then((key) => {
              if (key) return setCachedAudio(key, blob);
            })
            .catch(() => undefined);
        },
      });
      if (!signal.aborted && options.tutorTurn && handsFreeRef.current)
        setReplyEnded(true);
    } catch (failure: unknown) {
      if (signal.aborted) return;
      sharedAudioUnlockedRef.current = false;
      if (handsFreeRef.current) {
        leaveHandsFree();
        setVoiceNotice(
          zh
            ? '播放中断，连续对话已结束'
            : 'Playback stopped. Hands-free ended.'
        );
      }
      console.warn('aitalk_speech_playback_failed', failure);
      const message = getErrorMessage(failure) || 'Text-to-speech failed.';
      if (!options.suppressError && !errorRecovery) {
        setError(zh ? '暂时无法播放，请重试。' : message);
        setErrorRecovery(null);
      }
    } finally {
      sessionSignal.removeEventListener('abort', abortSpeech);
      if (!signal.aborted && speechAbortRef.current === controller) {
        speechAbortRef.current = null;
        setPlayingExample(null);
        setSpeakingMessageIndex(null);
        setSpeakingPhase('loading');
      }
    }
  }

  async function fetchSpeechAudio(input: SpeechInput, signal: AbortSignal) {
    // HD voices always use our same-origin endpoint. Avoid waiting for the
    // browser's session lock before it can start synthesis.
    const token = input.name.includes('DragonHD')
      ? undefined
      : (await supabase.auth.getSession()).data.session?.access_token;
    signal.throwIfAborted();
    if (token) {
      try {
        const directResponse = await fetch(
          `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/text-speech`,
          {
            method: 'POST',
            signal,
            headers: {
              Accept: 'audio/mpeg, application/octet-stream',
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ...input,
            }),
          }
        );

        if (directResponse.ok) {
          return directResponse;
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

    return response;
  }

  function turnContext(history: PracticeMessage[]) {
    return {
      chatTopic: tutorTopic,
      conversationMode: activePracticeMode,
      learnLanguage,
      lessonId: activeTopic ? undefined : lesson?.id,
      nativeLanguage,
      planId: activePracticeMode === 'guided' ? planId : undefined,
      teacherName,
      topicContext: activeTopic?.context,
      topicKey: activeTopic?.key,
      topicTitle: activeTopic?.title,
      locale,
      messages: compactHistory(history),
    };
  }

  async function fetchSpeechTranscript(
    audioBlob: Blob,
    signal: AbortSignal,
    combined: boolean
  ) {
    const body = new FormData();
    body.set('file', audioBlob, recordingFilename(audioBlob.type));
    body.set('language', resolveSttLanguage());
    const continuous = combined && handsFreeRef.current;
    if (combined) {
      body.set('turn', JSON.stringify(turnContext(messages.slice(-99))));
      if (continuous) {
        body.set(
          'playback',
          JSON.stringify(playbackVoice(normalizeAitalkSpeechLang(speechLocale)))
        );
      }
    }
    speechConnection.upload();
    const response = await fetch('/api/aitalk/speech-to-text', {
      method: 'POST',
      signal,
      headers: combined ? { 'X-Aitalk-Turn': '2' } : undefined,
      body,
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'Speech transcription failed.');
    }

    return readVoiceResponse(response, (line, audio) =>
      showTutorLine(line, messages.length + 1, signal, audio, continuous)
    );
  }

  function showTutorLine(
    line: string,
    index: number,
    signal: AbortSignal,
    audio?: Response,
    continuous = false
  ) {
    if (signal.aborted || earlyLineRef.current || !line.trim()) return;
    const content = toAssistantMessage(line).content;
    earlyLineRef.current = content;
    setEarlyLine(content);
    if (
      (continuous
        ? handsFreeRef.current
        : prefs.current.auto || handsFreeRef.current) &&
      !speechAbortRef.current
    )
      void speak(content, index, {
        suppressError: true,
        tutorTurn: true,
        streamedAudio: audio,
      });
    else if (audio) void audio.body?.cancel().catch(() => undefined);
  }

  function replyContext(history: PracticeMessage[], continuous: boolean) {
    return {
      ...turnContext(history),
      playback: continuous
        ? playbackVoice(normalizeAitalkSpeechLang(speechLocale))
        : undefined,
    };
  }

  async function sendTypedTurn(
    nextText: string,
    history: PracticeMessage[],
    signal: AbortSignal,
    continuous = false
  ) {
    const context = replyContext(history.slice(-100, -1), continuous);
    const channel = continuous ? channelRef.current : undefined;
    if (continuous) channelRef.current = undefined;
    // Fall back only if no transcript was handed off to this socket.
    const response =
      (await channel?.send(JSON.stringify(context), nextText)) ??
      (await fetch('/api/aitalk/tutor-turn', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', 'X-Aitalk-Turn': '2' },
        body: JSON.stringify({ ...context, text: nextText }),
      }));
    if (!response.ok) throw new Error('Unable to send reply');
    const result = await readVoiceResponse(response, (line, audio) =>
      showTutorLine(line, history.length, signal, audio, continuous)
    );
    if (!result.reply) throw new Error('Missing tutor response');
    return result.reply;
  }

  async function runTutorTurn(
    nextText: string,
    nextMessages: PracticeMessage[],
    streamedReply?: Promise<TutorResult>
  ) {
    const signal = sessionAbortRef.current?.signal;
    if (!signal || signal.aborted) return;
    let replyAdded = false;
    setPending(true);
    setError('');
    setErrorRecovery(null);
    setFailedTutorTurn(null);

    try {
      const useStream =
        typeof ReadableStream !== 'undefined' && nextText.length <= 4000;
      const result = await (streamedReply ??
        (useStream
          ? sendTypedTurn(nextText, nextMessages, signal)
          : askTutorAction({ ...turnContext(nextMessages), text: nextText })));
      if (signal.aborted) return;

      if ('error' in result && result.error) {
        if (earlyLineRef.current && result.code !== 'quota')
          throw new Error('Interrupted feedback');
        setError(result.error);
        if ('code' in result && result.code === 'quota') {
          if (earlyLineRef.current) stopPlayback();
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
        // The tutor already replied. Replaying this turn would duplicate the
        // message and consume another credit. Only the server retries the save.
        setError(completionSaveNotice(zh));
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
        if (
          handsFreeRef.current &&
          (recordingStreamRef.current || recordingStartRef.current)
        )
          cancelRecording();
        else leaveHandsFree();
        setCriteriaStatus(result.completion.criteria_status);
        setPracticeReport(result.completion);
        setLessonCompletedInSession(true);
        if ((streamedReply || useStream) && lesson?.id)
          void refreshCompletedLessonAction(lesson.id, locale).catch(
            () => undefined
          );
      }

      // An early line owns autoplay even if the learner stopped it already.
      if (
        !earlyLineRef.current &&
        (prefs.current.auto || handsFreeRef.current) &&
        !speechAbortRef.current
      )
        void speak(assistantMessage.content, assistantIndex, {
          tutorTurn: true,
          suppressError: true,
        });
    } catch {
      if (signal.aborted) return;
      if (!replyAdded && earlyLineRef.current) {
        const line = earlyLineRef.current;
        setMessages((current) => [
          ...current,
          { role: 'assistant', content: line },
        ]);
        setError(
          zh
            ? '已保留导师回复，练习反馈未能加载。'
            : 'Reply saved. Feedback was interrupted.'
        );
        setErrorRecovery(null);
      } else if (!replyAdded) {
        setError(
          zh
            ? '回复中断，已保留你的回答。'
            : 'Reply interrupted. Your answer is still here.'
        );
        setErrorRecovery('tutor-turn');
        setFailedTutorTurn({
          nextText,
          transcriptMessages: nextMessages,
        });
      } else {
        setError(completionSaveNotice(zh));
        setErrorRecovery(null);
        setFailedTutorTurn(null);
      }
    } finally {
      if (!signal.aborted) {
        earlyLineRef.current = '';
        setEarlyLine('');
        setPending(false);
      }
    }
  }

  useEffect(() => {
    // A new controller for every setup prevents Strict Mode replay from
    // reviving work belonging to the previous setup.
    const controller = new AbortController();
    sessionAbortRef.current = controller;
    const discardHiddenRecording = (event: Event) => {
      if (event.type !== 'pagehide' && !document.hidden) return;
      if (handsFreeRef.current) stopPlayback();
      if (
        !recordingStreamRef.current &&
        !recordingStartRef.current &&
        !pressRef.current
      )
        return;
      pressRef.current = null;
      setPressing(false);
      setCancelOnRelease(false);
      stopRecordingStream();
      setRecordingStatus('idle');
    };
    document.addEventListener('visibilitychange', discardHiddenRecording);
    window.addEventListener('pagehide', discardHiddenRecording);
    return () => {
      window.removeEventListener('pagehide', discardHiddenRecording);
      document.removeEventListener('visibilitychange', discardHiddenRecording);
      controller.abort();
      localTurns.close();
      stopRecordingStream();
      closeCaptureContext();
      stopCurrentSpeech();
    };
  }, []);

  const speakOpeningReply = useEffectEvent((reply: string) => {
    if (prefs.current.auto) void speak(reply, 0, { suppressError: true });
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
    stopPlayback(true);
    followLatest.current = true;
    setShowLatest(false);
    const nextMessages: PracticeMessage[] = [
      ...messages,
      { role: 'user', content: nextText },
    ];
    setMessages(nextMessages);
    updateText('');
    void runTutorTurn(nextText, nextMessages);
    return true;
  }

  const sendHeldClip = useEffectEvent(() => {
    if (!heldClip || pending) return;
    setHeldClip(null);
    if (
      heldClip.signal.aborted ||
      !handsFreeRef.current ||
      document.hidden ||
      error ||
      draftRevisionRef.current !== heldClip.revision ||
      mobileInputMode !== 'voice'
    )
      return;
    void transcribeAudio(
      heldClip.blob,
      heldClip.signal,
      heldClip.revision,
      heldClip.live
    );
  });
  useEffect(() => {
    if (!heldClip || pending) return;
    const frame = requestAnimationFrame(sendHeldClip);
    return () => cancelAnimationFrame(frame);
  }, [heldClip, pending]);

  // Start the next handshake once playback and grading have both started
  // using the committed history. Never open the microphone from this effect.
  const prepareNextTurn = useEffectEvent(() => {
    const signal = sessionAbortRef.current?.signal;
    if (
      !signal ||
      signal.aborted ||
      !handsFreeRef.current ||
      document.hidden ||
      !speechAbortRef.current ||
      draftRef.current.trim() ||
      desktopTextRef.current?.offsetWidth ||
      recordingStreamRef.current ||
      recordingStartRef.current
    )
      return;
    channelRef.current = reserveTurnChannel(
      channelRef.current,
      JSON.stringify(replyContext(messages.slice(-99), true)),
      signal
    );
  });
  useEffect(() => {
    if (
      !handsFree ||
      pending ||
      error ||
      speakingPhase !== 'playing' ||
      mobileInputMode !== 'voice' ||
      recordingStatus !== 'idle' ||
      heldClip ||
      queuedVoice !== null ||
      messages.at(-1)?.role !== 'assistant'
    )
      return;
    // Give the first speech packets priority on a congested connection.
    const timer = window.setTimeout(prepareNextTurn, 400);
    return () => window.clearTimeout(timer);
  }, [
    handsFree,
    pending,
    error,
    speakingPhase,
    mobileInputMode,
    recordingStatus,
    heldClip,
    queuedVoice,
    messages,
  ]);

  // Only an actual tutor playback ending can open the next microphone.
  // Grading gates submission, not microphone startup.
  const resumeConversation = useEffectEvent(() => {
    if (
      !handsFreeRef.current ||
      document.hidden ||
      speechAbortRef.current ||
      draftRef.current.trim() ||
      recordingStartRef.current ||
      recordingStreamRef.current
    )
      return;
    void startListening();
  });
  const endConversation = useEffectEvent(() => {
    if (recordingStreamRef.current || recordingStartRef.current)
      cancelRecording();
    else leaveHandsFree();
  });
  useEffect(() => {
    if (!handsFree) return;
    if (
      error ||
      mobileInputMode !== 'voice' ||
      (text.trim() && queuedVoice === null)
    ) {
      endConversation();
      return;
    }
    if (
      !replyEnded ||
      heldClip ||
      recordingStatus !== 'idle' ||
      queuedVoice !== null
    )
      return;
    const timer = window.setTimeout(resumeConversation, 100);
    return () => window.clearTimeout(timer);
  }, [
    handsFree,
    replyEnded,
    heldClip,
    error,
    mobileInputMode,
    text,
    queuedVoice,
    recordingStatus,
  ]);

  // Never reopen the mic unexpectedly after a stalled request or a long
  // system interruption. A slow reply can still finish and be read normally.
  useEffect(() => {
    if (!handsFree || recordingStatus === 'recording') return;
    const timeout = window.setTimeout(() => {
      endConversation();
      setVoiceNotice(
        zh ? '等待超时，连续对话已结束' : 'Hands-free ended after a long wait.'
      );
    }, 45000);
    return () => window.clearTimeout(timeout);
  }, [handsFree, recordingStatus]);

  // A learner may start speaking over the tutor while feedback is pending.
  // Submit against the latest committed history, or leave an editable draft.
  const latestSubmit = useRef(submitText);
  useLayoutEffect(() => {
    latestSubmit.current = submitText;
  });

  useEffect(() => {
    if (queuedVoice === null) return;
    const releaseToDraft = () => {
      setQueuedVoice(null);
      setPreferredInputMode('text');
    };
    if (document.hidden || error || queuedVoice !== draftRevisionRef.current) {
      releaseToDraft();
      return;
    }
    if (!pending) {
      // Submit after the prior reply has committed. A cancelled render, manual
      // edit or visibility change before that frame must not send the draft.
      const frame = requestAnimationFrame(() => {
        if (
          document.hidden ||
          queuedVoice !== draftRevisionRef.current ||
          !latestSubmit.current(draftRef.current)
        ) {
          releaseToDraft();
        } else setQueuedVoice(null);
      });
      return () => cancelAnimationFrame(frame);
    }
    // Never send a delayed answer after the learner has left the page.
    document.addEventListener('visibilitychange', releaseToDraft);
    return () =>
      document.removeEventListener('visibilitychange', releaseToDraft);
  }, [queuedVoice, pending, error, text, setPreferredInputMode]);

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
  const recordingBusy =
    recordingStatus !== 'idle' || queuedVoice !== null || heldClip !== null;
  const canSubmit =
    !pending && !autoStarting && !recordingBusy && Boolean(text.trim());
  const micDisabled =
    !speechSupported ||
    autoStarting ||
    waitingForLine ||
    heldClip !== null ||
    queuedVoice !== null ||
    recordingStatus === 'transcribing';
  const recording = recordingStatus === 'recording';
  const requesting = recordingStatus === 'requesting';
  const automatic = autoSend || handsFree;
  const voiceModes = speechSupported && mobileInputMode === 'voice' && (
    <div className="mx-auto mb-1 max-w-lg">
      {voiceNotice && (
        <p
          role="status"
          className="mb-1 text-center text-sm text-zinc-600 dark:text-zinc-300"
        >
          {voiceNotice}
        </p>
      )}
      {handsFree ? (
        <div className="flex min-h-11 items-center justify-between gap-1 rounded-2xl bg-emerald-50 pl-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <AudioLines className="size-4 shrink-0" />
            {zh ? '停顿发送，回复后开麦' : 'Auto-send · Auto mic'}
          </span>
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-xl px-3 font-semibold"
            onClick={toggleHandsFree}
          >
            {zh ? '结束连续对话' : 'End hands-free'}
          </button>
        </div>
      ) : (
        <div className="flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-zinc-50 text-sm font-semibold text-zinc-700 dark:bg-white/5 dark:text-zinc-200">
          <button
            type="button"
            role="switch"
            aria-checked={autoSend}
            disabled={recordingBusy || pressing}
            onClick={() => setAutoSend(!autoSend)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl disabled:opacity-60"
          >
            <span
              aria-hidden
              className={cn(
                'inline-flex h-5 w-8 shrink-0 rounded-full p-0.5',
                autoSend ? 'bg-emerald-700' : 'bg-zinc-400'
              )}
            >
              <span
                className={cn(
                  'size-4 rounded-full bg-white shadow-sm motion-safe:transition-transform',
                  autoSend && 'translate-x-3'
                )}
              />
            </span>
            {zh ? '停顿自动发送' : 'Auto-send'}
          </button>
          <span className="h-4 w-px bg-zinc-200 dark:bg-white/15" />
          <button
            type="button"
            onPointerDown={prepareHandsFree}
            onClick={toggleHandsFree}
            disabled={
              micDisabled ||
              recordingBusy ||
              pressing ||
              Boolean(text.trim()) ||
              pending ||
              errorRecovery === 'quota'
            }
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-emerald-800 disabled:opacity-50 dark:text-emerald-300"
          >
            <AudioLines className="size-4" />
            {zh ? '开启连续对话' : 'Start hands-free'}
          </button>
        </div>
      )}
    </div>
  );
  const voiceStatus =
    heldClip || queuedVoice !== null
      ? zh
        ? '等待发送'
        : 'Queued'
      : waitingForLine
        ? zh
          ? '等待回复'
          : 'Waiting for reply'
        : autoStarting
          ? zh
            ? '准备中'
            : 'Starting'
          : requesting
            ? zh
              ? '正在开麦'
              : 'Starting mic'
            : recording
              ? cancelOnRelease
                ? zh
                  ? '松手取消'
                  : 'Release to cancel'
                : pressing
                  ? zh
                    ? '松手预览'
                    : 'Release to edit'
                  : automatic && !heardSpeech
                    ? zh
                      ? '请说话'
                      : 'Listening'
                    : automatic
                      ? zh
                        ? '停顿后发送'
                        : 'Pause to send'
                      : zh
                        ? '再点发送'
                        : 'Tap to send'
              : recordingBusy
                ? zh
                  ? '转写中'
                  : 'Transcribing'
                : handsFree
                  ? replyEnded
                    ? zh
                      ? '准备开麦'
                      : 'Mic starting'
                    : speakingPhase === 'loading'
                      ? zh
                        ? '准备播放'
                        : 'Loading voice'
                      : zh
                        ? '导师说话中'
                        : 'Tutor speaking'
                  : text.trim()
                    ? zh
                      ? '继续说话'
                      : 'Dictate more'
                    : zh
                      ? '点按说话'
                      : 'Tap to talk';
  const voiceHint =
    recording && pressing
      ? zh
        ? '上滑取消'
        : 'Slide to cancel'
      : requesting
        ? zh
          ? '请允许麦克风'
          : 'Allow access'
        : heldClip
          ? zh
            ? '结束可取消'
            : 'End to cancel'
          : recordingBusy || waitingForLine || autoStarting
            ? ''
            : handsFree
              ? zh
                ? '点按打断'
                : 'Tap to interrupt'
              : zh
                ? '长按可预览'
                : 'Hold to review';
  const recordingCancel = (
    <button
      type="button"
      onClick={cancelRecording}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-white/10"
    >
      <X className="size-4" />
      {zh ? '取消' : 'Cancel'}
    </button>
  );

  function renderStatusAlerts() {
    if (queuedVoice !== null)
      return (
        <div
          role="status"
          className="mb-1 flex items-center gap-2 rounded-xl bg-emerald-50 pl-3 text-sm text-emerald-950 dark:bg-emerald-900 dark:text-white"
        >
          <span dir="auto" className="line-clamp-2 flex-1 wrap-anywhere">
            {text}
          </span>
          <button
            type="button"
            className="min-h-11 shrink-0 px-3 font-semibold"
            onClick={() => {
              setQueuedVoice(null);
              switchToText();
            }}
          >
            {zh ? '改为草稿' : 'Edit instead'}
          </button>
        </div>
      );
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
            {speechCapture === 'insecure'
              ? zh
                ? '请用 HTTPS 打开此页面以使用麦克风。'
                : 'Open this page over HTTPS to use the microphone.'
              : speechCapture === 'no-microphone'
                ? zh
                  ? '当前浏览器未提供麦克风访问，请用 Chrome 打开此页，或继续打字。'
                  : 'This browser does not provide mic access. Open this page in Chrome or keep typing.'
                : zh
                  ? '当前浏览器不支持网页录音，请用 Chrome 打开此页，或继续打字。'
                  : 'This browser does not support audio recording. Open this page in Chrome or keep typing.'}
          </p>
        ) : null}
        {recordingBusy && (
          <div className="mb-2 hidden min-h-11 items-center justify-between gap-3 rounded-xl bg-emerald-50 px-3 text-sm text-emerald-900 md:flex dark:bg-white/10 dark:text-emerald-100">
            <span role="status">{voiceStatus}</span>
            {recording && <RecordingClock />}
            {(recording || requesting) && recordingCancel}
          </div>
        )}
      </>
    );
  }

  return (
    <div
      ref={practiceRootRef}
      className="group/practice fixed inset-x-0 top-[var(--practice-top,0px)] mx-auto flex h-[var(--practice-height,100dvh)] max-w-7xl flex-col overflow-hidden bg-[#f4f9f6] pt-[max(0.5rem,env(safe-area-inset-top))] md:static md:gap-3 md:p-5 dark:bg-zinc-950"
    >
      <div className="shrink-0 bg-white px-2 pt-1 md:rounded-3xl md:border md:border-emerald-950/10 md:px-5 md:pt-3 dark:border-white/10 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-1 md:gap-4">
          <div className="grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-1 md:gap-x-3">
            <Button
              asChild
              variant="ghost"
              className="row-span-2 size-11 rounded-xl px-2 text-emerald-700 hover:bg-emerald-50 md:-ml-2 dark:text-emerald-200 dark:hover:bg-emerald-500/10"
            >
              <Link aria-label={returnLabel} href={returnHref}>
                <ArrowLeft className="size-4" />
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
            <h1 className="mt-0.5 truncate text-[17px] leading-tight font-bold tracking-tight md:text-xl">
              {lessonTitle || title}
            </h1>
          </div>
          {showLatest && (
            <button
              type="button"
              aria-label={zh ? '回到最新对话' : 'Jump to latest message'}
              title={zh ? '回到最新对话' : 'Jump to latest message'}
              onClick={jumpToLatest}
              className="ml-auto grid size-11 shrink-0 place-items-center rounded-full border border-emerald-900/15 bg-white text-emerald-800 hover:bg-emerald-50 dark:bg-emerald-900 dark:text-white"
            >
              <ArrowDown className="size-5" />
            </button>
          )}
          <div className="relative flex min-h-11 shrink-0 items-center gap-1 rounded-2xl p-1 focus-within:ring-2 focus-within:ring-emerald-600 sm:px-2.5 sm:py-2 dark:border-white/10 dark:bg-white/10">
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
                    stopPlayback();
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
        <div className="mt-1 flex items-center justify-between border-t border-zinc-100 group-data-compact/practice:hidden dark:border-white/10">
          <button
            type="button"
            aria-expanded={showTools}
            aria-controls="practice-tools"
            onClick={() => setShowTools(!showTools)}
            className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 xl:hidden dark:text-emerald-300 dark:hover:bg-white/10"
          >
            <Target className="size-4 shrink-0" />
            <span className="truncate">
              {showGuidedChecklist
                ? zh
                  ? '本课目标'
                  : 'Goals'
                : zh
                  ? '练习提示'
                  : 'Practice tips'}
            </span>
            {showGuidedChecklist && (
              <span className="tabular-nums">
                {criteriaProgress(criteriaStatus)}/{criteriaStatus.length}
              </span>
            )}
            <ChevronDown
              className={cn('size-4 shrink-0', showTools && 'rotate-180')}
            />
          </button>
          <span className="hidden items-center gap-2 text-sm font-semibold text-zinc-600 xl:flex dark:text-zinc-300">
            <MessageCircle className="size-4" />
            {zh ? '口语练习' : 'Speaking practice'}
          </span>
          <PlaybackControls
            zh={zh}
            auto={autoPlay}
            rate={speechSpeed(storedSpeed)}
            onAuto={toggleAutoPlay}
            onSpeed={changeSpeed}
          />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[minmax(0,1fr)] xl:gap-4">
        <aside className="max-h-[42%] shrink-0 overflow-y-auto overscroll-contain px-3 group-data-compact/practice:hidden xl:col-start-2 xl:row-start-1 xl:max-h-full xl:px-0">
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
        <div className="flex min-h-0 min-w-0 flex-1 flex-col md:gap-2 xl:col-start-1 xl:row-start-1">
          <div className="relative min-h-0 flex-1">
            <div
              ref={transcriptRef}
              onScroll={(event) => {
                const atBottom = nearLatest(event.currentTarget);
                followLatest.current = atBottom;
                setShowLatest(!atBottom);
              }}
              role="log"
              aria-label={zh ? '练习对话' : 'Practice conversation'}
              aria-live="polite"
              aria-relevant="additions text"
              tabIndex={0}
              className="grid h-full scroll-py-3 grid-cols-1 content-start gap-5 overflow-y-auto overscroll-contain px-3 py-4 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset md:px-2 md:py-5"
            >
              {visibleMessages.map((message, index) =>
                message.role === 'user' ? (
                  <div
                    key={`${message.role}-${index}`}
                    className="ml-auto max-w-[85%] rounded-[1.35rem] rounded-tr-md bg-emerald-700 px-4 py-3 text-base leading-relaxed wrap-anywhere text-white shadow-sm md:max-w-[75%]"
                  >
                    <div className="whitespace-pre-wrap">{message.content}</div>
                  </div>
                ) : (
                  <div
                    key={`${message.role}-${index}`}
                    className="flex max-w-full min-w-0 items-start gap-2.5 md:max-w-[88%]"
                  >
                    <img
                      src={tutorAvatarUrl}
                      alt={tutorName}
                      className="mt-0.5 size-8 shrink-0 rounded-full bg-white object-cover ring-2 ring-white max-[359px]:hidden md:size-10 dark:ring-white/10"
                    />
                    <div className="w-full max-w-[40rem] min-w-0 rounded-[1.35rem] rounded-tl-md border border-emerald-950/[0.06] bg-white px-3 pt-3 pb-1 text-base leading-relaxed wrap-anywhere text-zinc-900 shadow-xs sm:w-fit md:px-4 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-50">
                      <div className="mb-1 text-[13px] font-bold text-emerald-700 dark:text-emerald-300">
                        {tutorName}
                      </div>
                      <div className="whitespace-pre-wrap">
                        {message.content}
                      </div>
                      <LineTools key={message.content} text={message.content}>
                        <button
                          type="button"
                          onClick={() =>
                            speakingMessageIndex === index && !playingExample
                              ? stopPlayback()
                              : speak(message.content, index)
                          }
                          disabled={recordingBusy || pressing}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 min-[390px]:px-2 dark:text-emerald-300 dark:hover:bg-white/10"
                        >
                          {speakingMessageIndex === index && !playingExample ? (
                            <>
                              {speakingPhase === 'loading' ? (
                                <Loader2 className="size-4 motion-safe:animate-spin" />
                              ) : (
                                <Square className="size-3.5 fill-current" />
                              )}
                              {zh ? '停止' : 'Stop'}
                            </>
                          ) : (
                            <>
                              <Volume2 className="size-4" />
                              {zh ? '播放' : 'Play'}
                            </>
                          )}
                        </button>
                      </LineTools>
                      {!earlyLine && index === messages.length - 1 ? (
                        <SuggestedReply
                          suggestion={
                            message.suggestion
                              ? {
                                  ...message.suggestion,
                                  visibleText: message.content,
                                }
                              : readSuggestedReplies(message.content)
                          }
                          disabled={recordingBusy || pressing}
                          playing={
                            speakingMessageIndex === index
                              ? playingExample
                              : null
                          }
                          onStop={() => stopPlayback()}
                          onSpeak={(text, lang) =>
                            speak(text, index, {
                              example: lang ?? 'example',
                              lang,
                            })
                          }
                          speechLocale={speechLocale}
                          hasDraft={Boolean(text.trim())}
                          onUse={(value) => {
                            if (pressing || recordingBusy) return;
                            stopPlayback();
                            setShowTools(false);
                            updateText(
                              addSuggestedReply(draftRef.current, value)
                            );
                            switchToText();
                            jumpToLatest();
                          }}
                        />
                      ) : null}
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
              {waitingForLine ? (
                <div className="flex max-w-[82%] items-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3 text-sm text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                  <Loader2 className="size-4 animate-spin" />
                  {zh ? '导师正在阅读你的回答' : 'Tutor is reading your answer'}
                </div>
              ) : null}
            </div>
          </div>

          <div className="hidden max-h-[45%] shrink-0 overflow-y-auto rounded-3xl border border-emerald-950/10 bg-white p-3 shadow-lg shadow-emerald-950/5 md:block dark:border-white/10 dark:bg-zinc-900">
            {renderStatusAlerts()}
            {voiceModes}
            <div className="flex items-center gap-2">
              <Textarea
                ref={desktopTextRef}
                aria-label={zh ? '输入回答' : 'Type your answer'}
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
                className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none overflow-y-auto rounded-2xl py-[11px] text-base leading-6 md:text-base"
                disabled={
                  waitingForLine ||
                  recordingStatus === 'recording' ||
                  sendingVoice
                }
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
                className={cn(
                  'size-12 rounded-2xl',
                  recording &&
                    'bg-red-600 text-white hover:bg-red-700 hover:text-white'
                )}
                onClick={
                  recordingStatus === 'recording' ||
                  recordingStatus === 'requesting'
                    ? () => stopListening()
                    : startListening
                }
                disabled={micDisabled || !speechSupported}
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

          <div className="max-h-[65%] shrink-0 overflow-y-auto rounded-t-3xl border-t border-emerald-950/10 bg-white md:hidden dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto max-w-lg pb-[max(env(safe-area-inset-bottom),0.375rem)] group-data-compact/practice:pb-1">
              <div className="px-3 pt-2 pb-1">
                {renderStatusAlerts()}
                {voiceModes}
                {recording && handsFree && caption && (
                  <p
                    dir="auto"
                    className="mx-auto mt-1 line-clamp-2 px-2 text-center text-sm leading-5 break-words text-emerald-900 dark:text-emerald-100"
                  >
                    {caption.slice(-95)}
                  </p>
                )}
                {mobileInputMode === 'voice' ? (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5">
                    <div className="min-w-0 text-center">
                      <div
                        role="status"
                        className={cn(
                          'text-sm font-semibold',
                          cancelOnRelease && 'text-red-700 dark:text-red-300'
                        )}
                      >
                        {voiceStatus}
                      </div>
                      {recording && !pressing ? (
                        <RecordingClock />
                      ) : (
                        voiceHint && (
                          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                            {voiceHint}
                          </p>
                        )
                      )}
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
                          cancelRecording();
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
                        'relative flex size-16 touch-none items-center justify-center rounded-full text-white shadow-md ring-[6px] shadow-emerald-900/15 ring-emerald-100 transition-transform select-none active:scale-95 motion-reduce:transform-none motion-reduce:transition-none dark:ring-emerald-900',
                        recordingStatus === 'recording'
                          ? 'bg-red-600 ring-red-100 hover:bg-red-700 dark:ring-red-950'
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
                        <Square className="size-6 fill-current" />
                      ) : (
                        <Mic className="size-8" />
                      )}
                      {recordingStatus === 'recording' ? (
                        <span className="absolute inset-0 rounded-full border-2 border-red-300/60" />
                      ) : null}
                    </button>

                    <div className="flex min-w-0 items-center justify-center">
                      {pressing && recording ? (
                        <RecordingClock />
                      ) : requesting || recording ? (
                        recordingCancel
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-12 rounded-2xl border-emerald-800/15 bg-emerald-50 text-emerald-800 shadow-none dark:border-white/10 dark:bg-white/10 dark:text-emerald-200"
                          onClick={switchToText}
                          disabled={pressing || recordingBusy}
                          aria-label={zh ? '键盘输入' : 'Type answer'}
                        >
                          <Keyboard className="size-5" />
                        </Button>
                      )}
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
                      readOnly={waitingForLine}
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

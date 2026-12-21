// A session owns its short-lived authorization in memory. Neither the SDK
// nor credentials are needed for manual recordings or typed practice.
type Authorization = { token: string; region: string; expiresIn: number };
export function createSpeechAuthorization() {
  let cached: Authorization | undefined;
  let until = 0;
  let pending: Promise<Authorization> | undefined;
  async function request(signal: AbortSignal) {
    const now = Date.now();
    if (cached && now < until) return cached;
    const response = await fetch('/api/aitalk/azure-speech-token', {
      method: 'POST',
      cache: 'no-store',
      signal,
    });
    if (!response.ok) throw new Error('Speech unavailable');
    const value: Authorization = await response.json();
    if (!value.token || !/^[a-z0-9]+$/.test(value.region))
      throw new Error('Invalid speech session');
    cached = value;
    until = now + (Math.min(value.expiresIn, 540) - 75) * 1000;
    return value;
  }
  return (signal: AbortSignal) => {
    pending ??= request(signal).finally(() => {
      pending = undefined;
    });
    return pending;
  };
}

// Warm on an explicit hands-free gesture. No microphone samples are
// captured here. The first recording shares the same authorization request.
export function warmLiveSpeech(
  authorize: ReturnType<typeof createSpeechAuthorization>,
  signal: AbortSignal
) {
  if (signal.aborted || typeof WebSocket === 'undefined') return;
  void Promise.all([
    import('microsoft-cognitiveservices-speech-sdk'),
    authorize(signal),
  ]).catch(() => undefined);
}

type Callbacks = {
  preview(text: string): void;
  final(text: string): void;
  ended(): void;
  failed(): void;
};
type Input = {
  write(data: ArrayBuffer): void;
  end(): void;
  dispose(): void;
};

async function connect(
  language: string,
  authorize: ReturnType<typeof createSpeechAuthorization>,
  signal: AbortSignal,
  events: Callbacks
): Promise<Input> {
  const [sdk, auth] = await Promise.all([
    import('microsoft-cognitiveservices-speech-sdk'),
    authorize(signal),
  ]);
  signal.throwIfAborted();
  const config = sdk.SpeechConfig.fromAuthorizationToken(
    auth.token,
    auth.region
  );
  config.speechRecognitionLanguage = language;
  // This controls phrase segmentation only. Local VAD decides when to send.
  config.setProperty(sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs, '350');
  const push = sdk.AudioInputStream.createPushStream(
    sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1)
  );
  const recognizer = new sdk.SpeechRecognizer(
    config,
    sdk.AudioConfig.fromStreamInput(push)
  );
  recognizer.recognizing = (_, e) => events.preview(e.result.text);
  recognizer.recognized = (_, e) => {
    if (e.result.reason === sdk.ResultReason.RecognizedSpeech)
      events.final(e.result.text);
    else if (
      e.result.reason === sdk.ResultReason.NoMatch &&
      e.result.duration > 0
    )
      events.failed();
  };
  recognizer.canceled = (_, e) => {
    if (e.reason === sdk.CancellationReason.EndOfStream) events.ended();
    else events.failed();
  };
  recognizer.sessionStopped = events.ended;
  let closed = false;
  function end() {
    if (!closed) {
      closed = true;
      push.close();
    }
  }
  function dispose() {
    end();
    recognizer.close(undefined, () => {});
  }
  try {
    recognizer.startContinuousRecognitionAsync(undefined, events.failed);
  } catch (error) {
    dispose();
    throw error;
  }
  return { write: (data) => push.write(data), end, dispose };
}

export function startLiveSpeech(
  language: string,
  authorize: ReturnType<typeof createSpeechAuthorization>,
  signal: AbortSignal,
  caption: (text: string) => void,
  open = connect
) {
  const controller = new AbortController();
  let input: Input | undefined;
  let heard = false;
  let finishing = false;
  let done = false;
  let partial = '';
  let lastPartial = -Infinity;
  let progressedAfterStop = false;
  let confirmed = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const queued: ArrayBuffer[] = [];
  let bytes = 0;
  let resolve!: (text: string) => void;
  const result = new Promise<string>((accept) => {
    resolve = accept;
  });
  function settle(text = '') {
    if (done) return;
    done = true;
    clearTimeout(timer);
    queued.length = 0;
    signal.removeEventListener('abort', cancel);
    controller.abort();
    resolve(text);
    input?.dispose();
  }
  const cancel = () => settle();
  const join = (text: string) =>
    [confirmed, text.trim()]
      .filter(Boolean)
      .join(/^(zh|ja|yue)\b/i.test(language) ? '' : ' ');
  function flush() {
    if (!input || !heard || done) return;
    try {
      for (const chunk of queued) input.write(chunk);
      queued.length = bytes = 0;
    } catch {
      cancel();
    }
  }
  if (signal.aborted) cancel();
  else {
    signal.addEventListener('abort', cancel, { once: true });
    void open(language, authorize, controller.signal, {
      preview(text) {
        if (done || !heard) return;
        partial = text.trim();
        if (partial) lastPartial = Date.now();
        if (finishing && partial) progressedAfterStop = true;
        if (!finishing) caption(join(partial));
      },
      final(text) {
        if (done || !heard || !text.trim()) return;
        if (finishing) progressedAfterStop = true;
        partial = '';
        confirmed = join(text);
        if (!finishing) caption(confirmed);
      },
      ended() {
        // Never send an interim hypothesis or a prefix missing its last phrase.
        settle(
          finishing && !partial && confirmed.length <= 4000 ? confirmed : ''
        );
      },
      failed: cancel,
    })
      .then((stream) => {
        if (done) return stream.dispose();
        input = stream;
        flush();
      })
      .catch(cancel);
  }
  return {
    heard() {
      heard = true;
      flush();
    },
    write(samples: Float32Array) {
      if (done || finishing) return;
      const pcm = new ArrayBuffer(samples.length * 2);
      const view = new DataView(pcm);
      for (let i = 0; i < samples.length; i++) {
        const value = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(i * 2, value < 0 ? value * 32768 : value * 32767, true);
      }
      queued.push(pcm);
      bytes += pcm.byteLength;
      // Keep a short onset buffer before VAD, and bound slow cold starts.
      if (!heard) while (bytes > 32000) bytes -= queued.shift()!.byteLength;
      if (bytes > 160000) return cancel();
      flush();
    },
    finish() {
      if (!finishing && !done) {
        finishing = true;
        if (!heard || !input) cancel();
        else {
          // A late caption or final phrase can be just ahead of the end
          // acknowledgement. Give a live recognizer one short grace period
          // rather than uploading the whole recording again. Never send a
          // partial result, or extend the deadline for a silent connection.
          const recentPartial =
            partial !== '' && Date.now() - lastPartial < 350;
          timer = setTimeout(() => {
            if (recentPartial || progressedAfterStop)
              timer = setTimeout(cancel, 400);
            else cancel();
          }, 800);
          try {
            input.end();
          } catch {
            cancel();
          }
        }
      }
      return result;
    },
    cancel,
  };
}

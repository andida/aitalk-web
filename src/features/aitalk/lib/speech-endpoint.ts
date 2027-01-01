import type { TurnState } from './local-turn';

// Energy is sampled every 40ms. Require sustained sound before arming the
// endpoint so that an isolated tap cannot submit the learner's silence.
export function speechEndpoint(continuous = false) {
  let floor = 0.003;
  let voiced = 0;
  let started = false;
  let quiet = 0;
  let hesitant = false;
  return (rms: number) => {
    const loud = rms > Math.max(0.009, floor * (started ? 2 : 3));
    if (loud) {
      // A pause inside the answer is evidence that this learner needs
      // thinking time. Keep the longer allowance for the rest of the turn.
      if (started && quiet >= (continuous ? 8 : 10)) hesitant = true;
      quiet = 0;
      if (++voiced >= 5) started = true;
    } else {
      if (!started) {
        voiced = Math.max(0, voiced - 1);
        floor += (rms - floor) * 0.08;
      }
      quiet++;
    }
    if (!started) return 'waiting';
    // 720 ms for fluent speech, 960 ms for short answers, 1.2 s after
    // a hesitation. Count observed quiet samples, never a stalled timer.
    // Only accelerate sustained hands-free phrases. Keep short answers
    // and tap-to-record learners on the more forgiving timings.
    const threshold = hesitant
      ? 30
      : continuous && voiced >= 26
        ? 14
        : voiced >= 20
          ? 18
          : 24;
    return quiet >= threshold ? 'send' : 'speech';
  };
}

// Use audio time from Silero, not message arrival time. Lock to the legacy
// detector if models were cold at speech onset or inference fell behind.
export function liveEndpoint(beginner: boolean) {
  const fallback = speechEndpoint(true);
  let legacy = false;
  let armed = false;
  let voiced = 0;
  let hesitant = false;
  let previousQuiet = 0;
  let recentPeak = 0;
  let lostFrames = 0;
  return (rms: number, state?: TurnState) => {
    const energy = fallback(rms);
    if (!state && (armed || energy !== 'waiting')) legacy = true;
    if (legacy || !state) {
      // A softly spoken answer can arm Silero without crossing the RMS floor.
      if (armed && energy === 'waiting') {
        lostFrames = rms > 0.009 ? 0 : lostFrames + 1;
        return lostFrames >= 30 ? 'send' : 'speech';
      }
      return energy;
    }
    const resumed = rms > Math.max(0.025, recentPeak * 2);
    recentPeak = Math.max(rms, recentPeak * 0.9);
    if (state.speaking && previousQuiet >= 320) hesitant = true;
    previousQuiet = state.quiet;
    if (state.voiced >= 3) armed = true;
    if (!armed) return 'waiting';
    if (state.speaking) {
      voiced++;
      return 'speech';
    }
    const ordinary = hesitant
      ? 1200
      : voiced >= 26
        ? 560
        : voiced >= 20
          ? 720
          : 960;
    const delay =
      state.score === null
        ? ordinary
        : state.score < 0.35
          ? beginner
            ? 2800
            : 2100
          : state.score >= 0.78
            ? beginner
              ? 850
              : 550
            : ordinary;
    // The analyser can hear a resumption before the next worker callback.
    if (state.quiet < delay || resumed) return 'speech';
    return 'send';
  };
}

export function watchSpeech(
  stream: MediaStream,
  context: AudioContext,
  onEnd: (reason: 'send' | 'silent' | 'timeout' | 'interrupted') => void,
  onSpeech?: () => void,
  continuous = false,
  local?: { current(): TurnState | undefined; beginner: boolean }
) {
  const input = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  input.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const detect =
    continuous && local
      ? liveEndpoint(local.beginner)
      : speechEndpoint(continuous);
  const startedAt = performance.now();
  let heard = false;
  const track = stream.getAudioTracks()[0];
  const interrupted = () => onEnd('interrupted');
  track.addEventListener('ended', interrupted);
  const timer = window.setInterval(() => {
    const elapsed = performance.now() - startedAt;
    if (elapsed >= 60000) return onEnd('timeout');
    if (!heard && elapsed >= 12000) return onEnd('silent');
    if (context.state !== 'running' || track.muted || document.hidden) {
      if (elapsed > 1500) interrupted();
      return;
    }
    analyser.getFloatTimeDomainData(samples);
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const state = detect(Math.sqrt(energy / samples.length), local?.current());
    if (!heard && state === 'speech') onSpeech?.();
    heard = state !== 'waiting';
    if (state === 'send') onEnd('send');
  }, 40);
  return {
    heard: () => heard,
    dispose() {
      clearInterval(timer);
      track.removeEventListener('ended', interrupted);
      input.disconnect();
      analyser.disconnect();
    },
  };
}

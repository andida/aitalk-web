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

export function watchSpeech(
  stream: MediaStream,
  context: AudioContext,
  onEnd: (reason: 'send' | 'silent' | 'timeout' | 'interrupted') => void,
  onSpeech?: () => void,
  continuous = false
) {
  const input = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  input.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const detect = speechEndpoint(continuous);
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
    const state = detect(Math.sqrt(energy / samples.length));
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

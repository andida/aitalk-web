// Energy is sampled every 40ms. Require sustained sound before arming the
// endpoint so that an isolated tap cannot submit the learner's silence.
export function speechEndpoint() {
  let floor = 0.003;
  let voiced = 0;
  let started = false;
  let quiet = 0;
  return (rms: number) => {
    const loud = rms > Math.max(0.009, floor * (started ? 2 : 3));
    if (loud) {
      quiet = 0;
      if (++voiced >= 5) started = true;
    } else {
      if (!started) {
        voiced = Math.max(0, voiced - 1);
        floor += (rms - floor) * 0.08;
      }
      quiet++;
    }
    return started && quiet >= 30 ? 'send' : started ? 'speech' : 'waiting';
  };
}

export function watchSpeech(
  stream: MediaStream,
  context: AudioContext,
  onEnd: (reason: 'send' | 'silent' | 'timeout' | 'interrupted') => void,
  onSpeech?: () => void
) {
  const input = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  input.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const detect = speechEndpoint();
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

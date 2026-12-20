// One warm-up per idle period, scoped to the current conversation. Never
// hold up capture or send a recording when starting the connection.
export function createSpeechConnection() {
  let lastActivity = -Infinity;
  return {
    warm(signal: AbortSignal) {
      const now = performance.now();
      if (signal.aborted || now - lastActivity < 30000) return;
      lastActivity = now;
      void fetch('/api/aitalk/speech-to-text', {
        method: 'HEAD',
        cache: 'no-store',
        credentials: 'omit',
        signal,
      }).catch(() => undefined);
    },
    upload() {
      lastActivity = performance.now();
    },
  };
}

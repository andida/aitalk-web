export type TurnState = {
  voiced: number;
  speaking: boolean;
  quiet: number;
  score: number | null;
};

export function supportsTurnLanguage(locale: string) {
  const tag = locale.toLowerCase().replaceAll('_', '-');
  return (
    !/^zh-(hant-)?hk/.test(tag) &&
    /^(ar|bn|zh|da|nl|de|en|fi|fr|hi|id|it|ja|ko|mr|no|nb|pl|pt|ru|es|tr|uk|vi)(-|$)/.test(
      tag
    )
  );
}

// The worker lives across hands-free replies, but each recording gets a fresh
// recurrent state. Never transfer the original buffer owned by WAV/Azure.
export function createLocalTurns() {
  let worker: Worker | undefined;
  let id = 0;
  let ready = false,
    active = false;
  let last: (TurnState & { stamp: number }) | undefined;
  let failed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function close() {
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    ready = active = failed = false;
    last = undefined;
    id++;
  }
  function load() {
    if (
      worker ||
      failed ||
      typeof Worker === 'undefined' ||
      typeof WebAssembly === 'undefined'
    )
      return;
    if (
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData
    )
      return;
    function fail() {
      close();
      failed = true;
    }
    try {
      const instance = new Worker('/turn/v1/worker.mjs', { type: 'module' });
      worker = instance;
      timer = setTimeout(fail, 45000);
      instance.onerror = instance.onmessageerror = () => {
        if (worker === instance) fail();
      };
      instance.onmessage = ({ data }) => {
        if (worker !== instance) return;
        if (data.type === 'failed') return fail();
        if (data.type === 'ready') {
          clearTimeout(timer);
          ready = true;
          if (active) instance.postMessage({ type: 'start', id });
        } else if (active && data.type === 'state' && data.id === id)
          last = data;
      };
    } catch {
      fail();
    }
  }
  function stop() {
    if (active && ready) worker?.postMessage({ type: 'stop' });
    active = false;
    last = undefined;
    id++;
  }
  return {
    close,
    stop,
    begin(locale: string) {
      stop();
      if (!supportsTurnLanguage(locale)) return;
      load();
      if (!worker) return;
      active = true;
      const turn = id;
      let firstWrite: number | undefined;
      if (ready) worker.postMessage({ type: 'start', id });
      return {
        write(pcm: Float32Array) {
          if (!ready || !active || turn !== id || !worker) return;
          const now = performance.now();
          firstWrite ??= now;
          // Bound queued PCM if WebAssembly stalls or this device is overloaded.
          if (now - (last?.stamp ?? firstWrite) > 500) {
            stop();
            return;
          }
          const samples = pcm.slice();
          worker.postMessage({ type: 'pcm', id, stamp: now, samples }, [
            samples.buffer,
          ]);
        },
        current() {
          return active &&
            turn === id &&
            last &&
            performance.now() - last.stamp < 250
            ? last
            : undefined;
        },
      };
    },
  };
}

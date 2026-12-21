import { toPlayableSpeechBlob } from './tts';

type Options = {
  audio: HTMLAudioElement;
  signal: AbortSignal;
  rate: () => number;
  onPlaying: () => void;
  cache: (blob: Blob) => void;
};

const mp3 = 'audio/mpeg';

// A missing or restricted Web Crypto API should only disable the local
// cache. Never use the learner's plaintext as an IndexedDB key.
export async function speechCacheKey(value: string) {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle?.digest) return null;
    const bytes = new TextEncoder().encode(value);
    const digest = await subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

// An IndexedDB upgrade in a second tab can indefinitely block an open.
// Bound hashing + disk access together, and ignore late results.
export async function lookupSpeech(
  key: Promise<string | null>,
  read: (key: string) => Promise<Blob | null>
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const lookup = key.then((id) => (id ? read(id) : null)).catch(() => null);
  try {
    return await Promise.race([
      lookup,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 80);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// The line arrives before synthesis. A matching local recording can
// play immediately, but a slow IndexedDB lookup must never hold up MP3.
// Only cancel the audio branch. The turn parser still drains the grade.
export async function preferCachedSpeech(
  stream: Response,
  cached: Promise<Blob | null>
): Promise<Response | Blob> {
  if (!stream.body) return stream;
  const probe = stream.clone().body!.getReader();
  try {
    const hit = await Promise.race([
      cached.catch(() => null),
      probe.read().then(
        () => null,
        () => null
      ),
    ]);
    if (hit instanceof Blob && hit.size > 0 && hit.type === mp3) {
      void stream.body.cancel().catch(() => undefined);
      return hit;
    }
    return stream;
  } finally {
    void probe.cancel().catch(() => undefined);
  }
}

function managedSource() {
  return (
    globalThis as typeof globalThis & {
      ManagedMediaSource?: typeof MediaSource;
    }
  ).ManagedMediaSource;
}
function streamSource(response: Response) {
  const type = response.headers.get('content-type')?.split(';')[0].trim();
  if (
    !response.body ||
    (type && type !== mp3 && type !== 'application/octet-stream')
  )
    return null;
  const managed = managedSource();
  for (const Source of [globalThis.MediaSource, managed]) {
    try {
      if (Source?.isTypeSupported(mp3)) return new Source();
    } catch {
      // A browser can expose the constructor but disallow its use.
    }
  }
  return null;
}

// Inspect MPEG-2 Layer III headers. Some voices return 128 kbps even
// when a lower bitrate was requested. Allow 400 ms for those streams.
function startupBytes(bytes: Uint8Array) {
  const is128 =
    bytes.length >= 4 &&
    bytes[0] === 255 &&
    (bytes[1] & 254) === 242 &&
    bytes[2] >> 4 === 12;
  return is128 ? 6400 : 4096;
}

// A short burst can contain as little as 72 ms of decodable speech.
// Remember pressure on this player only, and never gate on a full download.
const extraBufferUntil = new WeakMap<HTMLAudioElement, number>();
function notePressure(audio: HTMLAudioElement) {
  extraBufferUntil.set(audio, Date.now() + 30000);
}
function bufferSpeechStart(
  body: ReadableStream<Uint8Array>,
  player?: HTMLAudioElement,
  standby = false
) {
  const recovering = player && (extraBufferUntil.get(player) ?? 0) > Date.now();
  const reader = body.getReader();
  let pending: ReturnType<typeof reader.read> | undefined;
  let first = true;
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const part = await (pending ?? reader.read());
      pending = undefined;
      if (cancelled) return;
      if (part.done) return controller.close();
      const base = first ? startupBytes(part.value) : 0;
      // HTTP may deliver several frames at once. A single coalesced
      // burst isn't evidence of sustained throughput. On managed HTTP
      // wait for another arrival or sufficient audio, whichever comes first.
      const checkBurst = first && player && standby && !recovering;
      const started = checkBurst ? performance.now() : 0;
      const target = recovering || checkBurst ? Math.ceil(base * 1.6) : base;
      if (part.value.length >= target) {
        first = false;
        controller.enqueue(part.value);
        return;
      }
      first = false;
      const chunks = [part.value];
      let size = part.value.length;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<null>((resolve) => {
        // Keep the pending read on timeout. On a thin or recently
        // stalled stream allow one more burst, with an 800 ms total cap.
        timer = setTimeout(
          () => {
            if (player && (recovering || size < base / 2)) {
              if (size < base / 2) notePressure(player);
              timer = setTimeout(() => resolve(null), 400);
            } else if (checkBurst && size >= base) {
              timer = setTimeout(() => resolve(null), 140);
            } else resolve(null);
          },
          player ? 400 : 160
        );
      });
      try {
        while (size < target && !cancelled) {
          pending = reader.read();
          const next = await Promise.race([pending, deadline]);
          if (!next) break;
          pending = undefined;
          if (next.done) break;
          chunks.push(next.value);
          size += next.value.length;
          if (checkBurst && size >= base && performance.now() - started >= 40)
            break;
        }
        if (cancelled) return;
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.length;
        }
        controller.enqueue(bytes);
      } finally {
        clearTimeout(timer);
      }
    },
    cancel() {
      cancelled = true;
      void reader.cancel().catch(() => undefined);
    },
  });
}

// Serialize appends. Cancelling a playback must also wake a pending updateend
// or read, including when the audio element has already changed tracks.
async function appendSpeech(
  source: MediaSource,
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  onFirstChunk: () => void
) {
  let received = false;
  const buffer = source.addSourceBuffer(mp3);
  const reader = body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancel);
  try {
    while (!signal.aborted) {
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) {
        source.endOfStream();
        return;
      }
      if (!part.value.length) continue;
      if (!received) {
        received = true;
        onFirstChunk();
      }
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          buffer.removeEventListener('updateend', done);
          buffer.removeEventListener('error', fail);
          buffer.removeEventListener('abort', fail);
          signal.removeEventListener('abort', fail);
        };
        const done = () => {
          cleanup();
          resolve();
        };
        const fail = () => {
          cleanup();
          reject(new Error('Cannot decode speech stream'));
        };
        buffer.addEventListener('updateend', done);
        buffer.addEventListener('error', fail);
        buffer.addEventListener('abort', fail);
        signal.addEventListener('abort', fail);
        try {
          buffer.appendBuffer(new Uint8Array(part.value));
        } catch {
          fail();
        }
      });
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

function play(
  source: MediaSource | Blob,
  body: ReadableStream<Uint8Array> | null,
  options: Options,
  downloaded?: Promise<Blob>,
  resumeAt = 0,
  onInterrupted?: (position: number) => void
) {
  const { audio, signal, onPlaying, rate } = options;
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const url = URL.createObjectURL(source);
    const run = new AbortController();
    const remote = audio.disableRemotePlayback;
    let startup: ReturnType<typeof setTimeout> | undefined;
    let progress: ReturnType<typeof setInterval> | undefined;
    let playing = false;
    let complete = false;
    const waitForDecoder = () => {
      if (playing || complete || run.signal.aborted) return;
      clearTimeout(startup);
      startup = setTimeout(
        () => finish(new Error('Audio did not start')),
        body ? 3500 : 6000
      );
    };
    const finish = (error?: unknown) => {
      if (run.signal.aborted) return;
      if (error && playing && !signal.aborted)
        onInterrupted?.(audio.currentTime);
      run.abort();
      clearInterval(progress);
      clearTimeout(startup);
      audio.pause();
      audio.removeAttribute('src');
      audio.disableRemotePlayback = remote;
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    // Safari can stop advancing without a waiting or error event. Only
    // switch to the complete local copy after repeated stationary samples.
    // Never take over from a paused, seeking or backgrounded player.
    function monitorProgress() {
      if (
        !body ||
        !complete ||
        !playing ||
        run.signal.aborted ||
        progress !== undefined
      )
        return;
      let last = audio.currentTime;
      let stationary = 0;
      progress = setInterval(() => {
        const time = audio.currentTime;
        if (
          audio.paused ||
          audio.ended ||
          audio.seeking ||
          globalThis.document?.hidden ||
          !Number.isFinite(time) ||
          time <= 0 ||
          time !== last ||
          (Number.isFinite(audio.duration) && audio.duration - time < 0.1)
        ) {
          stationary = 0;
          last = time;
          return;
        }
        if (++stationary === 3) finish(new Error('Speech stream stalled'));
      }, 180);
    }
    const events = { signal: run.signal };
    if (body)
      audio.addEventListener(
        'waiting',
        () => {
          if (playing && !audio.paused && !audio.ended) notePressure(audio);
        },
        events
      );
    signal.addEventListener('abort', () => finish(signal.reason), events);
    // A late 'ended' from the unlock clip must never open the microphone.
    audio.addEventListener(
      'ended',
      () => {
        if (playing && audio.ended) finish();
      },
      events
    );
    audio.addEventListener(
      'error',
      () => {
        // A queued error from a replaced source has no current MediaError.
        if (!audio.error) return;
        finish(new Error('Audio playback failed (' + audio.error.code + ')'));
      },
      events
    );
    audio.addEventListener(
      'playing',
      () => {
        if (playing || audio.paused) return;
        playing = true;
        monitorProgress();
        clearTimeout(startup);
        onPlaying();
      },
      events
    );
    try {
      if (body && !(source instanceof Blob)) {
        // ManagedMediaSource on iOS requires disabling remote playback.
        audio.disableRemotePlayback = true;

        source.addEventListener(
          'sourceopen',
          () => {
            void appendSpeech(source, body, run.signal, waitForDecoder).catch(
              finish
            );
          },
          { ...events, once: true }
        );
      }
      // A tutor line often arrives seconds before the first MP3 packet.
      // Network wait isn't decoder startup. A stalled sourceopen is covered
      // by the completed-download fallback below.
      if (!body) waitForDecoder();
      // Some mobile decoders accept MP3 but never signal sourceopen or
      // playing. Once all bytes are here, give them a short grace period.
      void downloaded?.then(() => {
        complete = true;
        monitorProgress();
        if (playing || run.signal.aborted) return;
        clearTimeout(startup);
        startup = setTimeout(() => finish(new Error('Stalled stream')), 350);
      }, finish);
      audio.src = url;
      audio.playbackRate = rate();
      if (resumeAt > 0) {
        // Do not start at zero while waiting for metadata on iOS.
        audio.addEventListener(
          'loadedmetadata',
          () => {
            try {
              if (
                !Number.isFinite(audio.duration) ||
                resumeAt >= audio.duration
              )
                return finish(new Error('Invalid speech resume point'));
              audio.currentTime = resumeAt;
              void audio.play().catch(finish);
            } catch (error) {
              finish(error);
            }
          },
          { ...events, once: true }
        );
        audio.load();
      } else void audio.play().catch(finish);
    } catch (error) {
      finish(error);
    }
  });
}

export async function playSpeech(input: Blob | Response, options: Options) {
  const { signal } = options;
  signal.throwIfAborted();
  if (input instanceof Blob)
    return play(toPlayableSpeechBlob(input), null, options);
  const source = streamSource(input);
  // Tee the one paid response for caching and pre-playback decoder fallback.
  // Never replay the beginning after the learner has already heard it.
  const Managed = managedSource();
  const branch = source ? input.clone().body : null;
  const managed = typeof Managed === 'function' && source instanceof Managed;
  const standby = input.headers.get('X-Aitalk-Buffer') === 'standby';
  const body =
    branch && (standby || managed)
      ? bufferSpeechStart(branch, managed ? options.audio : undefined, standby)
      : branch;
  const download = input.blob();
  let position = 0;
  if (source && body) {
    let started = false;
    void download.catch(() => undefined);
    try {
      await play(
        source,
        body,
        {
          ...options,
          onPlaying() {
            started = true;
            options.onPlaying();
          },
        },
        download,
        0,
        (time) => {
          position = time;
        }
      );
      signal.throwIfAborted();
      const blob = await download;
      if (blob.size && !signal.aborted) options.cache(blob);
      return;
    } catch (error) {
      if (!body.locked) void body.cancel().catch(() => undefined);
      if (
        signal.aborted ||
        (started && !(Number.isFinite(position) && position > 0))
      )
        throw error;
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        const blob = await download;
        if (blob.size && !signal.aborted) options.cache(blob);
        throw error;
      }
    }
  }
  const blob = await download;
  signal.throwIfAborted();
  if (!blob.size) throw new Error('Generated audio is empty.');
  options.cache(blob);
  // One local recovery only. Truncated streams reject download above, so
  // only a complete clip can resume and the spoken prefix is never replayed.
  await play(
    toPlayableSpeechBlob(blob),
    null,
    position ? { ...options, onPlaying: () => {} } : options,
    undefined,
    position
  );
}

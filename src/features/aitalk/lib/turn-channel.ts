import { unpackVoice } from './voice-framing';
import { recoverVoice } from './voice-recovery';

// Both attempts can prepare the lesson, but only one can receive speech.
// Never retry a transcript after handing it to a socket.
export const turnChannelPath = '/api/aitalk/voice-channel';
export const standbyPath = '/api/aitalk/voice-standby';
const slowHandshakeMs = 1450;
// Scope network history to this practice session. Once a recording
// actually needed HTTP, start its next standby alongside the first socket.
const weakUntil = new WeakMap<AbortSignal, number>();

// A previous slow acknowledgement merits an earlier read on the next
// turn. Forget it after a quick response or a pause in the conversation.
const delayedUntil = new WeakMap<AbortSignal, number>();

function fromStart(response: Response) {
  return (
    response.status === 200 &&
    response.body !== null &&
    response.headers.get('X-Aitalk-From') === '0' &&
    response.headers.get('X-Aitalk-Recovery') === '1' &&
    response.headers.get('X-Aitalk-Audio') === 'framed-v1'
  );
}

// The gateway acknowledges a claimed turn before waiting for the model.
// Only race a delayed acknowledgement, never a second inference request.
function firstVoiceHeaders(
  signal: AbortSignal,
  submit: (signal: AbortSignal) => Promise<Response>,
  join: (signal: AbortSignal) => Promise<Response>
) {
  const delay = (delayedUntil.get(signal) ?? 0) > Date.now() ? 180 : 450;
  const primary = new AbortController();
  const alternate = new AbortController();
  const linked = (controller: AbortController) =>
    typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, controller.signal])
      : signal;
  return new Promise<Response>((resolve, reject) => {
    let settled = false;
    const sentAt = Date.now();
    function discard(response: Response) {
      void response.body?.cancel().catch(() => undefined);
    }
    const timer = setTimeout(() => {
      if (settled || signal.aborted) return;
      delayedUntil.set(signal, Date.now() + 20000);
      void join(linked(alternate)).then(
        (response) => {
          // A missing slot, old gateway or expired session cannot win.
          if (settled || signal.aborted || !fromStart(response))
            return discard(response);
          settled = true;
          primary.abort();
          resolve(response);
        },
        () => {
          // The original submission can still succeed.
        }
      );
    }, delay);
    submit(linked(primary)).then(
      (response) => {
        if (settled) return discard(response);
        settled = true;
        clearTimeout(timer);
        alternate.abort();
        if (Date.now() - sentAt < 450) delayedUntil.delete(signal);
        resolve(response);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        alternate.abort();
        reject(error);
      }
    );
  });
}

function prepareHttp(context: string, signal: AbortSignal) {
  if (typeof window === 'undefined' || !globalThis.crypto?.randomUUID) return;
  const id = crypto.randomUUID();
  let ready: boolean | undefined;
  let cancelled = false;
  let readyAt = 0;
  let checked = false;
  let resumable = false;
  const request = (
    phase: string,
    body: string,
    from?: number,
    requestSignal = signal
  ) =>
    fetch(standbyPath, {
      method: 'POST',
      redirect: 'error',
      signal: phase === 'cancel' ? undefined : requestSignal,
      priority:
        phase === 'commit' || phase === 'join' || phase === 'resume'
          ? 'high'
          : 'auto',
      headers: {
        'Content-Type': 'application/json',
        'X-Aitalk-Turn': '2',
        'X-Aitalk-Standby': id,
        'X-Aitalk-Phase': phase,
        ...(from === undefined ? {} : { 'X-Aitalk-From': String(from) }),
        ...(typeof TransformStream === 'function'
          ? { 'X-Aitalk-Audio': 'framed-v1', 'X-Aitalk-Recovery': '1' }
          : {}),
      },
      body,
    });
  // A missing HTTP acknowledgement is ambiguous. Reattach to the
  // session-bound stream only. This request never carries learner text.
  async function resumeFromStart() {
    const recovered = await request('resume', '', 0);
    if (!fromStart(recovered)) {
      void recovered.body?.cancel().catch(() => undefined);
      throw new Error('Voice recovery unavailable');
    }
    // The single recovery allowance was used before the first frame.
    return unpackVoice(recovered);
  }
  const cancel = () => void request('cancel', '').catch(() => undefined);
  void request('prepare', context)
    .then((response) => {
      ready = response.status === 204;
      readyAt = Date.now();
      resumable = ready && response.headers.get('X-Aitalk-Recovery') === '1';
      if (ready && cancelled) cancel();
    })
    .catch(() => {
      ready = false;
    });
  return {
    // A socket's ready frame only acknowledges the context. Its tutor
    // and speech handshakes may still be cold. Keep a confirmed HTTP
    // slot when it already has a substantial head start.
    hasHeadStart() {
      return ready === true && !cancelled && Date.now() - readyAt >= 300;
    },
    // A reservation made during playback can outlive the HTTP connection.
    // Probe once at mic start, never wait for it on the submit path.
    check(onExpired: () => void) {
      if (
        !ready ||
        cancelled ||
        checked ||
        signal.aborted ||
        Date.now() - readyAt < 500
      )
        return;
      checked = true;
      void request('check', '')
        .then((response) => {
          if (response.status === 410 && !cancelled && !signal.aborted)
            onExpired();
        })
        .catch(() => undefined);
    },
    close() {
      cancelled = true;
      if (ready) cancel();
    },
    commit(text: string) {
      if (ready === false || cancelled || signal.aborted) return;
      const submit = (s: AbortSignal) =>
        request('commit', JSON.stringify({ text }), undefined, s);
      // Preparation may still be in flight when a short answer ends.
      const result =
        typeof TransformStream === 'function' &&
        (ready === undefined || resumable)
          ? firstVoiceHeaders(signal, submit, (s) => request('join', '', 0, s))
          : submit(signal);
      return result.then(
        (response) => {
          if (resumable && !signal.aborted && response.status >= 500) {
            void response.body?.cancel().catch(() => undefined);
            return resumeFromStart();
          }
          // Only an explicit, pre-inference miss permits a normal POST.
          // A network error or uncertain outcome must never replay speech.
          if (
            response.status === 409 &&
            response.headers.get('X-Aitalk-Not-Sent') === '1'
          )
            return;
          return recoverVoice(response, signal, (from) =>
            request('resume', '', from)
          );
        },
        (error) => {
          if (!resumable || signal.aborted) throw error;
          return resumeFromStart();
        }
      );
    },
  };
}

// Reuse only a recent preparation from this exact session, voice and history.
// A stale reservation must never receive a later learner's words.
export function reserveTurnChannel(
  current: ReturnType<typeof openTurnChannel>,
  context: string,
  signal: AbortSignal
) {
  if (current?.matches(context, signal)) {
    current.checkStandby();
    return current;
  }
  current?.close();
  return openTurnChannel(context, signal);
}

export function openTurnChannel(context: string, signal: AbortSignal) {
  const openedAt = Date.now();
  if (
    signal.aborted ||
    context.length > 128000 ||
    typeof WebSocket === 'undefined'
  )
    return;
  let url: URL;
  try {
    url = new URL(turnChannelPath, location.href);
    if (url.protocol !== 'https:') return;
    url.protocol = 'wss:';
    url.searchParams.set('audio', 'binary');
    url.searchParams.set('warm', '1');
  } catch {
    return;
  }

  const sockets = new Set<WebSocket>();
  let active: WebSocket | undefined;
  let committed = false;
  let closed = false;
  let attempts = 0;
  let standby: ReturnType<typeof prepareHttp>;
  function warmBackup() {
    if (!closed && !committed && !active)
      standby ??= prepareHttp(context, signal);
  }
  // Leave fast handshakes alone. On a slow upgrade overlap the standby
  // authentication with the learner's first second of speech.
  const recentFallback = (weakUntil.get(signal) ?? 0) > openedAt;
  const managed = 'ManagedMediaSource' in globalThis;
  if (recentFallback || managed) warmBackup();
  const warmTimer = setTimeout(warmBackup, 600);
  let sink: ReadableStreamDefaultController<Uint8Array> | undefined;
  const encoder = new TextEncoder();
  let timer = setTimeout(close, 65000);
  // A black-holed upgrade may never emit an error during a recording.
  // Keep the first attempt alive in case it finishes just after the timer.
  const backup = setTimeout(connect, slowHandshakeMs);
  let greeting: ReturnType<typeof setTimeout> | undefined;
  function stopBackup() {
    clearTimeout(warmTimer);
    clearTimeout(backup);
    clearTimeout(greeting);
  }

  function drop(socket: WebSocket) {
    sockets.delete(socket);
    socket.onmessage = socket.onopen = socket.onclose = socket.onerror = null;
    socket.close();
  }
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    stopBackup();
    standby?.close();
    standby = undefined;
    signal.removeEventListener('abort', close);
    for (const socket of sockets) drop(socket);
    sink?.error(new Error('Voice turn interrupted'));
    sink = undefined;
  }
  function connect() {
    if (closed || committed || active || attempts >= 2) return;
    attempts++;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
      socket.binaryType = 'arraybuffer';
    } catch {
      if (!sockets.size) warmBackup();
      return;
    }
    sockets.add(socket);
    socket.onclose = ({ code }) => {
      if (!sockets.has(socket)) return;
      drop(socket);
      if (committed) {
        // Preserve queued audioEnd and grade frames if only the optional
        // "done" marker was lost. The parser still rejects incomplete turns.
        sink?.close();
        sink = undefined;
        return close();
      }
      if (code === 1008) return close();
      if (active === socket) active = undefined;
      warmBackup();
      if (sockets.size) return;
      if (attempts === 2 || ![1006, 1012, 1013].includes(code)) return;
      stopBackup();
      connect();
    };
    socket.onopen = () => {
      if (!sockets.has(socket)) return;
      try {
        socket.send(context);
        // Authentication completed before the upgrade. A missing ready
        // frame now costs a round trip, not a second full handshake.
        if (attempts === 1) greeting = setTimeout(connect, 500);
      } catch {
        drop(socket);
        if (!sockets.size) warmBackup();
      }
    };
    socket.onmessage = ({ data }) => {
      if (!sockets.has(socket)) return;
      if (!active && (data === 'ready' || data === 'ready:warm')) {
        if (standby?.hasHeadStart()) {
          stopBackup();
          for (const candidate of sockets) drop(candidate);
          return;
        }
        active = socket;
        standby?.close();
        standby = undefined;
        stopBackup();
        for (const other of sockets) if (other !== active) drop(other);
        // Older gateways reply "ready" and expect only a final transcript.
        if (data === 'ready:warm') {
          try {
            socket.send('warm');
          } catch {
            drop(socket);
            active = undefined;
            warmBackup();
          }
        }
        return;
      }
      if (!committed || socket !== active) return close();
      if (data === 'done') {
        sink?.close();
        sink = undefined;
        return close();
      }
      if (typeof data === 'string') sink?.enqueue(encoder.encode(data));
      else if (data instanceof ArrayBuffer) sink?.enqueue(new Uint8Array(data));
      else close();
    };
  }
  signal.addEventListener('abort', close, { once: true });
  connect();
  if (closed) return;
  return {
    close,
    checkStandby() {
      const candidate = standby;
      candidate?.check(() => {
        if (active || closed || committed || standby !== candidate) return;
        standby = undefined;
        warmBackup();
      });
    },
    matches(next: string, session: AbortSignal) {
      return (
        !closed &&
        !committed &&
        !signal.aborted &&
        signal === session &&
        next === context &&
        Date.now() - openedAt < 15000
      );
    },
    async send(current: string, text: string) {
      if (committed) throw new Error('Voice turn already sent');
      if (current !== context || closed || signal.aborted) {
        close();
        return;
      }
      if (!active || active.readyState !== WebSocket.OPEN) {
        const result = standby?.commit(text);
        if (result) {
          weakUntil.set(signal, Date.now() + 30000);
          committed = true;
          standby = undefined;
        }
        close();
        return result;
      }
      committed = true;
      clearTimeout(timer);
      timer = setTimeout(close, 45000);
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          sink = c;
        },
        cancel() {
          sink = undefined;
          close();
        },
      });
      try {
        active.send(JSON.stringify({ text }));
      } catch {
        close();
        return;
      }
      return new Response(stream, {
        headers: {
          'Content-Type': 'application/x-ndjson',
          'X-Aitalk-Audio': 'binary',
        },
      });
    },
  };
}

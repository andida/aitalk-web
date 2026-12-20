// Both attempts can prepare the lesson, but only one can receive speech.
// Never retry a transcript after handing it to a socket.
export const turnChannelPath = '/api/aitalk/voice-channel';
const slowHandshakeMs = 1450;

export function openTurnChannel(context: string, signal: AbortSignal) {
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
  } catch {
    return;
  }

  const sockets = new Set<WebSocket>();
  let active: WebSocket | undefined;
  let committed = false;
  let closed = false;
  let attempts = 0;
  let sink: ReadableStreamDefaultController<Uint8Array> | undefined;
  const encoder = new TextEncoder();
  let timer = setTimeout(close, 65000);
  // A black-holed upgrade may never emit an error during a recording.
  // Keep the first attempt alive in case it finishes just after the timer.
  const backup = setTimeout(connect, slowHandshakeMs);
  let greeting: ReturnType<typeof setTimeout> | undefined;
  function stopBackup() {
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
      if (!sockets.size) close();
      return;
    }
    sockets.add(socket);
    socket.onclose = ({ code }) => {
      if (!sockets.has(socket)) return;
      drop(socket);
      if (committed || code === 1008) return close();
      if (active === socket) active = undefined;
      if (sockets.size) return;
      if (attempts === 2 || ![1006, 1012, 1013].includes(code)) return close();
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
        if (!sockets.size) close();
      }
    };
    socket.onmessage = ({ data }) => {
      if (!sockets.has(socket)) return;
      if (!active && data === 'ready') {
        active = socket;
        stopBackup();
        for (const other of sockets) if (other !== active) drop(other);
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
    send(current: string, text: string) {
      if (committed) throw new Error('Voice turn already sent');
      if (
        current !== context ||
        closed ||
        !active ||
        active.readyState !== WebSocket.OPEN ||
        signal.aborted
      ) {
        close();
        return;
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

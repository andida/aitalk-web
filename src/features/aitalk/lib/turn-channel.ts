// A channel is single-use. The client never retries automatically after
// handing off text, even if the socket breaks before the first response.
export const turnChannelPath = '/api/aitalk/voice-channel';
export function openTurnChannel(context: string, signal: AbortSignal) {
  if (
    signal.aborted ||
    context.length > 128000 ||
    typeof WebSocket === 'undefined'
  )
    return;
  let socket: WebSocket;
  let url: URL;
  try {
    url = new URL(turnChannelPath, location.href);
    if (url.protocol !== 'https:') return;
    url.protocol = 'wss:';
    socket = new WebSocket(url);
  } catch {
    return;
  }

  let phase: 'opening' | 'waiting' | 'ready' | 'sent' | 'closed' = 'opening';
  let sink: ReadableStreamDefaultController<Uint8Array> | undefined;
  let timer = setTimeout(close, 65000);
  const encoder = new TextEncoder();
  let retried = false;
  function detach() {
    socket.onmessage = socket.onopen = socket.onclose = socket.onerror = null;
  }
  function close() {
    if (phase === 'closed') return;
    phase = 'closed';
    clearTimeout(timer);
    signal.removeEventListener('abort', close);
    detach();
    sink?.error(new Error('Voice turn interrupted'));
    sink = undefined;
    socket.close();
  }
  signal.addEventListener('abort', close, { once: true });
  function listen() {
    // A failed handshake emits error then close. Use the close code to
    // avoid retrying normal closures and application-level rejections.
    socket.onclose = ({ code }) => {
      if (
        phase === 'sent' ||
        phase === 'closed' ||
        signal.aborted ||
        retried ||
        ![1006, 1012, 1013].includes(code)
      )
        return close();
      retried = true;
      detach();
      phase = 'opening';
      try {
        socket = new WebSocket(url);
        listen();
      } catch {
        close();
      }
    };
    socket.onopen = () => {
      phase = 'waiting';
      try {
        socket.send(context);
      } catch {
        close();
      }
    };
    socket.onmessage = ({ data }) => {
      if (phase === 'waiting' && data === 'ready') {
        phase = 'ready';
        return;
      }
      if (phase !== 'sent' || typeof data !== 'string') return close();
      if (data === 'done') {
        sink?.close();
        sink = undefined;
        return close();
      }
      sink?.enqueue(encoder.encode(data));
    };
  }
  listen();
  return {
    close,
    send(current: string, text: string) {
      if (
        current !== context ||
        phase !== 'ready' ||
        socket.readyState !== WebSocket.OPEN ||
        signal.aborted
      ) {
        close();
        return;
      }
      phase = 'sent';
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
        socket.send(JSON.stringify({ text }));
      } catch {
        close();
        return;
      }
      return new Response(stream, {
        headers: { 'Content-Type': 'application/x-ndjson' },
      });
    },
  };
}

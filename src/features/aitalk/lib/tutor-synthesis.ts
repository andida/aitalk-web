import { buildAitalkSpeechSsml } from './tts';
import { standardSpeechFormat, type SpeechFormat } from './tutor-speech';

type Speech = Parameters<typeof buildAitalkSpeechSsml>[0];
type Socket = WebSocket & { accept(): void };

const id = () => crypto.randomUUID().replaceAll('-', '');
const config = JSON.stringify({
  context: { system: { name: 'AITalk', version: '1.0' } },
});
type Voice = Pick<Speech, 'name' | 'lang' | 'style'>;
const synthesis = (format: SpeechFormat, voice?: Voice) =>
  JSON.stringify({
    synthesis: {
      ...(voice && {
        input: {
          bidirectionalStreamingMode: true,
          voiceName: voice.name,
          language: voice.lang,
          style: voice.style,
        },
      }),
      audio: {
        metadataOptions: {
          wordBoundaryEnabled: false,
          sentenceBoundaryEnabled: false,
          sessionEndEnabled: true,
        },
        outputFormat: format,
      },
    },
  });

// Azure Speech v1 uses a two-byte big-endian header length for binary
// messages. Metadata and control frames must never enter the MP3 decoder.
function parse(data: string | ArrayBuffer) {
  let headers: string;
  let audio: Uint8Array | undefined;
  if (typeof data === 'string') headers = data.split('\r\n\r\n', 1)[0];
  else {
    const end = 2 + new DataView(data).getUint16(0);
    if (end > data.byteLength) throw Error('Incomplete speech frame');
    headers = new TextDecoder().decode(new Uint8Array(data, 2, end - 2));
    if (end < data.byteLength) audio = new Uint8Array(data, end);
  }
  const path = /^Path:\s*([^\r\n]+)/im.exec(headers)?.[1]?.trim().toLowerCase();
  const request = /^X-RequestId:\s*([a-f0-9]+)/im
    .exec(headers)?.[1]
    ?.toLowerCase();
  return { path, request, audio };
}

// Single-use Worker connection. Overlap the handshake with the model,
// but never send text until a complete, validated line is available.
export function prepareSpeechConnection(
  env: { AZURE_SPEECH_KEY?: string; AZURE_SPEECH_REGION?: string },
  turn: AbortSignal,
  format: SpeechFormat = standardSpeechFormat,
  voice?: Voice
) {
  const key = env.AZURE_SPEECH_KEY?.trim();
  const region = env.AZURE_SPEECH_REGION?.trim() || 'southeastasia';
  if (!key || !/^[a-z0-9]+$/.test(region) || turn.aborted) return;
  const request = id();
  const connect = new AbortController();
  let socket: Socket | undefined;
  let limited: number | undefined;
  let closed = false;
  let used = false;
  let output: ReadableStreamDefaultController<Uint8Array> | undefined;
  let synthesisSignal: AbortSignal | undefined;
  let received = false;
  let requestedContext = false;
  let configured = false;
  // Send only the output format while the tutor is generating its reply.
  // The operation is idempotent regardless of which handshake wins.
  function prime() {
    requestedContext = true;
    if (!socket || configured || closed) return;
    try {
      socket.send(message('synthesis.context', synthesis(format, voice)));
      configured = true;
    } catch {
      stop();
    }
  }
  function finish(ok = false) {
    if (closed) return;
    closed = true;
    turn.removeEventListener('abort', stop);
    synthesisSignal?.removeEventListener('abort', stop);
    if (socket) socket.close(1000);
    else connect.abort();
    if (ok && received) output?.close();
    else output?.error(new Error('Speech interrupted'));
    output = undefined;
  }
  function stop() {
    finish();
  }
  function message(path: string, body: string) {
    const type = path.startsWith('text.')
      ? 'text/plain'
      : path === 'ssml'
        ? 'application/ssml+xml'
        : 'application/json';
    return [
      'Path:' + path,
      'X-RequestId:' + request,
      'X-Timestamp:' + new Date().toISOString(),
      'Content-Type:' + type,
      '',
      body,
    ].join('\r\n');
  }
  turn.addEventListener('abort', stop, { once: true });
  void fetch(
    'https://' +
      region +
      '.tts.speech.microsoft.com' +
      (voice
        ? '/cognitiveservices/websocket/v2'
        : '/tts/cognitiveservices/websocket/v1'),
    {
      signal: connect.signal,
      // Workers rejects 'error' before I/O. Never follow a redirect with the key.
      redirect: 'manual',
      headers: {
        Upgrade: 'websocket',
        'Ocp-Apim-Subscription-Key': key,
        'X-ConnectionId': id(),
      },
    }
  )
    .then(async (res) => {
      const ws = (res as Response & { webSocket?: Socket }).webSocket;
      if (!ws || (res.status >= 300 && res.status < 400)) {
        if (res.status === 429 || res.status === 402) limited = res.status;
        stop();
        await res.body?.cancel();
        return;
      }
      ws.binaryType = 'arraybuffer';
      ws.accept();
      if (closed) return ws.close(1000);
      socket = ws;
      ws.addEventListener('error', stop);
      ws.addEventListener('close', stop);
      ws.addEventListener('message', ({ data }) => {
        if (closed) return;
        try {
          const frame = parse(data);
          if (frame.request && frame.request !== request) return;
          if (frame.path === 'turn.end') return finish(true);
          if (output && frame.path === 'audio' && frame.audio) {
            output.enqueue(frame.audio);
            received = true;
          }
        } catch {
          stop();
        }
      });
      ws.send(message('speech.config', config));
      if (requestedContext) prime();
    })
    .catch(stop);

  const speak = (speech: Speech, signal: AbortSignal) => {
    signal.throwIfAborted();
    turn.throwIfAborted();
    if (used) throw new Error('Speech already requested');
    used = true;
    if (limited) return new Response(null, { status: limited });
    const ws = socket;
    // Never delay a ready line for a slow or failed handshake.
    if (
      closed ||
      !ws ||
      (voice &&
        (voice.name !== speech.name ||
          voice.lang !== speech.lang ||
          voice.style !== speech.style))
    ) {
      stop();
      return;
    }
    prime();
    if (closed) return;
    synthesisSignal = signal;
    signal.addEventListener('abort', stop, { once: true });
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        output = c;
      },
      cancel() {
        output = undefined;
        stop();
      },
    });
    try {
      if (voice) {
        // The v2 context has already selected the voice during inference.
        // Submit the validated line as a single piece to preserve prosody.
        ws.send(message('text.piece', speech.text));
        ws.send(message('text.end', ''));
      } else {
        ws.send(message('ssml', buildAitalkSpeechSsml(speech)));
      }
    } catch {
      output = undefined;
      stop();
      // A failed text.end may follow an accepted text.piece. Never replay it.
      if (voice) throw new Error('Speech send interrupted');
      return;
    }
    return new Response(stream, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'X-Aitalk-Input': voice ? '2' : '1',
      },
    });
  };
  return Object.assign(speak, {
    prime,
    // Reconnect only if a previously open idle socket went away before
    // any text was submitted. Never retry a refusal or a spoken line.
    expired: () => !!socket && closed && !used && !turn.aborted,
  });
}

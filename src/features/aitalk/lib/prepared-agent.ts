export type TutorService = { fetch(request: Request): Promise<Response> };
export type PreparedAgent = (
  body: Record<string, unknown>
) => Promise<Response> | undefined;

// Open the authenticated request while the web server loads the profile.
// Only the final call contains the conversation and learner's words.
export function prepareAgentRequest(
  url: string,
  token: string,
  signal: AbortSignal,
  service?: TutorService
) {
  if (signal.aborted) return;
  const encoder = new TextEncoder();

  let writer: ReadableStreamDefaultController<Uint8Array> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      writer = controller;
      controller.enqueue(encoder.encode('{'));
    },
    cancel() {
      writer = undefined;
    },
  });
  let committed = false;
  const cancel = () => {
    writer?.error(new Error('Cancelled'));
    writer = undefined;
  };
  signal.addEventListener('abort', cancel, { once: true });
  const init = {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/x-ndjson',
      'Content-Type': 'application/json',
      'X-Aitalk-Prepare': '1',
      'X-Aitalk-Timing': '1',
    },
    signal,
    body: stream,
    duplex: 'half',
  } as RequestInit;
  // A service binding avoids a public HTTP round trip and carries the
  // streaming upload directly to the tutor. Respect custom endpoints.
  const direct =
    service && url === 'https://agent.aitalk.im/course-tutor-agent';
  const result = (async () =>
    direct ? service.fetch(new Request(url, init)) : fetch(url, init))()
    .then((response) => {
      if (committed) return response;
      void response.body?.cancel().catch(() => undefined);
      return null;
    })
    .catch(() => null)
    .finally(() => {
      signal.removeEventListener('abort', cancel);
      cancel();
    });
  let configured = false;
  return (context: Record<string, unknown>): PreparedAgent | undefined => {
    signal.throwIfAborted();
    if (configured) throw new Error('Voice turn already configured');
    configured = true;
    const prefix = JSON.stringify(context);
    if (!writer || prefix.length > 64000 || !prefix.endsWith('}')) {
      cancel();
      return;
    }
    // The three chunks form an ordinary JSON request for older servers.
    writer.enqueue(encoder.encode(prefix.slice(1, -1) + ',\n'));
    return (body: Record<string, unknown>) => {
      signal.throwIfAborted();
      if (committed) throw new Error('Voice turn already sent');
      // A failed warm-up is safe to replace only before any speech was sent.
      if (!writer) return;
      const tail = JSON.stringify({
        message: body.message,
        messages: body.messages,
      }).slice(1);
      committed = true;
      writer.enqueue(encoder.encode(tail));
      writer.close();
      writer = undefined;
      return result.then((response) => {
        if (!response) throw new Error('Voice turn interrupted');
        return response;
      });
    };
  };
}

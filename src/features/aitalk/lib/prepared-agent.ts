// Send only static lesson configuration up front. Conversation history and
// the learner's words stay out of this request until the final commit.
export function prepareAgentRequest(
  url: string,
  token: string,
  context: Record<string, unknown>,
  signal: AbortSignal
) {
  if (signal.aborted) return;
  const encoder = new TextEncoder();
  const prefix = JSON.stringify(context);
  if (prefix.length > 64000 || !prefix.endsWith('}')) return;
  let writer: ReadableStreamDefaultController<Uint8Array> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      writer = controller;
      // Both chunks together are still a conventional JSON request.
      controller.enqueue(encoder.encode(prefix.slice(0, -1) + ',\n'));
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
  const result = fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/x-ndjson',
      'Content-Type': 'application/json',
      'X-Aitalk-Prepare': '1',
    },
    signal,
    body: stream,
    duplex: 'half',
  } as RequestInit)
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
}

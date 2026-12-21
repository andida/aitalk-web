// HTTP can split or merge chunks anywhere, including inside a length field.
// Restore the socket's exact message boundaries before parsing JSON or MP3.
const format = 'framed-v1';
const maxPacket = 1024 * 1024;

export function packVoice(response: Response) {
  const body = response.body!.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(packet, controller) {
        if (!packet.length || packet.length > maxPacket)
          throw Error('Invalid voice packet');
        const frame = new Uint8Array(packet.length + 4);
        new DataView(frame.buffer).setUint32(0, packet.length);
        frame.set(packet, 4);
        controller.enqueue(frame);
      },
    })
  );
  const headers = new Headers(response.headers);
  headers.set('Content-Type', 'application/octet-stream');
  headers.set('X-Aitalk-Audio', format);
  return new Response(body, { headers });
}

export function unpackVoice(response: Response) {
  if (
    !response.ok ||
    !response.body ||
    response.headers.get('X-Aitalk-Audio') !== format
  )
    return response;
  const header = new Uint8Array(4);
  let packet: Uint8Array | undefined;
  let written = 0;
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        let offset = 0;
        while (offset < chunk.length) {
          const target = packet ?? header;
          const length = Math.min(
            target.length - written,
            chunk.length - offset
          );
          target.set(chunk.subarray(offset, offset + length), written);
          offset += length;
          written += length;
          if (written !== target.length) continue;
          written = 0;
          if (packet) {
            controller.enqueue(packet);
            packet = undefined;
          } else {
            const size = new DataView(header.buffer).getUint32(0);
            if (!size || size > maxPacket) throw Error('Invalid voice packet');
            packet = new Uint8Array(size);
          }
        }
      },
      flush() {
        if (written || packet) throw Error('Interrupted voice packet');
      },
    })
  );
  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  headers.set('Content-Type', 'application/x-ndjson');
  headers.set('X-Aitalk-Audio', 'binary');
  return new Response(body, { headers });
}

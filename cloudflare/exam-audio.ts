// The static asset binding can ignore Range, including Safari's bytes=0-1 probe.
export async function serveExamAudio(
  request: Request,
  assets: { fetch(request: Request): Promise<Response> }
) {
  const asset = await assets.fetch(request);
  if (
    asset.status !== 200 ||
    !asset.headers.get('content-type')?.startsWith('audio/mpeg')
  )
    return asset;

  const headers = new Headers(asset.headers);
  headers.set('Accept-Ranges', 'bytes');
  const range = /^bytes=(\d*)-(\d*)$/i.exec(
    request.headers.get('Range')?.trim() ?? ''
  );
  const validator = request.headers.get('If-Range');
  if (
    request.method !== 'GET' ||
    !range ||
    !(range[1] || range[2]) ||
    (validator &&
      validator !== headers.get('ETag') &&
      validator !== headers.get('Last-Modified'))
  ) {
    return new Response(asset.body, { headers });
  }

  // Stream open-ended requests from the start. Buffer only for a slice of
  // these small prerecorded clips, or when the binding omits Content-Length.
  const size = Number(headers.get('Content-Length'));
  const streamAll = size > 0 && range[1] === '0' && !range[2];
  const data = streamAll ? null : await asset.arrayBuffer();
  const length = data?.byteLength ?? size;
  const start = range[1]
    ? Number(range[1])
    : Math.max(0, length - Number(range[2]));
  const end =
    range[1] && range[2] ? Math.min(length - 1, Number(range[2])) : length - 1;
  if (start > end) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': 'bytes */' + length,
        'Accept-Ranges': 'bytes',
      },
    });
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + length);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(data ? data.slice(start, end + 1) : asset.body, {
    status: 206,
    headers,
  });
}

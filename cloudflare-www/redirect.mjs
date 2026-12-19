// This Worker is bound exclusively to www. No app credentials or origin fetch.
export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.hostname !== 'www.aitalk.im')
      return new Response(null, { status: 404 });
    url.protocol = 'https:';
    url.hostname = 'aitalk.im';
    url.port = '';
    return Response.redirect(url.href, 301);
  },
};

// Only used for old bookmarks. Never forward to another origin, an API or the retired form.
export function resumePath(value: string | null, fallback = '/app') {
  if (!value || !/^\/(?!\/)/.test(value) || /[\\\u0000-\u001F]/.test(value))
    return fallback;
  const url = new URL(value, 'https://aitalk.im');
  if (
    url.origin !== 'https://aitalk.im' ||
    url.pathname.startsWith('//') ||
    /^(?:\/(?:zh|en))?\/(?:api|practice-access)(?:\/|$)/.test(url.pathname)
  )
    return fallback;
  return url.pathname + url.search + url.hash;
}

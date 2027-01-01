// A self-declared practice mode, never an authentication or billing credential.
export const accessKey = 'aitalk_practice_v1';
export type Mode = 'limited' | 'guided' | 'adult';

export function practiceMode(age: string): Mode | null {
  if (!/^\d{1,3}$/.test(age) || Number(age) > 120) return null;
  return Number(age) < 13 ? 'limited' : Number(age) < 18 ? 'guided' : 'adult';
}

export function readMode(cookies: string): Mode | null {
  const matches = cookies
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.startsWith(accessKey + '='));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(accessKey.length + 1);
  return value === 'adult' || value === 'guided' || value === 'limited'
    ? value
    : null;
}

export function checkPath(path: string) {
  return (
    '/practice-access?lang=' +
    (path.startsWith('/zh/') ? 'zh' : 'en') +
    '&next=' +
    encodeURIComponent(path)
  );
}

export function resumePath(value: string | null) {
  if (!value || !/^\/(?!\/)/.test(value) || /[\\\u0000-\u001F]/.test(value))
    return '/app';
  const url = new URL(value, 'https://aitalk.im');
  if (
    url.origin !== 'https://aitalk.im' ||
    url.pathname.startsWith('//') ||
    /^(?:\/api|\/practice-access)(?:\/|$)/.test(url.pathname)
  )
    return '/app';
  return url.pathname + url.search + url.hash;
}

export function requireAdultPractice() {
  if (readMode(document.cookie) === 'adult') return true;
  location.assign(
    checkPath(location.pathname + location.search + location.hash)
  );
  return false;
}

export function gatedAPI(pathname: string) {
  return /^\/api\/aitalk\/(?:voice-channel|voice-standby|tutor-turn|azure-speech-token|speech-to-text|text-speech|billing(?:\/(?:checkout|portal))?)\/?$/.test(
    pathname
  );
}

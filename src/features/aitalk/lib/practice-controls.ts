export const speechSpeeds = ['0.6', '0.8', '1', '1.2'] as const;
export function speechSpeed(value: string) {
  return speechSpeeds.find((rate) => rate === value) ?? '1';
}

export function recordingTime(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 60), whole % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

export function nearLatest(
  pane: Pick<HTMLElement, 'scrollTop' | 'clientHeight' | 'scrollHeight'>
) {
  return pane.scrollHeight - pane.clientHeight - pane.scrollTop <= 48;
}

export function recordingGesture(
  elapsed: number,
  rise: number,
  interrupted: boolean
) {
  if (interrupted || rise >= 56) return 'discard';
  return elapsed < 300 ? 'continue' : 'review';
}

export function addSuggestedReply(draft: string, example: string) {
  const existing = draft.trimEnd();
  if (!existing) return example;
  if (
    existing.endsWith(example) &&
    /(?:^|\s)$/.test(existing.slice(0, -example.length))
  )
    return draft;
  return draft + (existing === draft ? ' ' : '') + example;
}

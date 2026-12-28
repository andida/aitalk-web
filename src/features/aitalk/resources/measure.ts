export function wordCount(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}
export function estimate(words: number, rate: number, pause: number) {
  if (
    !Number.isInteger(words) ||
    words < 0 ||
    !Number.isFinite(rate) ||
    rate < 40 ||
    rate > 300 ||
    !Number.isFinite(pause) ||
    pause < 0 ||
    pause > 600
  )
    return null;
  return words ? Math.ceil((words * 60) / rate + pause) : 0;
}
export function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

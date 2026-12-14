export type StudyDay = { date: string; today_count: number | null };

export function dayKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

const activityKey = (userId: string) =>
  'aitalk.studyActivity.' + userId.toLowerCase();

export function deviceDays(userId: string): StudyDay[] {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(activityKey(userId)) || '{}'
    );
    return Object.entries(parsed).flatMap(([date, count]) =>
      typeof count === 'number' && Number.isSafeInteger(count) && count > 0
        ? [{ date, today_count: count }]
        : []
    );
  } catch {
    return [];
  }
}

export function recordPractice(userId: string, date = new Date()) {
  try {
    const counts = Object.fromEntries(
      deviceDays(userId).map((row) => [row.date, row.today_count])
    );
    const today = dayKey(date);
    counts[today] = (counts[today] || 0) + 1;
    localStorage.setItem(activityKey(userId), JSON.stringify(counts));
  } catch {
    /* Private browsing may block storage. */
  }
}

export function studySummary(rows: StudyDay[], today: Date) {
  const counts = new Map<string, number>();
  const todayKey = dayKey(today);
  for (const { date, today_count: count } of rows) {
    if (!count || count < 1 || !date) continue;
    // Date-only values are local study days. Timestamps represent instants.
    const key = date.length === 10 ? date : dayKey(new Date(date));
    const parsed = new Date(key + 'T12:00:00');
    if (
      key > todayKey ||
      !Number.isFinite(parsed.getTime()) ||
      dayKey(parsed) !== key
    )
      continue;
    counts.set(key, (counts.get(key) || 0) + count);
  }
  let best = 0,
    run = 0;
  let previous = '';
  for (const key of [...counts.keys()].sort()) {
    const yesterday = new Date(key + 'T12:00:00');
    yesterday.setDate(yesterday.getDate() - 1);
    run = previous === dayKey(yesterday) ? run + 1 : 1;
    best = Math.max(best, run);
    previous = key;
  }
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const current =
    previous === todayKey || previous === dayKey(yesterday) ? run : 0;
  return { counts, current, best };
}

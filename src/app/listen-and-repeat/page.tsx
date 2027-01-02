import { RepeatPractice } from './repeat-practice';

export default async function ListenAndRepeat({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  return <RepeatPractice zh={(await searchParams).lang === 'zh'} />;
}

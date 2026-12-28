import type { Scene } from './scenarios';

export const heading = 'mb-5 text-2xl font-semibold tracking-tight sm:text-3xl';
export const body = 'leading-7 text-zinc-700 dark:text-zinc-300';
export const card =
  'rounded-3xl border border-zinc-950/10 bg-white p-5 sm:p-7 dark:border-white/15 dark:bg-zinc-900';
export const inline =
  'font-semibold text-emerald-800 underline underline-offset-4 dark:text-emerald-300';
export function Steps({ rows }: { rows: string[][] }) {
  return (
    <div className="divide-y divide-zinc-300 dark:divide-white/15">
      {rows.map(([title, desc]) => (
        <div
          key={title}
          className="grid items-start gap-2 py-5 sm:grid-cols-[1fr_2fr] sm:gap-8"
        >
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className={body}>{desc}</p>
        </div>
      ))}
    </div>
  );
}
export function Script({ scene: s, zh }: { scene: Scene; zh: boolean }) {
  const l = zh ? 1 : 0;
  return (
    <article className={card + ' space-y-4'}>
      <h3 className="text-xl font-semibold">{s.name[l]}</h3>
      <div lang="en" className="space-y-3">
        {[s.prompt, s.reply, s.followUp, s.followReply].map((line, i) => (
          <p
            key={line}
            className={
              i % 2
                ? 'ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-emerald-100 px-4 py-3 text-emerald-950'
                : 'mr-8 font-medium'
            }
          >
            {line}
          </p>
        ))}
      </div>
      <p className={body}>{s.listenFor[l]}</p>
      <p className={body}>
        <strong>{zh ? '换个条件再试。' : 'Try a variation. '}</strong>
        {s.change[l]}
      </p>
    </article>
  );
}

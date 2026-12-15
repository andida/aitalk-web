export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto max-w-6xl space-y-6 p-5 md:ml-72 md:p-10"
    >
      <div className="h-8 w-44 rounded-xl bg-emerald-100 dark:bg-emerald-950" />
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-36 animate-pulse rounded-3xl bg-zinc-100 motion-reduce:animate-none dark:bg-white/10"
        />
      ))}
    </main>
  );
}

'use client';

import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

// Owned by the signed-in layout, never persisted to disk or shared across tabs.
// Only UI preferences live here. Progress and conversations have their own owners.
const Memory = createContext<Map<string, unknown> | null>(null);

export function TabMemory({ children }: { children: ReactNode }) {
  const [values] = useState(() => new Map<string, unknown>());
  return <Memory.Provider value={values}>{children}</Memory.Provider>;
}

export function useTabValue<T extends boolean | string>(
  key: string,
  fallback: T
) {
  const memory = useContext(Memory);
  const [value, setValue] = useState<T>(
    () => (memory?.get(key) as T | undefined) ?? fallback
  );
  useLayoutEffect(() => {
    memory?.set(key, value);
  }, [memory, key, value]);
  return [value, setValue] as const;
}

export function LessonUnit({
  memoryKey,
  open,
  ...props
}: ComponentProps<'details'> & { memoryKey: string }) {
  const [expanded, setExpanded] = useTabValue(memoryKey, Boolean(open));
  return (
    <details
      {...props}
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    />
  );
}

// Mount alongside the real list, after its loading boundary resolves.
export function TabScroll({ tab }: { tab: 'lessons' | 'explore' | 'me' }) {
  const memory = useContext(Memory);
  useLayoutEffect(() => {
    if (!memory) return;
    const key = 'scroll:' + tab;
    const saved = memory.get(key);
    const frame = requestAnimationFrame(() => {
      if (!location.hash && typeof saved === 'number')
        window.scrollTo({ top: saved, behavior: 'instant' });
    });
    return () => {
      cancelAnimationFrame(frame);
      memory.set(key, window.scrollY);
    };
  }, [memory, tab]);
  return null;
}

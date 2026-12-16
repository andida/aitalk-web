'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLocale } from 'next-intl';

import { Link } from '@/core/i18n/navigation';

type Scope = { userId: string; language: string };

function storageKey({ userId, language }: Scope) {
  return JSON.stringify(['aitalk.tutor', userId, language]);
}

export function readTutor(scope: Scope) {
  try {
    return localStorage.getItem(storageKey(scope));
  } catch {
    return null;
  }
}

export function rememberTutor(scope: Scope, id: string) {
  try {
    localStorage.setItem(storageKey(scope), id);
    return true;
  } catch {
    return false;
  }
}

export function TutorLink({
  userId,
  language,
  id,
  children,
  className,
}: Scope & { id: number; children: ReactNode; className?: string }) {
  return (
    <Link
      prefetch={false}
      href={`/practice?tutor=${id}`}
      className={className}
      onClick={() => rememberTutor({ userId, language }, String(id))}
    >
      {children}
    </Link>
  );
}

const subscribe = () => () => {};
export function TutorPreference({
  userId,
  language,
  teachers,
}: Scope & { teachers: { id: number; name: string }[] }) {
  const zh = useLocale() === 'zh';
  const [failed, setFailed] = useState(false);
  const scope = { userId, language };
  const preferred = useSyncExternalStore(
    subscribe,
    () => readTutor(scope),
    () => null
  );
  const [selection, setSelection] = useState<string | null>(null);
  const selected =
    teachers.find(
      (teacher) => String(teacher.id) === (selection ?? preferred)
    ) ?? teachers[0];
  if (!selected) return null;
  return (
    <div>
      <label className="flex min-h-11 items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-3 py-2 font-bold dark:bg-white/10">
        <span className="text-zinc-600 dark:text-zinc-300">
          {zh ? '我的导师' : 'My tutor'}
        </span>
        <select
          className="max-w-[65%] truncate bg-transparent text-right"
          value={selected.id}
          onChange={(event) => {
            const id = event.target.value;
            const saved = rememberTutor(scope, id);
            setFailed(!saved);
            if (saved) setSelection(id);
          }}
        >
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.name}
            </option>
          ))}
        </select>
      </label>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {zh
            ? '浏览器未能保存导师设置。'
            : 'Your browser could not save this preference.'}
        </p>
      )}
    </div>
  );
}

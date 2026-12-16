'use client';

import { Loader2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';

export function LessonSubmit({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={
        className + ' relative disabled:cursor-wait disabled:opacity-70'
      }
    >
      {children}
      {pending && (
        <Loader2
          aria-hidden
          className="absolute right-1 size-4 animate-spin motion-reduce:animate-none"
        />
      )}
    </button>
  );
}

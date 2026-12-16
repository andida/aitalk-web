import { Suspense } from 'react';

// Keep independent server reads out of the critical path of their siblings.
export function Deferred<T>({
  data,
  children,
  fallback = '…',
}: {
  data: Promise<T>;
  children: (value: T) => React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <Result data={data}>{children}</Result>
    </Suspense>
  );
}
async function Result<T>({
  data,
  children,
}: {
  data: Promise<T>;
  children: (value: T) => React.ReactNode;
}) {
  return children(await data);
}

import type { ReactNode } from 'react';

import '@/config/style/global.css';

export const metadata = {
  title: 'AITalk',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

// Separate from the marketing layout so this screen has no analytics or account bootstrap.
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

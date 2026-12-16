import type { ReactNode } from 'react';
import { Wordmark } from '@/components/wordmark';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-12 lg:px-16">
        <Wordmark />
        <main className="mx-auto w-full max-w-sm py-12 lg:my-auto">{children}</main>
      </div>
      <aside className="hidden bg-lime text-ground lg:flex lg:flex-col lg:justify-end lg:p-16">
        <p className="font-display text-[clamp(3.5rem,5.5vw,6rem)] leading-[0.95] font-bold tracking-tight">
          Play people,
          <br />
          not the house.
        </p>
      </aside>
    </div>
  );
}

import type { ReactNode } from 'react';
import { Wordmark } from '@/components/wordmark';
import { AppNavigation } from '@/features/navigation/app-navigation';

/** The frame around every signed-in screen. Each page checks access itself. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pb-20 sm:pb-0">
      <header className="flex items-center justify-between border-b border-line px-6 py-4 sm:px-12 sm:py-3">
        <Wordmark />
        <AppNavigation />
      </header>
      {children}
    </div>
  );
}

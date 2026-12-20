import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { Avatar } from '@/components/avatar';
import { ButtonLink } from '@/components/button-link';
import { Wordmark } from '@/components/wordmark';
import { getAccount } from '@/features/accounts/session';
import { SlipDock } from '@/features/esports/components/slip-dock';
import { SlipProvider } from '@/features/esports/slip';
import { AppNavigation } from '@/features/navigation/app-navigation';
import { getCounts } from '@/features/navigation/counts';
import { SideNavigation } from '@/features/navigation/side-navigation';
import { BalanceLink } from '@/features/wallet/components/balance-link';

/**
 * The frame around every screen but the account forms. Visitors can look around, and each
 * page that needs an account checks it itself.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const account = await getAccount();
  return (
    <SlipProvider>
      <div className="pb-20 sm:pb-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-plate px-4 sm:gap-6 sm:px-6">
          <Wordmark />
          <div className="sm:h-full">
            <AppNavigation />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {account ? (
              <>
                <Suspense>
                  <BalanceLink />
                </Suspense>
                <Link
                  href="/account"
                  aria-label="Your account"
                  className="hidden rounded-full sm:block"
                >
                  <Avatar name={account.displayName ?? account.username} className="size-9" />
                </Link>
              </>
            ) : (
              <>
                <ButtonLink variant="secondary" href="/sign-in" className="text-sm">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/register" className="text-sm">
                  Join
                </ButtonLink>
              </>
            )}
          </div>
        </header>
        <p className="border-b border-line bg-plate/70 px-4 py-1 text-center text-xs text-muted sm:px-6">
          <strong className="font-display text-sm tracking-wider text-amber uppercase">
            Test money.
          </strong>{' '}
          Matches marked simulated are invented. Real-money betting opens at launch.
        </p>
        <div className="mx-auto flex max-w-[100rem] items-start">
          <div className="sticky top-14 hidden max-h-[calc(100dvh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r border-line bg-plate/40 px-3 py-5 lg:block lg:min-h-[calc(100dvh-3.5rem)]">
            <Suspense>
              <Sidebar signedIn={account !== null} />
            </Suspense>
          </div>
          <div className="min-w-0 flex-1">{children}</div>
          <SlipDock signedIn={account !== null} />
        </div>
      </div>
    </SlipProvider>
  );
}

async function Sidebar({ signedIn }: { signedIn: boolean }) {
  return <SideNavigation counts={await getCounts()} signedIn={signedIn} />;
}

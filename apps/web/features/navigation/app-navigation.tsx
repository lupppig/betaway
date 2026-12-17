'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isWithin, MAIN } from './destinations';

/** In the header on larger screens, and within thumb reach at the bottom on phones. */
export function AppNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:h-full sm:border-0 sm:bg-transparent sm:pb-0"
    >
      <ul className="grid h-full grid-cols-5 sm:flex">
        {MAIN.map(({ href, label, icon: Icon }) => {
          const current = isWithin(pathname, href);
          return (
            <li key={href} className={href === '/account' ? 'sm:hidden' : ''}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted -outline-offset-2 transition-colors duration-150 hover:text-ink aria-[current=page]:text-brand sm:h-full sm:px-3 sm:text-sm sm:font-bold sm:aria-[current=page]:text-ink sm:aria-[current=page]:shadow-[inset_0_-3px_var(--color-brand)]"
              >
                <Icon
                  aria-hidden
                  weight={current ? 'fill' : 'regular'}
                  className="size-5 sm:hidden"
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

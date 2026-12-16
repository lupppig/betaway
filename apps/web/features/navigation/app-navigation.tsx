'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const DESTINATIONS = [
  { href: '/home', label: 'Home' },
  { href: '/rooms', label: 'Rooms' },
  { href: '/record', label: 'Record' },
  { href: '/live', label: 'Live' },
  { href: '/account', label: 'Account' },
];

const isWithin = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** In the header on larger screens, and within thumb reach at the bottom on phones. */
export function AppNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:pb-0"
    >
      <ul className="grid grid-cols-5 sm:flex sm:gap-2">
        {DESTINATIONS.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isWithin(pathname, href) ? 'page' : undefined}
              className="flex min-h-14 items-center justify-center rounded-md font-medium text-muted transition-colors duration-150 -outline-offset-2 hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-lime sm:min-h-11 sm:px-4"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

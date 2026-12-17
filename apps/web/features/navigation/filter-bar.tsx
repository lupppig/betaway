import Link from 'next/link';
import type { Destination } from './destinations';

interface FilterBarProps {
  label: string;
  /** The page without a filter. */
  all: string;
  items: (Destination & { game: string })[];
  selected: string | null;
}

/** Filters a page by game where there is no room for the side navigation. */
export function FilterBar({ label, all, items, selected }: FilterBarProps) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:hidden">
      <ul className="flex w-max gap-2">
        {[{ href: all, label: 'All', game: null }, ...items].map(({ href, label, game }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={selected === game ? 'page' : undefined}
              className="flex min-h-11 items-center rounded-full bg-surface-raised px-4 text-sm font-bold whitespace-nowrap aria-[current=page]:bg-brand aria-[current=page]:text-ground"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

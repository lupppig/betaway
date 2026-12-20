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
      <ul className="flex w-max gap-1">
        {[{ href: all, label: 'All', game: null }, ...items].map(({ href, label, game }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={selected === game ? 'page' : undefined}
              className="plate flex min-h-10 items-center bg-plate px-5 font-display text-base font-bold tracking-wider whitespace-nowrap uppercase transition-colors duration-150 hover:bg-surface-raised aria-[current=page]:bg-brand aria-[current=page]:text-plate"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

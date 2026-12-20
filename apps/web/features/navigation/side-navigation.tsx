'use client';

import type { EventGame, Game } from '@betaway/contracts';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ESPORT_EVENTS,
  isWithin,
  PLAYER_GAMES,
  SPORT_EVENTS,
  YOURS,
  type Destination,
} from './destinations';

export interface Counts {
  live: Partial<Record<EventGame, number>>;
  open: Partial<Record<Game, number>>;
}

/** Everything to bet on and play, with what is happening in each. Beside the page on wide screens. */
export function SideNavigation({ counts, signedIn }: { counts: Counts; signedIn: boolean }) {
  const pathname = usePathname();
  const game = useSearchParams().get('game');
  const filtered = (path: string, value: string) => pathname === path && game === value;
  return (
    <nav aria-label="Markets and games" className="space-y-6 text-sm">
      {[
        { title: 'Sports', items: SPORT_EVENTS },
        { title: 'Esports', items: ESPORT_EVENTS },
      ]
        .filter(({ items }) => items.length > 0)
        .map(({ title, items }) => (
          <Group key={title} title={title}>
            {items.map((item) => (
              <Item
                key={item.href}
                item={item}
                current={filtered('/', item.game)}
                count={counts.live[item.game]}
                countLabel="live"
              />
            ))}
          </Group>
        ))}
      <Group title="Games for stakes">
        {PLAYER_GAMES.map((item) => (
          <Item
            key={item.href}
            item={item}
            current={filtered('/games', item.game)}
            count={counts.open[item.game]}
            countLabel="open"
          />
        ))}
      </Group>
      {signedIn && (
        <Group title="Your account">
          {YOURS.map((item) => (
            <Item key={item.href} item={item} current={isWithin(pathname, item.href)} />
          ))}
        </Group>
      )}
    </nav>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="px-3 pb-1 text-sm font-bold tracking-widest text-muted">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

interface ItemProps {
  item: Destination;
  current: boolean;
  count?: number | undefined;
  countLabel?: string;
}

function Item({ item: { href, label, icon: Icon }, current, count, countLabel }: ItemProps) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? 'page' : undefined}
        className="flex min-h-10 items-center gap-3 rounded-sm px-3 font-semibold -outline-offset-2 transition-colors duration-150 hover:bg-surface aria-[current=page]:bg-brand aria-[current=page]:text-plate [&[aria-current=page]_svg]:text-plate"
      >
        <Icon aria-hidden weight="fill" className="size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && count > 0 && (
          <span className="text-xs font-bold whitespace-nowrap text-muted tabular-nums">
            {count} {countLabel}
          </span>
        )}
      </Link>
    </li>
  );
}

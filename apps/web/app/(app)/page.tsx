import { OFFERED_GAMES, type EsportsEventResponse } from '@betaway/contracts';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/button-link';
import { RefreshEvery } from '@/components/refresh-every';
import { TextLink } from '@/components/text-link';
import { getAccount } from '@/features/accounts/session';
import { EventList } from '@/features/esports/components/event-list';
import { FeaturedEvent } from '@/features/esports/components/featured-event';
import { getEvents } from '@/features/esports/data';
import { GAME_NAMES } from '@/features/esports/text';
import { OpenChallenges } from '@/features/lobby/components/open-challenges';
import { getLobby } from '@/features/lobby/data';
import { ESPORT_EVENTS, SPORT_EVENTS } from '@/features/navigation/destinations';
import { FilterBar } from '@/features/navigation/filter-bar';

const CHALLENGES_SHOWN = 5;

/** The betting front page, open to visitors. */
export default async function SportsbookPage({ searchParams }: PageProps<'/'>) {
  const { game: asked } = await searchParams;
  const game = OFFERED_GAMES.find((option) => option === asked) ?? null;
  const [account, events, lobby] = await Promise.all([getAccount(), getEvents(), getLobby()]);
  // A game that is switched off can still have events that were made before. Their bets stay
  // in My bets.
  const shown = (list: EsportsEventResponse[]) =>
    list.filter((event) => (game ? event.game === game : OFFERED_GAMES.includes(event.game)));
  const live = shown(events.live);
  const upcoming = shown(events.upcoming);
  const finished = shown(events.finished);
  const none = live.length + upcoming.length + finished.length === 0;
  const featured = live.toSorted((a, b) => moneyOn(b) - moneyOn(a))[0];

  return (
    <main className="space-y-7 px-4 py-5 sm:px-6">
      <RefreshEvery seconds={5} />
      {account ? (
        <h1 className="sr-only">Football betting</h1>
      ) : (
        <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <div>
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
              Bet against people, not the house
            </h1>
            <p className="mt-1 max-w-2xl text-muted">
              Take the odds another player offers, or set your own. Escrow holds both stakes.
            </p>
          </div>
          <ButtonLink href="/register">Create account</ButtonLink>
        </header>
      )}
      <FilterBar
        label="Sports"
        all="/"
        items={[...SPORT_EVENTS, ...ESPORT_EVENTS]}
        selected={game}
      />
      {none ? (
        <p className="rounded-lg bg-surface px-4 py-5 text-muted">No football matches right now.</p>
      ) : (
        <>
          {featured && <FeaturedEvent event={featured} />}
          <Section title={game ? `${GAME_NAMES[game]}, live now` : 'Live now'}>
            <EventList
              events={live.filter(({ id }) => id !== featured?.id)}
              empty={featured ? 'No other match is live.' : 'No match is live.'}
            />
          </Section>
          <Section title="Upcoming">
            <EventList events={upcoming} empty="No match is scheduled." />
          </Section>
        </>
      )}
      {!game && (
        <Section title="Open challenges" action={<TextLink href="/games">All games</TextLink>}>
          <OpenChallenges
            games={lobby.open.slice(0, CHALLENGES_SHOWN)}
            accountId={account?.id ?? null}
          />
        </Section>
      )}
      {!none && (
        <Section title="Results">
          <EventList events={finished} empty="No results yet." />
        </Section>
      )}
    </main>
  );
}

const moneyOn = ({ markets }: EsportsEventResponse) =>
  markets.reduce((sum, { matched }) => sum + matched, 0);

interface SectionProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

function Section({ title, action, children }: SectionProps) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

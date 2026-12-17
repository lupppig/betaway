import type { Metadata } from 'next';
import { RefreshEvery } from '@/components/refresh-every';
import { requireAccount } from '@/features/accounts/session';
import { EventList } from '@/features/esports/components/event-list';
import { RecentBets } from '@/features/esports/components/recent-bets';
import { SimulatedNotice } from '@/features/esports/components/simulated-notice';
import { getBets, getEvents } from '@/features/esports/data';

export const metadata: Metadata = { title: 'Live' };

export default async function LivePage() {
  await requireAccount();
  const [events, bets] = await Promise.all([getEvents(), getBets()]);
  const simulated = Object.values(events).some((list) => list.some((event) => event.simulated));
  return (
    <main className="mx-auto max-w-4xl px-6 py-10 sm:px-12 lg:py-14">
      <RefreshEvery seconds={5} />
      <h1 className="fade-up mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
        Esports betting
      </h1>
      <p className="mb-3 max-w-2xl text-lg text-muted">
        Bet against other players, not against Betaway. Take the odds someone offers, or set your
        own and wait for a taker.
      </p>
      {simulated && <SimulatedNotice />}
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">In-play</h2>
        <EventList events={events.live} empty="No match is live. The next ones are below." />
      </section>
      {bets.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold">Your latest bets</h2>
          <RecentBets bets={bets.slice(0, 10)} />
        </section>
      )}
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">Pre-match</h2>
        <EventList events={events.upcoming} empty="No match is scheduled." />
      </section>
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">Results</h2>
        <EventList events={events.finished} empty="No results yet." />
      </section>
    </main>
  );
}

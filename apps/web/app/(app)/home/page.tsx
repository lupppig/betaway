import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button-link';
import { RefreshEvery } from '@/components/refresh-every';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { CoinToss } from '@/features/coin-toss/coin-toss';
import { EventList } from '@/features/esports/components/event-list';
import { SimulatedNotice } from '@/features/esports/components/simulated-notice';
import { getEvents } from '@/features/esports/data';

export const metadata: Metadata = { title: 'Home' };

export default async function HomePage() {
  const account = await requireAccount();
  const { live } = await getEvents();

  return (
    <main className="grid lg:min-h-[calc(100dvh-4.25rem)] lg:grid-cols-[1fr_26rem] lg:grid-rows-[auto_1fr]">
      <div className="px-6 py-10 sm:px-12 lg:pt-14">
        <h1 className="fade-up text-4xl leading-tight font-bold tracking-tight break-words sm:text-5xl">
          Welcome, {account.displayName ?? account.username}
        </h1>
        <p className="mt-4 max-w-lg text-lg text-muted">
          Open a room, invite up to seven friends and play chess, checkers, Ludo,
          rock-paper-scissors or a dice duel on a video call.
        </p>
        <ButtonLink href="/rooms" className="mt-7">
          Go to your rooms
        </ButtonLink>
      </div>
      <CoinToss
        messages={{ won: 'Caller wins.', lost: 'Caller loses.' }}
        players={{ caller: 'Caller', opponent: 'Opponent' }}
        className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
      />
      <section className="px-6 py-10 sm:px-12 lg:pt-4">
        <div className="mb-4 flex items-baseline justify-between gap-6">
          <h2 className="text-2xl font-semibold">In-play</h2>
          <TextLink href="/live">All matches</TextLink>
        </div>
        <RefreshEvery seconds={10} />
        {live.some((event) => event.simulated) && <SimulatedNotice />}
        <div className="mt-4">
          <EventList events={live} empty="No match is live right now." />
        </div>
      </section>
    </main>
  );
}

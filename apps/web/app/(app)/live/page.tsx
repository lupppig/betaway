import type { Metadata } from 'next';
import { requireAccount } from '@/features/accounts/session';
import { LiveEventList, SampleDataNotice } from '@/features/live-events/components/live-event-list';
import { SAMPLE_EVENTS } from '@/features/live-events/sample-events';

export const metadata: Metadata = { title: 'Live' };

const GROUPS = [
  { status: 'live', title: 'In-play' },
  { status: 'upcoming', title: 'Pre-match' },
  { status: 'finished', title: 'Results' },
] as const;

export default async function LivePage() {
  await requireAccount();
  return (
    <main className="mx-auto max-w-4xl px-6 py-10 sm:px-12 lg:py-14">
      <h1 className="fade-up mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
        Live events and odds
      </h1>
      <SampleDataNotice />
      {GROUPS.map(({ status, title }) => (
        <section key={status} className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold">{title}</h2>
          <LiveEventList events={SAMPLE_EVENTS.filter((event) => event.status === status)} />
        </section>
      ))}
    </main>
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { EventScreen } from '@/features/esports/components/event-screen';
import { getBets, getEvent } from '@/features/esports/data';

export const metadata: Metadata = { title: 'Esports match' };

export default async function EventPage({ params }: PageProps<'/live/[id]'>) {
  await requireAccount();
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) notFound();
  const bets = await getBets(event.id);
  return (
    <main className="mx-auto max-w-6xl px-6 py-8 sm:px-12 lg:py-12">
      <p className="mb-6">
        <TextLink href="/live">All matches</TextLink>
      </p>
      <EventScreen initialEvent={event} initialBets={bets} />
    </main>
  );
}

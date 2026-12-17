import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAccount } from '@/features/accounts/session';
import { EventScreen } from '@/features/esports/components/event-screen';
import { getBets, getEvent } from '@/features/esports/data';

export const metadata: Metadata = { title: 'Esports match' };

export default async function EventPage({ params }: PageProps<'/live/[id]'>) {
  const [account, event] = await Promise.all([getAccount(), params.then(({ id }) => getEvent(id))]);
  if (!event) notFound();
  return (
    <main className="px-4 py-5 sm:px-6">
      <EventScreen initialEvent={event} initialBets={account && (await getBets(event.id))} />
    </main>
  );
}

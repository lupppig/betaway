import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TextLink } from '@/components/text-link';
import { requireAccount } from '@/features/accounts/session';
import { MatchPages } from '@/features/records/components/match-pages';
import { getRoomMatches, readBefore } from '@/features/records/data';
import { getRoom } from '@/features/rooms/data';

export const metadata: Metadata = { title: 'Past matches' };

export default async function RoomMatchesPage({
  params,
  searchParams,
}: PageProps<'/rooms/[id]/matches'>) {
  const account = await requireAccount();
  const { id } = await params;
  const before = readBefore(await searchParams);
  const [room, page] = await Promise.all([getRoom(id), getRoomMatches(id, before)]);
  if (!room || !page) notFound();
  return (
    <main className="mx-auto max-w-3xl px-6 py-10 sm:px-12 lg:py-14">
      <TextLink href={`/rooms/${room.id}`}>Back to {room.name}</TextLink>
      <h1 className="mt-6 mb-8 text-4xl font-bold tracking-tight sm:text-5xl">Past matches</h1>
      <MatchPages
        page={page}
        isFirst={before === undefined}
        accountId={account.id}
        path={`/rooms/${room.id}/matches`}
        empty="No match has finished in this room."
      />
    </main>
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAccount } from '@/features/accounts/session';
import { getMessages } from '@/features/chat/data';
import { RecentMatches } from '@/features/records/components/recent-matches';
import { getRoomMatches } from '@/features/records/data';
import { getLatestMatch } from '@/features/matches/data';
import { RoomScreen } from '@/features/rooms/components/room-screen';
import { getInviteLink, getRoom } from '@/features/rooms/data';
import { getBlockedPlayers } from '@/features/safety/data';

export const metadata: Metadata = { title: 'Room' };

export default async function RoomPage({ params }: PageProps<'/rooms/[id]'>) {
  const account = await requireAccount();
  const room = await getRoom((await params).id);
  if (!room) notFound();
  const [match, messages, past, blocked] = await Promise.all([
    getLatestMatch(room.id),
    getMessages(room.id),
    getRoomMatches(room.id),
    getBlockedPlayers(),
  ]);
  return (
    <RoomScreen
      room={room}
      invite={getInviteLink(room)}
      accountId={account.id}
      initialMatch={match}
      initialMessages={messages}
      blockedIds={blocked.map(({ id }) => id)}
      pastMatches={
        past && (
          <RecentMatches page={past} accountId={account.id} allHref={`/rooms/${room.id}/matches`} />
        )
      }
    />
  );
}

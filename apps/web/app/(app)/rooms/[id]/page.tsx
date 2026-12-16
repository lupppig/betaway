import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAccount } from '@/features/accounts/session';
import { RoomScreen } from '@/features/rooms/components/room-screen';
import { getInviteLink, getRoom } from '@/features/rooms/data';

export const metadata: Metadata = { title: 'Room' };

export default async function RoomPage({ params }: PageProps<'/rooms/[id]'>) {
  const account = await requireAccount();
  const room = await getRoom((await params).id);
  if (!room) notFound();
  return <RoomScreen room={room} invite={getInviteLink(room)} accountId={account.id} />;
}

import type { Metadata } from 'next';
import { requireAccount } from '@/features/accounts/session';
import { CreateRoomForm } from '@/features/rooms/components/create-room-form';
import { RoomList } from '@/features/rooms/components/room-list';
import { getRooms } from '@/features/rooms/data';

export const metadata: Metadata = { title: 'Rooms' };

export default async function RoomsPage() {
  await requireAccount();
  const rooms = await getRooms();
  return (
    <main className="grid max-w-6xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Rooms</h1>
        <p className="mt-1 mb-4 text-muted">
          Every game has a room with chat and calls. Open your own to choose who plays and how the
          prize is split.
        </p>
        <RoomList rooms={rooms} />
      </div>
      <section className="self-start rounded-lg bg-surface p-5">
        <h2 className="mb-4 text-lg font-bold">Open a room</h2>
        <CreateRoomForm />
      </section>
    </main>
  );
}

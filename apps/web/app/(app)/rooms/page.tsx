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
    <main className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-6 py-10 sm:px-12 lg:grid-cols-[1.4fr_1fr] lg:py-14">
      <div>
        <h1 className="mb-8 text-4xl font-bold tracking-tight sm:text-5xl">Rooms</h1>
        <RoomList rooms={rooms} />
      </div>
      <section className="self-start rounded-md bg-surface p-6 sm:p-8">
        <h2 className="mb-5 text-2xl font-semibold">Open a room</h2>
        <CreateRoomForm />
      </section>
    </main>
  );
}

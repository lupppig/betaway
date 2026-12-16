import { ButtonLink } from '@/components/button-link';

export default function RoomNotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-14 sm:px-12">
      <h1 className="text-4xl font-bold tracking-tight">You cannot open this room</h1>
      <p className="mt-4 mb-8 text-lg text-muted">
        The host closed it or removed you, or you never joined. To join a room, use an invite link
        from its host.
      </p>
      <ButtonLink href="/rooms">Go to your rooms</ButtonLink>
    </main>
  );
}

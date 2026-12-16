import type { RoomResponse } from '@betaway/contracts';
import Link from 'next/link';
import { nameOf } from '@/lib/names';
import { Seats } from './seats';

export function RoomList({ rooms }: { rooms: RoomResponse[] }) {
  if (rooms.length === 0) {
    return (
      <p className="border-y border-line py-8 text-muted">
        You are not in any room. Open one and invite your opponent, or use an invite link from a
        friend.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rooms.map(({ id, name, members }) => {
        const connected = members.filter((member) => member.connected).length;
        return (
          <li key={id}>
            <Link
              href={`/rooms/${id}`}
              className="group block py-5 transition-colors duration-150 hover:bg-surface"
            >
              <div className="flex items-baseline justify-between gap-6">
                <span className="font-display text-2xl font-semibold break-words group-hover:text-lime">
                  {name}
                </span>
                {connected > 0 && (
                  <span className="shrink-0 font-semibold text-lime tabular-nums">
                    {connected} in the call
                  </span>
                )}
              </div>
              <p className="mt-1 mb-3 break-words text-muted">{members.map(nameOf).join(', ')}</p>
              <Seats taken={members.length} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

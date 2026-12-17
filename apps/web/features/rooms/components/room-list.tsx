import type { RoomResponse } from '@betaway/contracts';
import Link from 'next/link';
import { nameOf } from '@/lib/names';
import { Seats } from './seats';

export function RoomList({ rooms }: { rooms: RoomResponse[] }) {
  if (rooms.length === 0) {
    return (
      <p className="rounded-lg bg-surface px-4 py-6 text-muted">
        You are not in any room. Open one and invite your opponent, or use someone’s invite link.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line rounded-lg bg-surface">
      {rooms.map(({ id, name, members }) => {
        const connected = members.filter((member) => member.connected).length;
        return (
          <li key={id}>
            <Link
              href={`/rooms/${id}`}
              className="group block px-4 py-3 transition-colors duration-150 hover:bg-surface-raised/50"
            >
              <div className="flex items-baseline justify-between gap-6">
                <span className="text-lg font-bold break-words group-hover:text-brand">{name}</span>
                {connected > 0 && (
                  <span className="shrink-0 font-semibold text-positive tabular-nums">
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

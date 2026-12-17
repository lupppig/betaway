import { ROOM_CAPACITY } from '@betaway/contracts';

/** How many of a room's seats are taken. */
export function Seats({ taken }: { taken: number }) {
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: ROOM_CAPACITY }, (_, seat) => (
          <span
            key={seat}
            className={`size-2.5 rounded-full border-2 ${seat < taken ? 'border-ink bg-ink' : 'border-control'}`}
          />
        ))}
      </div>
      <p className="text-sm text-muted tabular-nums">
        {taken} of {ROOM_CAPACITY} in the room
      </p>
    </div>
  );
}

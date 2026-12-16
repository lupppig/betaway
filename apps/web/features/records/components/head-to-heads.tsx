import type { PlayerRecordResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';

type Opponent = PlayerRecordResponse['opponents'][number];

/** This user's wins against each opponent's, in the matches both played. */
export function HeadToHeads({ opponents }: { opponents: Opponent[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {opponents.map((opponent) => (
        <li key={opponent.id} className="flex items-center justify-between gap-6 py-4">
          <div className="min-w-0">
            <p className="text-lg font-semibold break-words">{nameOf(opponent)}</p>
            <p className="text-sm text-muted">
              {opponent.played} {opponent.played === 1 ? 'match' : 'matches'}, {describe(opponent)}
            </p>
          </div>
          <p
            className={`shrink-0 font-display text-3xl font-bold tabular-nums ${opponent.won > opponent.lost ? 'text-lime' : ''}`}
          >
            <span aria-hidden>
              {opponent.won}–{opponent.lost}
            </span>
            <span className="sr-only">
              You won {opponent.won}, they won {opponent.lost}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function describe({ won, lost }: Opponent): string {
  if (won === lost) return 'level';
  return won > lost ? 'you lead' : 'they lead';
}

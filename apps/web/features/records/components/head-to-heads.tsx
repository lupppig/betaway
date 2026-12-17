import type { PlayerRecordResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';

type Opponent = PlayerRecordResponse['opponents'][number];

/** This user's wins against each opponent's, in the matches both played. */
export function HeadToHeads({ opponents }: { opponents: Opponent[] }) {
  return (
    <ul className="divide-y divide-line rounded-lg bg-surface">
      {opponents.map((opponent) => (
        <li key={opponent.id} className="flex items-center justify-between gap-6 px-4 py-3">
          <div className="min-w-0">
            <p className="font-bold break-words">{nameOf(opponent)}</p>
            <p className="text-sm text-muted">
              {opponent.played} {opponent.played === 1 ? 'match' : 'matches'}, {describe(opponent)}
            </p>
          </div>
          <p
            className={`shrink-0 font-display text-2xl font-extrabold tabular-nums ${opponent.won > opponent.lost ? 'text-positive' : ''}`}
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

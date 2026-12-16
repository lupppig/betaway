import type { MatchResponse, RoundResultResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';
import { CHOICE_NAMES, ChoiceSymbol } from './choice-symbol';

interface RoundResultProps {
  result: RoundResultResponse;
  match: MatchResponse;
}

/** What everyone chose in the last round, and the points it gave them. */
export function RoundResult({ result, match }: RoundResultProps) {
  const title = `${result.tieBreak ? 'Tie-break' : `Round ${result.round}`} result`;
  if (result.void) {
    return (
      <p className="rounded-md bg-surface-raised px-4 py-3">
        Nobody chose, so the round is void.
        {match.status === 'PLAYING' &&
          ' It is being played again. If nobody chooses now, the match is cancelled.'}
      </p>
    );
  }
  return (
    <section aria-label={title}>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
        {result.choices.map(({ playerId, choice, points }) => {
          const player = match.players.find(({ id }) => id === playerId);
          return (
            <li
              key={playerId}
              className={`reveal flex flex-col items-center gap-1 rounded-md p-3 text-center ${points > 0 ? 'bg-lime text-ground [--symbol-detail:var(--color-lime)]' : 'bg-surface-raised text-ink [--symbol-detail:var(--color-surface-raised)]'}`}
            >
              {choice ? (
                <ChoiceSymbol choice={choice} className="size-12" />
              ) : (
                <span aria-hidden className="grid size-12 place-items-center text-3xl">
                  –
                </span>
              )}
              <span className="w-full truncate text-sm font-semibold">
                {player ? nameOf(player) : 'Player'}
              </span>
              <span className="text-sm">
                {choice ? CHOICE_NAMES[choice] : 'No choice'}, +{points}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

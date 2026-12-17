import type { Choice, Dice, MatchResponse, RoundResultResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';
import { GAME_TEXT } from '../games';
import { CHOICE_NAMES, ChoiceSymbol } from './choice-symbol';
import { DicePair } from './dice-pair';

interface RoundResultProps {
  result: RoundResultResponse;
  match: MatchResponse;
}

/** What everyone chose or rolled in the last round, and the points it gave them. */
export function RoundResult({ result, match }: RoundResultProps) {
  const title = `${result.tieBreak ? 'Tie-break' : `Round ${result.round}`} result`;
  if (result.void) {
    return (
      <p className="rounded-md bg-surface-raised px-4 py-3">
        Nobody played in time, so the round is void.
        {match.status === 'PLAYING' &&
          ' It is being played again. If nobody plays now, the match is cancelled.'}
      </p>
    );
  }
  return (
    <section aria-label={title}>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
        {result.moves.map(({ playerId, move, points }) => {
          const player = match.players.find(({ id }) => id === playerId);
          return (
            <li
              key={playerId}
              className={`reveal flex flex-col items-center gap-1 rounded-md p-3 text-center ${points > 0 ? 'bg-lime text-ground [--symbol-detail:var(--color-lime)]' : 'bg-surface-raised text-ink [--symbol-detail:var(--color-surface-raised)]'}`}
            >
              {typeof move === 'string' ? (
                <ChoiceSymbol choice={move} className="size-12" />
              ) : move ? (
                <DicePair dice={move} className="h-12 py-1" />
              ) : (
                <span aria-hidden className="grid size-12 place-items-center text-3xl">
                  –
                </span>
              )}
              <span className="w-full truncate text-sm font-semibold">
                {player ? nameOf(player) : 'Player'}
              </span>
              <span className="text-sm">
                {move ? describe(move) : GAME_TEXT[match.game].move.missed}, +{points}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function describe(move: Choice | Dice): string {
  if (typeof move === 'string') return CHOICE_NAMES[move];
  const [first, second] = move;
  return `${first} + ${second} = ${first + second}`;
}

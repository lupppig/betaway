import type { PastMatchResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { GAME_TEXT, scoreText } from '@/features/matches/games';
import { nameOf } from '@/lib/names';

interface MatchListProps {
  matches: PastMatchResponse[];
  accountId: string;
}

/** Finished matches: who won, everyone's score, and when. */
export function MatchList({ matches, accountId }: MatchListProps) {
  return (
    <ol aria-label="Past matches" className="divide-y divide-line rounded-lg bg-surface">
      {matches.map(({ id, game, winnerId, drawn, players, openedAt }) => {
        const winner = players.find((player) => player.id === winnerId);
        const youWon = winnerId === accountId;
        return (
          <li key={id} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-6">
              <p className={`min-w-0 font-bold break-words ${youWon ? 'text-positive' : ''}`}>
                {drawn
                  ? 'Draw'
                  : youWon
                    ? 'You won'
                    : `${winner ? nameOf(winner) : 'A former member'} won`}
              </p>
              <LocalTime value={openedAt} show="date" className="shrink-0 text-muted" />
            </div>
            <p className="mt-1 break-words text-muted tabular-nums">
              {GAME_TEXT[game].name}:{' '}
              {players
                .map(
                  (player) =>
                    `${player.id === accountId ? 'You' : nameOf(player)} ${scoreText(game, player.score, drawn)}`,
                )
                .join(', ')}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

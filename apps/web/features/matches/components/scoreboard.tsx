import type { Game, MatchPlayerResponse, MatchResponse } from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { GAME_TEXT } from '../games';

/** Everyone who is playing, highest score first. */
export function Scoreboard({ match, accountId }: { match: MatchResponse; accountId: string }) {
  const players = playersIn(match).toSorted((a, b) => b.score - a.score);
  const { play } = match;
  return (
    <ol aria-label="Scores" className="divide-y divide-line border-y border-line">
      {players.map((player) => (
        <li key={player.id} className="flex items-center justify-between gap-4 py-2.5">
          <p className="min-w-0 break-words">
            <span className="font-semibold">{nameOf(player)}</span>
            {player.id === accountId && <span className="text-muted"> (you)</span>}
            {match.status === 'PLAYING' && play && (
              <span className="block text-sm text-muted">{progress(match.game, player, play)}</span>
            )}
            {match.stake > 0 && player.prize !== null && (
              <span className={`block text-sm ${player.prize > 0 ? 'text-lime' : 'text-muted'}`}>
                {player.prize > 0 ? `Wins ${formatMoney(player.prize)}` : 'Wins nothing'}
              </span>
            )}
          </p>
          <p className="font-display text-3xl font-bold tabular-nums">
            {player.score}
            <span className="sr-only"> {player.score === 1 ? 'point' : 'points'}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Those who accepted. Anyone who had not when the match started does not play. */
export function playersIn(match: MatchResponse): MatchPlayerResponse[] {
  return match.players.filter(({ status }) => status === 'ACCEPTED');
}

function progress(
  game: Game,
  player: MatchPlayerResponse,
  play: NonNullable<MatchResponse['play']>,
): string {
  if (!play.contenderIds.includes(player.id)) return 'Not in the tie-break';
  const { done, waiting } = GAME_TEXT[game].move;
  return play.movedIds.includes(player.id) ? done : waiting;
}

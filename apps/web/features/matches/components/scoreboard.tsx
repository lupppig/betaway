import type {
  Game,
  MatchPlayerResponse,
  MatchResponse,
  RoundsPlayResponse,
} from '@betaway/contracts';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { roundText, scoreText } from '../games';

/** Everyone who is playing, highest score first. */
export function Scoreboard({ match, accountId }: { match: MatchResponse; accountId: string }) {
  const players = playersIn(match).toSorted((a, b) => b.score - a.score);
  return (
    <ol aria-label="Scores" className="divide-y divide-line border-y border-line">
      {players.map((player) => (
        <li key={player.id} className="flex items-center justify-between gap-4 py-2.5">
          <p className="min-w-0 break-words">
            <span className="font-semibold">{nameOf(player)}</span>
            {player.id === accountId && <span className="text-muted"> (you)</span>}
            {match.status === 'PLAYING' && match.play?.kind === 'ROUNDS' && (
              <span className="block text-sm text-muted">
                {progress(match.game, player, match.play)}
              </span>
            )}
            {match.stake > 0 && player.prize !== null && (
              <span
                className={`block text-sm ${player.prize > 0 ? 'text-positive' : 'text-muted'}`}
              >
                {prizeText(player.prize, match.drawn)}
              </span>
            )}
          </p>
          <p className="font-display text-3xl font-bold tabular-nums">
            {scoreText(match.game, player.score, match.drawn)}
            {match.game !== 'LUDO' && (
              <span className="sr-only"> {player.score === 1 ? 'point' : 'points'}</span>
            )}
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

function prizeText(prize: number, drawn: boolean): string {
  if (drawn) return `Gets ${formatMoney(prize)} back`;
  return prize > 0 ? `Wins ${formatMoney(prize)}` : 'Wins nothing';
}

function progress(game: Game, player: MatchPlayerResponse, play: RoundsPlayResponse): string {
  if (!play.contenderIds.includes(player.id)) return 'Not in the tie-break';
  const { done, waiting } = roundText(game);
  return play.movedIds.includes(player.id) ? done : waiting;
}

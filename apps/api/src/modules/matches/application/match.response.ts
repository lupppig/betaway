import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { potOf, prizesOf } from '../domain/prizes.js';
import type { MatchView } from './matches.service.js';

/**
 * The state that everyone in the room may see. It lists who has made a move in the current
 * round, and must never include the move.
 */
export function toMatchResponse({ match, profiles }: MatchView): MatchResponse {
  const { play } = match;
  const prizes = match.status === 'FINISHED' ? prizesOf(match) : null;
  return {
    id: match.id,
    roomId: match.roomId,
    version: match.version,
    status: match.status,
    game: match.game,
    totalRounds: match.totalRounds,
    stake: Number(match.stake),
    prizeSplit: match.prizeSplit,
    pot: Number(potOf(match)),
    openedBy: match.openedBy,
    winnerId: match.winnerId,
    remainingMs: match.dueAt && Math.max(0, match.dueAt.getTime() - Date.now()),
    players: match.players.flatMap(({ userId, status, score }) => {
      const profile = profiles.get(userId);
      if (!profile) return [];
      const { id, username, displayName } = profile;
      const prize = prizes && Number(prizes.get(userId) ?? 0n);
      return [{ id, username, displayName, status, score, prize }];
    }),
    play: play && {
      turn: play.turn,
      round: play.round,
      tieBreak: play.round > play.totalRounds,
      contenderIds: play.contenders,
      movedIds: Object.keys(play.moves),
      lastRound: play.lastRound,
    },
  };
}

/**
 * Adds the viewer's own choice, which only they may see before the round ends. Dice stay
 * hidden from the player who rolled them too, so that everyone sees the result together.
 */
export function toMatchViewResponse(view: MatchView | null, viewerId: string): MatchViewResponse {
  const move = view?.match.play?.moves[viewerId];
  return {
    match: view && toMatchResponse(view),
    yourChoice: typeof move === 'string' ? move : null,
  };
}

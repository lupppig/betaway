import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { potOf, prizesOf } from '../domain/prizes.js';
import type { MatchView } from './matches.service.js';

/**
 * The state that everyone in the room may see. It lists who has chosen in the current
 * round, and must never include what they chose.
 */
export function toMatchResponse({ match, profiles }: MatchView): MatchResponse {
  const { play } = match;
  const prizes = match.status === 'FINISHED' ? prizesOf(match) : null;
  return {
    id: match.id,
    roomId: match.roomId,
    version: match.version,
    status: match.status,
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
      chosenIds: Object.keys(play.choices),
      lastRound: play.lastRound,
    },
  };
}

/** Adds the viewer's own choice, which only they may see before the round ends. */
export function toMatchViewResponse(view: MatchView | null, viewerId: string): MatchViewResponse {
  return {
    match: view && toMatchResponse(view),
    yourChoice: view?.match.play?.choices[viewerId] ?? null,
  };
}

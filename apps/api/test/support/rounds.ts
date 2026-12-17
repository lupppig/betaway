import type { MatchResponse, RoundsPlayResponse } from '@betaway/contracts';

/** The state of play of a match in a game played in rounds. */
export function roundsOf(match: MatchResponse | null | undefined): RoundsPlayResponse {
  if (match?.play?.kind !== 'ROUNDS') throw new Error('Expected a match played in rounds');
  return match.play;
}

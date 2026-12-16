import type { MatchResponse } from '@betaway/contracts';

/**
 * The players bound to a match: they accepted it, and so did someone else. The host cannot
 * remove them until it ends. The server decides, and this only explains it on the screen.
 */
export function committedPlayerIds(match: MatchResponse | null): string[] {
  if (match?.status !== 'INVITING' && match?.status !== 'PLAYING') return [];
  const accepted = match.players.filter(({ status }) => status === 'ACCEPTED');
  return accepted.length > 1 ? accepted.map(({ id }) => id) : [];
}

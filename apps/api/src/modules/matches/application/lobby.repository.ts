import type { Game, PostChallengeInput } from '@betaway/contracts';
import type { MatchStatus } from '../domain/match.js';

export interface LobbyGame {
  id: string;
  roomId: string;
  game: Game;
  totalRounds: number | null;
  clockMinutes: number | null;
  stake: bigint;
  seats: number;
  winnerId: string | null;
  dueAt: Date | null;
  /** Everyone who has staked, the opener first. */
  playerIds: string[];
}

export interface Tally {
  wins: number;
  losses: number;
}

/** Reads public games. MatchRepository changes them. */
export abstract class LobbyRepository {
  /** Only listed ones. */
  abstract list(
    status: 'INVITING' | 'PLAYING' | 'FINISHED',
    limit: number,
    now: Date,
  ): Promise<LobbyGame[]>;
  /** One public game in any state, listed or not. Null for a match in a private room. */
  abstract find(matchId: string): Promise<(LobbyGame & { status: MatchStatus }) | null>;
  /** Open and listed challenges with exactly these terms from other people, the oldest first. */
  abstract findMatching(
    userId: string,
    terms: PostChallengeInput,
    limit: number,
    now: Date,
  ): Promise<string[]>;
  abstract tallies(userIds: string[]): Promise<Map<string, Tally>>;
}

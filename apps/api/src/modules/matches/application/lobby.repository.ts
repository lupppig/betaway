import type { Game, PostChallengeInput } from '@betaway/contracts';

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
  abstract list(
    status: 'INVITING' | 'PLAYING' | 'FINISHED',
    limit: number,
    now: Date,
  ): Promise<LobbyGame[]>;
  /** Open challenges with exactly these terms from other people, the oldest first. */
  abstract findMatching(
    userId: string,
    terms: PostChallengeInput,
    limit: number,
    now: Date,
  ): Promise<string[]>;
  abstract tallies(userIds: string[]): Promise<Map<string, Tally>>;
}

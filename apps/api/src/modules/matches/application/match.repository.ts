import type { Game } from '../domain/games.js';
import type { Match, MatchChange } from '../domain/match.js';

export interface NewMatch {
  roomId: string;
  openedBy: string;
  game: Game;
  opponentIds: string[];
  totalRounds: number | null;
  clockMinutes: number | null;
  stake: bigint;
  prizeSplit: number[];
  seats: number | null;
  listed: boolean;
  dueAt: Date;
}

export abstract class MatchRepository {
  /** Returns null, changing nothing, if the room already has an open match. */
  abstract open(match: NewMatch): Promise<Match | null>;
  abstract find(matchId: string): Promise<Match | null>;
  abstract findOpenId(roomId: string): Promise<string | null>;
  /** The room's newest match, open or not. */
  abstract findLatest(roomId: string): Promise<Match | null>;
  /**
   * Lets `decide` change the match while no one else can, and saves the result. It saves
   * nothing if `decide` throws or returns null.
   */
  abstract change(
    matchId: string,
    decide: (match: Match) => MatchChange | null,
  ): Promise<{ before: Match; after: Match } | null>;
  /** Matches whose current stage has run out of time, longest overdue first. */
  abstract findDue(now: Date, limit: number): Promise<string[]>;
}

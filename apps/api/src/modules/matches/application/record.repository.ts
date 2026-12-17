import type { Game } from '../domain/games.js';

export interface Totals {
  played: number;
  won: number;
}

export interface HeadToHead extends Totals {
  opponentId: string;
  /** Matches the opponent won. The rest were drawn, or won by someone else. */
  lost: number;
}

export interface PastMatch {
  id: string;
  game: Game;
  openedAt: Date;
  winnerId: string | null;
  drawn: boolean;
  /** Only those who played, highest score first. */
  players: { userId: string; score: number }[];
}

export interface PageRequest {
  before: string | undefined;
  limit: number;
}

/** Reads finished matches. Nothing here is stored twice: totals are counted when asked for. */
export abstract class RecordRepository {
  abstract totals(userId: string): Promise<Totals>;
  /** The opponents played most often, most matches first. */
  abstract headToHeads(userId: string, limit: number): Promise<HeadToHead[]>;
  /** Newest first. */
  abstract listForPlayer(userId: string, page: PageRequest): Promise<PastMatch[]>;
  /** Newest first. */
  abstract listForRoom(roomId: string, page: PageRequest): Promise<PastMatch[]>;
}

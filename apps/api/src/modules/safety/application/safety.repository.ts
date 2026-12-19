import type { NewReport } from '../domain/report.js';

export abstract class SafetyRepository {
  /** Returns false when the user to block does not exist. Blocking twice changes nothing. */
  abstract block(blockerId: string, blockedId: string): Promise<boolean>;
  abstract unblock(blockerId: string, blockedId: string): Promise<void>;
  /** The users this user has blocked, the most recent first. */
  abstract blockedBy(blockerId: string, limit: number): Promise<string[]>;
  /** True when this user and any of the others have blocked each other, either way. */
  abstract blockedBetween(userId: string, otherIds: string[]): Promise<boolean>;
  /** Returns false when the reported user does not exist. */
  abstract report(report: NewReport): Promise<boolean>;
}

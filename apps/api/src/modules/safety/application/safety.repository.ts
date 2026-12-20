import type { NewReport } from '../domain/report.js';

export abstract class SafetyRepository {
  /** Returns false when the user to block does not exist. Blocking twice changes nothing. */
  abstract block(blockerId: string, blockedId: string): Promise<boolean>;
  abstract unblock(blockerId: string, blockedId: string): Promise<void>;
  /** The users this user has blocked, the most recent first. */
  abstract blockedBy(blockerId: string, limit: number): Promise<string[]>;
  /** True when this user and any of the others have blocked each other, either way. */
  abstract blockedBetween(userId: string, otherIds: string[]): Promise<boolean>;
  /** Those of the others who have blocked this user, or whom this user has blocked. */
  abstract blockedAmong(userId: string, otherIds: string[]): Promise<Set<string>>;
  /** Returns false when the reported user does not exist. */
  abstract report(report: NewReport): Promise<boolean>;
}

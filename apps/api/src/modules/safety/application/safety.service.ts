import { Inject, Injectable } from '@nestjs/common';
import type { ReportReason } from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import { publicName } from '../../accounts/domain/account.js';
import { SafetyError } from '../domain/safety-error.js';
import { SafetyRepository } from './safety.repository.js';

/** More than anyone needs; it keeps the list one page. */
const BLOCK_LIMIT = 500;

/** Blocks and reports between players who may know each other only by alias. */
@Injectable()
export class SafetyService {
  constructor(
    @Inject(SafetyRepository) private readonly safety: SafetyRepository,
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  async block(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId) throw new SafetyError('CANNOT_BLOCK_SELF');
    if (!(await this.safety.block(blockerId, blockedId))) {
      throw new SafetyError('PLAYER_NOT_FOUND');
    }
  }

  unblock(blockerId: string, blockedId: string): Promise<void> {
    return this.safety.unblock(blockerId, blockedId);
  }

  /** By alias, as the blocker knew them. */
  async blocked(blockerId: string): Promise<{ id: string; name: string }[]> {
    const ids = await this.safety.blockedBy(blockerId, BLOCK_LIMIT);
    const profiles = await this.profiles.findPublic(ids);
    return ids.flatMap((id) => {
      const profile = profiles.get(id);
      return profile ? [{ id, name: publicName(profile) }] : [];
    });
  }

  /** The users this one has blocked, for hiding what they post. */
  async blockedIds(blockerId: string): Promise<Set<string>> {
    return new Set(await this.safety.blockedBy(blockerId, BLOCK_LIMIT));
  }

  /** Those of the others that this user has blocked or been blocked by. */
  blockedAmong(userId: string, otherIds: string[]): Promise<Set<string>> {
    return this.safety.blockedAmong(userId, otherIds);
  }

  /** Refuses when this user and any of the others have blocked each other, either way. */
  async refuseBlocked(userId: string, otherIds: string[]): Promise<void> {
    if (await this.safety.blockedBetween(userId, otherIds)) {
      throw new SafetyError('PLAYER_BLOCKED');
    }
  }

  async report(
    reporterId: string,
    input: { userId: string; roomId?: string; reason: ReportReason; note?: string },
  ): Promise<void> {
    if (reporterId === input.userId) throw new SafetyError('CANNOT_BLOCK_SELF');
    const saved = await this.safety.report({
      reporterId,
      reportedId: input.userId,
      roomId: input.roomId ?? null,
      reason: input.reason,
      note: input.note || null,
    });
    if (!saved) throw new SafetyError('PLAYER_NOT_FOUND');
  }
}

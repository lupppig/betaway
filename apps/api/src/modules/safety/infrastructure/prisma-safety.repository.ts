import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { SafetyRepository } from '../application/safety.repository.js';
import type { NewReport } from '../domain/report.js';

@Injectable()
export class PrismaSafetyRepository extends SafetyRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async block(blockerId: string, blockedId: string): Promise<boolean> {
    if ((await this.db.user.count({ where: { id: blockedId } })) === 0) return false;
    await this.db.userBlock.createMany({ data: [{ blockerId, blockedId }], skipDuplicates: true });
    return true;
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    await this.db.userBlock.deleteMany({ where: { blockerId, blockedId } });
  }

  async blockedBy(blockerId: string, limit: number): Promise<string[]> {
    const rows = await this.db.userBlock.findMany({
      where: { blockerId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { blockedId: true },
    });
    return rows.map(({ blockedId }) => blockedId);
  }

  async blockedBetween(userId: string, otherIds: string[]): Promise<boolean> {
    if (otherIds.length === 0) return false;
    const found = await this.db.userBlock.count({
      where: {
        OR: [
          { blockerId: userId, blockedId: { in: otherIds } },
          { blockerId: { in: otherIds }, blockedId: userId },
        ],
      },
    });
    return found > 0;
  }

  async blockedAmong(userId: string, otherIds: string[]): Promise<Set<string>> {
    if (otherIds.length === 0) return new Set();
    const rows = await this.db.userBlock.findMany({
      where: {
        OR: [
          { blockerId: userId, blockedId: { in: otherIds } },
          { blockerId: { in: otherIds }, blockedId: userId },
        ],
      },
      select: { blockerId: true, blockedId: true },
    });
    return new Set(rows.map((row) => (row.blockerId === userId ? row.blockedId : row.blockerId)));
  }

  async report(report: NewReport): Promise<boolean> {
    if ((await this.db.user.count({ where: { id: report.reportedId } })) === 0) return false;
    await this.db.report.create({ data: report });
    return true;
  }
}

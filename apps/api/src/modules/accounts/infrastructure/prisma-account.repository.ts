import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import {
  AccountRepository,
  type NewAccount,
  type StoredToken,
} from '../application/account.repository.js';
import type { Account, PublicProfile, TokenPurpose } from '../domain/account.js';

@Injectable()
export class PrismaAccountRepository extends AccountRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async usernameExists(username: string): Promise<boolean> {
    return (await this.db.user.count({ where: { username } })) > 0;
  }

  async findByEmail(email: string): Promise<Account | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  async create(account: NewAccount): Promise<Account | null> {
    // ON CONFLICT DO NOTHING: simultaneous registrations cannot both succeed.
    const [created] = await this.db.user.createManyAndReturn({
      data: [account],
      skipDuplicates: true,
    });
    return created ?? null;
  }

  async findPublicProfiles(ids: string[]): Promise<PublicProfile[]> {
    return this.db.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true, displayName: true },
    });
  }

  async updateDisplayName(id: string, displayName: string | null): Promise<Account> {
    return this.db.user.update({ where: { id }, data: { displayName } });
  }

  async saveToken(userId: string, purpose: TokenPurpose, token: StoredToken): Promise<void> {
    await this.db.verificationToken.upsert({
      where: { userId_purpose: { userId, purpose } },
      create: { userId, purpose, ...token },
      update: token,
    });
  }

  async verifyEmail(tokenHash: string): Promise<boolean> {
    return this.database.transaction(async (tx) => {
      const userId = await this.useToken(tx, tokenHash, 'VERIFY_EMAIL');
      if (!userId) return false;
      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
      return true;
    });
  }

  async resetPassword(tokenHash: string, passwordHash: string): Promise<boolean> {
    return this.database.transaction(async (tx) => {
      const userId = await this.useToken(tx, tokenHash, 'RESET_PASSWORD');
      if (!userId) return false;
      // Updating the user first takes the row lock that createSession waits for.
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.user.updateMany({
        where: { id: userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: new Date() },
      });
      await tx.session.deleteMany({ where: { userId } });
      return true;
    });
  }

  async createSession(account: Account, session: StoredToken): Promise<boolean> {
    return this.database.transaction(async (tx) => {
      const unchanged = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "User"
        WHERE "id" = ${account.id}::uuid AND "passwordHash" = ${account.passwordHash}
        FOR SHARE`;
      if (unchanged.length === 0) return false;
      await tx.session.deleteMany({
        where: { userId: account.id, expiresAt: { lte: new Date() } },
      });
      await tx.session.create({ data: { userId: account.id, ...session } });
      return true;
    });
  }

  async findBySession(tokenHash: string): Promise<Account | null> {
    const session = await this.db.session.findUnique({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      select: { user: true },
    });
    return session?.user ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.db.session.deleteMany({ where: { tokenHash } });
  }

  /** Deletes a valid token and returns its owner. Only one simultaneous caller succeeds. */
  private async useToken(
    tx: Prisma.TransactionClient,
    tokenHash: string,
    purpose: TokenPurpose,
  ): Promise<string | null> {
    const valid = { tokenHash, purpose, expiresAt: { gt: new Date() } };
    const token = await tx.verificationToken.findUnique({ where: valid });
    if (!token) return null;
    const { count } = await tx.verificationToken.deleteMany({ where: valid });
    return count === 1 ? token.userId : null;
  }
}

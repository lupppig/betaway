import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { RoomRepository, type JoinResult } from '../application/room.repository.js';
import type { Invite, Room } from '../domain/room.js';

const WITH_PEOPLE = {
  members: {
    select: { userId: true, role: true, showName: true },
    orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
  },
  bans: { select: { userId: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.RoomInclude;

type RoomRow = Prisma.RoomGetPayload<{ include: typeof WITH_PEOPLE }>;

const LIST_LIMIT = 50;

@Injectable()
export class PrismaRoomRepository extends RoomRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async create(name: string, hostId: string, invite: Invite): Promise<Room> {
    const row = await this.db.room.create({
      data: { name, ...invite, members: { create: { userId: hostId, role: 'HOST' } } },
      include: WITH_PEOPLE,
    });
    return toRoom(row);
  }

  async findForMember(roomId: string, userId: string): Promise<Room | null> {
    const row = await this.db.room.findUnique({
      where: { id: roomId, members: { some: { userId } } },
      include: WITH_PEOPLE,
    });
    return row && toRoom(row);
  }

  async listOpenForMember(userId: string): Promise<Room[]> {
    const rows = await this.db.room.findMany({
      where: {
        closedAt: null,
        members: { some: { userId } },
        OR: [
          { matches: { none: { seats: { not: null } } } },
          { matches: { some: { status: { in: ['INVITING', 'PLAYING'] } } } },
        ],
      },
      include: WITH_PEOPLE,
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    });
    return rows.map(toRoom);
  }

  async findById(roomId: string): Promise<Room | null> {
    const row = await this.db.room.findUnique({ where: { id: roomId }, include: WITH_PEOPLE });
    return row && toRoom(row);
  }

  async findByInvite(inviteToken: string): Promise<Room | null> {
    const row = await this.db.room.findUnique({
      where: { inviteToken, inviteExpiresAt: { gt: new Date() }, closedAt: null },
      include: WITH_PEOPLE,
    });
    return row && toRoom(row);
  }

  async join(inviteToken: string, userId: string, capacity: number): Promise<JoinResult> {
    return this.database.transaction(async (tx) => {
      // Locking the room makes simultaneous joins take turns, so they cannot overfill it.
      const [locked] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Room"
        WHERE "inviteToken" = ${inviteToken} AND "inviteExpiresAt" > now() AND "closedAt" IS NULL
        FOR UPDATE`;
      return locked ? addMember(tx, locked.id, userId, capacity) : { refused: 'INVITE_INVALID' };
    });
  }

  async admit(roomId: string, userId: string, capacity: number): Promise<JoinResult> {
    return this.database.transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "Room" WHERE "id" = ${roomId}::uuid AND "closedAt" IS NULL FOR UPDATE`;
      return locked ? addMember(tx, roomId, userId, capacity) : { refused: 'INVITE_INVALID' };
    });
  }

  async replaceInvite(roomId: string, invite: Invite): Promise<void> {
    await this.db.room.update({ where: { id: roomId }, data: invite });
  }

  async holdMembership(roomId: string, userId: string): Promise<boolean> {
    const held = await this.db.$queryRaw<unknown[]>`
      SELECT 1 FROM "RoomMember" m JOIN "Room" r ON r."id" = m."roomId"
      WHERE m."roomId" = ${roomId}::uuid AND m."userId" = ${userId}::uuid AND r."closedAt" IS NULL
      FOR SHARE`;
    return held.length > 0;
  }

  async ban(roomId: string, userId: string): Promise<void> {
    await this.database.transaction(async (tx) => {
      await tx.roomMember.deleteMany({ where: { roomId, userId } });
      await tx.roomBan.createMany({ data: { roomId, userId }, skipDuplicates: true });
    });
  }

  async unban(roomId: string, userId: string): Promise<void> {
    await this.db.roomBan.deleteMany({ where: { roomId, userId } });
  }

  async removeMember(roomId: string, userId: string): Promise<void> {
    await this.db.roomMember.deleteMany({ where: { roomId, userId } });
  }

  async setShowName(roomId: string, userId: string, showName: boolean): Promise<void> {
    await this.db.roomMember.updateMany({ where: { roomId, userId }, data: { showName } });
  }

  async close(roomId: string): Promise<void> {
    await this.db.room.updateMany({
      where: { id: roomId, closedAt: null },
      data: { closedAt: new Date() },
    });
  }
}

/** The caller has locked the room. */
async function addMember(
  tx: Prisma.TransactionClient,
  roomId: string,
  userId: string,
  capacity: number,
): Promise<JoinResult> {
  const banned = await tx.roomBan.findUnique({ where: { roomId_userId: { roomId, userId } } });
  if (banned) return { refused: 'REMOVED_FROM_ROOM' };
  const members = await tx.roomMember.findMany({ where: { roomId }, select: { userId: true } });
  if (!members.some((member) => member.userId === userId)) {
    if (members.length >= capacity) return { refused: 'ROOM_FULL' };
    await tx.roomMember.create({ data: { roomId, userId, role: 'PLAYER' } });
  }
  const row = await tx.room.findUniqueOrThrow({ where: { id: roomId }, include: WITH_PEOPLE });
  return { room: toRoom(row) };
}

function toRoom({ bans, ...room }: RoomRow): Room {
  return { ...room, bannedIds: bans.map(({ userId }) => userId) };
}

import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { RoomRepository, type JoinResult } from '../application/room.repository.js';
import type { Invite, Room } from '../domain/room.js';

const WITH_MEMBERS = {
  members: {
    select: { userId: true, role: true },
    orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
  },
} satisfies Prisma.RoomInclude;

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
    return this.db.room.create({
      data: { name, ...invite, members: { create: { userId: hostId, role: 'HOST' } } },
      include: WITH_MEMBERS,
    });
  }

  async findForMember(roomId: string, userId: string): Promise<Room | null> {
    return this.db.room.findUnique({
      where: { id: roomId, members: { some: { userId } } },
      include: WITH_MEMBERS,
    });
  }

  async listOpenForMember(userId: string): Promise<Room[]> {
    return this.db.room.findMany({
      where: { closedAt: null, members: { some: { userId } } },
      include: WITH_MEMBERS,
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    });
  }

  async findByInvite(inviteToken: string): Promise<Room | null> {
    return this.db.room.findUnique({
      where: { inviteToken, inviteExpiresAt: { gt: new Date() }, closedAt: null },
      include: WITH_MEMBERS,
    });
  }

  async join(inviteToken: string, userId: string, capacity: number): Promise<JoinResult> {
    return this.db.$transaction(async (tx) => {
      // Locking the room makes simultaneous joins take turns, so they cannot overfill it.
      const [locked] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Room"
        WHERE "inviteToken" = ${inviteToken} AND "inviteExpiresAt" > now() AND "closedAt" IS NULL
        FOR UPDATE`;
      if (!locked) return { refused: 'INVITE_INVALID' };

      const roomId = locked.id;
      const members = await tx.roomMember.findMany({ where: { roomId }, select: { userId: true } });
      if (!members.some((member) => member.userId === userId)) {
        if (members.length >= capacity) return { refused: 'ROOM_FULL' };
        await tx.roomMember.create({ data: { roomId, userId, role: 'PLAYER' } });
      }
      return {
        room: await tx.room.findUniqueOrThrow({ where: { id: roomId }, include: WITH_MEMBERS }),
      };
    });
  }

  async replaceInvite(roomId: string, invite: Invite): Promise<void> {
    await this.db.room.update({ where: { id: roomId }, data: invite });
  }

  async removeMember(roomId: string, userId: string): Promise<void> {
    await this.db.roomMember.deleteMany({ where: { roomId, userId } });
  }

  async close(roomId: string): Promise<void> {
    await this.db.room.updateMany({
      where: { id: roomId, closedAt: null },
      data: { closedAt: new Date() },
    });
  }
}

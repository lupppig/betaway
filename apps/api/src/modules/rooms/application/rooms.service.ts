import { Inject, Injectable } from '@nestjs/common';
import { ROOM_CAPACITY } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { ProfileService } from '../../accounts/application/profile.service.js';
import { publicName, type PublicProfile } from '../../accounts/domain/account.js';
import { RoomError } from '../domain/room-error.js';
import { createInvite, isHost, namesShown, type Room, type RoomRole } from '../domain/room.js';
import { MediaServer, type CallEvent, type MediaAccess } from './media-server.js';
import { RoomChannel } from './room-channel.js';
import { RoomPresence } from './room-presence.js';
import { RoomRepository } from './room.repository.js';

export interface RoomView {
  room: Room;
  members: { profile: PublicProfile; role: RoomRole; connected: boolean; showName: boolean }[];
  banned: PublicProfile[];
}

@Injectable()
export class RoomsService {
  constructor(
    @Inject(RoomRepository) private readonly rooms: RoomRepository,
    @Inject(MediaServer) private readonly media: MediaServer,
    @Inject(RoomPresence) private readonly presence: RoomPresence,
    @Inject(RoomChannel) private readonly channel: RoomChannel,
    @Inject(ProfileService) private readonly profiles: ProfileService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  async create(name: string, hostId: string): Promise<RoomView> {
    return this.view(await this.rooms.create(name, hostId, createInvite()));
  }

  async list(userId: string): Promise<RoomView[]> {
    return this.views(await this.rooms.listOpenForMember(userId));
  }

  async get(roomId: string, userId: string): Promise<RoomView> {
    return this.view(await this.getOpenRoom(roomId, userId));
  }

  async previewInvite(inviteToken: string): Promise<RoomView> {
    const room = await this.rooms.findByInvite(inviteToken);
    if (!room) throw new RoomError('INVITE_INVALID');
    return this.view(room);
  }

  async join(inviteToken: string, userId: string): Promise<RoomView> {
    const result = await this.rooms.join(inviteToken, userId, ROOM_CAPACITY);
    if ('refused' in result) throw new RoomError(result.refused);
    this.channel.publish(result.room.id, { type: 'room.updated' });
    return this.view(result.room);
  }

  /**
   * Lets someone into the room of a public challenge. Run it in the transaction that gives
   * them a seat, so that nobody gets in without one.
   */
  async admit(roomId: string, userId: string): Promise<void> {
    const result = await this.rooms.admit(roomId, userId, ROOM_CAPACITY);
    if ('refused' in result) throw new RoomError(result.refused);
  }

  /** The previous invite stops working at once. */
  async replaceInvite(roomId: string, userId: string): Promise<RoomView> {
    const room = await this.getRoomAsHost(roomId, userId);
    const invite = createInvite();
    await this.rooms.replaceInvite(roomId, invite);
    return this.view({ ...room, ...invite });
  }

  async grantMediaAccess(roomId: string, user: PublicProfile): Promise<MediaAccess> {
    await this.getOpenRoom(roomId, user.id);
    await this.media.openRoom(roomId, ROOM_CAPACITY);
    // The host may have closed the room, or the user left it, while it was being opened.
    const room = await this.rooms.findForMember(roomId, user.id);
    if (room?.closedAt) await this.media.closeRoom(roomId);
    if (!room || room.closedAt) throw new RoomError('ROOM_NOT_FOUND');
    const showName = room.members.some((member) => member.userId === user.id && member.showName);
    return this.media.grantAccess(roomId, { id: user.id, name: publicName(user, showName) });
  }

  /** Shows the member's display name or username in this room, or goes back to their alias. */
  async showName(roomId: string, userId: string, showName: boolean): Promise<RoomView> {
    const room = await this.getOpenRoom(roomId, userId);
    await this.rooms.setShowName(roomId, userId, showName);
    const profile = (await this.profiles.findPublic([userId])).get(userId);
    if (profile) await this.renameInCall(roomId, userId, publicName(profile, showName), showName);
    this.channel.publish(roomId, { type: 'room.updated' });
    return this.view({
      ...room,
      members: room.members.map((member) =>
        member.userId === userId ? { ...member, showName } : member,
      ),
    });
  }

  /**
   * A call already in progress shows the new name at once. If the name cannot be hidden there,
   * the user leaves the call, and joins again under their alias.
   */
  private async renameInCall(roomId: string, userId: string, name: string, showName: boolean) {
    try {
      await this.media.rename(roomId, userId, name);
    } catch {
      if (!showName) await this.media.disconnect(roomId, userId).catch(() => undefined);
    }
  }

  /**
   * The names of these users as this room sees them: an alias, or the name a member chose to
   * show here. Someone who has left the room appears by their alias.
   */
  async namesIn(roomId: string, userIds: string[]): Promise<Map<string, string>> {
    const [room, profiles] = await Promise.all([
      this.rooms.findById(roomId),
      this.profiles.findPublic(userIds),
    ]);
    const shown = room ? namesShown(room) : new Set<string>();
    return new Map([...profiles].map(([id, profile]) => [id, publicName(profile, shown.has(id))]));
  }

  async leave(roomId: string, userId: string): Promise<void> {
    const room = await this.getOpenRoom(roomId, userId);
    if (isHost(room, userId)) throw new RoomError('HOST_CANNOT_LEAVE');
    // Membership goes last, so a failure here leaves the user able to try again.
    await this.media.disconnect(roomId, userId);
    await this.rooms.removeMember(roomId, userId);
    this.channel.unfollow(roomId, userId);
    this.channel.publish(roomId, { type: 'room.updated' });
  }

  /**
   * Accepts a closed room too, so that a failure to end the call can be retried. Runs
   * `release` in the same transaction, and the room stays open if it throws.
   */
  async close(roomId: string, userId: string, release: () => Promise<unknown>): Promise<void> {
    const room = await this.rooms.findForMember(roomId, userId);
    if (!room) throw new RoomError('ROOM_NOT_FOUND');
    if (!isHost(room, userId)) throw new RoomError('HOST_ONLY');
    await this.work.transaction(async () => {
      await this.rooms.close(roomId);
      await release();
    });
    this.channel.publish(roomId, { type: 'room.updated' });
    this.channel.unfollow(roomId);
    await this.media.closeRoom(roomId);
  }

  /**
   * Removes someone, who cannot rejoin until the host allows it. Runs `release` in the same
   * transaction, and they stay if it throws. Succeeds for someone already removed, so that
   * a failure to disconnect them can be retried.
   */
  async remove(
    roomId: string,
    hostId: string,
    userId: string,
    release: () => Promise<unknown>,
  ): Promise<void> {
    const room = await this.getRoomAsHost(roomId, hostId);
    if (userId === hostId) throw new RoomError('HOST_CANNOT_LEAVE');
    const isMember = room.members.some((member) => member.userId === userId);
    if (!isMember && !room.bannedIds.includes(userId)) throw new RoomError('MEMBER_NOT_FOUND');
    await this.work.transaction(async () => {
      await this.rooms.ban(roomId, userId);
      await release();
    });
    // Sent first, so that the removed person's own screen updates too.
    this.channel.publish(roomId, { type: 'room.updated' });
    this.channel.unfollow(roomId, userId);
    await this.media.disconnect(roomId, userId);
  }

  /** Lets someone the host removed use an invite link again. */
  async allowBack(roomId: string, hostId: string, userId: string): Promise<void> {
    await this.getRoomAsHost(roomId, hostId);
    await this.rooms.unban(roomId, userId);
  }

  /**
   * Updates presence. A token outlives a membership by up to two minutes, so this also
   * disconnects anyone who enters a call without being a member.
   */
  async handleCallEvent(event: CallEvent): Promise<void> {
    if (event.type === 'connected') {
      const room = await this.rooms.findForMember(event.roomId, event.userId);
      if (!room || room.closedAt) {
        await this.media.disconnect(event.roomId, event.userId);
        return;
      }
    }
    await this.presence.record(event);
    this.channel.publish(event.roomId, { type: 'room.updated' });
  }

  /** Strangers get the same answer as for a room that does not exist. */
  async getOpenRoom(roomId: string, userId: string): Promise<Room> {
    const room = await this.rooms.findForMember(roomId, userId);
    if (!room || room.closedAt) throw new RoomError('ROOM_NOT_FOUND');
    return room;
  }

  /**
   * Checks membership inside a transaction, and keeps it true until that ends. Use it when
   * a change must not slip in after someone is removed or the room is closed.
   */
  async holdMembership(roomId: string, userId: string): Promise<void> {
    if (!(await this.rooms.holdMembership(roomId, userId))) throw new RoomError('ROOM_NOT_FOUND');
  }

  private async getRoomAsHost(roomId: string, userId: string): Promise<Room> {
    const room = await this.getOpenRoom(roomId, userId);
    if (!isHost(room, userId)) throw new RoomError('HOST_ONLY');
    return room;
  }

  private async view(room: Room): Promise<RoomView> {
    const [view] = await this.views([room]);
    return view!;
  }

  /** Loads the names and presence of every room's members together. */
  private async views(rooms: Room[]): Promise<RoomView[]> {
    if (rooms.length === 0) return [];
    const userIds = new Set(
      rooms.flatMap((room) => [...room.members.map(({ userId }) => userId), ...room.bannedIds]),
    );
    const [profiles, connected] = await Promise.all([
      this.profiles.findPublic([...userIds]),
      this.presence.connectedUsers(rooms.map(({ id }) => id)),
    ]);
    return rooms.map((room) => ({
      room,
      members: room.members.flatMap(({ userId, role, showName }) => {
        const profile = profiles.get(userId);
        if (!profile) return [];
        const isConnected = connected.get(room.id)?.has(userId) ?? false;
        return [{ profile, role, showName, connected: isConnected }];
      }),
      banned: room.bannedIds.flatMap((userId) => profiles.get(userId) ?? []),
    }));
  }
}

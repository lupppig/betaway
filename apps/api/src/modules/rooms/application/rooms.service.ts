import { Inject, Injectable } from '@nestjs/common';
import { ROOM_CAPACITY } from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import type { PublicProfile } from '../../accounts/domain/account.js';
import { RoomError } from '../domain/room-error.js';
import { createInvite, isHost, type Room, type RoomRole } from '../domain/room.js';
import { MediaServer, type CallEvent, type MediaAccess } from './media-server.js';
import { RoomChannel } from './room-channel.js';
import { RoomPresence } from './room-presence.js';
import { RoomRepository } from './room.repository.js';

export interface RoomView {
  room: Room;
  members: { profile: PublicProfile; role: RoomRole; connected: boolean }[];
}

@Injectable()
export class RoomsService {
  constructor(
    @Inject(RoomRepository) private readonly rooms: RoomRepository,
    @Inject(MediaServer) private readonly media: MediaServer,
    @Inject(RoomPresence) private readonly presence: RoomPresence,
    @Inject(RoomChannel) private readonly channel: RoomChannel,
    @Inject(ProfileService) private readonly profiles: ProfileService,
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

  /** The previous invite stops working at once. */
  async replaceInvite(roomId: string, userId: string): Promise<RoomView> {
    const room = await this.getOpenRoom(roomId, userId);
    if (!isHost(room, userId)) throw new RoomError('HOST_ONLY');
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
    return this.media.grantAccess(roomId, {
      id: user.id,
      name: user.displayName ?? user.username,
    });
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

  /** Accepts a closed room too, so that a failure to end the call can be retried. */
  async close(roomId: string, userId: string): Promise<void> {
    const room = await this.rooms.findForMember(roomId, userId);
    if (!room) throw new RoomError('ROOM_NOT_FOUND');
    if (!isHost(room, userId)) throw new RoomError('HOST_ONLY');
    await this.rooms.close(roomId);
    this.channel.publish(roomId, { type: 'room.updated' });
    this.channel.unfollow(roomId);
    await this.media.closeRoom(roomId);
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

  private async view(room: Room): Promise<RoomView> {
    const [view] = await this.views([room]);
    return view!;
  }

  /** Loads the names and presence of every room's members together. */
  private async views(rooms: Room[]): Promise<RoomView[]> {
    if (rooms.length === 0) return [];
    const userIds = new Set(rooms.flatMap((room) => room.members.map(({ userId }) => userId)));
    const [profiles, connected] = await Promise.all([
      this.profiles.findPublic([...userIds]),
      this.presence.connectedUsers(rooms.map(({ id }) => id)),
    ]);
    return rooms.map((room) => ({
      room,
      members: room.members.flatMap(({ userId, role }) => {
        const profile = profiles.get(userId);
        if (!profile) return [];
        return [{ profile, role, connected: connected.get(room.id)?.has(userId) ?? false }];
      }),
    }));
  }
}

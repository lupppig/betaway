import type { Invite, Room } from '../domain/room.js';

export type JoinResult = { room: Room } | { refused: 'INVITE_INVALID' | 'ROOM_FULL' };

export abstract class RoomRepository {
  abstract create(name: string, hostId: string, invite: Invite): Promise<Room>;
  /** A room this user belongs to, whether open or closed. */
  abstract findForMember(roomId: string, userId: string): Promise<Room | null>;
  /** The open rooms this user belongs to, newest first. */
  abstract listOpenForMember(userId: string): Promise<Room[]>;
  /** The open room that this unexpired invite leads to. */
  abstract findByInvite(inviteToken: string): Promise<Room | null>;
  /** Adds the user unless the room is full. Joining twice changes nothing. */
  abstract join(inviteToken: string, userId: string, capacity: number): Promise<JoinResult>;
  abstract replaceInvite(roomId: string, invite: Invite): Promise<void>;
  abstract removeMember(roomId: string, userId: string): Promise<void>;
  abstract close(roomId: string): Promise<void>;
}

import type { Invite, Room } from '../domain/room.js';

export type JoinResult =
  { room: Room } | { refused: 'INVITE_INVALID' | 'ROOM_FULL' | 'REMOVED_FROM_ROOM' };

export abstract class RoomRepository {
  abstract create(name: string, hostId: string, invite: Invite): Promise<Room>;
  /** A room this user belongs to, whether open or closed. */
  abstract findForMember(roomId: string, userId: string): Promise<Room | null>;
  /**
   * The open rooms this user belongs to, newest first. A room made for a public challenge
   * counts only while a match is open in it.
   */
  abstract listOpenForMember(userId: string): Promise<Room[]>;
  /** The open room that this unexpired invite leads to. */
  abstract findByInvite(inviteToken: string): Promise<Room | null>;
  /** Any room, open or closed, without checking who asks. */
  abstract findById(roomId: string): Promise<Room | null>;
  /** Adds the user unless the room is full. Joining twice changes nothing. */
  abstract join(inviteToken: string, userId: string, capacity: number): Promise<JoinResult>;
  /** The same without an invite, for a game that is open to everyone. */
  abstract admit(roomId: string, userId: string, capacity: number): Promise<JoinResult>;
  abstract replaceInvite(roomId: string, invite: Invite): Promise<void>;
  /**
   * Whether the user is a member of this open room. Until the transaction ends, nobody can
   * remove them or close the room.
   */
  abstract holdMembership(roomId: string, userId: string): Promise<boolean>;
  /** Ends the membership, and stops the user from joining again. */
  abstract ban(roomId: string, userId: string): Promise<void>;
  abstract unban(roomId: string, userId: string): Promise<void>;
  abstract removeMember(roomId: string, userId: string): Promise<void>;
  abstract setShowName(roomId: string, userId: string, showName: boolean): Promise<void>;
  abstract close(roomId: string): Promise<void>;
}

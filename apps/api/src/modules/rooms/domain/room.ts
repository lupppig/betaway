import { randomBytes } from 'node:crypto';

export type RoomRole = 'HOST' | 'PLAYER';

export interface RoomMember {
  userId: string;
  role: RoomRole;
}

export interface Room {
  id: string;
  name: string;
  inviteToken: string;
  inviteExpiresAt: Date;
  createdAt: Date;
  closedAt: Date | null;
  /** In the order they joined. The host is first. */
  members: RoomMember[];
  /** Users the host removed, who cannot rejoin. */
  bannedIds: string[];
}

export interface Invite {
  inviteToken: string;
  inviteExpiresAt: Date;
}

export const INVITE_LIFETIME_MS = 24 * 60 * 60_000;

export function createInvite(): Invite {
  return {
    inviteToken: randomBytes(24).toString('base64url'),
    inviteExpiresAt: new Date(Date.now() + INVITE_LIFETIME_MS),
  };
}

export function isHost(room: Room, userId: string): boolean {
  return room.members.some((member) => member.userId === userId && member.role === 'HOST');
}

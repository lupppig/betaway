import { z } from 'zod';

/** Everyone in a room sends and receives video, so the number of members is bounded. */
export const ROOM_CAPACITY = 8;

const inviteToken = z.string().min(1).max(128);

export const createRoomSchema = z.object({
  name: z.string().trim().min(1, 'Enter a room name').max(60, 'Use at most 60 characters'),
});
export const inviteTokenSchema = z.object({ token: inviteToken });

export const roomMemberSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  role: z.enum(['HOST', 'PLAYER']),
  /** Whether they are in the call now. */
  connected: z.boolean(),
});

export const roomSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  /** In the order they joined. */
  members: z.array(roomMemberSchema),
  /** Only the host receives it. */
  invite: z.object({ token: inviteToken, expiresAt: z.iso.datetime() }).nullable(),
  /** People the host removed, who cannot rejoin. Empty for everyone but the host. */
  removed: z.array(
    z.object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() }),
  ),
});

/** What an invited user sees before joining. */
export const roomInvitePreviewSchema = z.object({
  roomName: z.string(),
  host: z.object({ username: z.string(), displayName: z.string().nullable() }),
  memberCount: z.number().int(),
});

/** Lets one user connect to one room on the media server. */
export const mediaAccessSchema = z.object({ url: z.url(), token: z.string() });

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type InviteTokenInput = z.infer<typeof inviteTokenSchema>;
export type RoomMemberResponse = z.infer<typeof roomMemberSchema>;
export type RoomResponse = z.infer<typeof roomSchema>;
export type RoomInvitePreviewResponse = z.infer<typeof roomInvitePreviewSchema>;
export type MediaAccessResponse = z.infer<typeof mediaAccessSchema>;

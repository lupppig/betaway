import { z } from 'zod';
import { playerSchema } from './accounts.js';

/** Everyone in a room sends and receives video, so the number of members is bounded. */
export const ROOM_CAPACITY = 8;

const inviteToken = z.string().min(1).max(128);

export const createRoomSchema = z.object({
  name: z.string().trim().min(1, 'Enter a room name').max(60, 'Use at most 60 characters'),
});
export const inviteTokenSchema = z.object({ token: inviteToken });

/** Shows the member's display name or username in this room, or goes back to their alias. */
export const showNameSchema = z.object({ showName: z.boolean() });

export const roomMemberSchema = playerSchema.extend({
  role: z.enum(['HOST', 'PLAYER']),
  /** They show their display name or username in this room, instead of their alias. */
  nameShown: z.boolean(),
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
  removed: z.array(playerSchema),
});

/** What an invited user sees before joining. */
export const roomInvitePreviewSchema = z.object({
  roomName: z.string(),
  /** The host's name as the room sees it: their alias unless they show their name there. */
  hostName: z.string(),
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
export type ShowNameInput = z.infer<typeof showNameSchema>;

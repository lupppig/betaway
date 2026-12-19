import {
  mediaAccessSchema,
  roomSchema,
  type CreateRoomInput,
  type InviteTokenInput,
  type MediaAccessResponse,
  type RoomResponse,
  type ShowNameInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const createRoom = (body: CreateRoomInput): Promise<RoomResponse> =>
  apiRequest('/rooms', { method: 'POST', body, schema: roomSchema });

export const joinRoom = (body: InviteTokenInput): Promise<RoomResponse> =>
  apiRequest('/rooms/joins', { method: 'POST', body, schema: roomSchema });

export const replaceInvite = (roomId: string): Promise<RoomResponse> =>
  apiRequest(`/rooms/${roomId}/invites`, { method: 'POST', schema: roomSchema });

/** Shows your display name or username in this room, or goes back to your alias. */
export const showName = (roomId: string, body: ShowNameInput): Promise<RoomResponse> =>
  apiRequest(`/rooms/${roomId}/members/me`, { method: 'PATCH', body, schema: roomSchema });

export const leaveRoom = (roomId: string): Promise<void> =>
  apiRequest(`/rooms/${roomId}/members/me`, { method: 'DELETE' });

export const closeRoom = (roomId: string): Promise<void> =>
  apiRequest(`/rooms/${roomId}`, { method: 'DELETE' });

export const requestMediaAccess = (roomId: string): Promise<MediaAccessResponse> =>
  apiRequest(`/rooms/${roomId}/media-tokens`, { method: 'POST', schema: mediaAccessSchema });

export const removeMember = (roomId: string, userId: string): Promise<void> =>
  apiRequest(`/rooms/${roomId}/members/${userId}`, { method: 'DELETE' });

/** Lets someone the host removed join again with an invite link. */
export const allowBack = (roomId: string, userId: string): Promise<void> =>
  apiRequest(`/rooms/${roomId}/bans/${userId}`, { method: 'DELETE' });

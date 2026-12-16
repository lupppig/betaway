import type {
  RoomInvitePreviewResponse,
  RoomMemberResponse,
  RoomResponse,
} from '@betaway/contracts';
import type { RoomView } from '../application/rooms.service.js';
import { isHost } from '../domain/room.js';

/** Includes the invite only when the viewer is the host. */
export function toRoomResponse({ room, members }: RoomView, viewerId: string): RoomResponse {
  return {
    id: room.id,
    name: room.name,
    createdAt: room.createdAt.toISOString(),
    members: members.map(toMemberResponse),
    invite: isHost(room, viewerId)
      ? { token: room.inviteToken, expiresAt: room.inviteExpiresAt.toISOString() }
      : null,
  };
}

export function toInvitePreviewResponse({ room, members }: RoomView): RoomInvitePreviewResponse {
  const host = members.find(({ role }) => role === 'HOST');
  if (!host) throw new Error(`Room ${room.id} has no host`);
  const { username, displayName } = host.profile;
  return { roomName: room.name, host: { username, displayName }, memberCount: members.length };
}

function toMemberResponse({
  profile,
  role,
  connected,
}: RoomView['members'][number]): RoomMemberResponse {
  const { id, username, displayName } = profile;
  return { id, username, displayName, role, connected };
}

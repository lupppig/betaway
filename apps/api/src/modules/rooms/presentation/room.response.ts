import type {
  RoomInvitePreviewResponse,
  RoomMemberResponse,
  RoomResponse,
} from '@betaway/contracts';
import { publicName } from '../../accounts/domain/account.js';
import type { RoomView } from '../application/rooms.service.js';
import { isHost } from '../domain/room.js';

/** Includes the invite and the removed people only when the viewer is the host. */
export function toRoomResponse(
  { room, members, banned }: RoomView,
  viewerId: string,
): RoomResponse {
  const viewerIsHost = isHost(room, viewerId);
  return {
    id: room.id,
    name: room.name,
    createdAt: room.createdAt.toISOString(),
    members: members.map(toMemberResponse),
    invite: viewerIsHost
      ? { token: room.inviteToken, expiresAt: room.inviteExpiresAt.toISOString() }
      : null,
    // Removed people are no longer in the room, so they appear by their alias.
    removed: viewerIsHost
      ? banned.map((profile) => ({ id: profile.id, name: publicName(profile) }))
      : [],
  };
}

export function toInvitePreviewResponse({ room, members }: RoomView): RoomInvitePreviewResponse {
  const host = members.find(({ role }) => role === 'HOST');
  if (!host) throw new Error(`Room ${room.id} has no host`);
  return {
    roomName: room.name,
    hostName: publicName(host.profile, host.showName),
    memberCount: members.length,
  };
}

function toMemberResponse({
  profile,
  role,
  connected,
  showName,
}: RoomView['members'][number]): RoomMemberResponse {
  return {
    id: profile.id,
    name: publicName(profile, showName),
    role,
    nameShown: showName,
    connected,
  };
}

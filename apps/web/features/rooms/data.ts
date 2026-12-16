import 'server-only';
import {
  apiErrorSchema,
  roomInvitePreviewSchema,
  roomSchema,
  type RoomInvitePreviewResponse,
  type RoomResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

const HOUR = 60 * 60_000;

export async function getRooms(): Promise<RoomResponse[]> {
  const response = await fetchApi('/rooms');
  if (!response.ok) throw new Error(`Loading rooms failed with ${response.status}`);
  return roomSchema.array().parse(await response.json());
}

/** Null if the room is closed or the user is not a member. */
export async function getRoom(id: string): Promise<RoomResponse | null> {
  const response = await fetchApi(`/rooms/${encodeURIComponent(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading a room failed with ${response.status}`);
  return roomSchema.parse(await response.json());
}

/** The invite's room, or the reason it cannot be used. */
export async function getInvitePreview(
  token: string,
): Promise<RoomInvitePreviewResponse | { problem: string }> {
  const response = await fetchApi('/rooms/invite-previews', { token });
  if (response.ok) return roomInvitePreviewSchema.parse(await response.json());
  const error = apiErrorSchema.safeParse(await response.json().catch(() => null));
  if (response.status >= 500 || !error.success) {
    throw new Error(`Loading an invite failed with ${response.status}`);
  }
  return { problem: error.data.message };
}

export interface InviteLink {
  url: string;
  /** Zero once the link has expired. */
  hoursLeft: number;
}

/** Null for everyone but the host. */
export function getInviteLink({ invite }: RoomResponse): InviteLink | null {
  if (!invite) return null;
  const path = `/join?${new URLSearchParams({ token: invite.token })}`;
  return {
    url: new URL(path, process.env.WEB_ORIGIN).toString(),
    hoursLeft: Math.max(0, Math.ceil((Date.parse(invite.expiresAt) - Date.now()) / HOUR)),
  };
}

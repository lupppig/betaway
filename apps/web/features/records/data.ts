import 'server-only';
import {
  pastMatchesQuerySchema,
  pastMatchPageSchema,
  playerRecordSchema,
  type PastMatchPageResponse,
  type PlayerRecordResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

export async function getRecord(): Promise<PlayerRecordResponse> {
  const response = await fetchApi('/records/me');
  if (!response.ok) throw new Error(`Loading a record failed with ${response.status}`);
  return playerRecordSchema.parse(await response.json());
}

export async function getPlayerMatches(before?: string): Promise<PastMatchPageResponse> {
  const page = await getPage('/records/me/matches', before);
  if (!page) throw new Error('Loading past matches failed with 404');
  return page;
}

/** Null if the room is closed or the user is not a member. */
export async function getRoomMatches(
  roomId: string,
  before?: string,
): Promise<PastMatchPageResponse | null> {
  return getPage(`/rooms/${encodeURIComponent(roomId)}/matches`, before);
}

async function getPage(path: string, before?: string): Promise<PastMatchPageResponse | null> {
  const response = await fetchApi(before ? `${path}?before=${before}` : path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading past matches failed with ${response.status}`);
  return pastMatchPageSchema.parse(await response.json());
}

/** The page asked for in the address. An address that was typed wrongly gives the first page. */
export function readBefore(searchParams: Record<string, string | string[] | undefined>) {
  return pastMatchesQuerySchema.safeParse(searchParams).data?.before;
}

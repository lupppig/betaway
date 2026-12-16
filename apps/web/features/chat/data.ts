import 'server-only';
import { messagePageSchema, type MessagePageResponse } from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** The newest messages. Call this only for a room that exists. */
export async function getMessages(roomId: string): Promise<MessagePageResponse> {
  const response = await fetchApi(`/rooms/${roomId}/messages`);
  // The room can close between loading it and loading its messages.
  if (response.status === 404) return { messages: [], next: null };
  if (!response.ok) throw new Error(`Loading messages failed with ${response.status}`);
  return messagePageSchema.parse(await response.json());
}

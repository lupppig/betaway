import {
  messagePageSchema,
  messageSchema,
  type MessagePageResponse,
  type MessageResponse,
  type PostMessageInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const getMessages = (roomId: string, before?: string): Promise<MessagePageResponse> =>
  apiRequest(`/rooms/${roomId}/messages${before ? `?before=${before}` : ''}`, {
    method: 'GET',
    schema: messagePageSchema,
  });

export const postMessage = (roomId: string, body: PostMessageInput): Promise<MessageResponse> =>
  apiRequest(`/rooms/${roomId}/messages`, { method: 'POST', body, schema: messageSchema });

export const deleteMessage = (roomId: string, messageId: string): Promise<void> =>
  apiRequest(`/rooms/${roomId}/messages/${messageId}`, { method: 'DELETE' });

import { z } from 'zod';

export const MESSAGE_MAX_LENGTH = 500;
export const MESSAGE_PAGE_SIZE = 50;

export const postMessageSchema = z.object({
  /** Made by the client for each message, so that sending it again cannot post it twice. */
  clientId: z.uuid(),
  body: z
    .string()
    .trim()
    .min(1, 'Write a message')
    .max(MESSAGE_MAX_LENGTH, `Use at most ${MESSAGE_MAX_LENGTH} characters`),
});

export const messageSchema = z.object({
  /** Begins with the time of posting, so sorting by ID puts messages in order. */
  id: z.uuid(),
  author: z.object({
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
  }),
  body: z.string(),
  postedAt: z.iso.datetime(),
});

/** Asks for the messages that came before this one, or for the newest. */
export const messagesQuerySchema = z.object({ before: z.uuid().optional() });

export const messagePageSchema = z.object({
  /** Oldest first, as they are read. */
  messages: z.array(messageSchema),
  /** The `before` value of the page with older messages. Null if there are none. */
  next: z.uuid().nullable(),
});

export type PostMessageInput = z.infer<typeof postMessageSchema>;
export type MessageResponse = z.infer<typeof messageSchema>;
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
export type MessagePageResponse = z.infer<typeof messagePageSchema>;

import { z } from 'zod';
import { matchSchema } from './matches.js';
import { messageSchema } from './messages.js';

/** Sent by a client to follow a room. The server answers with `{ ok: boolean }`. */
export const FOLLOW_ROOM = 'room:follow';
/** The one event the server sends. Its payload is a `RoomEvent`. */
export const ROOM_EVENT = 'room:event';

export const followRoomSchema = z.object({ roomId: z.uuid() });

/**
 * Events can be lost while a client is disconnected, so clients load the current state
 * after every connection. Nothing may depend on receiving each event.
 */
export const roomEventSchema = z.discriminatedUnion('type', [
  /** Members or presence changed, or the room closed. Load the room again. */
  z.object({ type: z.literal('room.updated') }),
  z.object({ type: z.literal('match.updated'), match: matchSchema }),
  z.object({ type: z.literal('message.posted'), message: messageSchema }),
  z.object({ type: z.literal('message.deleted'), messageId: z.uuid() }),
]);

export type RoomEvent = z.infer<typeof roomEventSchema>;

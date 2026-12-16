import type { CallEvent } from './media-server.js';

/** Who is in each call now. It is for display only, and may be lost at any time. */
export abstract class RoomPresence {
  /** Safe to repeat. */
  abstract record(event: CallEvent): Promise<void>;
  /** The connected user IDs of each room. Rooms are empty when presence is unavailable. */
  abstract connectedUsers(roomIds: string[]): Promise<Map<string, Set<string>>>;
}

import type { RoomEvent } from '@betaway/contracts';

/**
 * Pushes events to everyone following a room. Delivery is not guaranteed, so save the
 * change first. Clients load the current state whenever they connect.
 */
export abstract class RoomChannel {
  abstract publish(roomId: string, event: RoomEvent): void;
  /** Stops sending the room's events to one user, or to everyone. */
  abstract unfollow(roomId: string, userId?: string): void;
}

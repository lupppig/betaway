export interface MediaAccess {
  url: string;
  token: string;
}

/** Someone entered or left a call, or the call ended. */
export type CallEvent =
  | { type: 'connected' | 'disconnected'; roomId: string; userId: string; connectionId: string }
  | { type: 'ended'; roomId: string };

/** The server that carries audio and video. Methods throw MEDIA_UNAVAILABLE if it fails. */
export abstract class MediaServer {
  /** Makes sure the room exists. Calling it again changes nothing. */
  abstract openRoom(roomId: string, capacity: number): Promise<void>;
  /** Disconnects everyone and removes the room. */
  abstract closeRoom(roomId: string): Promise<void>;
  /** Disconnects one user, if connected. */
  abstract disconnect(roomId: string, userId: string): Promise<void>;
  /** Changes the name others see for a user in a call. Nothing happens if they are not in it. */
  abstract rename(roomId: string, userId: string, name: string): Promise<void>;
  /** A short-lived pass for one user to send and receive audio and video in one room. */
  abstract grantAccess(roomId: string, user: { id: string; name: string }): Promise<MediaAccess>;
  /** Null when the signature is wrong. `event` is null for events we do not use. */
  abstract readWebhook(
    body: string,
    authorization: string | undefined,
  ): Promise<{ event: CallEvent | null } | null>;
}

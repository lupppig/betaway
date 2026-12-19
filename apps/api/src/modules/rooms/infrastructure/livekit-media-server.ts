import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AccessToken,
  RoomServiceClient,
  ServerError,
  TrackSource,
  WebhookReceiver,
  type WebhookEvent,
} from 'livekit-server-sdk';
import { ENV, type Env } from '../../../config/env.js';
import { MediaServer, type CallEvent, type MediaAccess } from '../application/media-server.js';
import { RoomError } from '../domain/room-error.js';

/** Long enough to connect. LiveKit renews the token of anyone who stays connected. */
const TOKEN_LIFETIME_SECONDS = 2 * 60;
const REQUEST_TIMEOUT_SECONDS = 5;
/** How long LiveKit keeps a room that nobody has entered, or that everyone has left. */
const EMPTY_ROOM_SECONDS = 5 * 60;

@Injectable()
export class LiveKitMediaServer extends MediaServer {
  private readonly logger = new Logger(LiveKitMediaServer.name);
  private readonly rooms: RoomServiceClient;
  private readonly webhooks: WebhookReceiver;

  constructor(@Inject(ENV) private readonly env: Env) {
    super();
    const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env;
    this.rooms = new RoomServiceClient(
      LIVEKIT_URL.replace(/^ws/, 'http'),
      LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET,
      { requestTimeout: REQUEST_TIMEOUT_SECONDS },
    );
    this.webhooks = new WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET);
  }

  async openRoom(roomId: string, capacity: number): Promise<void> {
    await this.request('createRoom', () =>
      this.rooms.createRoom({
        name: roomId,
        maxParticipants: capacity,
        emptyTimeout: EMPTY_ROOM_SECONDS,
        departureTimeout: EMPTY_ROOM_SECONDS,
      }),
    );
  }

  async closeRoom(roomId: string): Promise<void> {
    await this.request('deleteRoom', () => this.rooms.deleteRoom(roomId));
  }

  async disconnect(roomId: string, userId: string): Promise<void> {
    await this.request('removeParticipant', () => this.rooms.removeParticipant(roomId, userId));
  }

  async rename(roomId: string, userId: string, name: string): Promise<void> {
    await this.request('updateParticipant', () =>
      this.rooms.updateParticipant(roomId, userId, { name }),
    );
  }

  async grantAccess(roomId: string, user: { id: string; name: string }): Promise<MediaAccess> {
    const token = new AccessToken(this.env.LIVEKIT_API_KEY, this.env.LIVEKIT_API_SECRET, {
      identity: user.id,
      name: user.name,
      ttl: TOKEN_LIFETIME_SECONDS,
    });
    token.addGrant({
      room: roomId,
      roomJoin: true,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
      // Application messages go through our API, which checks and stores them.
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });
    return { url: this.env.LIVEKIT_URL, token: await token.toJwt() };
  }

  async readWebhook(
    body: string,
    authorization: string | undefined,
  ): Promise<{ event: CallEvent | null } | null> {
    try {
      return { event: toCallEvent(await this.webhooks.receive(body, authorization)) };
    } catch {
      return null;
    }
  }

  /** A room or participant that is already gone is what these requests ask for. */
  private async request(name: string, send: () => Promise<unknown>): Promise<void> {
    try {
      await send();
    } catch (error) {
      if (error instanceof ServerError && error.code === 'not_found') return;
      this.logger.error(
        `LiveKit ${name} failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new RoomError('MEDIA_UNAVAILABLE');
    }
  }
}

function toCallEvent({ event, room, participant }: WebhookEvent): CallEvent | null {
  if (!room) return null;
  if (event === 'room_finished') return { type: 'ended', roomId: room.name };
  if (!participant) return null;
  const details = {
    roomId: room.name,
    userId: participant.identity,
    connectionId: participant.sid,
  };
  if (event === 'participant_joined') return { type: 'connected', ...details };
  if (event === 'participant_left' || event === 'participant_connection_aborted') {
    return { type: 'disconnected', ...details };
  }
  return null;
}

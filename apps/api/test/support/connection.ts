import { FOLLOW_ROOM, ROOM_EVENT, roomEventSchema, type RoomEvent } from '@betaway/contracts';
import { io, type Socket } from 'socket.io-client';
import type { SignedInUser } from './signed-in-user.js';
import type { TestApp } from './test-app.js';

const sockets: Socket[] = [];

/** Opens a live connection, and collects the room events that arrive on it. */
export async function connect(
  app: TestApp,
  user: SignedInUser | null,
  { origin = process.env.WEB_ORIGIN! } = {},
) {
  const url = new URL(await app.url());
  const socket = io(`http://127.0.0.1:${url.port}`, {
    path: '/socket.io',
    addTrailingSlash: false,
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    extraHeaders: { origin, ...(user && { cookie: user.cookie }) },
  });
  sockets.push(socket);
  const events: RoomEvent[] = [];
  socket.on(ROOM_EVENT, (event: unknown) => events.push(roomEventSchema.parse(event)));
  const connected = await new Promise<boolean>((resolve) => {
    socket.once('connect', () => resolve(true));
    socket.once('connect_error', () => resolve(false));
  });
  const follow = async (roomId: string) =>
    ((await socket.timeout(2_000).emitWithAck(FOLLOW_ROOM, { roomId })) as { ok: boolean }).ok;
  return { connected, events, follow };
}

/** Call this after each test. */
export function closeConnections(): void {
  sockets.splice(0).forEach((socket) => socket.close());
}

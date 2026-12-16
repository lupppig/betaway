'use client';

import { FOLLOW_ROOM, ROOM_EVENT, roomEventSchema, type RoomEvent } from '@betaway/contracts';
import { useEffect, useEffectEvent, useState } from 'react';
import { io } from 'socket.io-client';

interface RoomEventHandlers {
  onEvent: (event: RoomEvent) => void;
  /** Runs after every connection. Load the current state, as events may have been missed. */
  onConnect: () => void;
}

/** Follows a room's live events. Returns whether they are arriving now. */
export function useRoomEvents(roomId: string, handlers: RoomEventHandlers): boolean {
  const [connected, setConnected] = useState(false);
  const onEvent = useEffectEvent(handlers.onEvent);
  const onConnect = useEffectEvent(handlers.onConnect);

  useEffect(() => {
    const socket = io({
      path: '/api/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
    });
    socket.on('connect', () => {
      socket.emit(FOLLOW_ROOM, { roomId }, ({ ok }: { ok: boolean }) => {
        setConnected(ok);
        // Also when refused, because then the room has closed or the user has left it.
        onConnect();
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on(ROOM_EVENT, (payload: unknown) => {
      const event = roomEventSchema.safeParse(payload);
      if (event.success) onEvent(event.data);
    });
    return () => {
      socket.close();
    };
  }, [roomId]);

  return connected;
}

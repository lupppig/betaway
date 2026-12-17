'use client';

import {
  BETS_CHANGED,
  ESPORTS_EVENT,
  esportsEventSchema,
  FOLLOW_EVENT,
  type EsportsEventResponse,
} from '@betaway/contracts';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { io } from 'socket.io-client';
import { loadEvent } from './api';

/** Keeps an event up to date. `onBetsChanged` runs when the player's own bets may be old. */
export function useEvent(initial: EsportsEventResponse, onBetsChanged: () => void) {
  const { id } = initial;
  const [event, setEvent] = useState(initial);
  const [connected, setConnected] = useState(false);

  /** Updates can arrive late, so an older version never replaces a newer one. */
  const receive = useCallback((next: EsportsEventResponse) => {
    setEvent((current) => (next.version >= current.version ? next : current));
  }, []);
  const betsChanged = useEffectEvent(onBetsChanged);

  useEffect(() => {
    const socket = io({
      path: '/api/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
    });
    socket.on('connect', () => {
      socket.emit(FOLLOW_EVENT, { eventId: id }, ({ ok }: { ok: boolean }) => {
        setConnected(ok);
        // Events may have been missed. The next connection tries again after a failure.
        loadEvent(id).then(receive, () => undefined);
        betsChanged();
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on(ESPORTS_EVENT, (payload: unknown) => {
      const next = esportsEventSchema.safeParse(payload);
      if (next.success) receive(next.data);
    });
    socket.on(BETS_CHANGED, betsChanged);
    return () => {
      socket.close();
    };
  }, [id, receive]);

  return { event, connected };
}

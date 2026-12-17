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

/** Live connections need an account, so a visitor's page asks at this interval instead. */
const VISITOR_INTERVAL_MS = 5_000;

interface Options {
  signedIn: boolean;
  /** Runs when the player's own bets may be old. */
  onBetsChanged?: () => void;
}

/** Keeps an event up to date. */
export function useEvent(initial: EsportsEventResponse, { signedIn, onBetsChanged }: Options) {
  const { id } = initial;
  const [event, setEvent] = useState(initial);
  const [connected, setConnected] = useState(!signedIn);

  /** Updates can arrive late, so an older version never replaces a newer one. */
  const receive = useCallback((next: EsportsEventResponse) => {
    setEvent((current) => (next.version >= current.version ? next : current));
  }, []);
  const betsChanged = useEffectEvent(() => onBetsChanged?.());

  useEffect(() => {
    if (signedIn) return;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      loadEvent(id).then(
        (next) => {
          receive(next);
          setConnected(true);
        },
        () => setConnected(false),
      );
    };
    load();
    const timer = setInterval(load, VISITOR_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [id, receive, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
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
  }, [id, receive, signedIn]);

  return { event, connected };
}

'use client';

import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { useCallback, useEffect, useState } from 'react';
import { getLatestMatch } from './api';

/** How long after a deadline to wait for the result before asking for it. */
const OVERDUE_MS = 3_000;

/** Keeps the newest state of the room's match, whichever way and order it arrives in. */
export function useMatch(roomId: string, initial: MatchViewResponse) {
  const [view, setView] = useState(initial);

  const receive = useCallback((next: MatchViewResponse) => {
    setView((current) => merge(current, next));
  }, []);

  /** Pushed updates are the same for everyone, so they do not include this user's choice. */
  const receiveUpdate = useCallback(
    (match: MatchResponse) => receive({ match, yourChoice: null }),
    [receive],
  );

  const reload = useCallback(() => {
    // The next event or connection tries again, so a failure here needs no message.
    getLatestMatch(roomId).then(receive, () => undefined);
  }, [roomId, receive]);

  const remainingMs = view.match?.remainingMs ?? null;
  useEffect(() => {
    if (remainingMs === null) return;
    const timer = setTimeout(reload, remainingMs + OVERDUE_MS);
    return () => clearTimeout(timer);
  }, [view, remainingMs, reload]);

  return { view, receive, receiveUpdate, reload };
}

function merge(current: MatchViewResponse, next: MatchViewResponse): MatchViewResponse {
  const [old, match] = [current.match, next.match];
  if (!old || !match) return match ? next : current;
  // IDs begin with their creation time, so a later match has a greater one.
  if (old.id !== match.id) return match.id > old.id ? next : current;

  const newest = match.version >= old.version ? match : old;
  // A player's own choice can arrive after someone else's later update, so keep it.
  const choices = [next, current].filter((view) => view.match?.play?.turn === newest.play?.turn);
  const yourChoice = choices.find((view) => view.yourChoice)?.yourChoice ?? null;
  return { match: newest, yourChoice };
}

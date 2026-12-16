'use client';

import type { MessagePageResponse, MessageResponse } from '@betaway/contracts';
import { useCallback, useReducer, useRef } from 'react';
import { getMessages } from './api';
import { chatReducer, startChat } from './chat-state';

/** Keeps a room's messages up to date, whichever way and order they arrive in. */
export function useChat(roomId: string, initial: MessagePageResponse) {
  const [{ messages, next }, dispatch] = useReducer(chatReducer, initial, startChat);
  /** Messages that arrived since the last reload began. */
  const since = useRef<MessageResponse[]>([]);

  const add = useCallback((message: MessageResponse) => {
    since.current.push(message);
    dispatch({ type: 'posted', message });
  }, []);

  const remove = useCallback((messageId: string) => dispatch({ type: 'deleted', messageId }), []);

  const reload = useCallback(() => {
    const arrived: MessageResponse[] = [];
    since.current = arrived;
    getMessages(roomId).then(
      (page) => dispatch({ type: 'reloaded', page, since: arrived }),
      // The next connection tries again, so a failure here needs no message.
      () => undefined,
    );
  }, [roomId]);

  const loadOlder = useCallback(async () => {
    if (next) dispatch({ type: 'older', page: await getMessages(roomId, next) });
  }, [roomId, next]);

  return { messages, hasOlder: next !== null, add, remove, reload, loadOlder };
}

export type Chat = ReturnType<typeof useChat>;

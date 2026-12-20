'use client';

import { useEffect, useRef } from 'react';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { deleteMessage } from '../api';
import type { Chat } from '../use-chat';
import { MessageForm } from './message-form';
import { MessageItem } from './message-item';

interface ChatPanelProps {
  roomId: string;
  accountId: string;
  isHost: boolean;
  chat: Chat;
  /** Authors whose messages this user does not want to see. */
  hiddenAuthorIds: string[];
}

export function ChatPanel({ roomId, accountId, isHost, chat, hiddenAuthorIds }: ChatPanelProps) {
  const { hasOlder, add, remove, loadOlder } = chat;
  // Also those that arrive live, which the server sends to everyone in the room.
  const messages = chat.messages.filter(({ author }) => !hiddenAuthorIds.includes(author.id));
  const scroller = useRef<HTMLDivElement>(null);
  const older = useAction(loadOlder);
  const removal = useAction(async (messageId: string) => {
    await deleteMessage(roomId, messageId);
    remove(messageId);
  });

  // Shows a message its author just sent, even if they had scrolled up.
  const newest = messages.at(-1);
  const ownNewestId = newest?.author.id === accountId ? newest.id : null;
  useEffect(() => {
    if (ownNewestId && scroller.current) scroller.current.scrollTop = 0;
  }, [ownNewestId]);

  return (
    <section aria-label="Chat" className="rounded-lg bg-surface p-5">
      <h2 className="text-lg font-bold">Chat</h2>
      {/* Reversed, so the browser keeps the newest messages in view without any code. */}
      <div
        ref={scroller}
        role="log"
        aria-label="Messages"
        tabIndex={0}
        className="mt-4 flex h-56 flex-col-reverse sm:h-72 overflow-y-auto overscroll-contain"
      >
        <div className="mb-auto w-full">
          {hasOlder && (
            <button
              type="button"
              aria-disabled={older.pending}
              onClick={() => !older.pending && older.run()}
              className="mb-3 min-h-11 w-full cursor-pointer rounded-md font-medium text-muted hover:text-ink"
            >
              {older.pending ? 'Loading…' : 'Show older messages'}
            </button>
          )}
          {messages.length === 0 && (
            <p className="text-muted">No messages. Everyone in the room can read what you send.</p>
          )}
          <ul className="space-y-4">
            {messages.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                isYours={message.author.id === accountId}
                canDelete={isHost || message.author.id === accountId}
                onDelete={() => !removal.pending && removal.run(message.id)}
              />
            ))}
          </ul>
        </div>
      </div>
      {(older.error ?? removal.error) && (
        <div className="mt-4">
          <Notice tone="error">{(older.error ?? removal.error)?.message}</Notice>
        </div>
      )}
      <MessageForm roomId={roomId} onSent={add} />
    </section>
  );
}

'use client';

import { MESSAGE_MAX_LENGTH, type MessageResponse } from '@betaway/contracts';
import { useRef, useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { postMessage } from '../api';

interface MessageFormProps {
  roomId: string;
  onSent: (message: MessageResponse) => void;
}

export function MessageForm({ roomId, onSent }: MessageFormProps) {
  const [text, setText] = useState('');
  /** The last message tried. Trying it again keeps its ID, so it cannot be posted twice. */
  const attempt = useRef({ clientId: '', body: '' });

  const send = useAction(async (body: string) => {
    if (attempt.current.body !== body) attempt.current = { clientId: createId(), body };
    onSent(await postMessage(roomId, attempt.current));
    attempt.current = { clientId: '', body: '' };
    // Keeps anything typed while the message was on its way.
    setText((current) => (current.trim() === body ? '' : current));
  });

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const body = text.trim();
        if (body && !send.pending) send.run(body);
      }}
    >
      {send.error && <Notice tone="error">{send.error.fields.body ?? send.error.message}</Notice>}
      <div className="flex gap-2">
        <input
          aria-label="Message"
          placeholder="Write a message"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={MESSAGE_MAX_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 flex-1 rounded-md border border-control bg-ground px-3.5 text-base caret-lime transition-colors duration-150 placeholder:text-muted hover:border-ink"
        />
        <Button type="submit" pendingLabel={send.pending && 'Sending…'}>
          Send
        </Button>
      </div>
    </form>
  );
}

/** A random UUID. Unlike crypto.randomUUID, this also works on http, as on a phone in development. */
function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

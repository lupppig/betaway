'use client';

import type { MessageResponse } from '@betaway/contracts';
import { useState, type ReactNode } from 'react';

type View = 'match' | 'chat' | 'members';

interface CallSideProps {
  match: ReactNode;
  chat: ReactNode;
  members: ReactNode;
  /** Changes whenever the match needs attention: a new challenge or a new turn. */
  turn: string | null;
  messages: MessageResponse[];
  accountId: string;
}

/** The match, the chat and the members during a call. Only one fits on the screen at a time. */
export function CallSide({ match, chat, members, turn, messages, accountId }: CallSideProps) {
  const newestId = messages.at(-1)?.id ?? '';
  const [view, setView] = useState<View>('match');
  const [seenId, setSeenId] = useState(newestId);
  const [lastTurn, setLastTurn] = useState(turn);

  function show(next: View) {
    setView(next);
    setSeenId(newestId);
  }
  // A round lasts 20 seconds, so nobody should miss one because they were looking elsewhere.
  if (turn !== lastTurn) {
    setLastTurn(turn);
    if (view !== 'match') show('match');
  }

  const unread =
    view === 'chat'
      ? 0
      : messages.filter(({ id, author }) => id > seenId && author.id !== accountId).length;

  return (
    <>
      <div role="group" aria-label="Show" className="mb-3 grid grid-cols-3 gap-2">
        <ViewButton selected={view === 'match'} onClick={() => show('match')}>
          Match
        </ViewButton>
        <ViewButton selected={view === 'chat'} onClick={() => show('chat')}>
          Chat{unread > 0 && `, ${unread} new`}
        </ViewButton>
        <ViewButton selected={view === 'members'} onClick={() => show('members')}>
          Members
        </ViewButton>
      </div>
      {/* All stay mounted, so switching keeps a message that is half written. */}
      <div hidden={view !== 'match'}>{match}</div>
      <div hidden={view !== 'chat'}>{chat}</div>
      <div hidden={view !== 'members'}>{members}</div>
    </>
  );
}

interface ViewButtonProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ViewButton({ selected, onClick, children }: ViewButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="press min-h-12 cursor-pointer rounded-md border border-control font-semibold aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:text-ground"
    >
      {children}
    </button>
  );
}

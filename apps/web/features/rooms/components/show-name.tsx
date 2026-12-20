'use client';

import type { RoomMemberResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { showName } from '../api';

/** Lets a member show their own name in this room, instead of their alias. */
export function ShowName({ roomId, you }: { roomId: string; you: RoomMemberResponse }) {
  const router = useRouter();
  const id = useId();
  // The box changes at once, and goes back if the change fails.
  const [asked, setAsked] = useState<boolean | null>(null);
  const shown = asked ?? you.nameShown;
  const change = useAction(async (next: boolean) => {
    setAsked(next);
    try {
      await showName(roomId, { showName: next });
    } catch (error) {
      setAsked(null);
      throw error;
    }
    router.refresh();
  });
  return (
    <div className="mb-4 rounded-lg bg-surface px-4 py-3">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={shown}
          disabled={change.pending}
          onChange={(event) => change.run(event.target.checked)}
          aria-describedby={`${id}-hint`}
          className="mt-1 size-5 shrink-0 cursor-pointer"
        />
        <div>
          <label htmlFor={id} className="cursor-pointer font-semibold">
            Show my name in this room
          </label>
          <p id={`${id}-hint`} className="text-sm text-muted">
            {shown
              ? 'Everyone here sees your display name, in the list, the chat, games and the call.'
              : 'Everyone here sees your alias. Each room keeps its own choice, and the lobby always shows your alias.'}
          </p>
        </div>
      </div>
      {change.error && (
        <div className="mt-3">
          <Notice tone="error">{change.error.message}</Notice>
        </div>
      )}
    </div>
  );
}

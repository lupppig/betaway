'use client';

import {
  ROUND_OPTIONS,
  type MatchViewResponse,
  type OpenMatchInput,
  type RoomMemberResponse,
} from '@betaway/contracts';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { openMatch } from '../api';

interface OpenMatchFormProps {
  roomId: string;
  /** Everyone in the room except this user. */
  opponents: RoomMemberResponse[];
  onChange: (view: MatchViewResponse) => void;
}

export function OpenMatchForm({ roomId, opponents, onChange }: OpenMatchFormProps) {
  const [totalRounds, setTotalRounds] = useState<OpenMatchInput['totalRounds']>(3);
  /** Stored as exclusions, so that someone who joins the room now is challenged too. */
  const [excluded, setExcluded] = useState<string[]>([]);
  const playerIds = opponents.map(({ id }) => id).filter((id) => !excluded.includes(id));
  const open = useAction(async () => onChange(await openMatch(roomId, { totalRounds, playerIds })));

  if (opponents.length === 0) {
    return (
      <div>
        <h2 className="text-2xl font-semibold">Rock-paper-scissors</h2>
        <p className="mt-2 text-muted">You need an opponent. Send someone your invite link.</p>
      </div>
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!open.pending && playerIds.length > 0) open.run();
      }}
    >
      <div>
        <h2 className="text-2xl font-semibold">Rock-paper-scissors</h2>
        <p className="mt-2 text-muted">
          Score 1 point for every player you beat in a round. The most points after the last round
          wins. No stake is involved.
        </p>
      </div>
      <fieldset>
        <legend className="font-medium">Rounds</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {ROUND_OPTIONS.map((rounds) => (
            <label
              key={rounds}
              className="grid min-h-12 cursor-pointer place-items-center rounded-md border border-control font-display text-xl font-bold has-checked:border-lime has-checked:bg-lime has-checked:text-ground has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-lime"
            >
              <input
                type="radio"
                name="rounds"
                className="sr-only"
                checked={rounds === totalRounds}
                onChange={() => setTotalRounds(rounds)}
              />
              {rounds}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-medium">Opponents</legend>
        <div className="mt-1">
          {opponents.map((member) => (
            <label key={member.id} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0"
                checked={!excluded.includes(member.id)}
                onChange={(event) =>
                  setExcluded(
                    event.target.checked
                      ? excluded.filter((id) => id !== member.id)
                      : [...excluded, member.id],
                  )
                }
              />
              <span className="min-w-0 break-words">{nameOf(member)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {open.error && <Notice tone="error">{open.error.message}</Notice>}
      {playerIds.length === 0 ? (
        <p className="text-muted">Choose at least one opponent.</p>
      ) : (
        <Button type="submit" className="w-full" pendingLabel={open.pending && 'Challenging…'}>
          Challenge {playerIds.length} {playerIds.length === 1 ? 'player' : 'players'}
        </Button>
      )}
    </form>
  );
}

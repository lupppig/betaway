'use client';

import type { MatchViewResponse, RoomResponse } from '@betaway/contracts';
import { useStartAlert } from '../use-start-alert';
import { Invitation } from './invitation';
import { MatchResult } from './match-result';
import { OpenMatchForm } from './open-match-form';
import { PlayBoard } from './play-board';
import { PlayLudo } from './play-ludo';
import { PlayRound } from './play-round';

interface MatchPanelProps {
  room: RoomResponse;
  accountId: string;
  view: MatchViewResponse;
  /** Whether live updates are arriving. */
  connected: boolean;
  onChange: (view: MatchViewResponse) => void;
}

/** The room's match at whatever stage it has reached. */
export function MatchPanel({ room, accountId, view, connected, onChange }: MatchPanelProps) {
  const { match, yourChoice } = view;
  // Only for the players. Others in the room may be watching.
  const isPlaying = match?.players.some(
    ({ id, status }) => id === accountId && status === 'ACCEPTED',
  );
  useStartAlert(isPlaying ? match?.status : undefined);
  const isOpen = match?.status === 'INVITING' || match?.status === 'PLAYING';
  return (
    <section aria-label="Match" className="space-y-8 rounded-lg bg-surface p-4 sm:p-5">
      {isOpen && !connected && (
        <p role="status" className="font-semibold text-amber">
          Connecting to live updates…
        </p>
      )}
      {match?.status === 'INVITING' && (
        <Invitation match={match} accountId={accountId} onChange={onChange} />
      )}
      {match?.status === 'PLAYING' && match.play?.kind === 'ROUNDS' && (
        <PlayRound
          match={match}
          play={match.play}
          yourChoice={yourChoice}
          accountId={accountId}
          onChange={onChange}
        />
      )}
      {match?.status === 'PLAYING' && match.play?.kind === 'BOARD' && (
        <PlayBoard match={match} play={match.play} accountId={accountId} onChange={onChange} />
      )}
      {match?.status === 'PLAYING' && match.play?.kind === 'LUDO' && (
        <PlayLudo match={match} play={match.play} accountId={accountId} onChange={onChange} />
      )}
      {match && !isOpen && <MatchResult match={match} accountId={accountId} />}
      {!isOpen && (
        <OpenMatchForm
          roomId={room.id}
          opponents={room.members.filter(({ id }) => id !== accountId)}
          lastGame={match?.game}
          onChange={onChange}
        />
      )}
    </section>
  );
}

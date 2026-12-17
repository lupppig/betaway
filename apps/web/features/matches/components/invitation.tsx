'use client';

import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { cancelMatch, respondToMatch, startMatch } from '../api';
import { GAME_TEXT } from '../games';
import { Terms } from './terms';

const STATUS_NAMES = { INVITED: 'No answer yet', ACCEPTED: 'Accepted', DECLINED: 'Declined' };

interface InvitationProps {
  match: MatchResponse;
  accountId: string;
  onChange: (view: MatchViewResponse) => void;
}

/** A match that is waiting for its players. */
export function Invitation({ match, accountId, onChange }: InvitationProps) {
  const start = useAction(async () => onChange(await startMatch(match.id)));
  const cancel = useAction(async () => onChange(await cancelMatch(match.id)));
  const respond = useAction(async (accept: boolean) =>
    onChange(await respondToMatch(match.id, { accept })),
  );

  const opener = match.players.find(({ id }) => id === match.openedBy);
  const you = match.players.find(({ id }) => id === accountId);
  const isOpener = match.openedBy === accountId;
  const accepted = match.players.filter(({ status }) => status === 'ACCEPTED').length;
  // Every prize needs a player to win it.
  const needed = match.stake > 0 ? Math.max(2, match.prizeSplit.length) : 2;
  const error = start.error ?? cancel.error ?? respond.error;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{GAME_TEXT[match.game].name}</h2>
        <p className="mt-1 text-muted">
          {isOpener ? 'You' : opener ? nameOf(opener) : 'A member'} opened a match of{' '}
          {match.totalRounds} rounds. {GAME_TEXT[match.game].rules}
        </p>
      </div>
      <Terms match={match} />
      <ul aria-label="Challenged players" className="divide-y divide-line border-y border-line">
        {match.players.map((player) => (
          <li key={player.id} className="flex justify-between gap-4 py-2.5">
            <span className="min-w-0 font-semibold break-words">
              {nameOf(player)}
              {player.id === accountId && <span className="font-normal text-muted"> (you)</span>}
            </span>
            <span className={player.status === 'ACCEPTED' ? 'text-lime' : 'text-muted'}>
              {STATUS_NAMES[player.status]}
            </span>
          </li>
        ))}
      </ul>
      {error && <Notice tone="error">{error.message}</Notice>}
      {isOpener && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {accepted >= needed && (
              <Button pendingLabel={start.pending && 'Starting…'} onClick={() => start.run()}>
                Start with {accepted} players
              </Button>
            )}
            <Button
              variant="secondary"
              pendingLabel={cancel.pending && 'Cancelling…'}
              onClick={() => cancel.run()}
            >
              Cancel match
            </Button>
          </div>
          <p className="text-sm text-muted">
            {accepted >= needed
              ? 'Anyone who has not accepted when you start will not play.'
              : needed > 2
                ? `You can start once ${needed - 1} players accept, one for each prize.`
                : 'You can start once at least one player accepts.'}
          </p>
        </div>
      )}
      {you && !isOpener && (
        <div className="flex flex-wrap gap-3">
          {you.status !== 'ACCEPTED' && (
            <Button pendingLabel={respond.pending && 'Sending…'} onClick={() => respond.run(true)}>
              {match.stake > 0 ? `Accept and stake ${formatMoney(match.stake)}` : 'Accept'}
            </Button>
          )}
          {you.status !== 'DECLINED' && (
            <Button
              variant="secondary"
              pendingLabel={respond.pending && 'Sending…'}
              onClick={() => respond.run(false)}
            >
              Decline
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

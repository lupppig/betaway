'use client';

import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { cancelMatch, respondToMatch, startMatch } from '../api';
import { GAME_TEXT, lengthText } from '../games';
import { useTimeLeft } from '../use-time-left';
import { Escrow } from './escrow';
import { ShareChallenge } from './share-challenge';
import { Terms } from './terms';

const STATUS_NAMES = { INVITED: 'No answer yet', ACCEPTED: 'Accepted', DECLINED: 'Declined' };

interface InvitationProps {
  match: MatchResponse;
  accountId: string;
  onChange: (view: MatchViewResponse) => void;
}

/** A match that is waiting for its players. */
export function Invitation(props: InvitationProps) {
  return props.match.seats === null ? (
    <PrivateInvitation {...props} />
  ) : (
    <PublicChallenge {...props} seats={props.match.seats} />
  );
}

/** A challenge that anyone can take. It starts by itself once every seat is taken. */
function PublicChallenge({
  match,
  seats,
  accountId,
  onChange,
}: InvitationProps & { seats: number }) {
  const isOpener = match.openedBy === accountId;
  const you = match.players.find(({ id }) => id === accountId);
  const isIn = you?.status === 'ACCEPTED';
  const leave = useAction(async () =>
    onChange(
      isOpener ? await cancelMatch(match.id) : await respondToMatch(match.id, { accept: false }),
    ),
  );
  const left = Math.ceil(useTimeLeft(match.remainingMs ?? 0) / 1_000);
  const taken = match.players.filter(({ status }) => status === 'ACCEPTED');
  const missing = seats - taken.length;
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">
          Waiting for {missing === 1 ? 'an opponent' : `${missing} opponents`}
        </h2>
        <p role="status" className="mt-1 text-muted">
          {match.listed
            ? 'Anyone can take your challenge in the public lobby.'
            : 'Only people with the link can take this challenge.'}{' '}
          The game starts as soon as {seats === 2 ? 'someone takes it' : 'every seat is taken'}, so
          keep this page open.
        </p>
      </div>
      <p role="timer" className="font-display text-5xl leading-none font-extrabold tabular-nums">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        <span className="mt-2 block text-sm font-normal text-muted">
          until it closes and every stake is returned
        </span>
      </p>
      <ul aria-label="Seats" className="grid grid-cols-2 gap-2">
        {Array.from({ length: seats }, (_, seat) => {
          const player = taken[seat];
          return (
            <li
              key={seat}
              className={`flex min-h-14 min-w-0 items-center gap-3 rounded-md px-3 ${player ? 'bg-surface-raised' : 'border border-dashed border-control text-muted'}`}
            >
              {player && <Avatar name={nameOf(player)} />}
              <span className="truncate font-bold">
                {player ? (player.id === accountId ? 'You' : nameOf(player)) : 'Open seat'}
              </span>
            </li>
          );
        })}
      </ul>
      {missing > 0 && <ShareChallenge match={match} />}
      <Escrow match={match} />
      <p className="text-sm text-muted">{GAME_TEXT[match.game].rules}</p>
      {leave.error && <Notice tone="error">{leave.error.message}</Notice>}
      {isIn && (
        <Button
          variant="secondary"
          pendingLabel={leave.pending && 'Returning your stake…'}
          onClick={leave.run}
        >
          {isOpener ? 'Cancel challenge' : 'Leave'} and get {formatMoney(match.stake)} back
        </Button>
      )}
    </div>
  );
}

/** A match between members of the room, which its opener starts. */
function PrivateInvitation({ match, accountId, onChange }: InvitationProps) {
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
        <h2 className="text-2xl font-extrabold tracking-tight">{GAME_TEXT[match.game].name}</h2>
        <p className="mt-1 text-muted">
          {isOpener ? 'You' : opener ? nameOf(opener) : 'A member'} opened a match
          {lengthText(match)}. {GAME_TEXT[match.game].rules}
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
            <span className={player.status === 'ACCEPTED' ? 'text-positive' : 'text-muted'}>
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

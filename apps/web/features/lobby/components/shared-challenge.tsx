'use client';

import type { ChallengeResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ButtonLink } from '@/components/button-link';
import { Notice } from '@/components/notice';
import { TextLink } from '@/components/text-link';
import { GAME_TEXT } from '@/features/matches/games';
import { useTimeLeft } from '@/features/matches/use-time-left';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { takeChallenge } from '../api';
import { formatOf } from '../text';

interface SharedChallengeProps {
  challenge: ChallengeResponse;
  /** Null for a visitor. */
  accountId: string | null;
}

/** What someone sees who opens the link of a challenge. */
export function SharedChallenge({ challenge, accountId }: SharedChallengeProps) {
  const router = useRouter();
  const take = useAction(async () => {
    const { roomId } = await takeChallenge(challenge.id);
    router.push(`/rooms/${roomId}`);
  });
  const left = Math.ceil(useTimeLeft(challenge.remainingMs ?? 0) / 1_000);
  const { state, stake, seats, players, winnerId } = challenge;
  const [poster] = players;
  const name = poster ? nameOf(poster) : 'A player';
  const winner = players.find(({ id }) => id === winnerId);
  const isIn = players.some(({ id }) => id === accountId);
  const game = GAME_TEXT[challenge.game];
  const terms = [
    ['Stake each', formatMoney(stake)],
    ['Winner takes', formatMoney(stake * seats)],
    ['Format', formatOf(challenge)],
    ...(seats > 2 ? [['Seats taken', `${players.length} of ${seats}`]] : []),
  ];
  return (
    <div className="space-y-6 rounded-lg bg-surface p-5 sm:p-7">
      <div className="flex items-center gap-4">
        <Avatar name={name} className="size-14 text-xl" />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight break-words">
            {name} challenges you to {game.name.toLowerCase()}
          </h1>
          {poster && (
            <p className="text-muted tabular-nums">
              {poster.wins + poster.losses > 0
                ? `${poster.wins} won, ${poster.losses} lost`
                : 'No finished games'}
            </p>
          )}
        </div>
      </div>
      <dl className="divide-y divide-line border-y border-line">
        {terms.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">{game.rules}</p>
      {take.error && <Notice tone="error">{take.error.message}</Notice>}
      {isIn && (state === 'OPEN' || state === 'PLAYING') ? (
        <ButtonLink href={`/rooms/${challenge.roomId}`} className="w-full">
          Open table
        </ButtonLink>
      ) : state !== 'OPEN' ? (
        <div className="space-y-4">
          <p role="status" className="font-bold">
            {state === 'PLAYING' && 'Someone else took this challenge. The game is being played.'}
            {state === 'FINISHED' &&
              (winner ? `This game is over. ${nameOf(winner)} won.` : 'This game ended in a draw.')}
            {state === 'CLOSED' && 'This challenge has closed. Nobody was charged.'}
          </p>
          <ButtonLink href={`/games?game=${challenge.game}`} className="w-full">
            Find another opponent
          </ButtonLink>
        </div>
      ) : (
        <div className="space-y-3">
          {accountId === null ? (
            <>
              <ButtonLink href={`/sign-in?next=/challenge/${challenge.id}`} className="w-full">
                Sign in to play
              </ButtonLink>
              <p className="text-sm text-muted">
                New to Betaway? <TextLink href="/register">Create an account</TextLink>, then open
                this link again.
              </p>
            </>
          ) : (
            <Button
              className="min-h-13 w-full text-lg"
              pendingLabel={take.pending && 'Joining…'}
              onClick={take.run}
            >
              Stake {formatMoney(stake)} and play
            </Button>
          )}
          <p className="text-sm text-muted">
            Your stake is test money and goes into escrow.{' '}
            {players.length + 1 === seats
              ? 'The game starts at once.'
              : 'The game starts when every seat is taken.'}{' '}
            Closes in {left >= 60 ? `${Math.ceil(left / 60)} min` : `${left} s`}.
          </p>
        </div>
      )}
    </div>
  );
}

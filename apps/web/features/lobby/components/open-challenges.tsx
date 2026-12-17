'use client';

import type { LobbyGameResponse } from '@betaway/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ButtonLink } from '@/components/button-link';
import { Notice } from '@/components/notice';
import { GAME_TEXT } from '@/features/matches/games';
import { GAME_ICONS } from '@/features/navigation/destinations';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { takeChallenge } from '../api';
import { formatOf } from '../text';

interface OpenChallengesProps {
  games: LobbyGameResponse[];
  /** Null for a visitor. */
  accountId: string | null;
}

/** Challenges that anyone can take. Taking one stakes money, so it asks once more. */
export function OpenChallenges({ games, accountId }: OpenChallengesProps) {
  if (games.length === 0) {
    return (
      <p className="rounded-lg bg-surface px-4 py-5 text-muted">
        Nobody is waiting for an opponent.{' '}
        <Link href="/games" className="font-bold text-ink underline underline-offset-4">
          Post a challenge
        </Link>{' '}
        and be the first.
      </p>
    );
  }
  return (
    <ul aria-label="Open challenges" className="divide-y divide-line rounded-lg bg-surface">
      {games.map((game) => (
        <Challenge key={game.id} game={game} accountId={accountId} />
      ))}
    </ul>
  );
}

function Challenge({ game, accountId }: { game: LobbyGameResponse; accountId: string | null }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const take = useAction(async () => {
    const { roomId } = await takeChallenge(game.id);
    router.push(`/rooms/${roomId}`);
  });
  const [poster] = game.players;
  const name = poster ? nameOf(poster) : 'A player';
  const isIn = game.players.some(({ id }) => id === accountId);
  const Icon = GAME_ICONS[game.game];
  return (
    <li className="px-4 py-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_7rem_9rem]">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={name} className="size-9" />
          <div className="min-w-0">
            <p className="truncate font-bold">{name}</p>
            <p className="text-sm text-muted tabular-nums">
              {poster && poster.wins + poster.losses > 0
                ? `${poster.wins} won, ${poster.losses} lost`
                : 'No finished games'}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3 max-md:order-last max-md:col-span-2">
          <Icon aria-hidden weight="fill" className="size-6 shrink-0 text-muted" />
          <div className="min-w-0">
            <p className="truncate font-bold">{GAME_TEXT[game.game].name}</p>
            <p className="text-sm text-muted tabular-nums">
              {formatOf(game)}
              {game.seats > 2 && `, ${game.players.length} in`}
            </p>
          </div>
          <p className="ml-auto text-right text-sm text-muted tabular-nums md:hidden">
            Pot{' '}
            <span className="font-bold text-positive">{formatMoney(game.stake * game.seats)}</span>
          </p>
        </div>
        <p className="hidden text-right text-sm text-muted md:block">
          Winner takes
          <span className="block font-display text-lg leading-tight font-extrabold text-positive tabular-nums">
            {formatMoney(game.stake * game.seats)}
          </span>
        </p>
        {isIn ? (
          <ButtonLink variant="secondary" href={`/rooms/${game.roomId}`}>
            Open table
          </ButtonLink>
        ) : accountId === null ? (
          <ButtonLink href="/sign-in?next=/games">Play {formatMoney(game.stake)}</ButtonLink>
        ) : (
          <Button
            aria-expanded={confirming}
            aria-label={`Play ${name} at ${GAME_TEXT[game.game].name} for ${formatMoney(game.stake)}`}
            onClick={() => setConfirming(!confirming)}
          >
            Play {formatMoney(game.stake)}
          </Button>
        )}
      </div>
      {confirming && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-raised p-3">
          <p className="text-sm">
            {formatMoney(game.stake)} of test money goes into escrow.{' '}
            {game.players.length + 1 === game.seats
              ? 'The game starts at once.'
              : 'The game starts when every seat is taken.'}
          </p>
          <div className="flex gap-2">
            <Button autoFocus pendingLabel={take.pending && 'Joining…'} onClick={take.run}>
              Stake {formatMoney(game.stake)}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
          {take.error && (
            <div className="w-full">
              <Notice tone="error">{take.error.message}</Notice>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

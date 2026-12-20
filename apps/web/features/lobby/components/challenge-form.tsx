'use client';

import {
  CHALLENGE_MINUTES,
  CLOCK_OPTIONS,
  GAME_FORMATS,
  GAMES,
  MAX_STAKE,
  MIN_STAKE,
  MINOR_UNITS,
  ROUND_OPTIONS,
  type Game,
} from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { ButtonLink } from '@/components/button-link';
import { Notice } from '@/components/notice';
import { StakeField } from '@/components/stake-field';
import { OptionTiles } from '@/features/matches/components/option-tiles';
import { GAME_TEXT } from '@/features/matches/games';
import { GAME_ICONS } from '@/features/navigation/destinations';
import { formatMoney } from '@/lib/money';
import { useAction } from '@/lib/use-action';
import { postChallenge } from '../api';

interface ChallengeFormProps {
  initialGame: Game;
  signedIn: boolean;
}

/** Sets the terms of a game against a stranger: whoever waits with the same ones, or comes next. */
export function ChallengeForm({ initialGame, signedIn }: ChallengeFormProps) {
  const router = useRouter();
  const [game, setGame] = useState(initialGame);
  const [totalRounds, setTotalRounds] = useState<(typeof ROUND_OPTIONS)[number]>(3);
  const [clockMinutes, setClockMinutes] = useState<(typeof CLOCK_OPTIONS)[number]>(5);
  const [players, setPlayers] = useState(2);
  const [audience, setAudience] = useState<'EVERYONE' | 'LINK'>('EVERYONE');
  const [stakeText, setStakeText] = useState(String(MIN_STAKE / MINOR_UNITS));
  const { length, maxPlayers } = GAME_FORMATS[game];
  const seats = Math.min(players, maxPlayers);
  const stake = Math.round(Number(stakeText) * MINOR_UNITS);
  // Whole naira only, as the stake field promises.
  const validStake = /^\d+$/.test(stakeText) && stake >= MIN_STAKE && stake <= MAX_STAKE;
  const find = useAction(async () => {
    const { roomId } = await postChallenge({
      game,
      ...(length === 'ROUNDS' && { totalRounds }),
      ...(length === 'CLOCK' && { clockMinutes }),
      seats,
      stake,
      audience,
      matchNow: true,
    });
    router.push(`/rooms/${roomId}`);
  });

  return (
    <form
      aria-label="Find an opponent"
      className="space-y-5 rounded-lg bg-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (signedIn && !find.pending && validStake) find.run();
      }}
    >
      <h2 className="text-lg font-bold">Find an opponent</h2>
      <fieldset>
        <legend className="text-sm font-bold">Game</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-2">
          {GAMES.map((option) => {
            const Icon = GAME_ICONS[option];
            return (
              <label
                key={option}
                className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md bg-surface-raised px-3 py-2 text-sm leading-tight font-bold hover:bg-line has-checked:bg-brand has-checked:text-plate has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="challenge-game"
                  className="sr-only"
                  checked={option === game}
                  onChange={() => setGame(option)}
                />
                <Icon aria-hidden weight="fill" className="size-5 shrink-0" />
                {GAME_TEXT[option].name}
              </label>
            );
          })}
        </div>
      </fieldset>
      {length === 'ROUNDS' && (
        <OptionTiles
          legend="Rounds"
          name="challenge-rounds"
          columns={3}
          options={ROUND_OPTIONS.map((rounds) => ({ value: rounds, label: String(rounds) }))}
          value={totalRounds}
          onChange={setTotalRounds}
        />
      )}
      {length === 'CLOCK' && (
        <OptionTiles
          legend="Minutes for each player"
          name="challenge-clock"
          columns={3}
          options={CLOCK_OPTIONS.map((minutes) => ({ value: minutes, label: String(minutes) }))}
          value={clockMinutes}
          onChange={setClockMinutes}
        />
      )}
      {maxPlayers > 2 && (
        <OptionTiles
          legend="Players"
          name="challenge-players"
          columns={3}
          options={[2, 3, 4].map((count) => ({ value: count, label: String(count) }))}
          value={seats}
          onChange={setPlayers}
        />
      )}
      <OptionTiles
        legend="Opponent"
        name="challenge-audience"
        columns={2}
        options={[
          { value: 'EVERYONE', label: 'Anyone' },
          { value: 'LINK', label: 'People I invite' },
        ]}
        value={audience}
        onChange={setAudience}
      />
      <StakeField
        label="Stake each"
        value={stakeText}
        onChange={setStakeText}
        min={MIN_STAKE / MINOR_UNITS}
        max={MAX_STAKE / MINOR_UNITS}
      />
      {validStake ? (
        <p className="flex items-baseline justify-between gap-4">
          <span className="font-bold">Winner takes</span>
          <span className="font-display text-2xl font-extrabold text-positive tabular-nums">
            {formatMoney(stake * seats)}
          </span>
        </p>
      ) : (
        <p role="status" className="font-semibold text-amber">
          Stake a whole amount between {formatMoney(MIN_STAKE)} and {formatMoney(MAX_STAKE)}.
        </p>
      )}
      {find.error && <Notice tone="error">{find.error.message}</Notice>}
      {!signedIn ? (
        <ButtonLink href="/sign-in?next=/games" className="w-full">
          Sign in to play
        </ButtonLink>
      ) : (
        validStake && (
          <Button
            type="submit"
            className="min-h-13 w-full text-lg"
            pendingLabel={
              find.pending && (audience === 'LINK' ? 'Creating your link…' : 'Finding an opponent…')
            }
          >
            Stake {formatMoney(stake)} and {audience === 'LINK' ? 'get a link' : 'play'}
          </Button>
        )
      )}
      <p className="text-sm text-muted">
        Your stake is test money and goes into escrow.{' '}
        {audience === 'LINK'
          ? `You get a link to send on WhatsApp, X, Telegram and other apps. ${seats === 2 ? 'The first person to take it plays you.' : 'The game starts once every seat is taken.'}`
          : 'If someone waits with the same terms, you play them now. Otherwise anyone can take your challenge.'}{' '}
        It is open for {CHALLENGE_MINUTES[audience]} minutes, and you get your stake back if nobody
        takes it.
      </p>
    </form>
  );
}

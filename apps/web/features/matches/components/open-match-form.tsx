'use client';

import {
  CLOCK_OPTIONS,
  GAME_FORMATS,
  GAMES,
  MAX_STAKE,
  MIN_STAKE,
  MINOR_UNITS,
  prizeSplitSchema,
  ROUND_OPTIONS,
  type Game,
  type MatchViewResponse,
  type RoomMemberResponse,
} from '@betaway/contracts';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { openMatch } from '../api';
import { GAME_TEXT } from '../games';
import { OptionTiles } from './option-tiles';
import { PrizeSplitField } from './prize-split-field';

interface OpenMatchFormProps {
  roomId: string;
  /** Everyone in the room except this user. */
  opponents: RoomMemberResponse[];
  /** The game to start with: the one that was just played, if any. */
  lastGame?: Game | undefined;
  onChange: (view: MatchViewResponse) => void;
}

export function OpenMatchForm({ roomId, opponents, lastGame, onChange }: OpenMatchFormProps) {
  const [game, setGame] = useState<Game>(lastGame ?? 'ROCK_PAPER_SCISSORS');
  const [totalRounds, setTotalRounds] = useState<(typeof ROUND_OPTIONS)[number]>(3);
  const [clockMinutes, setClockMinutes] = useState<(typeof CLOCK_OPTIONS)[number]>(5);
  const { length, maxPlayers } = GAME_FORMATS[game];
  const isDuel = maxPlayers === 2;
  /** Stored as exclusions, so that someone who joins the room now is challenged too. */
  const [excluded, setExcluded] = useState<string[]>([]);
  /** The one opponent in a game for two. The first in the list if they have left. */
  const [rivalId, setRivalId] = useState<string | null>(null);
  const rival = opponents.find(({ id }) => id === rivalId) ?? opponents[0];
  const isChosen = (id: string) => (isDuel ? id === rival?.id : !excluded.includes(id));
  const playerIds = opponents.map(({ id }) => id).filter(isChosen);
  /** In whole naira, as typed. Empty means no stake. */
  const [stakeText, setStakeText] = useState('500');
  const stake = Math.round(Number(stakeText) * MINOR_UNITS);
  const [split, setSplit] = useState([100]);
  // Someone may have left, or been unticked, since the split was chosen.
  const players = playerIds.length + 1;
  const problem =
    players > maxPlayers
      ? `${GAME_TEXT[game].name} is for up to ${maxPlayers} players, so challenge at most ${maxPlayers - 1}.`
      : findProblem(stake, split, players);
  const open = useAction(async () =>
    onChange(
      await openMatch(roomId, {
        game,
        ...(length === 'ROUNDS' && { totalRounds }),
        ...(length === 'CLOCK' && { clockMinutes }),
        playerIds,
        stake,
        prizeSplit: stake > 0 ? split : [100],
      }),
    ),
  );

  if (opponents.length === 0) {
    return (
      <div>
        <h2 className="text-2xl font-semibold">Open a match</h2>
        <p className="mt-2 text-muted">You need an opponent. Send someone your invite link.</p>
      </div>
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!open.pending && playerIds.length > 0 && !problem) open.run();
      }}
    >
      <h2 className="text-2xl font-semibold">Open a match</h2>
      <div>
        <OptionTiles
          legend="Game"
          name="game"
          columns={2}
          describedBy="game-rules"
          options={GAMES.map((option) => ({ value: option, label: GAME_TEXT[option].name }))}
          value={game}
          onChange={setGame}
        />
        <p id="game-rules" className="mt-2 text-sm text-muted">
          {GAME_TEXT[game].rules}
        </p>
      </div>
      {length === 'ROUNDS' && (
        <OptionTiles
          legend="Rounds"
          name="rounds"
          columns={3}
          options={ROUND_OPTIONS.map((rounds) => ({ value: rounds, label: String(rounds) }))}
          value={totalRounds}
          onChange={setTotalRounds}
        />
      )}
      {length === 'CLOCK' && (
        <OptionTiles
          legend="Minutes for each player"
          name="clock"
          columns={3}
          options={CLOCK_OPTIONS.map((minutes) => ({ value: minutes, label: String(minutes) }))}
          value={clockMinutes}
          onChange={setClockMinutes}
        />
      )}
      <fieldset>
        <legend className="font-medium">{isDuel ? 'Opponent' : 'Opponents'}</legend>
        <div className="mt-1">
          {opponents.map((member) => (
            <label key={member.id} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type={isDuel ? 'radio' : 'checkbox'}
                name={isDuel ? 'opponent' : undefined}
                className="size-5 shrink-0"
                checked={isChosen(member.id)}
                onChange={(event) => {
                  if (isDuel) setRivalId(member.id);
                  else if (event.target.checked) {
                    setExcluded(excluded.filter((id) => id !== member.id));
                  } else setExcluded([...excluded, member.id]);
                }}
              />
              <span className="min-w-0 break-words">{nameOf(member)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="stake" className="block font-medium">
          Stake each, in naira
        </label>
        <p id="stake-hint" className="mt-0.5 text-sm text-muted">
          Leave it empty to play without a stake.
        </p>
        <input
          id="stake"
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_STAKE / MINOR_UNITS}
          step={1}
          aria-describedby="stake-hint"
          value={stakeText}
          onChange={(event) => setStakeText(event.target.value)}
          className="mt-2 h-12 w-full rounded-md border border-control bg-ground px-3.5 text-base tabular-nums caret-lime"
        />
      </div>
      {stake > 0 && (
        <>
          <PrizeSplitField players={Math.max(2, players)} value={split} onChange={setSplit} />
          <TestMoneyNotice />
        </>
      )}
      {open.error && <Notice tone="error">{open.error.message}</Notice>}
      {playerIds.length === 0 ? (
        <p className="text-muted">Choose at least one opponent.</p>
      ) : problem ? (
        <p role="status" className="text-amber">
          {problem}
        </p>
      ) : (
        <Button type="submit" className="w-full" pendingLabel={open.pending && 'Challenging…'}>
          Challenge {playerIds.length} {playerIds.length === 1 ? 'player' : 'players'}
          {stake > 0 && ` for ${formatMoney(stake)}`}
        </Button>
      )}
    </form>
  );
}

/** Why these terms cannot be offered, or null. The server checks them again. */
function findProblem(stake: number, split: number[], players: number): string | null {
  if (stake === 0) return null;
  if (!(stake >= MIN_STAKE && stake <= MAX_STAKE)) {
    return `Stake between ${formatMoney(MIN_STAKE)} and ${formatMoney(MAX_STAKE)}.`;
  }
  if (split.length > players) {
    return `You pay ${split.length} places, so challenge at least ${split.length - 1} players.`;
  }
  const checked = prizeSplitSchema.safeParse(split);
  return checked.success ? null : `${checked.error.issues[0]?.message}.`;
}

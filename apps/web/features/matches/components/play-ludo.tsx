'use client';

import {
  LUDO_HOME,
  LUDO_TURN_SECONDS,
  type LudoPlayResponse,
  type MatchResponse,
  type MatchViewResponse,
} from '@betaway/contracts';
import { Notice } from '@/components/notice';
import { nameOf } from '@/lib/names';
import { useAction } from '@/lib/use-action';
import { moveToken, resign, rollDice } from '../api';
import { SEATS } from '../ludo-layout';
import { Countdown } from './countdown';
import { Die } from './dice-pair';
import { LudoBoard } from './ludo-board';
import { Pot } from './pot';
import { ResignButton } from './resign-button';

interface PlayLudoProps {
  match: MatchResponse;
  play: LudoPlayResponse;
  accountId: string;
  onChange: (view: MatchViewResponse) => void;
}

export function PlayLudo({ match, play, accountId, onChange }: PlayLudoProps) {
  const roll = useAction(async () => succeed(await rollDice(match.id, { turn: play.turn })));
  const move = useAction(async (token: number) =>
    succeed(await moveToken(match.id, { turn: play.turn, token })),
  );
  const giveUp = useAction(async () => succeed(await resign(match.id)));
  /** An action that works makes the errors of the others out of date. */
  function succeed(view: MatchViewResponse) {
    for (const action of [roll, move, giveUp]) action.clearError();
    onChange(view);
  }
  const error = roll.error ?? move.error ?? giveUp.error;

  const yourTurn = play.activeId === accountId;
  const you = play.players.find(({ playerId }) => playerId === accountId);
  const playerName = (playerId: string) => {
    const player = match.players.find(({ id }) => id === playerId);
    return playerId === accountId ? 'You' : player ? nameOf(player) : 'A former member';
  };
  const canRoll = yourTurn && play.die === null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">
          {yourTurn ? 'Your turn' : `${playerName(play.activeId)} to play`}
        </h2>
        <p role="status" className="mt-1 text-muted">
          {play.last ? lastTurn(play.last, playerName) : 'Roll a six to leave the yard.'}
        </p>
      </div>
      {match.remainingMs !== null && (
        <Countdown
          key={play.turn}
          remainingMs={match.remainingMs}
          totalMs={LUDO_TURN_SECONDS * 1_000}
        />
      )}
      <LudoBoard
        play={play}
        nameOfPlayer={playerName}
        onMove={yourTurn && !move.pending ? move.run : undefined}
      />
      <div
        className={`flex min-h-20 items-center gap-4 rounded-md px-4 py-3 [--symbol-detail:var(--color-ground)] ${yourTurn ? 'bg-surface-raised' : ''}`}
      >
        {play.last?.die && (
          // The key makes the die tumble again for each roll, even with the same result.
          <Die
            key={`${play.turn} ${play.last.die}`}
            value={play.last.die}
            className={`size-14 shrink-0 ${seatClass(play, play.last.playerId)}`}
          />
        )}
        {canRoll ? (
          <button
            type="button"
            aria-disabled={roll.pending}
            onClick={() => !roll.pending && roll.run()}
            className="press min-h-14 flex-1 cursor-pointer rounded-md bg-lime px-5 text-lg font-semibold text-ground hover:bg-lime-bright aria-disabled:cursor-progress"
          >
            {roll.pending ? 'Rolling…' : 'Roll'}
          </button>
        ) : (
          <p className={yourTurn ? 'font-semibold' : 'text-muted'}>
            {yourTurn
              ? `Choose a token to move ${play.die} ${play.die === 1 ? 'step' : 'steps'}.`
              : `Waiting for ${playerName(play.activeId)}.`}
          </p>
        )}
      </div>
      {error && <Notice tone="error">{error.message}</Notice>}
      <LudoPlayers play={play} playerName={playerName} />
      {you && !you.out && <ResignButton pending={giveUp.pending} onResign={() => giveUp.run()} />}
      <Pot match={match} />
    </div>
  );
}

interface LudoPlayersProps {
  play: LudoPlayResponse;
  playerName: (playerId: string) => string;
}

function LudoPlayers({ play, playerName }: LudoPlayersProps) {
  return (
    <ul aria-label="Players" className="divide-y divide-line border-y border-line">
      {play.players.map(({ playerId, seat, tokens, out }) => (
        <li key={playerId} className="flex items-center justify-between gap-4 py-2.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className={`size-4 shrink-0 rounded-full bg-current ${SEATS[seat]!.className}`}
            />
            <span className="min-w-0 font-semibold break-words">{playerName(playerId)}</span>
            <span className="text-sm text-muted">{SEATS[seat]!.name}</span>
          </span>
          <span className="shrink-0 text-muted tabular-nums">
            {out
              ? 'Out'
              : `${tokens.filter((steps) => steps === LUDO_HOME).length} of ${tokens.length} home`}
          </span>
        </li>
      ))}
    </ul>
  );
}

const seatClass = (play: LudoPlayResponse, playerId: string) => {
  const player = play.players.find((other) => other.playerId === playerId);
  return player ? SEATS[player.seat]!.className : '';
};

/** What happened last, in a sentence. */
function lastTurn(
  { playerId, die, token, capturedIds, thirdSix }: NonNullable<LudoPlayResponse['last']>,
  playerName: (playerId: string) => string,
): string {
  const who = playerName(playerId);
  if (die === null) return `${who} ran out of time.`;
  if (thirdSix) return `${who} rolled a third six in a row, which ends the turn.`;
  const captured = capturedIds
    .map((id) => (playerName(id) === 'You' ? 'your token' : `${playerName(id)}’s token`))
    .join(' and ');
  if (captured) return `${who} rolled ${die} and captured ${captured}.`;
  return `${who} rolled ${die}${token === null ? '' : ' and moved'}.`;
}

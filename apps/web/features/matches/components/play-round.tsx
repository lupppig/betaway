'use client';

import {
  ROUND_SECONDS,
  type Choice,
  type Game,
  type MatchResponse,
  type MatchViewResponse,
} from '@betaway/contracts';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { formatMoney } from '@/lib/money';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { choose, rollDice } from '../api';
import { ChoiceButtons } from './choice-buttons';
import { CHOICE_NAMES } from './choice-symbol';
import { Countdown } from './countdown';
import { RollButton } from './roll-button';
import { RoundResult } from './round-result';
import { Scoreboard } from './scoreboard';

interface PlayRoundProps {
  match: MatchResponse;
  yourChoice: Choice | null;
  accountId: string;
  onChange: (view: MatchViewResponse) => void;
}

export function PlayRound({ match, yourChoice, accountId, onChange }: PlayRoundProps) {
  const pick = useAction(async (turn: number, choice: Choice) => {
    onChange(await choose(match.id, { turn, choice }));
  });
  const roll = useAction(async (turn: number) => onChange(await rollDice(match.id, { turn })));
  const error = pick.error ?? roll.error;
  const { play } = match;
  if (!play) return null;

  const playing = play.contenderIds.includes(accountId);
  const locked = play.movedIds.includes(accountId);
  const title = play.tieBreak ? 'Tie-break' : `Round ${play.round} of ${match.totalRounds}`;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <p role="status" className="mt-1 text-muted">
          {describe({ game: match.game, playing, locked, yourChoice, tieBreak: play.tieBreak })}
        </p>
      </div>
      {match.remainingMs !== null && (
        <Countdown remainingMs={match.remainingMs} totalMs={ROUND_SECONDS * 1_000} />
      )}
      {playing &&
        (match.game === 'DICE_DUEL' ? (
          <RollButton locked={locked} pending={roll.pending} onRoll={() => roll.run(play.turn)} />
        ) : (
          <ChoiceButtons
            yourChoice={yourChoice}
            locked={locked}
            pending={pick.pending}
            onChoose={(choice) => pick.run(play.turn, choice)}
          />
        ))}
      {error && <Notice tone="error">{error.message}</Notice>}
      {play.lastRound && (
        // The key restarts the reveal for each new result.
        <RoundResult key={play.turn} result={play.lastRound} match={match} />
      )}
      <Scoreboard match={match} accountId={accountId} />
      {match.stake > 0 && (
        <div>
          <p className="font-semibold tabular-nums">
            Pot {formatMoney(match.pot)},{' '}
            {match.prizeSplit.length === 1
              ? 'winner takes all'
              : `shared ${match.prizeSplit.join('/')}`}
          </p>
          <TestMoneyNotice />
        </div>
      )}
    </div>
  );
}

interface Situation {
  game: Game;
  playing: boolean;
  locked: boolean;
  yourChoice: Choice | null;
  tieBreak: boolean;
}

function describe({ game, playing, locked, yourChoice, tieBreak }: Situation): string {
  if (!playing) {
    return tieBreak ? 'The players tied for first are playing.' : 'The players are playing.';
  }
  if (game === 'DICE_DUEL') {
    return locked
      ? 'You rolled. All the dice are shown once everyone has rolled.'
      : 'Roll your dice before the time runs out.';
  }
  if (!locked) return 'Choose once. You cannot change it.';
  const choice = yourChoice ? `You chose ${CHOICE_NAMES[yourChoice].toLowerCase()}.` : '';
  return `${choice} Waiting for the others.`.trim();
}

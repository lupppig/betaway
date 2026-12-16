'use client';

import {
  CHOICES,
  ROUND_SECONDS,
  type Choice,
  type MatchResponse,
  type MatchViewResponse,
} from '@betaway/contracts';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';
import { formatMoney } from '@/lib/money';
import { Notice } from '@/components/notice';
import { useAction } from '@/lib/use-action';
import { choose } from '../api';
import { CHOICE_NAMES, ChoiceSymbol } from './choice-symbol';
import { Countdown } from './countdown';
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
  const { play } = match;
  if (!play) return null;

  const playing = play.contenderIds.includes(accountId);
  const locked = play.chosenIds.includes(accountId);
  const title = play.tieBreak ? 'Tie-break' : `Round ${play.round} of ${match.totalRounds}`;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <p role="status" className="mt-1 text-muted">
          {describe({ playing, locked, yourChoice, tieBreak: play.tieBreak })}
        </p>
      </div>
      {match.remainingMs !== null && (
        <Countdown remainingMs={match.remainingMs} totalMs={ROUND_SECONDS * 1_000} />
      )}
      {playing && (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Your choice">
          {CHOICES.map((choice) => {
            const chosen = yourChoice === choice;
            const unavailable = locked || pick.pending;
            return (
              <button
                key={choice}
                type="button"
                aria-pressed={chosen}
                aria-disabled={unavailable}
                onClick={() => !unavailable && pick.run(play.turn, choice)}
                className={`press flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-md font-semibold aria-disabled:cursor-default ${
                  locked && !chosen
                    ? 'bg-surface-raised text-muted [--symbol-detail:var(--color-surface-raised)]'
                    : 'bg-lime text-ground [--symbol-detail:var(--color-lime)] hover:bg-lime-bright'
                }`}
              >
                <ChoiceSymbol choice={choice} className="size-14" />
                {CHOICE_NAMES[choice]}
              </button>
            );
          })}
        </div>
      )}
      {pick.error && <Notice tone="error">{pick.error.message}</Notice>}
      {play.lastRound && (
        // The key restarts the reveal for each new result.
        <RoundResult key={play.turn} result={play.lastRound} match={match} />
      )}
      <Scoreboard match={match} accountId={accountId} />
      {match.stake > 0 && (
        <div>
          <p className="font-semibold tabular-nums">
            Pot {formatMoney(match.pot)}, shared {match.prizeSplit.join('/')}
          </p>
          <TestMoneyNotice />
        </div>
      )}
    </div>
  );
}

interface Situation {
  playing: boolean;
  locked: boolean;
  yourChoice: Choice | null;
  tieBreak: boolean;
}

function describe({ playing, locked, yourChoice, tieBreak }: Situation): string {
  if (!playing) {
    return tieBreak ? 'The players tied for first are choosing.' : 'The players are choosing.';
  }
  if (!locked) return 'Choose once. You cannot change it.';
  const choice = yourChoice ? `You chose ${CHOICE_NAMES[yourChoice].toLowerCase()}.` : '';
  return `${choice} Waiting for the others.`.trim();
}

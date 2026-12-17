import type { MatchResponse } from '@betaway/contracts';
import { nameOf } from '@/lib/names';
import { RoundResult } from './round-result';
import { Scoreboard } from './scoreboard';
import { TestMoneyNotice } from '@/features/wallet/components/test-money-notice';

/** A match that is over. */
export function MatchResult({ match, accountId }: { match: MatchResponse; accountId: string }) {
  if (match.status === 'CANCELLED') {
    return (
      <p role="status" className="rounded-md bg-surface-raised px-4 py-3">
        {match.play
          ? 'The match was cancelled because nobody played for two rounds in a row.'
          : 'The match was cancelled before it started.'}
        {match.stake > 0 && ' Every stake was returned.'}
      </p>
    );
  }
  const winner = match.players.find(({ id }) => id === match.winnerId);
  const youWon = match.winnerId === accountId;
  return (
    <div className="space-y-5">
      <div role="status">
        <h2
          className={`reveal rounded-md px-5 py-8 text-5xl leading-none font-bold tracking-tight break-words text-ground ${youWon ? 'bg-lime' : 'bg-amber'}`}
        >
          {youWon ? 'You win.' : `${winner ? nameOf(winner) : 'A former member'} wins.`}
        </h2>
      </div>
      <Scoreboard match={match} accountId={accountId} />
      {match.stake > 0 && <TestMoneyNotice />}
      {match.play?.lastRound && <RoundResult result={match.play.lastRound} match={match} />}
    </div>
  );
}

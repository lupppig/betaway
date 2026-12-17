'use client';

import type { BetResponse, EsportsEventResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loadBets } from '../api';
import { useEvent } from '../use-event';
import { BetList } from './bet-list';
import { Market } from './market';
import { ScoreBoard } from './score-board';

interface EventScreenProps {
  initialEvent: EsportsEventResponse;
  /** Null for a visitor. */
  initialBets: BetResponse[] | null;
}

/** An event with its markets and the player's own bets, kept up to date. */
export function EventScreen({ initialEvent, initialBets }: EventScreenProps) {
  const router = useRouter();
  const [bets, setBets] = useState(initialBets ?? []);
  const signedIn = initialBets !== null;

  /** Shows the new bets, and brings the balance in the header up to date. */
  const receive = (next: BetResponse[]) => {
    setBets(next);
    router.refresh();
  };
  const { event, connected } = useEvent(initialEvent, {
    signedIn,
    onBetsChanged() {
      // The next change tries again, so a failure here needs no message.
      loadBets(initialEvent.id).then(receive, () => undefined);
    },
  });
  const isOver = event.status === 'FINISHED' || event.status === 'CANCELLED';

  return (
    <div className="space-y-6">
      <ScoreBoard event={event} />
      {!connected && !isOver && (
        <p role="status" className="font-semibold text-amber">
          Connecting to live updates…
        </p>
      )}
      {bets.length > 0 && (
        <section aria-label="Your bets on this event">
          <h2 className="mb-2 text-lg font-bold">Your bets</h2>
          <BetList bets={bets} onChange={receive} />
        </section>
      )}
      <section>
        <h2 className="mb-2 text-lg font-bold">Markets</h2>
        <div className="grid gap-3 2xl:grid-cols-2">
          {event.markets.map((market) => (
            <Market key={market.id} event={event} market={market} />
          ))}
        </div>
      </section>
    </div>
  );
}

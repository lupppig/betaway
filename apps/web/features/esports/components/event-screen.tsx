'use client';

import type { BetResponse, EsportsEventResponse, Outcome } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loadBets } from '../api';
import { useEvent } from '../use-event';
import { BetList } from './bet-list';
import { Market } from './market';
import { ScoreBoard } from './score-board';
import { SimulatedNotice } from './simulated-notice';

interface EventScreenProps {
  initialEvent: EsportsEventResponse;
  initialBets: BetResponse[];
}

/** An event as it happens, with its markets and the player's bets on it. */
export function EventScreen({ initialEvent, initialBets }: EventScreenProps) {
  const router = useRouter();
  const [bets, setBets] = useState(initialBets);
  const [slip, setSlip] = useState<{ marketId: string; outcome: Outcome } | null>(null);
  const [placed, setPlaced] = useState(false);

  /** Shows the new bets, and brings the balance in the header up to date. */
  const receive = (next: BetResponse[]) => {
    setBets(next);
    router.refresh();
  };
  const { event, connected } = useEvent(initialEvent, () => {
    // The next change tries again, so a failure here needs no message.
    loadBets(initialEvent.id).then(receive, () => undefined);
  });
  const isOver = event.status === 'FINISHED' || event.status === 'CANCELLED';

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <ScoreBoard event={event} />
        {event.simulated && <SimulatedNotice />}
        {!connected && !isOver && (
          <p role="status" className="font-semibold text-amber">
            Connecting to live updates…
          </p>
        )}
      </div>
      <div className="grid items-start gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <h2 className="text-2xl font-semibold">Markets</h2>
          <p className="mt-1 mb-4 text-muted">
            Your opponent is whoever takes the other side. Betaway takes no fee.
          </p>
          <div className="space-y-3">
            {event.markets.map((market) => (
              <Market
                key={market.id}
                event={event}
                market={market}
                chosen={slip?.marketId === market.id ? slip.outcome : null}
                onChoose={(outcome) => {
                  setPlaced(false);
                  setSlip(outcome && { marketId: market.id, outcome });
                }}
                onPlaced={(next) => {
                  setSlip(null);
                  setPlaced(true);
                  receive(next);
                }}
              />
            ))}
          </div>
        </div>
        <section aria-label="Your bets on this event">
          <h2 className="mb-4 text-2xl font-semibold">Your bets</h2>
          <p role="status" className={placed ? 'mb-3 font-semibold text-lime' : 'sr-only'}>
            {placed && 'Your bet is in.'}
          </p>
          {bets.length > 0 ? (
            <BetList bets={bets} onChange={receive} />
          ) : (
            <p className="border-y border-line py-6 text-muted">
              {isOver ? 'You did not bet on this event.' : 'Pick a team to place your first bet.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { Chip } from './chip';
import { nextRotation, SIDES, toss, type Side } from './toss';

const FLIP_MS = 1500;

interface CoinTossProps {
  /** The outcome for the caller. Shown after the side that landed. */
  messages: { won: string; lost: string };
  /** Labels for the running score: tosses the caller won, and tosses they lost. */
  players: { caller: string; opponent: string };
  className?: string;
}

/** Call a side, flip the chip, and see who won. Nothing is staked or stored. */
export function CoinToss({ messages, players, className = '' }: CoinTossProps) {
  const chip = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [call, setCall] = useState<Side | null>(null);
  const [landed, setLanded] = useState<Side | null>(null);
  const [score, setScore] = useState({ caller: 0, opponent: 0 });
  const flipping = call !== null && landed === null;

  async function flip(side: Side) {
    if (flipping) return;
    const result = toss();
    const next = nextRotation(rotation, result);
    setCall(side);
    setLanded(null);

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      const turn = (progress: number) => rotation + (next - rotation) * progress;
      await chip.current?.animate(
        [
          { transform: `translateY(0) rotateX(${rotation}deg)`, easing: 'ease-out' },
          { transform: `translateY(-22%) rotateX(${turn(0.5)}deg)`, offset: 0.4, easing: 'linear' },
          { transform: `translateY(0) rotateX(${turn(0.94)}deg)`, offset: 0.8, easing: 'ease-out' },
          { transform: `translateY(0) rotateX(${next}deg)` },
        ],
        { duration: FLIP_MS },
      ).finished;
    }

    setRotation(next);
    setLanded(result);
    setScore((previous) =>
      result === side
        ? { ...previous, caller: previous.caller + 1 }
        : { ...previous, opponent: previous.opponent + 1 },
    );
  }

  let message = 'Heads or tails?';
  if (flipping) message = `You called ${call}…`;
  else if (landed) {
    message = `${landed === 'heads' ? 'Heads' : 'Tails'}. ${landed === call ? messages.won : messages.lost}`;
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-8 px-6 py-12 text-ground transition-colors duration-500 ${landed === 'tails' ? 'bg-amber' : 'bg-lime'} ${className}`}
    >
      <div className="w-[min(62vw,42dvh,22rem)]">
        <Chip ref={chip} rotation={rotation} />
      </div>
      <p role="status" className="text-center font-display text-4xl font-bold tracking-tight">
        {message}
      </p>
      <div className="grid w-full max-w-sm grid-cols-2 gap-3">
        {SIDES.map((side) => (
          <button
            key={side}
            type="button"
            aria-disabled={flipping}
            onClick={() => void flip(side)}
            className="min-h-14 cursor-pointer rounded-md bg-ground text-lg font-semibold text-ink capitalize transition-colors duration-150 hover:bg-surface-raised focus-visible:outline-ground aria-disabled:cursor-progress aria-disabled:opacity-70"
          >
            {side}
          </button>
        ))}
      </div>
      <dl className="flex gap-8 text-lg font-medium tabular-nums">
        <div className="flex gap-2">
          <dt>{players.caller}</dt>
          <dd className="font-bold">{score.caller}</dd>
        </div>
        <div className="flex gap-2">
          <dt>{players.opponent}</dt>
          <dd className="font-bold">{score.opponent}</dd>
        </div>
      </dl>
    </div>
  );
}

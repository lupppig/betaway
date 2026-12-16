'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { Chip } from './chip';
import { Payout } from './payout';
import { nextRotation, SIDES, toss, type Side } from './toss';

const FLIP_MS = 1500;
const TABLE = { heads: 'bg-lime', tails: 'bg-amber' };
const MAX_TILT_DEGREES = 14;
const SHAKE = [0, -14, 11, -7, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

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
  const table = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [call, setCall] = useState<Side | null>(null);
  const [landed, setLanded] = useState<Side | null>(null);
  /** The table colour beneath the flood: the side that landed before this toss. */
  const [previous, setPrevious] = useState<Side>('heads');
  const [score, setScore] = useState({ caller: 0, opponent: 0 });
  const flipping = call !== null && landed === null;

  async function flip(side: Side) {
    if (flipping) return;
    const result = toss();
    const next = nextRotation(rotation, result);
    setCall(side);
    if (landed) setPrevious(landed);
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
      if (result !== side) table.current?.animate(SHAKE, { duration: 420, easing: 'ease-out' });
    }

    setRotation(next);
    setLanded(result);
    setScore((current) =>
      result === side
        ? { ...current, caller: current.caller + 1 }
        : { ...current, opponent: current.opponent + 1 },
    );
  }

  /** Leans the chip towards the pointer. */
  function tilt(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    event.currentTarget.style.setProperty('--tilt-x', `${-y * 2 * MAX_TILT_DEGREES}deg`);
    event.currentTarget.style.setProperty('--tilt-y', `${x * 2 * MAX_TILT_DEGREES}deg`);
  }

  const won = landed !== null && landed === call;
  const tosses = score.caller + score.opponent;
  let message = 'Heads or tails?';
  if (flipping) message = `You called ${call}…`;
  else if (landed) {
    message = `${landed === 'heads' ? 'Heads' : 'Tails'}. ${won ? messages.won : messages.lost}`;
  }

  return (
    <div
      onPointerMove={tilt}
      className={`relative isolate overflow-hidden text-ground ${TABLE[previous]} ${className}`}
    >
      {landed && (
        <div key={tosses} className={`table-flood absolute inset-0 -z-10 ${TABLE[landed]}`} />
      )}
      <div
        ref={table}
        className="flex h-full flex-col items-center justify-center gap-8 px-6 py-12"
      >
        <div className="relative w-[min(62vw,42dvh,22rem)]">
          <Chip ref={chip} rotation={rotation} />
          {won && <Payout key={tosses} />}
        </div>
        <p role="status" className="text-center font-display text-4xl font-bold tracking-tight">
          <span key={message + tosses} className="message-slam inline-block">
            {message}
          </span>
        </p>
        <div className="grid w-full max-w-sm grid-cols-2 gap-3">
          {SIDES.map((side) => (
            <button
              key={side}
              type="button"
              aria-disabled={flipping}
              onClick={() => void flip(side)}
              className="min-h-14 cursor-pointer rounded-md bg-ground text-lg font-semibold text-ink capitalize press hover:bg-surface-raised focus-visible:outline-ground aria-disabled:cursor-progress aria-disabled:opacity-70"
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
    </div>
  );
}

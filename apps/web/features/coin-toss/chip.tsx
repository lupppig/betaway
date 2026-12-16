import type { Ref } from 'react';
import type { Side } from './toss';

const FACES = {
  heads: { body: '#141512', mark: '#c8f13a', text: '#f4f1e8', label: 'HEADS' },
  tails: { body: '#f4f1e8', mark: '#141512', text: '#141512', label: 'TAILS' },
};

const NOTCHES = Array.from({ length: 8 }, (_, index) => index * 45);
/** Stacked discs that give the chip its thickness. */
const EDGE_LAYERS = Array.from({ length: 13 }, (_, index) => index - 6);

const FACE = 'absolute inset-0 [backface-visibility:hidden]';

/** A casino chip with a different face on each side. */
export function Chip({ ref, rotation }: { ref: Ref<HTMLDivElement>; rotation: number }) {
  return (
    <div className="[perspective:1200px]" aria-hidden>
      <div className="chip-tilt [transform-style:preserve-3d]">
        <div
          ref={ref}
          className="chip-drop relative aspect-square w-full [transform-style:preserve-3d]"
          style={{ transform: `rotateX(${rotation}deg)` }}
        >
          {EDGE_LAYERS.map((z) => (
            <div
              key={z}
              className="absolute inset-[2px] rounded-full bg-surface-raised"
              style={{ transform: `translateZ(${z}px)` }}
            />
          ))}
          <div className={FACE} style={{ transform: 'translateZ(7px)' }}>
            <ChipFace side="heads" />
          </div>
          <div className={FACE} style={{ transform: 'rotateX(180deg) translateZ(7px)' }}>
            <ChipFace side="tails" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** One flat side of the chip, drawn in SVG. */
export function ChipFace({ side, className = '' }: { side: Side; className?: string }) {
  const { body, mark, text, label } = FACES[side];
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden>
      <circle r="100" fill={body} />
      {NOTCHES.map((angle) => (
        <path
          key={angle}
          d="M -13 -99.2 A 100 100 0 0 1 13 -99.2 L 10.3 -78.3 A 79 79 0 0 0 -10.3 -78.3 Z"
          fill={mark}
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="70" fill="none" stroke={mark} strokeWidth="1.5" />
      <circle r="64" fill="none" stroke={mark} strokeWidth="3" strokeDasharray="1.5 6.88" />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill={text}
        className="font-display text-[31px] font-bold tracking-tight"
      >
        {label}
      </text>
    </svg>
  );
}

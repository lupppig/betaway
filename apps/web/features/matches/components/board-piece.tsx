import type { BoardPlayResponse } from '@betaway/contracts';
import Image from 'next/image';

type Kind = BoardPlayResponse['pieces'][number]['kind'];
export type Colour = BoardPlayResponse['pieces'][number]['colour'];

interface BoardPieceProps {
  kind: Kind;
  colour: Colour;
  className?: string;
}

/**
 * A chess or checkers piece. Decorative: the square that holds it says what it is. The chess
 * set is the one most players know; public/pieces/LICENSE.txt has its source.
 */
export function BoardPiece({ kind, colour, className = '' }: BoardPieceProps) {
  if (kind === 'MAN' || kind === 'CROWNED_MAN') {
    return <Disc crowned={kind === 'CROWNED_MAN'} colour={colour} className={className} />;
  }
  return (
    <Image
      unoptimized
      src={`/pieces/${kind.toLowerCase()}-${colour.toLowerCase()}.svg`}
      alt=""
      width={90}
      height={90}
      // The board handles every press, and dragging an image would get in its way.
      draggable={false}
      className={`drop-shadow-[0_2px_1.5px_rgb(0_0_0/0.35)] ${className}`}
    />
  );
}

/** A turned wooden disc: a bevelled rim around a grooved top. */
function Disc({
  crowned,
  colour,
  className,
}: {
  crowned: boolean;
  colour: Colour;
  className: string;
}) {
  const [body, line] =
    colour === 'LIGHT'
      ? ['var(--color-ivory)', 'var(--color-board-dark)']
      : ['var(--color-ebony)', 'var(--color-control)'];
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={className}>
      <ellipse cx="50" cy="57" rx="42" ry="40" fill="rgb(0 0 0 / 0.4)" />
      <circle cx="50" cy="53" r="42" fill={`color-mix(in oklab, ${body} 72%, black)`} />
      <circle cx="50" cy="48" r="42" fill={body} />
      <g fill="none" stroke={line} strokeWidth="1.6">
        <circle cx="50" cy="48" r="34" />
        <circle cx="50" cy="48" r="29" />
        {!crowned && <circle cx="50" cy="48" r="13" />}
      </g>
      <path
        d="M16 40A35 35 0 0 1 62 15"
        fill="none"
        stroke="white"
        strokeOpacity={colour === 'LIGHT' ? 0.9 : 0.35}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {crowned && (
        <path
          d="M31 60V38l10 8 9-14 9 14 10-8v22zM31 64h38v5H31z"
          fill="var(--color-seat-yellow)"
          stroke="var(--color-ebony)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

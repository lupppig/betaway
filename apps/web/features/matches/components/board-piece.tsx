import type { BoardPlayResponse } from '@betaway/contracts';

type Kind = BoardPlayResponse['pieces'][number]['kind'];
export type Colour = BoardPlayResponse['pieces'][number]['colour'];

/** `body` is filled, and `detail` is drawn on top as lines in the outline colour. */
const SHAPES: Record<Kind, { body: string; detail?: string }> = {
  PAWN: {
    body: 'M50 20a14 14 0 0 1 9 25l7 5-6 4c1 12 5 18 10 24H30c5-6 9-12 10-24l-6-4 7-5a14 14 0 0 1 9-25zM24 78h52v12H24z',
  },
  ROOK: {
    body: 'M26 16h11v8h8v-8h10v8h8v-8h11v20l-9 7v27l7 8H28l7-8V43l-9-7zM22 78h56v12H22z',
    detail: 'M35 43h30M35 69h30',
  },
  KNIGHT: {
    body: 'M30 78c0-18 18-22 19-36-5 6-13 7-17 14l-11-7c2-15 11-26 23-31l1-10 10 9c19 5 26 27 22 61zM22 78h56v12H22z',
    detail: 'M43 31l3 2M62 34c5 10 6 22 5 34',
  },
  BISHOP: {
    body: 'M50 8a6 6 0 0 1 4 11c12 10 16 20 16 29 0 8-5 13-10 16l5 14H35l5-14c-5-3-10-8-10-16 0-9 4-19 16-29a6 6 0 0 1 4-11zM24 78h52v12H24z',
    detail: 'M50 32v20M41 42h18M40 64h20',
  },
  QUEEN: {
    body: 'M50 9a6 6 0 0 1 3 11l8 24 10-19a6 6 0 1 1 8 3l-9 50H30l-9-50a6 6 0 1 1 8-3l10 19 8-24a6 6 0 0 1 3-11zM22 78h56v12H22z',
    detail: 'M30 65h40',
  },
  KING: {
    body: 'M46 6h8v7h8v8h-8v9c13-8 28 0 26 14-1 12-9 18-10 34H30c-1-16-9-22-10-34-2-14 13-22 26-14v-9h-8v-8h8zM22 78h56v12H22z',
    detail: 'M50 32v32M31 66h38',
  },
  MAN: {
    body: 'M50 12a38 38 0 1 1 0 76 38 38 0 0 1 0-76z',
    detail: 'M50 25a25 25 0 1 1 0 50 25 25 0 0 1 0-50z',
  },
  CROWNED_MAN: {
    body: 'M50 12a38 38 0 1 1 0 76 38 38 0 0 1 0-76z',
    detail: 'M29 63V36l11 11 10-15 10 15 11-11v27zM29 71h42',
  },
};

/** A chess or checkers piece. Decorative: the square that holds it says what it is. */
export function BoardPiece({
  kind,
  colour,
  className = '',
}: {
  kind: Kind;
  colour: Colour;
  className?: string;
}) {
  const { body, detail } = SHAPES[kind];
  const [fill, line] =
    colour === 'LIGHT' ? ['fill-ink', 'stroke-ground'] : ['fill-ground', 'stroke-ink'];
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className={`${line} ${className}`}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={body} className={fill} />
      {detail && <path d={detail} fill="none" />}
    </svg>
  );
}

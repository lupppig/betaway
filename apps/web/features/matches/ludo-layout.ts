import { LUDO_HOME, ludoSquare } from '@betaway/contracts';

/** A cell of the 15 by 15 board. */
export type Cell = [column: number, row: number];

const line = ([column, row]: Cell, [across, down]: Cell, length: number): Cell[] =>
  Array.from({ length }, (_, i) => [column + across * i, row + down * i]);

/** The shared track, clockwise from the square where seat 0 enters. */
export const TRACK: Cell[] = [
  ...line([1, 6], [1, 0], 5),
  ...line([6, 5], [0, -1], 6),
  ...line([7, 0], [1, 0], 1),
  ...line([8, 0], [0, 1], 6),
  ...line([9, 6], [1, 0], 6),
  ...line([14, 7], [0, 1], 1),
  ...line([14, 8], [-1, 0], 6),
  ...line([8, 9], [0, 1], 6),
  ...line([7, 14], [-1, 0], 1),
  ...line([6, 14], [0, -1], 6),
  ...line([5, 8], [-1, 0], 6),
  ...line([0, 7], [0, -1], 2),
];

interface Seat {
  name: string;
  /** The top left cell of the yard, which is 6 by 6. */
  yard: Cell;
  /** The player's own column, towards the centre. */
  column: Cell[];
  /** Where tokens that are home are drawn. */
  home: Cell;
  className: string;
}

export const SEATS: Seat[] = [
  {
    name: 'red',
    yard: [0, 0],
    column: line([1, 7], [1, 0], 5),
    home: [6, 7],
    className: 'text-seat-red',
  },
  {
    name: 'green',
    yard: [9, 0],
    column: line([7, 1], [0, 1], 5),
    home: [7, 6],
    className: 'text-seat-green',
  },
  {
    name: 'yellow',
    yard: [9, 9],
    column: line([13, 7], [-1, 0], 5),
    home: [8, 7],
    className: 'text-seat-yellow',
  },
  {
    name: 'blue',
    yard: [0, 9],
    column: line([7, 13], [0, -1], 5),
    home: [7, 8],
    className: 'text-seat-blue',
  },
];

/** Where a token is drawn. Tokens in the yard have a place each. */
export function cellOf(seat: number, token: number, steps: number): Cell {
  const { yard, column, home } = SEATS[seat]!;
  if (steps === 0) return [yard[0] + 1.5 + (token % 2) * 2, yard[1] + 1.5 + (token >> 1) * 2];
  if (steps === LUDO_HOME) return home;
  const square = ludoSquare(seat, steps);
  return square === null ? column[steps - (LUDO_HOME - 5)]! : TRACK[square]!;
}

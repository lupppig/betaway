import { roundsGame } from './rounds.js';

/** Two dice, each from 1 to 6. */
export type Roll = [number, number];

const total = ([first, second]: Roll) => first + second;

/** A point for the highest total. Players who share it score a point each. */
export const diceDuel = roundsGame<Roll>({
  moveOf: (action) => (action.type === 'ROLLED' ? action.dice : null),
  score: (mine, all) => (total(mine) === Math.max(...all.map(total)) ? 1 : 0),
});

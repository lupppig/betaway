import { roundsGame } from './rounds.js';

export type Choice = 'ROCK' | 'PAPER' | 'SCISSORS';

const BEATS: Record<Choice, Choice> = { ROCK: 'SCISSORS', PAPER: 'ROCK', SCISSORS: 'PAPER' };

/** A point for every opponent beaten. Someone who did not choose loses to everyone who did. */
export const rockPaperScissors = roundsGame<Choice>({
  moveOf: (action) => (action.type === 'CHOSE' ? action.choice : null),
  score(mine, all, players) {
    const didNotChoose = players - all.length;
    return all.filter((theirs) => BEATS[mine] === theirs).length + didNotChoose;
  },
});

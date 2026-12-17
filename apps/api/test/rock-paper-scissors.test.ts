import { describe, expect, it } from 'vitest';
import {
  rockPaperScissors as engine,
  type Choice,
} from '../src/modules/matches/domain/rock-paper-scissors.js';
import type { RoundsState } from '../src/modules/matches/domain/rounds.js';

type State = RoundsState<Choice>;

const LETTERS: Record<string, Choice> = { R: 'ROCK', P: 'PAPER', S: 'SCISSORS' };

/** Plays one round from letters such as "RS-", in contender order. A dash does not choose. */
function playRound(state: State, letters: string): State {
  const { contenders, turn } = state;
  let next = state;
  contenders.forEach((id, index) => {
    const choice = LETTERS[letters[index]!];
    if (choice) next = engine.move(next, id, { turn, move: choice }) as State;
  });
  return letters.includes('-') ? engine.timeOut(next) : next;
}
const play = (players: string, totalRounds: number, ...rounds: string[]) =>
  rounds.reduce(playRound, engine.start([...players], { totalRounds }));

describe('rock-paper-scissors', () => {
  it('gives a point for every player beaten', () => {
    // The worked example agreed for four players.
    expect(play('ATCZ', 3, 'RSSP').scores).toEqual({ A: 2, T: 1, C: 1, Z: 1 });
  });

  it.each([
    ['RS', { A: 1, B: 0 }],
    ['PR', { A: 1, B: 0 }],
    ['SP', { A: 1, B: 0 }],
    ['SR', { A: 0, B: 1 }],
    ['RR', { A: 0, B: 0 }],
  ])('scores %s between two players', (round, scores) => {
    expect(play('AB', 3, round).scores).toEqual(scores);
  });

  it('lets everyone who chose beat a player who did not', () => {
    expect(play('ABC', 3, 'RR-').scores).toEqual({ A: 1, B: 1, C: 0 });
  });

  it('ends after the last round with the highest score', () => {
    const state = play('ABC', 3, 'RSS', 'RRR', 'SSP');
    expect(state.scores).toEqual({ A: 3, B: 1, C: 0 });
    expect(engine.outcome(state)).toEqual({ type: 'WON', winnerId: 'A' });
  });

  it('plays tie-breaks among the leaders only, until one leads', () => {
    let state = play('ABC', 3, 'RRS', 'RRS', 'RRS');
    expect(engine.outcome(state)).toBeNull();
    expect(state.contenders).toEqual(['A', 'B']);
    expect(engine.move(state, 'C', { turn: state.turn, move: 'ROCK' })).toEqual({
      refused: 'NOT_YOUR_TURN',
    });

    state = playRound(state, 'PP');
    expect(engine.outcome(state)).toBeNull();
    state = playRound(state, 'PR');
    expect(state.lastRound).toMatchObject({ round: 5, tieBreak: true });
    expect(engine.outcome(state)).toEqual({ type: 'WON', winnerId: 'A' });
  });

  it('replays a void round, and abandons the match after two in a row', () => {
    const once = play('AB', 3, '--');
    expect(once).toMatchObject({ round: 1, turn: 2, outcome: null });
    expect(play('AB', 3, '--', 'RS', '--').outcome).toBeNull();
    expect(playRound(once, '--').outcome).toEqual({ type: 'ABANDONED' });
  });

  it('refuses a second choice, a late choice and a choice after the end', () => {
    const start = engine.start(['A', 'B'], { totalRounds: 3 });
    const chose = engine.move(start, 'A', { turn: 1, move: 'ROCK' }) as State;
    expect(engine.move(chose, 'A', { turn: 1, move: 'PAPER' })).toEqual({
      refused: 'ALREADY_PLAYED',
    });
    const second = play('AB', 3, 'RS');
    expect(engine.move(second, 'A', { turn: 1, move: 'ROCK' })).toEqual({
      refused: 'MATCH_CHANGED',
    });
    const over = play('AB', 3, 'RS', 'RS', 'RS');
    expect(engine.move(over, 'A', { turn: over.turn, move: 'ROCK' })).toEqual({
      refused: 'MATCH_CHANGED',
    });
  });
});

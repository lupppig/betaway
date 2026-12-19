import type { MatchResponse, MatchViewResponse } from '@betaway/contracts';
import { activeId, type BoardState, type Side } from '../domain/board.js';
import { BOARD_RULES, type Game } from '../domain/games.js';
import { movableTokens } from '../domain/ludo.js';
import { isDrawn, type Match } from '../domain/match.js';
import { potOf, prizesOf } from '../domain/prizes.js';
import type { MatchView } from './matches.service.js';

/**
 * The state that everyone in the room may see. It lists who has made a move in the current
 * round, and must never include the move.
 */
export function toMatchResponse({ match, profiles }: MatchView): MatchResponse {
  const prizes = match.status === 'FINISHED' ? prizesOf(match) : null;
  return {
    id: match.id,
    roomId: match.roomId,
    version: match.version,
    status: match.status,
    game: match.game,
    totalRounds: match.totalRounds,
    clockMinutes: match.clockMinutes,
    stake: Number(match.stake),
    prizeSplit: match.prizeSplit,
    seats: match.seats,
    listed: match.listed,
    pot: Number(potOf(match)),
    openedBy: match.openedBy,
    winnerId: match.winnerId,
    drawn: isDrawn(match),
    remainingMs: remainingMs(match),
    players: match.players.flatMap(({ userId, status, score }) => {
      const profile = profiles.get(userId);
      if (!profile) return [];
      const { id, username, displayName } = profile;
      const prize = prizes && Number(prizes.get(userId) ?? 0n);
      return [{ id, username, displayName, status, score, prize }];
    }),
    play: toPlayResponse(match),
  };
}

const remainingMs = ({ dueAt }: Match) => dueAt && Math.max(0, dueAt.getTime() - Date.now());

function toPlayResponse(match: Match): MatchResponse['play'] {
  const { play } = match;
  if (!play) return null;
  switch (play.kind) {
    case 'ROUNDS':
      return {
        kind: play.kind,
        turn: play.turn,
        round: play.round,
        tieBreak: play.round > play.totalRounds,
        contenderIds: play.contenders,
        movedIds: Object.keys(play.moves),
        lastRound: play.lastRound,
      };
    case 'BOARD':
      return toBoardResponse(match.game, play, remainingMs(match));
    case 'LUDO':
      return {
        kind: play.kind,
        turn: play.turn,
        activeId: play.activeId,
        die: play.die,
        movableTokens: movableTokens(play),
        players: play.players,
        last: play.last,
      };
  }
}

/** `remaining` is the time left on the active player's clock, or null once the game is over. */
function toBoardResponse(
  game: Game,
  play: BoardState,
  remaining: number | null,
): MatchResponse['play'] {
  const rules = BOARD_RULES[game]!;
  const active = activeId(play);
  // White moves first in chess, and the dark pieces do in checkers.
  const colours = game === 'CHESS' ? (['LIGHT', 'DARK'] as const) : (['DARK', 'LIGHT'] as const);
  const colourOf = (side: Side) => colours[side];
  return {
    kind: play.kind,
    turn: play.turn,
    sides: play.playerIds.map((playerId, index) => ({
      playerId,
      colour: colourOf(index as Side),
      clockMs: playerId === active && remaining !== null ? remaining : play.clocks[playerId]!,
    })),
    activeId: active,
    pieces: rules.pieces(play.position).map(({ square, side, kind }) => ({
      square,
      colour: colourOf(side),
      kind,
    })),
    legalMoves: play.outcome ? [] : rules.legalMoves(play.position),
    moves: play.moves,
    lastPath: play.lastPath,
    inCheck: rules.inCheck(play.position),
    drawOfferedBy: play.drawOfferedBy,
    ending: play.ending,
  };
}

/**
 * Adds the viewer's own choice, which only they may see before the round ends. Dice stay
 * hidden from the player who rolled them too, so that everyone sees the result together.
 */
export function toMatchViewResponse(view: MatchView | null, viewerId: string): MatchViewResponse {
  const play = view?.match.play;
  const move = play?.kind === 'ROUNDS' ? play.moves[viewerId] : undefined;
  return {
    match: view && toMatchResponse(view),
    yourChoice: typeof move === 'string' ? move : null,
  };
}

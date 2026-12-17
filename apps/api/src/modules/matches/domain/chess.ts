import { Chess, DEFAULT_POSITION, type Move, type PieceSymbol } from 'chess.js';
import { boardGame, type BoardRules, type Piece } from './board.js';
import type { BoardMove, Promotion } from './game-engine.js';

const KINDS = {
  k: 'KING',
  q: 'QUEEN',
  r: 'ROOK',
  b: 'BISHOP',
  n: 'KNIGHT',
  p: 'PAWN',
} as const satisfies Record<PieceSymbol, Piece['kind']>;
const SYMBOLS = { QUEEN: 'q', ROOK: 'r', BISHOP: 'b', KNIGHT: 'n' } as const;

/** The laws of chess, from chess.js. A position is a FEN. */
export const chessRules: BoardRules = {
  start: DEFAULT_POSITION,

  legalMoves: (position) => new Chess(position).moves({ verbose: true }).map(toMove),

  play(position, { path, promotion }) {
    const [from, to] = path;
    if (path.length !== 2 || !from || !to) return null;
    const chess = new Chess(position);
    const isPromotion = chess.get(from as Move['from'])?.type === 'p' && /[18]$/.test(to);
    if (isPromotion !== (promotion !== undefined)) return null;
    try {
      const { san } = chess.move({ from, to, ...(promotion && { promotion: SYMBOLS[promotion] }) });
      return { position: chess.fen(), notation: san };
    } catch {
      // chess.js throws for an illegal move.
      return null;
    }
  },

  ending(position) {
    const chess = new Chess(position);
    if (chess.isCheckmate()) return { result: 'LOST', reason: 'CHECKMATE' };
    if (chess.isStalemate()) return { result: 'DRAWN', reason: 'STALEMATE' };
    if (chess.isInsufficientMaterial()) return { result: 'DRAWN', reason: 'INSUFFICIENT_MATERIAL' };
    if (chess.isDrawByFiftyMoves()) return { result: 'DRAWN', reason: 'NO_PROGRESS' };
    return null;
  },

  // Without the move counters, which differ each time a position comes back.
  repetitionKey: (position) => position.split(' ').slice(0, 4).join(' '),

  /** A king alone, or with one bishop or knight, cannot win. */
  canWin(position, side) {
    const own = this.pieces(position).filter((piece) => piece.side === side);
    const minor = own.filter(({ kind }) => kind === 'BISHOP' || kind === 'KNIGHT').length;
    return minor > 1 || own.length > minor + 1;
  },

  pieces: (position) =>
    new Chess(position)
      .board()
      .flat()
      .flatMap((piece) =>
        piece
          ? [{ square: piece.square, side: piece.color === 'w' ? 0 : 1, kind: KINDS[piece.type] }]
          : [],
      ),

  inCheck: (position) => new Chess(position).inCheck(),
};

export const chess = boardGame(chessRules);

function toMove({ from, to, promotion }: Move): BoardMove {
  return {
    path: [from, to],
    ...(promotion && { promotion: KINDS[promotion] as Promotion }),
  };
}

/**
 * Utilitários do tabuleiro: criação, validação, serialização
 */

import {
  BOARD_SIZE,
  PLAYER_COLORS,
  PIECE_TYPES,
  PlayerColor,
  PieceType,
  isDarkSquare,
  getInitialPiecePositions,
  algebraicToCoords,
  coordsToAlgebraic,
} from '../constants/board';
import {
  Piece,
  BoardState,
  Coords,
  Move,
  SimpleMove,
  CompoundMove,
  SerializablePosition,
} from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Cria uma nova peça com ID único
 */
export function createPiece(
  color: PlayerColor,
  type: PieceType,
  position: Coords
): Piece {
  return {
    id: uuidv4(),
    color,
    type,
    position,
    hasMoved: false,
  };
}

/**
 * Cria o estado inicial do tabuleiro
 */
export function createInitialBoardState(): BoardState {
  const pieces = new Map<string, Piece>();
  const initialPositions = getInitialPiecePositions();

  initialPositions.forEach(({ color, type }, key) => {
    const parts = key.split(',').map(Number);
    const row = parts[0] ?? 0;
    const col = parts[1] ?? 0;
    const piece = createPiece(color, type, { row, col });
    pieces.set(piece.id, piece);
  });

  return {
    pieces,
    turn: PLAYER_COLORS.BLACK,
    moveCount: 0,
    halfMoveClock: 0,
    positionHistory: [serializePosition(pieces, PLAYER_COLORS.BLACK, 0)],
    capturedPieces: {
      black: [],
      white: [],
    },
  };
}

/**
 * Verifica se coordenadas estão dentro do tabuleiro
 */
export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

/**
 * Verifica se a casa é escura (jogável)
 */
export function isPlayableSquare(row: number, col: number): boolean {
  return isInsideBoard(row, col) && isDarkSquare(row, col);
}

/**
 * Obtém peça em uma posição
 */
export function getPieceAt(board: BoardState, row: number, col: number): Piece | undefined {
  for (const piece of board.pieces.values()) {
    if (piece.position.row === row && piece.position.col === col) {
      return piece;
    }
  }
  return undefined;
}

/**
 * Obtém peça por ID
 */
export function getPieceById(board: BoardState, pieceId: string): Piece | undefined {
  return board.pieces.get(pieceId);
}

/**
 * Remove peça do tabuleiro (captura)
 */
export function removePiece(board: BoardState, pieceId: string): Piece | undefined {
  const piece = board.pieces.get(pieceId);
  if (piece) {
    board.pieces.delete(pieceId);
    board.capturedPieces[piece.color].push(piece);
  }
  return piece;
}

/**
 * Move peça para nova posição
 */
export function movePiece(board: BoardState, pieceId: string | undefined, newPosition: Coords): Piece | undefined {
  if (!pieceId) return undefined;
  const piece = board.pieces.get(pieceId);
  if (piece) {
    piece.position = newPosition;
    piece.hasMoved = true;
  }
  return piece;
}

/**
 * Promove peça a dama
 */
export function promoteToKing(board: BoardState, pieceId: string): Piece | undefined {
  const piece = board.pieces.get(pieceId);
  if (piece && piece.type === PIECE_TYPES.MAN) {
    piece.type = PIECE_TYPES.KING;
  }
  return piece;
}

/**
 * Verifica se peça está na última fileira (promoção)
 */
export function isOnPromotionRank(piece: Piece): boolean {
  if (piece.color === PLAYER_COLORS.BLACK) {
    return piece.position.row === BOARD_SIZE - 1;
  }
  return piece.position.row === 0;
}

/**
 * Conta peças de uma cor
 */
export function countPieces(board: BoardState, color: PlayerColor): number {
  let count = 0;
  for (const piece of board.pieces.values()) {
    if (piece.color === color) count++;
  }
  return count;
}

/**
 * Conta damas de uma cor
 */
export function countKings(board: BoardState, color: PlayerColor): number {
  let count = 0;
  for (const piece of board.pieces.values()) {
    if (piece.color === color && piece.type === PIECE_TYPES.KING) count++;
  }
  return count;
}

/**
 * Verifica se jogador não tem peças
 */
export function hasNoPieces(board: BoardState, color: PlayerColor): boolean {
  return countPieces(board, color) === 0;
}

/**
 * Verifica se jogador não tem movimentos válidos
 */
export function hasNoValidMoves(board: BoardState, color: PlayerColor, getValidMoves: (board: BoardState, color: PlayerColor) => Move[]): boolean {
  const moves = getValidMoves(board, color);
  return moves.length === 0;
}

/**
 * Serializa posição para comparação (empate por repetição)
 */
export function serializePosition(
  pieces: Map<string, Piece>,
  turn: PlayerColor,
  halfMoveClock: number
): string {
  const pieceArray: SerializablePosition['pieces'] = [];

  for (const piece of pieces.values()) {
    pieceArray.push({
      id: piece.id,
      color: piece.color,
      type: piece.type,
      row: piece.position.row,
      col: piece.position.col,
    });
  }

  // Ordena para consistência
  pieceArray.sort((a, b) => {
    if (a.row !== b.row) return a.row - b.row;
    return a.col - b.col;
  });

  return JSON.stringify({
    pieces: pieceArray,
    turn,
    halfMoveClock,
  });
}

/**
 * Adiciona posição ao histórico
 */
export function addPositionToHistory(board: BoardState): void {
  const serialized = serializePosition(board.pieces, board.turn, board.halfMoveClock);
  board.positionHistory.push(serialized);
}

/**
 * Verifica empate por repetição (3 vezes a mesma posição)
 */
export function checkThreefoldRepetition(board: BoardState): boolean {
  const current = board.positionHistory[board.positionHistory.length - 1];
  let count = 0;

  for (const pos of board.positionHistory) {
    if (pos === current) count++;
  }

  return count >= 3;
}

/**
 * Verifica empate por 20 lances só com damas sem captura
 */
export function checkTwentyMovesDraw(board: BoardState): boolean {
  return board.halfMoveClock >= 40; // 20 lances = 40 meios-lances (cada jogador)
}

/**
 * Converte movimento para notação algébrica
 */
export function moveToAlgebraic(move: Move): string {
  if ('moves' in move) {
    // Captura múltipla
    const parts: string[] = [];
    for (let i = 0; i < move.moves.length; i++) {
      const m = move.moves[i];
      if (!m) continue;
      const from = coordsToAlgebraic(m.from.row, m.from.col);
      const to = coordsToAlgebraic(m.to.row, m.to.col);
      if (i === 0) {
        parts.push(`${from}x${to}`);
      } else {
        parts.push(`${to}`);
      }
    }
    return parts.join('x');
  } else {
    // Movimento simples
    const from = coordsToAlgebraic(move.from.row, move.from.col);
    const to = coordsToAlgebraic(move.to.row, move.to.col);
    return move.isCapture ? `${from}x${to}` : `${from}-${to}`;
  }
}

/**
 * Clona estado do tabuleiro (para simulação)
 */
export function cloneBoardState(board: BoardState): BoardState {
  const newPieces = new Map<string, Piece>();

  for (const [id, piece] of board.pieces) {
    newPieces.set(id, { ...piece, position: { ...piece.position } });
  }

  return {
    pieces: newPieces,
    turn: board.turn,
    moveCount: board.moveCount,
    halfMoveClock: board.halfMoveClock,
    positionHistory: [...board.positionHistory],
    lastMove: board.lastMove ? cloneMove(board.lastMove) : undefined,
    capturedPieces: {
      black: board.capturedPieces.black.map(p => ({ ...p, position: { ...p.position } })),
      white: board.capturedPieces.white.map(p => ({ ...p, position: { ...p.position } })),
    },
  };
}

/**
 * Clona movimento
 */
function cloneMove(move: Move): Move {
  if ('moves' in move) {
    return {
      ...move,
      moves: move.moves.map(m => ({ ...m, from: { ...m.from }, to: { ...m.to } })),
    };
  }
  return { ...move, from: { ...move.from }, to: { ...move.to } };
}

/**
 * Aplica movimento ao tabuleiro (mutação)
 */
export function applyMove(board: BoardState, move: Move): { promoted: boolean; capturedCount: number } {
  let promoted = false;
  let capturedCount = 0;

  if ('moves' in move) {
    // Captura múltipla
    for (const m of move.moves) {
      const piece = movePiece(board, getPieceIdAt(board, m.from), m.to);
      if (m.isCapture && m.capturedPieceId) {
        removePiece(board, m.capturedPieceId);
        capturedCount++;
      }
      if (m.promotedToKing && piece) {
        promoteToKing(board, piece.id);
        promoted = true;
      }
    }
  } else {
    // Movimento simples
    const piece = movePiece(board, getPieceIdAt(board, move.from), move.to);
    if (move.isCapture && move.capturedPieceId) {
      removePiece(board, move.capturedPieceId);
      capturedCount = 1;
    }
    if (move.promotedToKing && piece) {
      promoteToKing(board, piece.id);
      promoted = true;
    }
  }

  // Alterna turno
  board.turn = board.turn === PLAYER_COLORS.BLACK ? PLAYER_COLORS.WHITE : PLAYER_COLORS.BLACK;
  board.moveCount++;
  board.lastMove = move;

  // Atualiza half-move clock (para empate 20 lances)
  if (capturedCount > 0 || promoted) {
    board.halfMoveClock = 0;
  } else {
    board.halfMoveClock++;
  }

  return { promoted, capturedCount };
}

/**
 * Obtém ID da peça em uma posição
 */
function getPieceIdAt(board: BoardState, coords: Coords): string | undefined {
  for (const [id, piece] of board.pieces) {
    if (piece.position.row === coords.row && piece.position.col === coords.col) {
      return id;
    }
  }
  return undefined;
}

/**
 * Gera chave única para posição (para transposition table)
 */
export function generatePositionKey(board: BoardState): string {
  let key = board.turn === PLAYER_COLORS.BLACK ? 'b' : 'w';

  const pieces = Array.from(board.pieces.values()).sort((a, b) => {
    if (a.position.row !== b.position.row) return a.position.row - b.position.row;
    return a.position.col - b.position.col;
  });

  for (const piece of pieces) {
    key += `${piece.color[0]}${piece.type[0]}${piece.position.row}${piece.position.col}`;
  }

  return key;
}
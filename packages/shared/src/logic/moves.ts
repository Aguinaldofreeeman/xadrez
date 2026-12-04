/**
 * Geração de movimentos válidos - Regras Brasileiras
 * Dama move/captura apenas 1 casa (difere da internacional)
 */

import {
  BOARD_SIZE,
  PLAYER_COLORS,
  PIECE_TYPES,
  PlayerColor,
  getForwardDirection,
  getBackwardDirection,
} from '../constants/board';
import { Piece, BoardState, Coords, Move, SimpleMove, CompoundMove } from '../types';
import { getPieceAt, isInsideBoard, isPlayableSquare } from './board';

/**
 * Direções diagonais
 */
const DIAGONAL_DIRS = [
  { dr: -1, dc: -1 }, // Cima-esquerda
  { dr: -1, dc: 1 },  // Cima-direita
  { dr: 1, dc: -1 },  // Baixo-esquerda
  { dr: 1, dc: 1 },   // Baixo-direita
];

/**
 * Obtém direções de captura para uma peça
 */
function getCaptureDirections(piece: Piece): Array<{ dr: number; dc: number }> {
  if (piece.type === PIECE_TYPES.KING) {
    return DIAGONAL_DIRS;
  }
  const forward = getForwardDirection(piece.color);
  const backward = getBackwardDirection(piece.color);
  return [
    { dr: forward, dc: -1 },
    { dr: forward, dc: 1 },
    { dr: backward, dc: -1 },
    { dr: backward, dc: 1 },
  ];
}

/**
 * Gera todos os movimentos válidos para uma cor
 * Regra brasileira: captura obrigatória
 */
export function getAllValidMoves(board: BoardState, color: PlayerColor): Move[] {
  const moves: Move[] = [];
  const captures: Move[] = [];
  const nonCaptures: Move[] = [];

  for (const piece of board.pieces.values()) {
    if (piece.color !== color) continue;

    const pieceMoves = getPieceMoves(board, piece);
    for (const move of pieceMoves) {
      if (isCaptureMove(move)) {
        captures.push(move);
      } else {
        nonCaptures.push(move);
      }
    }
  }

  // Regra brasileira: captura obrigatória
  if (captures.length > 0) {
    return prioritizeCaptures(captures);
  }

  return nonCaptures;
}

/**
 * Verifica se movimento é captura
 */
export function isCaptureMove(move: Move): boolean {
  if ('totalCaptured' in move) return move.totalCaptured > 0;
  return move.isCapture;
}

/**
 * Prioriza capturas: maior quantidade primeiro
 * (a prioridade dama vs peça é aplicada no capture.ts com acesso ao board)
 */
function prioritizeCaptures(captures: Move[]): Move[] {
  if (captures.length <= 1) return captures;

  let maxCaptured = 0;
  for (const move of captures) {
    const count = getCaptureCount(move);
    if (count > maxCaptured) maxCaptured = count;
  }

  return captures.filter(move => getCaptureCount(move) === maxCaptured);
}

function getCaptureCount(move: Move): number {
  if ('totalCaptured' in move) return move.totalCaptured;
  return move.isCapture ? 1 : 0;
}

/**
 * Gera movimentos para uma peça específica
 */
export function getPieceMoves(board: BoardState, piece: Piece): Move[] {
  const moves: Move[] = [];

  // Movimentos simples
  const simpleDirs = piece.type === PIECE_TYPES.KING
    ? DIAGONAL_DIRS
    : [{ dr: getForwardDirection(piece.color), dc: -1 }, { dr: getForwardDirection(piece.color), dc: 1 }];

  for (const { dr, dc } of simpleDirs) {
    const newRow = piece.position.row + dr;
    const newCol = piece.position.col + dc;

    if (isPlayableSquare(newRow, newCol) && !getPieceAt(board, newRow, newCol)) {
      const promoted = piece.type === PIECE_TYPES.MAN && isPromotionRow(piece.color, newRow);
      moves.push(createSimpleMove(piece, { row: newRow, col: newCol }, false, promoted));
    }
  }

  // Capturas
  const captureDirs = getCaptureDirections(piece);
  for (const { dr, dc } of captureDirs) {
    const adjRow = piece.position.row + dr;
    const adjCol = piece.position.col + dc;
    const landRow = piece.position.row + 2 * dr;
    const landCol = piece.position.col + 2 * dc;

    const target = getPieceAt(board, adjRow, adjCol);
    if (!target || target.color === piece.color) continue;
    if (!isPlayableSquare(landRow, landCol)) continue;
    if (getPieceAt(board, landRow, landCol)) continue;

    // Encontra todas as sequências a partir desta primeira captura
    const sequences = findCaptureSequences(board, piece, { row: landRow, col: landCol }, [target.id]);
    moves.push(...sequences);
  }

  return moves;
}

/**
 * Verifica se linha é de promoção
 */
function isPromotionRow(color: PlayerColor, row: number): boolean {
  return color === PLAYER_COLORS.BLACK ? row === BOARD_SIZE - 1 : row === 0;
}

/**
 * Encontra todas as sequências de captura
 * O tabuleiro é simulado: peças capturadas são consideradas removidas,
 * e a casa original da peça é considerada vazia.
 */
function findCaptureSequences(
  board: BoardState,
  piece: Piece,
  currentPos: Coords,
  capturedIds: string[]
): Move[] {
  const sequences: Move[] = [];
  const dirs = getCaptureDirections(piece);
  let foundMore = false;

  for (const { dr, dc } of dirs) {
    const adjRow = currentPos.row + dr;
    const adjCol = currentPos.col + dc;
    const landRow = currentPos.row + 2 * dr;
    const landCol = currentPos.col + 2 * dc;

    if (!isInsideBoard(adjRow, adjCol) || !isInsideBoard(landRow, landCol)) continue;

    const target = getPieceAt(board, adjRow, adjCol);
    if (!target || target.color === piece.color) continue;
    if (capturedIds.includes(target.id)) continue; // Não recaptura mesma peça
    if (!isPlayableSquare(landRow, landCol)) continue;

    const landingPiece = getPieceAt(board, landRow, landCol);
    // Permite pousar na casa original (peça saiu dela)
    const isOriginalPos = landingPiece?.id === piece.id;
    if (landingPiece && !isOriginalPos) continue;

    foundMore = true;

    const newCaptured = [...capturedIds, target.id];
    const promoted = piece.type === PIECE_TYPES.MAN && isPromotionRow(piece.color, landRow);

    if (promoted) {
      // Regra brasileira: promoção encerra a sequência
      sequences.push(createCompoundMove(piece, piece.position, { row: landRow, col: landCol }, newCaptured, true));
      continue;
    }

    // Continua buscando mais capturas
    const further = findCaptureSequences(board, piece, { row: landRow, col: landCol }, newCaptured);
    if (further.length > 0) {
      sequences.push(...further);
    } else {
      sequences.push(createCompoundMove(piece, piece.position, { row: landRow, col: landCol }, newCaptured, false));
    }
  }

  // Se não encontrou mais capturas e já capturou ao menos uma, retorna movimento composto
  if (!foundMore && capturedIds.length > 0) {
    sequences.push(createCompoundMove(piece, piece.position, currentPos, capturedIds, false));
  }

  return sequences;
}

/**
 * Cria movimento simples
 */
function createSimpleMove(
  piece: Piece,
  to: Coords,
  isCapture: boolean,
  promotedToKing: boolean,
  capturedPieceId?: string
): SimpleMove {
  return {
    from: { ...piece.position },
    to,
    isCapture,
    capturedPieceId,
    promotedToKing,
  };
}

/**
 * Cria movimento composto (captura múltipla)
 */
function createCompoundMove(
  piece: Piece,
  startPos: Coords,
  endPos: Coords,
  capturedIds: string[],
  promotesToKing: boolean
): CompoundMove {
  return {
    moves: [{
      from: { ...startPos },
      to: { ...endPos },
      isCapture: true,
      capturedPieceId: capturedIds[0],
      promotedToKing: promotesToKing,
    }],
    startPosition: { ...startPos },
    endPosition: { ...endPos },
    totalCaptured: capturedIds.length,
    capturedPieceIds: capturedIds,
    promotesToKing,
  };
}

/**
 * Obtém todas as capturas disponíveis para um jogador
 */
export function getAllAvailableCaptures(board: BoardState, color: PlayerColor): Move[] {
  return getAllValidMoves(board, color).filter(isCaptureMove);
}

/**
 * Verifica se jogador tem captura obrigatória
 */
export function hasMandatoryCapture(board: BoardState, color: PlayerColor): boolean {
  return getAllAvailableCaptures(board, color).length > 0;
}

/**
 * Verifica se movimento é válido para uma peça em uma posição destino
 */
export function isValidMove(board: BoardState, piece: Piece, to: Coords): { valid: boolean; move?: Move; error?: string } {
  const moves = getPieceMoves(board, piece);
  const move = moves.find(m => {
    if ('moves' in m) {
      return m.endPosition.row === to.row && m.endPosition.col === to.col;
    }
    return m.to.row === to.row && m.to.col === to.col;
  });

  if (!move) {
    return { valid: false, error: 'Movimento inválido para esta peça' };
  }

  return { valid: true, move };
}

/**
 * Lógica de promoção a dama - Regras Brasileiras
 */

import { BOARD_SIZE, PLAYER_COLORS, PIECE_TYPES, PlayerColor } from '../constants/board';
import { BoardState, Piece, Coords } from '../types';
import { getPieceById, promoteToKing, isOnPromotionRank } from './board';

/**
 * Verifica se uma peça deve ser promovida após um movimento
 */
export function checkPromotion(board: BoardState, pieceId: string): boolean {
  const piece = getPieceById(board, pieceId);
  if (!piece) return false;

  // Já é dama
  if (piece.type === PIECE_TYPES.KING) return false;

  // Verifica se está na última fileira
  return isOnPromotionRank(piece);
}

/**
 * Promove peça a dama
 * Retorna true se a promoção ocorreu
 */
export function doPromotion(board: BoardState, pieceId: string): boolean {
  const piece = getPieceById(board, pieceId);
  if (!piece) return false;

  if (piece.type === PIECE_TYPES.KING) return false;

  if (!isOnPromotionRank(piece)) return false;

  promoteToKing(board, pieceId);
  return true;
}

/**
 * Verifica se promoção ocorreu no movimento
 * Usado para notificar o frontend
 */
export function getPromotionInfo(board: BoardState, pieceId: string): { promoted: boolean; position?: Coords } | null {
  const piece = getPieceById(board, pieceId);
  if (!piece) return null;

  if (piece.type === PIECE_TYPES.KING && piece.hasMoved) {
    // Verifica se acabou de ser promovida (heurística: está na última fileira e moveu)
    if (isOnPromotionRank(piece)) {
      return { promoted: true, position: piece.position };
    }
  }

  return { promoted: false };
}

/**
 * Regra brasileira: após promoção, a dama NÃO continua capturando no mesmo lance
 * Diferente de algumas variantes onde a dama promovida continua a captura
 */
export const PROMOTION_RULES = {
  stopsCaptureSequence: true,    // Promoção encerra sequência de captura
  becomesKingImmediately: true,  // Vira dama imediatamente
  canMoveNextTurn: true,         // Pode mover no próximo turno normalmente
} as const;

/**
 * Aplica regras de promoção após movimento
 * Retorna info sobre promoções ocorridas
 */
export function applyPromotionRules(board: BoardState, movedPieceId: string): {
  promoted: boolean;
  pieceId?: string;
  position?: Coords;
} {
  const promoted = doPromotion(board, movedPieceId);

  if (promoted) {
    const piece = getPieceById(board, movedPieceId);
    return {
      promoted: true,
      pieceId: movedPieceId,
      position: piece?.position,
    };
  }

  return { promoted: false };
}

/**
 * Obtém fileira de promoção para uma cor
 */
export function getPromotionRank(color: PlayerColor): number {
  return color === PLAYER_COLORS.BLACK ? BOARD_SIZE - 1 : 0;
}

/**
 * Verifica se posição é fileira de promoção para a cor
 */
export function isPromotionRank(color: PlayerColor, row: number): boolean {
  return row === getPromotionRank(color);
}
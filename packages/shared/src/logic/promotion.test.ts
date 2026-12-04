/**
 * Testes da promoção a dama
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { checkPromotion, doPromotion, applyPromotionRules, isPromotionRank, PROMOTION_RULES } from './promotion';
import { createPiece, createInitialBoardState } from './board';
import { PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { BoardState } from '../types';

describe('Promoção - Regras Brasileiras', () => {
  let board: BoardState;

  beforeEach(() => {
    board = createInitialBoardState();
    board.pieces.clear();
  });

  describe('isPromotionRank', () => {
    it('deve identificar fileira de promoção para pretas (linha 7)', () => {
      expect(isPromotionRank(PLAYER_COLORS.BLACK, 7)).toBe(true);
      expect(isPromotionRank(PLAYER_COLORS.BLACK, 6)).toBe(false);
      expect(isPromotionRank(PLAYER_COLORS.BLACK, 0)).toBe(false);
    });

    it('deve identificar fileira de promoção para brancas (linha 0)', () => {
      expect(isPromotionRank(PLAYER_COLORS.WHITE, 0)).toBe(true);
      expect(isPromotionRank(PLAYER_COLORS.WHITE, 1)).toBe(false);
      expect(isPromotionRank(PLAYER_COLORS.WHITE, 7)).toBe(false);
    });
  });

  describe('checkPromotion', () => {
    it('deve retornar true para peça comum na última fileira', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 7, col: 0 });
      board.pieces.set(piece.id, piece);

      expect(checkPromotion(board, piece.id)).toBe(true);
    });

    it('deve retornar false para dama', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 7, col: 0 });
      piece.hasMoved = true;
      board.pieces.set(piece.id, piece);

      expect(checkPromotion(board, piece.id)).toBe(false);
    });

    it('deve retornar false para peça não na última fileira', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 6, col: 0 });
      board.pieces.set(piece.id, piece);

      expect(checkPromotion(board, piece.id)).toBe(false);
    });
  });

  describe('doPromotion', () => {
    it('deve promover peça comum a dama', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 7, col: 0 });
      board.pieces.set(piece.id, piece);

      const result = doPromotion(board, piece.id);

      expect(result).toBe(true);
      const promoted = board.pieces.get(piece.id);
      expect(promoted?.type).toBe(PIECE_TYPES.KING);
    });

    it('não deve promover peça que não está na última fileira', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 6, col: 0 });
      board.pieces.set(piece.id, piece);

      const result = doPromotion(board, piece.id);

      expect(result).toBe(false);
      const notPromoted = board.pieces.get(piece.id);
      expect(notPromoted?.type).toBe(PIECE_TYPES.MAN);
    });
  });

  describe('applyPromotionRules', () => {
    it('deve aplicar promoção após movimento para última fileira', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 6, col: 1 });
      board.pieces.set(piece.id, piece);
      board.turn = PLAYER_COLORS.BLACK;

      // Simula movimento para última fileira
      piece.position = { row: 7, col: 0 };
      piece.hasMoved = true;

      const result = applyPromotionRules(board, piece.id);

      expect(result.promoted).toBe(true);
      expect(result.pieceId).toBe(piece.id);
      expect(result.position).toEqual({ row: 7, col: 0 });

      const promoted = board.pieces.get(piece.id);
      expect(promoted?.type).toBe(PIECE_TYPES.KING);
    });

    it('não deve promover se peça já é dama', () => {
      const piece = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 7, col: 0 });
      piece.hasMoved = true;
      board.pieces.set(piece.id, piece);

      const result = applyPromotionRules(board, piece.id);

      expect(result.promoted).toBe(false);
    });
  });

  describe('Regra brasileira: promoção encerra captura múltipla', () => {
    it('peça promovida não deve continuar capturando no mesmo lance', () => {
      expect(PROMOTION_RULES.stopsCaptureSequence).toBe(true);
      expect(PROMOTION_RULES.becomesKingImmediately).toBe(true);
    });
  });
});
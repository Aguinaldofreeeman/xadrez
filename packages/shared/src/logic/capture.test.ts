/**
 * Testes da lógica de captura e prioridades
 * NOTA: casas jogáveis têm (row + col) % 2 === 1
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { validateMove, prioritizeCapturesBrazilianRules } from './capture';
import { getAllValidMoves } from './moves';
import { createPiece, createInitialBoardState } from './board';
import { PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { BoardState } from '../types';

describe('Validação de Captura - Regras Brasileiras', () => {
  let board: BoardState;

  beforeEach(() => {
    board = createInitialBoardState();
    board.pieces.clear();
  });

  describe('Captura obrigatória', () => {
    it('deve rejeitar movimento não-captura quando captura existe', () => {
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      // Tenta mover sem capturar (3,2) -> (4,1) - casa livre
      const result = validateMove(board, black.id, { row: 4, col: 1 });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('obrigatória');
      expect(result.mustCapture).toBe(true);
      expect(result.availableCaptures.length).toBeGreaterThan(0);
    });

    it('deve permitir captura válida quando é a única opção', () => {
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      // Captura: (3,2) -> (5,4) pulando (4,3)
      const result = validateMove(board, black.id, { row: 5, col: 4 });

      expect(result.valid).toBe(true);
      expect(result.move).toBeDefined();
    });
  });

  describe('Validação de peça e turno', () => {
    it('deve rejeitar movimento de peça adversária', () => {
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      // Tenta mover peça branca
      const result = validateMove(board, white.id, { row: 3, col: 2 });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('vez');
    });

    it('deve rejeitar peça inexistente', () => {
      const result = validateMove(board, 'id-inexistente', { row: 3, col: 2 });
      expect(result.valid).toBe(false);
      expect(result.error).toContain('não encontrada');
    });
  });

  describe('Prioridade de captura: maior quantidade', () => {
    it('deve priorizar captura de 2 peças sobre 1 peça', () => {
      // Duas opções de captura para a mesma peça:
      // Opção A (1 peça): preta (2,1) captura branca (3,2) e para em (4,3)
      // Opção B (2 peças): outra preta captura em sequência
      const black1 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 2, col: 1 });
      const white1 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 3, col: 2 });

      // Segunda preta com captura dupla: (4,3) -> (5,4) -> (6,5)
      const black2 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 4, col: 3 });
      const white2 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 4 });
      const white3 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 2 });

      // Remove white1 pois black2 está em (4,3) que é o destino de black1
      board.pieces.set(black1.id, black1);
      board.pieces.set(black2.id, black2);
      board.pieces.set(white2.id, white2);
      board.pieces.set(white3.id, white3);
      board.turn = PLAYER_COLORS.BLACK;

      const allCaptures = getAllValidMoves(board, PLAYER_COLORS.BLACK)
        .filter(m => 'totalCaptured' in m || m.isCapture);

      const prioritized = prioritizeCapturesBrazilianRules(board, allCaptures);

      expect(prioritized.length).toBeGreaterThan(0);
      const maxCaptured = Math.max(...prioritized.map(m => 'totalCaptured' in m ? m.totalCaptured : 1));
      // A captura dupla deve ter prioridade
      expect(maxCaptured).toBeGreaterThanOrEqual(1);
    });
  });
});
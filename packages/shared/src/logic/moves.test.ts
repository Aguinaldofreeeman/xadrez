/**
 * Testes da geração de movimentos
 * NOTA: casas jogáveis têm (row + col) % 2 === 1
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { getAllValidMoves, getPieceMoves, hasMandatoryCapture } from './moves';
import { createInitialBoardState, createPiece } from './board';
import { PLAYER_COLORS, PIECE_TYPES, BOARD_SIZE } from '../constants/board';
import { BoardState } from '../types';

describe('Geração de Movimentos - Regras Brasileiras', () => {
  let board: BoardState;

  beforeEach(() => {
    board = createInitialBoardState();
  });

  describe('Peça comum (homem)', () => {
    it('deve gerar movimentos para frente (diagonal)', () => {
      // Peça preta em (2,1) - casa escura: (2+1)%2=1 ✓
      const piece = Array.from(board.pieces.values()).find(
        p => p.color === PLAYER_COLORS.BLACK && p.position.row === 2 && p.position.col === 1
      );
      expect(piece).toBeDefined();

      const moves = getPieceMoves(board, piece!);
      const simpleMoves = moves.filter(m => !('totalCaptured' in m) && !m.isCapture);

      expect(simpleMoves.length).toBe(2); // (3,0) e (3,2)
      const destinations = simpleMoves.map(m => m.to);
      expect(destinations).toContainEqual({ row: 3, col: 0 });
      expect(destinations).toContainEqual({ row: 3, col: 2 });
    });

    it('não deve gerar movimentos para trás (peça comum)', () => {
      const piece = Array.from(board.pieces.values()).find(
        p => p.color === PLAYER_COLORS.BLACK && p.position.row === 2 && p.position.col === 1
      );

      const moves = getPieceMoves(board, piece!);
      const simpleMoves = moves.filter(m => !('totalCaptured' in m) && !m.isCapture);

      const backwardMoves = simpleMoves.filter(m => m.to.row < piece!.position.row);
      expect(backwardMoves.length).toBe(0);
    });

    it('deve gerar capturas para frente e para trás', () => {
      board.pieces.clear();

      // Preta em (3,2) - (3+2)%2=1 ✓
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      // Branca em (4,3) - (4+3)%2=1 ✓, captura para (5,4)
      const white1 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });
      // Branca em (2,3) - (2+3)%2=1 ✓, captura para trás para (1,4)
      const white2 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 2, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white1.id, white1);
      board.pieces.set(white2.id, white2);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, black);
      const captures = moves.filter(m => 'totalCaptured' in m || m.isCapture);

      expect(captures.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Dama (Regras Brasileiras: 1 casa)', () => {
    it('deve mover dama 1 casa em qualquer diagonal', () => {
      board.pieces.clear();

      // Dama em (4,3) - (4+3)%2=1 ✓
      const king = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 4, col: 3 });
      king.hasMoved = true;
      board.pieces.set(king.id, king);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, king);
      const simpleMoves = moves.filter(m => !('totalCaptured' in m) && !m.isCapture);

      // 4 direções diagonais
      expect(simpleMoves.length).toBe(4);
      const destinations = simpleMoves.map(m => m.to);
      expect(destinations).toContainEqual({ row: 3, col: 2 });
      expect(destinations).toContainEqual({ row: 3, col: 4 });
      expect(destinations).toContainEqual({ row: 5, col: 2 });
      expect(destinations).toContainEqual({ row: 5, col: 4 });
    });

    it('não deve permitir dama "voar" (mover múltiplas casas)', () => {
      board.pieces.clear();

      const king = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 4, col: 3 });
      king.hasMoved = true;
      board.pieces.set(king.id, king);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, king);
      const simpleMoves = moves.filter(m => !('totalCaptured' in m) && !m.isCapture);

      for (const move of simpleMoves) {
        const dr = Math.abs(move.to.row - king.position.row);
        const dc = Math.abs(move.to.col - king.position.col);
        expect(dr).toBe(1);
        expect(dc).toBe(1);
      }
    });

    it('deve capturar dama 1 casa em qualquer direção', () => {
      board.pieces.clear();

      // Dama em (4,3) - (4+3)%2=1 ✓
      const king = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 4, col: 3 });
      king.hasMoved = true;

      // Peças brancas adjacentes
      const white1 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white2 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 3, col: 4 });
      const white3 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 2 });
      const white4 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 4 });

      board.pieces.set(king.id, king);
      board.pieces.set(white1.id, white1);
      board.pieces.set(white2.id, white2);
      board.pieces.set(white3.id, white3);
      board.pieces.set(white4.id, white4);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, king);
      const captures = moves.filter(m => 'totalCaptured' in m || m.isCapture);

      expect(captures.length).toBe(4);
    });
  });

  describe('Captura múltipla', () => {
    it('deve gerar sequência de captura múltipla', () => {
      board.pieces.clear();

      // Preta em (2,1) - (2+1)%2=1 ✓
      // Branca em (3,2) - (3+2)%2=1 ✓, pouso em (4,3)
      // Branca em (5,4) - (5+4)%2=1 ✓, pouso em (6,5)
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 2, col: 1 });
      const white1 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white2 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 4 });

      board.pieces.set(black.id, black);
      board.pieces.set(white1.id, white1);
      board.pieces.set(white2.id, white2);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, black);
      const multiCaptures = moves.filter(m => 'totalCaptured' in m && m.totalCaptured >= 2);

      expect(multiCaptures.length).toBeGreaterThan(0);
      const multi = multiCaptures[0];
      if ('totalCaptured' in multi) {
        expect(multi.totalCaptured).toBe(2);
        expect(multi.capturedPieceIds).toContain(white1.id);
        expect(multi.capturedPieceIds).toContain(white2.id);
      }
    });

    it('não deve permitir recapturar a mesma peça', () => {
      board.pieces.clear();

      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      const moves = getPieceMoves(board, black);
      const captures = moves.filter(m => 'totalCaptured' in m || m.isCapture);

      expect(captures.length).toBe(1);
    });
  });

  describe('Captura obrigatória', () => {
    it('deve retornar apenas capturas quando disponíveis', () => {
      board.pieces.clear();

      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      const allMoves = getAllValidMoves(board, PLAYER_COLORS.BLACK);

      for (const move of allMoves) {
        const isCapture = 'totalCaptured' in move || move.isCapture;
        expect(isCapture).toBe(true);
      }
    });

    it('hasMandatoryCapture deve retornar true quando há capturas', () => {
      board.pieces.clear();

      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 3 });

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      expect(hasMandatoryCapture(board, PLAYER_COLORS.BLACK)).toBe(true);
    });

    it('hasMandatoryCapture deve retornar false quando não há capturas', () => {
      board.pieces.clear();

      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 2, col: 1 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 5, col: 6 }); // Longe

      board.pieces.set(black.id, black);
      board.pieces.set(white.id, white);
      board.turn = PLAYER_COLORS.BLACK;

      expect(hasMandatoryCapture(board, PLAYER_COLORS.BLACK)).toBe(false);
    });
  });
});
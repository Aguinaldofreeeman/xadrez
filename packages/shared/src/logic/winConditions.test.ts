/**
 * Testes das condições de vitória e empate
 * NOTA: casas jogáveis têm (row + col) % 2 === 1
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { checkWinConditions, onlyKingsOnBoard, processDrawOffer, processDrawAccept, processResign, DrawReason } from './winConditions';
import { createPiece } from './board';
import { PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { GameState, WinReason } from '../types';
import { createGameEngine } from './gameEngine';

describe('Condições de Vitória e Empate', () => {
  let baseGameState: GameState;

  beforeEach(() => {
    const engine = createGameEngine(
      {
        roomName: 'Teste', gameMode: '2v2', maxPlayers: 4, isPrivate: true,
        gameSettings: { clockEnabled: false, initialTimeMs: 600000, incrementMs: 0, allowDrawOffers: true, allowResign: true },
        allowSpectators: false,
      },
      [
        { id: 'p1', name: 'J1A', color: PLAYER_COLORS.BLACK, teamId: 'A', isActive: true, connected: true, isHost: true },
        { id: 'p2', name: 'J2A', color: PLAYER_COLORS.BLACK, teamId: 'A', isActive: false, connected: true, isHost: false },
      ],
      [
        { id: 'p3', name: 'J1B', color: PLAYER_COLORS.WHITE, teamId: 'B', isActive: true, connected: true, isHost: false },
        { id: 'p4', name: 'J2B', color: PLAYER_COLORS.WHITE, teamId: 'B', isActive: false, connected: true, isHost: false },
      ]
    );
    baseGameState = engine.getMutableState();
    baseGameState.board.pieces.clear();
  });

  describe('Vitória por captura de todas as peças', () => {
    it('deve detectar vitória quando adversário não tem peças', () => {
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      baseGameState.board.pieces.set(black.id, black);
      baseGameState.board.turn = PLAYER_COLORS.WHITE;

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(true);
      expect(result.winner).toBe('A');
      expect(result.reason).toBe(WinReason.CAPTURE_ALL);
    });
  });

  describe('Vitória por bloqueio', () => {
    it('deve detectar vitória quando adversário não tem movimentos válidos', () => {
      // Branca em (7,0), bloqueada por pretas em (6,1) e (5,2) - impede captura
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 7, col: 0 });
      const black1 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 6, col: 1 });
      const black2 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 5, col: 2 });

      baseGameState.board.pieces.set(white.id, white);
      baseGameState.board.pieces.set(black1.id, black1);
      baseGameState.board.pieces.set(black2.id, black2);
      baseGameState.board.turn = PLAYER_COLORS.WHITE;

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(true);
      expect(result.winner).toBe('A');
      expect(result.reason).toBe(WinReason.BLOCK_ALL);
    });
  });

  describe('Empate por repetição tripla', () => {
    it('deve detectar empate quando posição repete 3 vezes', () => {
      // Adiciona peças para evitar vitória por bloqueio
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 5 });
      baseGameState.board.pieces.set(black.id, black);
      baseGameState.board.pieces.set(white.id, white);

      const pos = 'posicao-unica-teste';
      baseGameState.board.positionHistory = [pos, pos, pos];

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(true);
      expect(result.draw).toBe(true);
      expect(result.drawReason).toBe(DrawReason.THREEFOLD_REPETITION);
    });

    it('não deve detectar empate com apenas 2 repetições', () => {
      const black = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.MAN, { row: 3, col: 2 });
      const white = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 5 });
      baseGameState.board.pieces.set(black.id, black);
      baseGameState.board.pieces.set(white.id, white);

      const pos = 'posicao-unica-teste';
      baseGameState.board.positionHistory = [pos, pos];

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(false);
    });
  });

  describe('Empate por 20 lances só com damas', () => {
    it('deve detectar empate após 40 meios-lances só com damas', () => {
      const blackKing = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 3, col: 2 });
      blackKing.hasMoved = true;
      const whiteKing = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.KING, { row: 4, col: 5 });
      whiteKing.hasMoved = true;

      baseGameState.board.pieces.set(blackKing.id, blackKing);
      baseGameState.board.pieces.set(whiteKing.id, whiteKing);
      baseGameState.board.halfMoveClock = 40;
      baseGameState.board.turn = PLAYER_COLORS.BLACK;

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(true);
      expect(result.draw).toBe(true);
      expect(result.drawReason).toBe(DrawReason.TWENTY_MOVES_ONLY_KINGS);
    });

    it('não deve detectar empate se há peças comuns', () => {
      const blackKing = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 3, col: 2 });
      blackKing.hasMoved = true;
      const whiteMan = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 4, col: 5 });

      baseGameState.board.pieces.set(blackKing.id, blackKing);
      baseGameState.board.pieces.set(whiteMan.id, whiteMan);
      baseGameState.board.halfMoveClock = 40;

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(false);
    });

    it('não deve detectar empate se halfMoveClock < 40', () => {
      const blackKing = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 3, col: 2 });
      blackKing.hasMoved = true;
      const whiteKing = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.KING, { row: 4, col: 5 });
      whiteKing.hasMoved = true;

      baseGameState.board.pieces.set(blackKing.id, blackKing);
      baseGameState.board.pieces.set(whiteKing.id, whiteKing);
      baseGameState.board.halfMoveClock = 39;

      const result = checkWinConditions(baseGameState);
      expect(result.isOver).toBe(false);
    });
  });

  describe('onlyKingsOnBoard', () => {
    it('deve retornar true quando só há damas', () => {
      const k1 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 0, col: 1 });
      k1.hasMoved = true;
      const k2 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.KING, { row: 7, col: 6 });
      k2.hasMoved = true;

      baseGameState.board.pieces.set(k1.id, k1);
      baseGameState.board.pieces.set(k2.id, k2);

      expect(onlyKingsOnBoard(baseGameState.board)).toBe(true);
    });

    it('deve retornar false quando há peça comum', () => {
      const k1 = createPiece(PLAYER_COLORS.BLACK, PIECE_TYPES.KING, { row: 0, col: 1 });
      k1.hasMoved = true;
      const m1 = createPiece(PLAYER_COLORS.WHITE, PIECE_TYPES.MAN, { row: 7, col: 6 });

      baseGameState.board.pieces.set(k1.id, k1);
      baseGameState.board.pieces.set(m1.id, m1);

      expect(onlyKingsOnBoard(baseGameState.board)).toBe(false);
    });
  });

  describe('Desistência', () => {
    it('deve permitir desistência e dar vitória ao adversário', () => {
      const result = processResign(baseGameState, 'p1');
      expect(result.success).toBe(true);
      expect(result.winnerTeamId).toBe('B');
    });

    it('deve rejeitar desistência de jogador inexistente', () => {
      expect(processResign(baseGameState, 'p999').success).toBe(false);
    });
  });

  describe('Empate por acordo', () => {
    it('deve permitir oferta e aceitação pelo time adversário', () => {
      expect(processDrawOffer(baseGameState, 'p1').success).toBe(true);
      expect(processDrawAccept(baseGameState, 'p3').success).toBe(true);
    });

    it('não deve permitir aceitação pelo mesmo time', () => {
      processDrawOffer(baseGameState, 'p1');
      expect(processDrawAccept(baseGameState, 'p2').success).toBe(false);
    });

    it('não deve permitir aceitar própria oferta', () => {
      processDrawOffer(baseGameState, 'p1');
      expect(processDrawAccept(baseGameState, 'p1').success).toBe(false);
    });
  });
});
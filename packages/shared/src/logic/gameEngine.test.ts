/**
 * Testes do Game Engine - Regras Brasileiras de Damas
 * NOTA: casas jogáveis têm (row + col) % 2 === 1
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createGameEngine, GameEngine } from './gameEngine';
import { checkWinConditions } from './winConditions';
import { Player, GameState } from '../types';
import { PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { GameStatus, WinReason } from '../types';

function createTestPlayers(): { teamA: Player[]; teamB: Player[] } {
  return {
    teamA: [
      { id: 'p1', name: 'Jogador 1A', color: PLAYER_COLORS.BLACK, teamId: 'A', isActive: true, connected: true, isHost: true },
      { id: 'p2', name: 'Jogador 2A', color: PLAYER_COLORS.BLACK, teamId: 'A', isActive: false, connected: true, isHost: false },
    ],
    teamB: [
      { id: 'p3', name: 'Jogador 1B', color: PLAYER_COLORS.WHITE, teamId: 'B', isActive: true, connected: true, isHost: false },
      { id: 'p4', name: 'Jogador 2B', color: PLAYER_COLORS.WHITE, teamId: 'B', isActive: false, connected: true, isHost: false },
    ],
  };
}

const roomSettings = {
  roomName: 'Teste', gameMode: '2v2' as const, maxPlayers: 4 as const, isPrivate: true,
  gameSettings: {
    clockEnabled: false, initialTimeMs: 600000, incrementMs: 0,
    allowDrawOffers: true, allowResign: true,
  },
  allowSpectators: false,
};

describe('GameEngine - Regras Brasileiras', () => {
  let engine: GameEngine;

  beforeEach(() => {
    const { teamA, teamB } = createTestPlayers();
    engine = createGameEngine(roomSettings, teamA, teamB);
  });

  describe('Inicialização', () => {
    it('deve criar estado inicial correto', () => {
      const state = engine.getState();
      expect(state.status).toBe(GameStatus.IN_PROGRESS);
      expect(state.currentTeamId).toBe('A'); // Pretas começam
      expect(state.teams.A.color).toBe(PLAYER_COLORS.BLACK);
      expect(state.teams.B.color).toBe(PLAYER_COLORS.WHITE);
      expect(state.board.pieces.size).toBe(24); // 12 por lado
    });

    it('deve ter 12 peças por lado nas linhas corretas', () => {
      const state = engine.getState();
      let black = 0, white = 0;
      for (const piece of state.board.pieces.values()) {
        if (piece.color === PLAYER_COLORS.BLACK) {
          black++;
          expect(piece.position.row).toBeLessThanOrEqual(2);
        } else {
          white++;
          expect(piece.position.row).toBeGreaterThanOrEqual(5);
        }
        expect(piece.type).toBe(PIECE_TYPES.MAN);
      }
      expect(black).toBe(12);
      expect(white).toBe(12);
    });
  });

  describe('Movimento básico (peça comum)', () => {
    it('deve permitir movimento simples para frente', () => {
      const state = engine.getState();
      const piece = Array.from(state.board.pieces.values()).find(
        p => p.color === PLAYER_COLORS.BLACK && p.position.row === 2 && p.position.col === 1
      );
      expect(piece).toBeDefined();

      const result = engine.makeMove('p1', piece!.position, { row: 3, col: 0 });
      expect(result.success).toBe(true);
      expect(result.move).toBeDefined();
      const isCapture = 'totalCaptured' in result.move! ? result.move!.totalCaptured > 0 : result.move!.isCapture;
      expect(isCapture).toBe(false);
    });

    it('não deve permitir movimento para trás (peça comum)', () => {
      const state = engine.getState();
      const piece = Array.from(state.board.pieces.values()).find(
        p => p.color === PLAYER_COLORS.BLACK && p.position.row === 2 && p.position.col === 1
      );

      const result = engine.makeMove('p1', piece!.position, { row: 1, col: 0 });
      expect(result.success).toBe(false);
    });
  });

  describe('Captura obrigatória', () => {
    it('deve forçar captura quando disponível', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 3, col: 2 }, hasMoved: false });
      state.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 4, col: 3 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.BLACK;

      // Tenta mover sem capturar
      const result = engine.makeMove('p1', { row: 3, col: 2 }, { row: 4, col: 1 });
      expect(result.success).toBe(false);
      expect(result.error).toContain('obrigatória');
    });

    it('deve permitir captura válida', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 3, col: 2 }, hasMoved: false });
      state.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 4, col: 3 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.BLACK;

      const result = engine.makeMove('p1', { row: 3, col: 2 }, { row: 5, col: 4 });
      expect(result.success).toBe(true);
      const isCapture = 'totalCaptured' in result.move! ? result.move!.totalCaptured > 0 : result.move!.isCapture;
      expect(isCapture).toBe(true);
    });
  });

  describe('Dama (Regras Brasileiras: move 1 casa)', () => {
    it('deve mover dama apenas 1 casa por vez', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('kp1', { id: 'kp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.KING, position: { row: 4, col: 3 }, hasMoved: true });
      state.board.turn = PLAYER_COLORS.BLACK;

      // Movimento válido: 1 casa
      const result = engine.makeMove('p1', { row: 4, col: 3 }, { row: 3, col: 2 });
      expect(result.success).toBe(true);

      // Movimento inválido: 2 casas
      const engine2 = new GameEngine(engine.cloneState());
      const s2 = engine2.getMutableState();
      s2.board.pieces.set('kp1', { id: 'kp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.KING, position: { row: 4, col: 3 }, hasMoved: true });
      s2.board.turn = PLAYER_COLORS.BLACK;
      const result2 = engine2.makeMove('p1', { row: 4, col: 3 }, { row: 2, col: 1 });
      expect(result2.success).toBe(false);
    });

    it('dama deve capturar para trás também', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('kp1', { id: 'kp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.KING, position: { row: 4, col: 3 }, hasMoved: true });
      state.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 5, col: 4 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.BLACK;

      const result = engine.makeMove('p1', { row: 4, col: 3 }, { row: 6, col: 5 });
      expect(result.success).toBe(true);
      const isCapture = 'totalCaptured' in result.move! ? result.move!.totalCaptured > 0 : result.move!.isCapture;
      expect(isCapture).toBe(true);
    });
  });

  describe('Promoção', () => {
    it('deve promover peça ao chegar na última fileira', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 6, col: 1 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.BLACK;

      const result = engine.makeMove('p1', { row: 6, col: 1 }, { row: 7, col: 0 });
      expect(result.success).toBe(true);
      expect(state.board.pieces.get('bp1')?.type).toBe(PIECE_TYPES.KING);
    });
  });

  describe('Duplas (2v2) - Alternância de turnos', () => {
    it('deve alternar entre jogadores do mesmo time', () => {
      const state = engine.getState();
      expect(state.teams.A.currentPlayerIndex).toBe(0);
      expect(state.teams.A.players[0].isActive).toBe(true);
      expect(state.teams.A.players[1].isActive).toBe(false);

      // Simula movimento simples
      const mutable = engine.getMutableState();
      mutable.board.pieces.clear();
      mutable.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 2, col: 1 }, hasMoved: false });
      mutable.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 5, col: 6 }, hasMoved: false });
      mutable.board.turn = PLAYER_COLORS.BLACK;

      engine.makeMove('p1', { row: 2, col: 1 }, { row: 3, col: 0 });

      const newState = engine.getState();
      expect(newState.teams.A.currentPlayerIndex).toBe(1);
      expect(newState.teams.A.players[1].isActive).toBe(true);
    });

    it('deve trocar de time após ambos jogadores do time jogarem', () => {
      const mutable = engine.getMutableState();
      mutable.board.pieces.clear();
      mutable.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 2, col: 1 }, hasMoved: false });
      mutable.board.pieces.set('bp2', { id: 'bp2', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 4, col: 3 }, hasMoved: false });
      mutable.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 5, col: 6 }, hasMoved: false });
      mutable.board.turn = PLAYER_COLORS.BLACK;

      // Jogador 1 do time A joga
      engine.makeMove('p1', { row: 2, col: 1 }, { row: 3, col: 0 });
      let state = engine.getState();
      expect(state.currentTeamId).toBe('A');
      expect(state.teams.A.currentPlayerIndex).toBe(1);

      // Jogador 2 do time A joga (peça em (4,3) -> (5,2))
      engine.makeMove('p2', { row: 4, col: 3 }, { row: 5, col: 2 });
      state = engine.getState();
      // Agora deve ser a vez do time B
      expect(state.currentTeamId).toBe('B');
      expect(state.teams.B.currentPlayerIndex).toBe(0);
    });
  });

  describe('Vitória', () => {
    it('deve detectar vitória por captura de todas as peças', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 3, col: 2 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.WHITE; // Brancas sem peças

      const result = checkWinConditions(engine.getState());
      expect(result.isOver).toBe(true);
      expect(result.winner).toBe('A');
      expect(result.reason).toBe(WinReason.CAPTURE_ALL);
    });

    it('deve detectar vitória por bloqueio', () => {
      const state = engine.getMutableState();
      state.board.pieces.clear();
      // Branca em (7,0) sem movimentos: blocos em (6,1) e (5,2)
      state.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 7, col: 0 }, hasMoved: false });
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 6, col: 1 }, hasMoved: false });
      state.board.pieces.set('bp2', { id: 'bp2', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 5, col: 2 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.WHITE;

      const result = checkWinConditions(engine.getState());
      expect(result.isOver).toBe(true);
      expect(result.winner).toBe('A');
    });
  });

  describe('Modo 1x1 (2 jogadores)', () => {
    it('deve alternar direto entre as cores a cada lance', () => {
      const singlesEngine = createGameEngine(
        { ...roomSettings, gameMode: '1v1', maxPlayers: 2 },
        [{ id: 's1', name: 'Pretas', color: PLAYER_COLORS.BLACK, teamId: 'A', isActive: true, connected: true, isHost: true }],
        [{ id: 's2', name: 'Brancas', color: PLAYER_COLORS.WHITE, teamId: 'B', isActive: false, connected: true, isHost: false }]
      );
      const state = singlesEngine.getMutableState();
      state.board.pieces.clear();
      state.board.pieces.set('bp1', { id: 'bp1', color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN, position: { row: 2, col: 1 }, hasMoved: false });
      state.board.pieces.set('wp1', { id: 'wp1', color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN, position: { row: 5, col: 6 }, hasMoved: false });
      state.board.turn = PLAYER_COLORS.BLACK;

      // Pretas jogam → vez das brancas
      expect(singlesEngine.makeMove('s1', { row: 2, col: 1 }, { row: 3, col: 0 }).success).toBe(true);
      let st = singlesEngine.getState();
      expect(st.currentTeamId).toBe('B');
      expect(st.board.turn).toBe(PLAYER_COLORS.WHITE);

      // Brancas jogam → volta para pretas
      expect(singlesEngine.makeMove('s2', { row: 5, col: 6 }, { row: 4, col: 5 }).success).toBe(true);
      st = singlesEngine.getState();
      expect(st.currentTeamId).toBe('A');
      expect(st.board.turn).toBe(PLAYER_COLORS.BLACK);
    });
  });

  describe('Desistência e empate', () => {
    it('deve permitir desistência', () => {
      const result = engine.resign('p1');
      expect(result.success).toBe(true);
      expect(result.winnerTeamId).toBe('B');
    });

    it('deve permitir oferta e aceitação de empate', () => {
      expect(engine.offerDraw('p1').success).toBe(true);
      expect(engine.acceptDraw('p3').success).toBe(true);
      expect(engine.getState().status).toBe(GameStatus.FINISHED);
    });
  });
});
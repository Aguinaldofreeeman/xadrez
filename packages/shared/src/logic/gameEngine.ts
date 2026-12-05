/**
 * Game Engine Principal - Orquestra toda a lógica do jogo
 * Regras Brasileiras de Damas para Duplas (2v2)
 */

import { v4 as uuidv4 } from 'uuid';
import {
  PLAYER_COLORS,
  PIECE_TYPES,
  PlayerColor,
} from '../constants/board';
import { BRAZILIAN_RULES } from '../constants/rules';
import {
  GameState,
  GameSettings,
  Team,
  Player,
  Move,
  BoardState,
  Coords,
  RoomSettings,
  GameStatus,
  WinReason,
} from '../types';
import { createInitialBoardState, addPositionToHistory, cloneBoardState } from './board';
import { getAllValidMoves, getPieceMoves, isValidMove, isCaptureMove } from './moves';
import { validateMove, prioritizeCapturesBrazilianRules } from './capture';
import { checkPromotion, doPromotion, applyPromotionRules } from './promotion';
import { checkWinConditions, processDrawOffer, processDrawAccept, processResign, GameEndResult } from './winConditions';

/**
 * Cria configurações padrão do jogo
 */
export function createDefaultGameSettings(): GameSettings {
  return {
    clockEnabled: BRAZILIAN_RULES.clock.enabled,
    initialTimeMs: BRAZILIAN_RULES.clock.initialTimeMs,
    incrementMs: BRAZILIAN_RULES.clock.incrementMs,
    allowDrawOffers: true,
    allowResign: true,
  };
}

/**
 * Cria estado inicial do jogo para duplas
 */
export function createInitialGameState(
  roomSettings: RoomSettings,
  teamAPlayers: Player[],
  teamBPlayers: Player[]
): GameState {
  const board = createInitialBoardState();

  // Define jogador ativo inicial (primeiro de cada time)
  const teamA: Team = {
    id: 'A',
    color: PLAYER_COLORS.BLACK,
    players: teamAPlayers.map((p, i) => ({ ...p, isActive: i === 0, teamId: 'A' })),
    currentPlayerIndex: 0,
  };

  const teamB: Team = {
    id: 'B',
    color: PLAYER_COLORS.WHITE,
    players: teamBPlayers.map((p, i) => ({ ...p, isActive: i === 0, teamId: 'B' })),
    currentPlayerIndex: 0,
  };

  return {
    id: uuidv4(),
    board,
    teams: { A: teamA, B: teamB },
    currentTeamId: 'A', // Pretas começam
    status: GameStatus.IN_PROGRESS,
    settings: roomSettings.gameSettings,
    createdAt: Date.now(),
    startedAt: Date.now(),
  };
}

/**
 * Classe principal do Game Engine
 */
export class GameEngine {
  private gameState: GameState;
  private moveCallbacks: Array<(move: Move, gameState: GameState) => void> = [];
  private promotionCallbacks: Array<(pieceId: string, position: Coords) => void> = [];
  private gameOverCallbacks: Array<(result: GameEndResult, gameState: GameState) => void> = [];
  private turnChangeCallbacks: Array<(teamId: 'A' | 'B', playerId: string) => void> = [];

  constructor(initialState?: GameState) {
    this.gameState = initialState || this.createEmptyState();
  }

  private createEmptyState(): GameState {
    return {
      id: uuidv4(),
      board: createInitialBoardState(),
      teams: {
        A: { id: 'A', color: PLAYER_COLORS.BLACK, players: [], currentPlayerIndex: 0 },
        B: { id: 'B', color: PLAYER_COLORS.WHITE, players: [], currentPlayerIndex: 0 },
      },
      currentTeamId: 'A',
      status: GameStatus.WAITING,
      settings: createDefaultGameSettings(),
      createdAt: Date.now(),
    };
  }

  /**
   * Obtém estado atual (readonly)
   */
  getState(): Readonly<GameState> {
    return this.gameState;
  }

  /**
   * Obtém estado mutável (para testes/simulação)
   */
  getMutableState(): GameState {
    return this.gameState;
  }

  /**
   * Tenta fazer um movimento
   * Retorna resultado com sucesso/erro
   */
  makeMove(playerId: string, from: Coords, to: Coords): { success: boolean; move?: Move; error?: string; gameOver?: GameEndResult } {
    // Verifica se jogo está em andamento
    if (this.gameState.status !== GameStatus.IN_PROGRESS) {
      return { success: false, error: 'Jogo não está em andamento' };
    }

    // Verifica se é a vez do jogador
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];
    const currentPlayer = currentTeam.players[currentTeam.currentPlayerIndex];

    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { success: false, error: 'Não é a sua vez' };
    }

    // Encontra a peça na posição de origem
    const piece = this.findPieceAt(from);
    if (!piece) {
      return { success: false, error: 'Nenhuma peça na posição de origem' };
    }

    // Verifica se a peça pertence ao time do jogador
    if (piece.color !== currentTeam.color) {
      return { success: false, error: 'Esta peça não é do seu time' };
    }

    // Valida movimento (inclui regra de captura obrigatória)
    const validation = validateMove(this.gameState.board, piece.id, to);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
        // Inclui info de capturas obrigatórias para UI
      };
    }

    const move = validation.move!;

    // Aplica movimento
    this.applyMove(move);

    // Verifica promoção
    const promotionInfo = applyPromotionRules(this.gameState.board, piece.id);
    if (promotionInfo.promoted) {
      this.notifyPromotion(promotionInfo.pieceId!, promotionInfo.position!);
    }

    // Atualiza histórico de posições
    addPositionToHistory(this.gameState.board);

    // Verifica fim de jogo
    const gameEndResult = checkWinConditions(this.gameState);
    if (gameEndResult.isOver) {
      this.endGame(gameEndResult);
      return { success: true, move, gameOver: gameEndResult };
    }

    // Alterna turno (próximo jogador do mesmo time, depois time adversário)
    this.nextTurn();

    // Notifica callbacks
    this.notifyMove(move);
    this.notifyTurnChange();

    return { success: true, move };
  }

  /**
   * Aplica movimento no tabuleiro
   */
  private applyMove(move: Move): void {
    // Usa a lógica do board.ts
    // Como applyMove está no board.ts, vamos replicar a lógica aqui
    // ou importar. Por simplicidade, implementamos inline:

    if ('moves' in move) {
      // Captura múltipla
      for (const m of move.moves) {
        this.movePieceOnBoard(m.from, m.to);
        if (m.isCapture && m.capturedPieceId) {
          this.removePieceFromBoard(m.capturedPieceId);
        }
        if (m.promotedToKing) {
          this.promotePieceOnBoard(m.to);
        }
      }
    } else {
      // Movimento simples
      this.movePieceOnBoard(move.from, move.to);
      if (move.isCapture && move.capturedPieceId) {
        this.removePieceFromBoard(move.capturedPieceId);
      }
      if (move.promotedToKing) {
        this.promotePieceOnBoard(move.to);
      }
    }

    // NOTA: board.turn é atualizado em nextTurn() para refletir a cor do time ativo.
    // Em duplas, a cor só alterna quando o time muda (a cada 2 lances), não a cada lance.
    this.gameState.board.moveCount++;
    this.gameState.board.lastMove = move;

    // Atualiza half-move clock
    const capturedCount = 'totalCaptured' in move ? move.totalCaptured : (move.isCapture ? 1 : 0);
    const promoted = 'promotesToKing' in move ? move.promotesToKing : move.promotedToKing;

    if (capturedCount > 0 || promoted) {
      this.gameState.board.halfMoveClock = 0;
    } else {
      this.gameState.board.halfMoveClock++;
    }
  }

  /**
   * Move peça no tabuleiro
   */
  private movePieceOnBoard(from: Coords, to: Coords): void {
    for (const piece of this.gameState.board.pieces.values()) {
      if (piece.position.row === from.row && piece.position.col === from.col) {
        piece.position = { ...to };
        piece.hasMoved = true;
        break;
      }
    }
  }

  /**
   * Remove peça do tabuleiro
   */
  private removePieceFromBoard(pieceId: string): void {
    const piece = this.gameState.board.pieces.get(pieceId);
    if (piece) {
      this.gameState.board.pieces.delete(pieceId);
      this.gameState.board.capturedPieces[piece.color].push(piece);
    }
  }

  /**
   * Promove peça no tabuleiro
   */
  private promotePieceOnBoard(position: Coords): void {
    for (const piece of this.gameState.board.pieces.values()) {
      if (piece.position.row === position.row && piece.position.col === position.col) {
        piece.type = PIECE_TYPES.KING;
        break;
      }
    }
  }

  /**
   * Encontra peça em uma posição
   */
  private findPieceAt(coords: Coords): import('../types').Piece | undefined {
    for (const piece of this.gameState.board.pieces.values()) {
      if (piece.position.row === coords.row && piece.position.col === coords.col) {
        return piece;
      }
    }
    return undefined;
  }

  /**
   * Avança para o próximo turno (alterna dentro do time, depois troca de time)
   */
  private nextTurn(): void {
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];

    // Alterna para próximo jogador do mesmo time.
    // Em 1v1 o time tem 1 jogador → índice Always 0 → troca de time direto.
    // Em 2v2 o time tem 2 jogadores → alterna entre eles antes de trocar.
    const playersPerTeam = Math.max(1, currentTeam.players.length);
    currentTeam.currentPlayerIndex =
      (currentTeam.currentPlayerIndex + 1) % playersPerTeam;

    // Atualiza flags isActive
    currentTeam.players.forEach((p, i) => {
      p.isActive = i === currentTeam.currentPlayerIndex;
    });

    // Se voltamos para o primeiro jogador do time, troca de time
    if (currentTeam.currentPlayerIndex === 0) {
      this.gameState.currentTeamId = this.gameState.currentTeamId === 'A' ? 'B' : 'A';
    }

    // board.turn deve refletir a cor do time ativo
    this.gameState.board.turn = this.gameState.teams[this.gameState.currentTeamId].color;
  }

  /**
   * Finaliza o jogo
   */
  private endGame(result: GameEndResult): void {
    this.gameState.status = GameStatus.FINISHED;
    this.gameState.winner = result.winner;
    this.gameState.winReason = result.reason;
    this.gameState.endedAt = Date.now();

    if (result.draw) {
      this.gameState.winner = undefined;
      this.gameState.winReason = undefined;
    }

    this.notifyGameOver(result);
  }

  /**
   * Oferece empate
   */
  offerDraw(playerId: string): { success: boolean; error?: string } {
    return processDrawOffer(this.gameState, playerId);
  }

  /**
   * Aceita empate
   */
  acceptDraw(playerId: string): { success: boolean; error?: string } {
    const result = processDrawAccept(this.gameState, playerId);
    if (result.success) {
      this.endGame({ isOver: true, draw: true, drawReason: 'agreement' });
    }
    return result;
  }

  /**
   * Recusa empate
   */
  declineDraw(playerId: string): { success: boolean; error?: string } {
    if (!this.gameState.drawOfferedBy) {
      return { success: false, error: 'Nenhuma oferta de empate pendente' };
    }
    if (this.gameState.drawOfferedBy === playerId) {
      return { success: false, error: 'Não pode recusar sua própria oferta' };
    }
    this.gameState.drawOfferedBy = undefined;
    return { success: true };
  }

  /**
   * Desiste
   */
  resign(playerId: string): { success: boolean; winnerTeamId?: 'A' | 'B'; error?: string } {
    const result = processResign(this.gameState, playerId);
    if (result.success && result.winnerTeamId) {
      this.endGame({
        isOver: true,
        winner: result.winnerTeamId,
        reason: WinReason.RESIGN,
      });
    }
    return result;
  }

  /**
   * Obtém movimentos válidos para o jogador atual
   */
  getValidMovesForCurrentPlayer(): Move[] {
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];
    return getAllValidMoves(this.gameState.board, currentTeam.color);
  }

  /**
   * Obtém peças que devem capturar (para highlight)
   */
  getMustCapturePieces(): import('../types').Piece[] {
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];
    const captures = getAllValidMoves(this.gameState.board, currentTeam.color)
      .filter(isCaptureMove);

    if (captures.length === 0) return [];

    // Obtém peças únicas que podem capturar
    const pieceIds = new Set<string>();
    for (const move of captures) {
      if ('moves' in move) {
        // Para captura múltipla, precisamos rastrear a peça inicial
        // Simplificação: pegamos a primeira peça que tem movimentos de captura
      } else if (move.isCapture) {
        // Encontra peça na posição de origem
        const piece = this.findPieceAt(move.from);
        if (piece) pieceIds.add(piece.id);
      }
    }

    const pieces: import('../types').Piece[] = [];
    for (const id of pieceIds) {
      const piece = this.gameState.board.pieces.get(id);
      if (piece) pieces.push(piece);
    }

    return pieces;
  }

  /**
   * Obtém capturas priorizadas (regras brasileiras)
   */
  getPrioritizedCaptures(): Move[] {
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];
    const allCaptures = getAllValidMoves(this.gameState.board, currentTeam.color)
      .filter(isCaptureMove);

    return prioritizeCapturesBrazilianRules(this.gameState.board, allCaptures);
  }

  /**
   * Clona estado para simulação
   */
  cloneState(): GameState {
    return {
      ...this.gameState,
      board: cloneBoardState(this.gameState.board),
      teams: {
        A: { ...this.gameState.teams.A, players: this.gameState.teams.A.players.map(p => ({ ...p })) },
        B: { ...this.gameState.teams.B, players: this.gameState.teams.B.players.map(p => ({ ...p })) },
      },
    };
  }

  // ===== Callbacks para integração com servidor/frontend =====

  onMove(callback: (move: Move, gameState: GameState) => void): () => void {
    this.moveCallbacks.push(callback);
    return () => {
      const idx = this.moveCallbacks.indexOf(callback);
      if (idx >= 0) this.moveCallbacks.splice(idx, 1);
    };
  }

  onPromotion(callback: (pieceId: string, position: Coords) => void): () => void {
    this.promotionCallbacks.push(callback);
    return () => {
      const idx = this.promotionCallbacks.indexOf(callback);
      if (idx >= 0) this.promotionCallbacks.splice(idx, 1);
    };
  }

  onGameOver(callback: (result: GameEndResult, gameState: GameState) => void): () => void {
    this.gameOverCallbacks.push(callback);
    return () => {
      const idx = this.gameOverCallbacks.indexOf(callback);
      if (idx >= 0) this.gameOverCallbacks.splice(idx, 1);
    };
  }

  onTurnChange(callback: (teamId: 'A' | 'B', playerId: string) => void): () => void {
    this.turnChangeCallbacks.push(callback);
    return () => {
      const idx = this.turnChangeCallbacks.indexOf(callback);
      if (idx >= 0) this.turnChangeCallbacks.splice(idx, 1);
    };
  }

  private notifyMove(move: Move): void {
    for (const cb of this.moveCallbacks) {
      cb(move, this.gameState);
    }
  }

  private notifyPromotion(pieceId: string, position: Coords): void {
    for (const cb of this.promotionCallbacks) {
      cb(pieceId, position);
    }
  }

  private notifyGameOver(result: GameEndResult): void {
    for (const cb of this.gameOverCallbacks) {
      cb(result, this.gameState);
    }
  }

  private notifyTurnChange(): void {
    const currentTeam = this.gameState.teams[this.gameState.currentTeamId];
    const currentPlayer = currentTeam.players[currentTeam.currentPlayerIndex];
    if (!currentPlayer) return;
    for (const cb of this.turnChangeCallbacks) {
      cb(this.gameState.currentTeamId, currentPlayer.id);
    }
  }
}

/**
 * Factory function para criar engine
 */
export function createGameEngine(
  roomSettings: RoomSettings,
  teamAPlayers: Player[],
  teamBPlayers: Player[]
): GameEngine {
  const initialState = createInitialGameState(roomSettings, teamAPlayers, teamBPlayers);
  return new GameEngine(initialState);
}
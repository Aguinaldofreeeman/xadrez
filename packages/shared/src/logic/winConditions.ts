/**
 * Condições de vitória, empate e fim de jogo - Regras Brasileiras
 */

import { PlayerColor, PLAYER_COLORS } from '../constants/board';
import { BoardState, GameState, GameStatus, WinReason, Team } from '../types';
import { countPieces, hasNoValidMoves, checkThreefoldRepetition, checkTwentyMovesDraw } from './board';
import { getAllValidMoves, hasMandatoryCapture, isCaptureMove } from './moves';

/**
 * Resultado da verificação de fim de jogo
 */
export interface GameEndResult {
  isOver: boolean;
  winner?: 'A' | 'B';
  reason?: WinReason;
  draw?: boolean;
  drawReason?: DrawReason;
}

/**
 * Razões de empate
 */
export const DrawReason = {
  THREEFOLD_REPETITION: 'threefold_repetition',
  TWENTY_MOVES_ONLY_KINGS: 'twenty_moves_only_kings',
  AGREEMENT: 'agreement',
  INSUFFICIENT_MATERIAL: 'insufficient_material',
} as const;

export type DrawReason = (typeof DrawReason)[keyof typeof DrawReason];

/**
 * Verifica condições de vitória
 */
export function checkWinConditions(gameState: GameState): GameEndResult {
  const { board, teams } = gameState;
  const currentTeamId = gameState.currentTeamId;
  const opponentTeamId = currentTeamId === 'A' ? 'B' : 'A';
  const currentColor = teams[currentTeamId].color;
  const opponentColor = teams[opponentTeamId].color;

  // 1. Vitória por captura de todas as peças adversárias
  if (countPieces(board, opponentColor) === 0) {
    return {
      isOver: true,
      winner: currentTeamId,
      reason: WinReason.CAPTURE_ALL,
    };
  }

  // 2. Vitória por bloqueio (adversário sem movimentos válidos)
  // Na vez do adversário, se ele não tem movimentos, o jogador atual vence
  const opponentMoves = getAllValidMoves(board, opponentColor);
  if (opponentMoves.length === 0) {
    return {
      isOver: true,
      winner: currentTeamId,
      reason: WinReason.BLOCK_ALL,
    };
  }

  // 3. Verifica empates
  const drawResult = checkDrawConditions(gameState);
  if (drawResult.isDraw) {
    return {
      isOver: true,
      draw: true,
      drawReason: drawResult.reason,
    };
  }

  return { isOver: false };
}

/**
 * Verifica condições de empate
 */
export function checkDrawConditions(gameState: GameState): { isDraw: boolean; reason?: DrawReason } {
  const { board } = gameState;

  // 1. Empate por repetição tripla (3 vezes mesma posição)
  if (checkThreefoldRepetition(board)) {
    return { isDraw: true, reason: DrawReason.THREEFOLD_REPETITION };
  }

  // 2. Empate por 20 lances só com damas sem captura
  if (checkTwentyMovesDraw(board)) {
    // Verifica se só há damas no tabuleiro
    if (onlyKingsOnBoard(board)) {
      return { isDraw: true, reason: DrawReason.TWENTY_MOVES_ONLY_KINGS };
    }
  }

  return { isDraw: false };
}

/**
 * Verifica se só há damas no tabuleiro (para empate 20 lances)
 */
export function onlyKingsOnBoard(board: BoardState): boolean {
  for (const piece of board.pieces.values()) {
    if (piece.type !== 'king') return false;
  }
  return true;
}

/**
 * Verifica empate por acordo entre jogadores
 */
export function checkDrawAgreement(gameState: GameState): boolean {
  return gameState.drawOfferedBy !== undefined;
}

/**
 * Processa oferta de empate
 */
export function processDrawOffer(gameState: GameState, playerId: string): { success: boolean; error?: string } {
  if (gameState.status !== GameStatus.IN_PROGRESS) {
    return { success: false, error: 'Jogo não está em andamento' };
  }

  if (gameState.drawOfferedBy) {
    return { success: false, error: 'Já existe oferta de empate pendente' };
  }

  // Verifica se o jogador pertence a um dos times
  const playerInTeamA = gameState.teams.A.players.some(p => p.id === playerId);
  const playerInTeamB = gameState.teams.B.players.some(p => p.id === playerId);

  if (!playerInTeamA && !playerInTeamB) {
    return { success: false, error: 'Jogador não faz parte da partida' };
  }

  gameState.drawOfferedBy = playerId;
  return { success: true };
}

/**
 * Processa aceitação de empate
 */
export function processDrawAccept(gameState: GameState, playerId: string): { success: boolean; error?: string } {
  if (!gameState.drawOfferedBy) {
    return { success: false, error: 'Nenhuma oferta de empate pendente' };
  }

  // Não pode aceitar a própria oferta
  if (gameState.drawOfferedBy === playerId) {
    return { success: false, error: 'Não pode aceitar sua própria oferta' };
  }

  // Verifica se o jogador é do time adversário
  const offeringPlayerTeam = getPlayerTeam(gameState, gameState.drawOfferedBy);
  const acceptingPlayerTeam = getPlayerTeam(gameState, playerId);

  if (offeringPlayerTeam === acceptingPlayerTeam) {
    return { success: false, error: 'Jogadores do mesmo time não podem aceitar empate entre si' };
  }

  return { success: true };
}

/**
 * Obtém time de um jogador
 */
function getPlayerTeam(gameState: GameState, playerId: string): 'A' | 'B' | null {
  if (gameState.teams.A.players.some(p => p.id === playerId)) return 'A';
  if (gameState.teams.B.players.some(p => p.id === playerId)) return 'B';
  return null;
}

/**
 * Processa desistência
 */
export function processResign(gameState: GameState, playerId: string): { success: boolean; winnerTeamId?: 'A' | 'B'; error?: string } {
  if (gameState.status !== GameStatus.IN_PROGRESS) {
    return { success: false, error: 'Jogo não está em andamento' };
  }

  const playerTeam = getPlayerTeam(gameState, playerId);
  if (!playerTeam) {
    return { success: false, error: 'Jogador não faz parte da partida' };
  }

  const winnerTeamId = playerTeam === 'A' ? 'B' : 'A';

  return { success: true, winnerTeamId };
}

/**
 * Verifica se jogo pode continuar (não acabou)
 */
export function canGameContinue(gameState: GameState): boolean {
  return gameState.status === GameStatus.IN_PROGRESS;
}

/**
 * Obtém status textual do jogo
 */
export function getGameStatusText(gameState: GameState): string {
  switch (gameState.status) {
    case GameStatus.WAITING:
      return 'Aguardando jogadores...';
    case GameStatus.IN_PROGRESS: {
      const currentTeam = gameState.teams[gameState.currentTeamId];
      const currentPlayer = currentTeam.players[currentTeam.currentPlayerIndex];
      return `Vez de ${currentPlayer?.name ?? '?'} (${currentTeam.color === PLAYER_COLORS.BLACK ? 'Pretas' : 'Brancas'})`;
    }
    case GameStatus.FINISHED:
      if (gameState.winner) {
        const winningTeam = gameState.teams[gameState.winner];
        const names = winningTeam.players.map(p => p.name).join(' e ');
        return `Vitória de ${names} (${winningTeam.color === PLAYER_COLORS.BLACK ? 'Pretas' : 'Brancas'})!`;
      }
      return 'Empate!';
    case GameStatus.ABORTED:
      return 'Partida abortada';
    default:
      return 'Status desconhecido';
  }
}

/**
 * Verifica se há captura obrigatória para o time atual
 */
export function getCurrentTeamMustCapture(gameState: GameState): boolean {
  const currentTeam = gameState.teams[gameState.currentTeamId];
  return hasMandatoryCapture(gameState.board, currentTeam.color);
}

/**
 * Obtém capturas disponíveis para o time atual
 */
export function getCurrentTeamAvailableCaptures(gameState: GameState): import('../types').Move[] {
  const currentTeam = gameState.teams[gameState.currentTeamId];
  return getAllValidMoves(gameState.board, currentTeam.color).filter(isCaptureMove);
}
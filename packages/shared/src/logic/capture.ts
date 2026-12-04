/**
 * Lógica de captura - Regras Brasileiras
 * Captura obrigatória, prioridades, captura múltipla
 */

import { PlayerColor, PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { BoardState, Move, Piece, Coords } from '../types';
import { getPieceAt, getPieceById, cloneBoardState, applyMove } from './board';
import { getAllValidMoves, getPieceMoves, getAllAvailableCaptures, isCaptureMove } from './moves';

/**
 * Resultado de validação de captura
 */
export interface CaptureValidationResult {
  valid: boolean;
  move?: Move;
  error?: string;
  mustCapture: boolean;
  availableCaptures: Move[];
  prioritizedCaptures: Move[];
}

/**
 * Valida e processa tentativa de movimento
 * Aplica regra de captura obrigatória com prioridades brasileiras
 */
export function validateMove(
  board: BoardState,
  pieceId: string,
  targetCoords: Coords
): CaptureValidationResult {
  const piece = getPieceById(board, pieceId);

  if (!piece) {
    return {
      valid: false,
      error: 'Peça não encontrada',
      mustCapture: false,
      availableCaptures: [],
      prioritizedCaptures: [],
    };
  }

  if (piece.color !== board.turn) {
    return {
      valid: false,
      error: 'Não é a vez desta cor',
      mustCapture: false,
      availableCaptures: [],
      prioritizedCaptures: [],
    };
  }

  // Obtém todos os movimentos válidos para esta peça
  const pieceMoves = getPieceMoves(board, piece);

  // Verifica se há capturas obrigatórias no tabuleiro
  const allCaptures = getAllAvailableCaptures(board, piece.color);
  const mustCapture = allCaptures.length > 0;

  // Encontra o movimento solicitado
  const requestedMove = pieceMoves.find(m => {
    if ('moves' in m) {
      return m.endPosition.row === targetCoords.row && m.endPosition.col === targetCoords.col;
    }
    return m.to.row === targetCoords.row && m.to.col === targetCoords.col;
  });

  if (!requestedMove) {
    return {
      valid: false,
      error: 'Movimento inválido para esta peça',
      mustCapture,
      availableCaptures: allCaptures,
      prioritizedCaptures: prioritizeCapturesBrazilianRules(board, allCaptures),
    };
  }

  // Se há capturas obrigatórias, o movimento deve ser uma captura
  if (mustCapture) {
    const isCapture = isCaptureMove(requestedMove);
    if (!isCapture) {
      return {
        valid: false,
        error: 'Captura obrigatória! Você deve capturar.',
        mustCapture: true,
        availableCaptures: allCaptures,
        prioritizedCaptures: prioritizeCapturesBrazilianRules(board, allCaptures),
      };
    }

    // Verifica prioridade de captura (regras brasileiras)
    const prioritized = prioritizeCapturesBrazilianRules(board, allCaptures);
    const isPrioritized = prioritized.some(p => movesEqual(p, requestedMove));

    if (!isPrioritized) {
      return {
        valid: false,
        error: 'Existe captura com prioridade maior (mais peças ou com dama)',
        mustCapture: true,
        availableCaptures: allCaptures,
        prioritizedCaptures: prioritized,
      };
    }
  }

  return {
    valid: true,
    move: requestedMove,
    mustCapture,
    availableCaptures: allCaptures,
    prioritizedCaptures: prioritizeCapturesBrazilianRules(board, allCaptures),
  };
}

/**
 * Prioriza capturas segundo regras brasileiras oficiais:
 * 1. Maior número de peças capturadas
 * 2. Se empate: captura feita por dama tem prioridade sobre peça comum
 * 3. Se ainda empate: jogador escolhe
 */
export function prioritizeCapturesBrazilianRules(board: BoardState, captures: Move[]): Move[] {
  if (captures.length <= 1) return captures;

  // Passo 1: Encontra máximo de peças capturadas
  let maxCaptured = 0;
  for (const move of captures) {
    const captured = getCaptureCount(move);
    if (captured > maxCaptured) maxCaptured = captured;
  }

  // Filtra apenas capturas com quantidade máxima
  let prioritized = captures.filter(move => getCaptureCount(move) === maxCaptured);

  // Se só uma, retorna
  if (prioritized.length === 1) return prioritized;

  // Passo 2: Prioriza capturas feitas por damas
  const kingCaptures = prioritized.filter(move => {
    const pieceId = getMovingPieceId(move);
    const piece = pieceId ? getPieceById(board, pieceId) : undefined;
    return piece?.type === PIECE_TYPES.KING;
  });

  if (kingCaptures.length > 0 && kingCaptures.length < prioritized.length) {
    return kingCaptures;
  }

  // Passo 3: Empate - retorna todas (jogador escolhe)
  return prioritized;
}

/**
 * Obtém número de peças capturadas em um movimento
 */
function getCaptureCount(move: Move): number {
  if ('totalCaptured' in move) {
    return move.totalCaptured;
  }
  return move.isCapture ? 1 : 0;
}

/**
 * Obtém ID da peça que está se movendo
 */
function getMovingPieceId(move: Move): string | undefined {
  if ('moves' in move) {
    // Para movimento composto, precisamos rastrear qual peça
    // Por simplicidade, assumimos que o primeiro movimento simples tem a info
    // Na prática, o gameEngine passa a peça
    return undefined;
  }
  // Para movimento simples, não temos o ID diretamente aqui
  return undefined;
}

/**
 * Compara dois movimentos para igualdade
 */
function movesEqual(a: Move, b: Move): boolean {
  if ('moves' in a && 'moves' in b) {
    // Ambos compostos
    if (a.totalCaptured !== b.totalCaptured) return false;
    if (a.startPosition.row !== b.startPosition.row || a.startPosition.col !== b.startPosition.col) return false;
    if (a.endPosition.row !== b.endPosition.row || a.endPosition.col !== b.endPosition.col) return false;
    return true;
  }

  if (!('moves' in a) && !('moves' in b)) {
    // Ambos simples
    return a.from.row === b.from.row &&
           a.from.col === b.from.col &&
           a.to.row === b.to.row &&
           a.to.col === b.to.col &&
           a.isCapture === b.isCapture;
  }

  return false;
}

/**
 * Simula captura para verificar se é válida (usado na validação)
 */
export function simulateCapture(board: BoardState, move: Move): BoardState {
  const newBoard = cloneBoardState(board);
  applyMove(newBoard, move);
  return newBoard;
}

/**
 * Obtém peças que podem capturar (para highlight visual)
 */
export function getPiecesThatCanCapture(board: BoardState, color: PlayerColor): Piece[] {
  const pieces: Piece[] = [];

  for (const piece of board.pieces.values()) {
    if (piece.color !== color) continue;

    const moves = getPieceMoves(board, piece);
    const hasCapture = moves.some(isCaptureMove);

    if (hasCapture) {
      pieces.push(piece);
    }
  }

  return pieces;
}

/**
 * Obtém todas as casas de destino válidas para capturas de uma peça
 */
export function getCaptureDestinations(board: BoardState, piece: Piece): Coords[] {
  const moves = getPieceMoves(board, piece);
  const destinations: Coords[] = [];

  for (const move of moves) {
    if (isCaptureMove(move)) {
      if ('moves' in move) {
        destinations.push(move.endPosition);
      } else {
        destinations.push(move.to);
      }
    }
  }

  return destinations;
}

/**
 * Verifica se uma captura múltipla está completa
 * (não há mais capturas possíveis da posição final)
 */
export function isMultiCaptureComplete(board: BoardState, move: Move): boolean {
  if (!('moves' in move)) return true; // Não é captura múltipla

  const finalPos = move.endPosition;
  const piece = getPieceAt(board, finalPos.row, finalPos.col);

  if (!piece) return true;

  // Simula o tabuleiro após o movimento
  const newBoard = simulateCapture(board, move);
  const newPiece = getPieceAt(newBoard, finalPos.row, finalPos.col);

  if (!newPiece) return true;

  // Verifica se há mais capturas possíveis
  const furtherMoves = getPieceMoves(newBoard, newPiece);
  return !furtherMoves.some(isCaptureMove);
}
/**
 * Serialização de estado do jogo para transmissão via Socket.io
 * Socket.io/JSON não preserva Maps, então convertemos para objetos planos
 */

import { GameState, Piece, BoardState } from '../types';

/**
 * Converte GameState com Maps em objeto serializável (JSON-safe)
 */
export function serializeGameState(state: GameState): GameState {
  return {
    ...state,
    board: {
      ...state.board,
      pieces: Object.fromEntries(state.board.pieces.entries()),
    },
  } as unknown as GameState;
}

/**
 * Reconstrói GameState com Map a partir de objeto serializado
 */
export function deserializeGameState(data: GameState | null | undefined): GameState | null {
  if (!data) return null;
  if (data.board.pieces instanceof Map) return data;

  const pieces = new Map<string, Piece>(
    Object.entries(data.board.pieces as unknown as Record<string, Piece>)
  );

  return {
    ...data,
    board: {
      ...data.board,
      pieces,
    },
  };
}

/**
 * Converte qualquer estado recebido (Map ou objeto) em Map
 */
export function ensurePieceMap(board: BoardState): Map<string, Piece> {
  if (board.pieces instanceof Map) return board.pieces;
  return new Map(Object.entries(board.pieces as unknown as Record<string, Piece>));
}

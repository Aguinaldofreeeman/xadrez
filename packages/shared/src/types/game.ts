/**
 * Tipos centrais do jogo de damas
 */

import { PlayerColor, PieceType, PLAYER_COLORS, PIECE_TYPES } from '../constants/board';
import { z } from 'zod';

/**
 * Coordenadas no tabuleiro (0-7, 0-7)
 */
export interface Coords {
  row: number;
  col: number;
}

/**
 * Peça no tabuleiro
 */
export interface Piece {
  id: string;           // Identificador único
  color: PlayerColor;   // 'black' | 'white'
  type: PieceType;      // 'man' | 'king'
  position: Coords;     // Posição atual
  hasMoved: boolean;    // Para regras de promoção/captura
}

/**
 * Movimento simples (origem -> destino)
 */
export interface SimpleMove {
  from: Coords;
  to: Coords;
  isCapture: boolean;
  capturedPieceId?: string;
  promotedToKing?: boolean;
}

/**
 * Movimento composto (captura múltipla)
 */
export interface CompoundMove {
  moves: SimpleMove[];
  startPosition: Coords;
  endPosition: Coords;
  totalCaptured: number;
  capturedPieceIds: string[];
  promotesToKing: boolean;
}

/**
 * Qualquer movimento válido
 */
export type Move = SimpleMove | CompoundMove;

/**
 * Estado do tabuleiro
 */
export interface BoardState {
  pieces: Map<string, Piece>;
  turn: PlayerColor;           // De quem é a vez
  moveCount: number;           // Número total de lances
  halfMoveClock: number;       // Lances sem captura (para empate 20 lances)
  positionHistory: string[];   // Histórico de posições (para empate 3 repetições)
  lastMove?: Move;             // Último lance feito
  capturedPieces: {
    black: Piece[];
    white: Piece[];
  };
}

/**
 * Jogador
 */
export interface Player {
  id: string;
  name: string;
  color: PlayerColor;
  teamId: 'A' | 'B';           // Time A (pretas) ou Time B (brancas)
  isActive: boolean;           // É a vez deste jogador no time?
  connected: boolean;
  isHost: boolean;
}

/**
 * Time (para duplas)
 */
export interface Team {
  id: 'A' | 'B';
  color: PlayerColor;
  players: Player[];           // 2 jogadores
  currentPlayerIndex: number;  // Índice do jogador ativo (0 ou 1)
}

/**
 * Estado completo do jogo
 */
export interface GameState {
  id: string;
  board: BoardState;
  teams: {
    A: Team;
    B: Team;
  };
  currentTeamId: 'A' | 'B';    // Time da vez
  status: GameStatus;
  winner?: 'A' | 'B';
  winReason?: WinReason;
  drawOfferedBy?: string;      // PlayerId que ofereceu empate
  settings: GameSettings;
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
}

/**
 * Status da partida
 */
export const GameStatus = {
  WAITING: 'waiting',           // Aguardando jogadores
  IN_PROGRESS: 'in_progress',   // Em andamento
  FINISHED: 'finished',         // Finalizada
  ABORTED: 'aborted',           // Abortada
} as const;

export type GameStatus = (typeof GameStatus)[keyof typeof GameStatus];

/**
 * Razão da vitória
 */
export const WinReason = {
  CAPTURE_ALL: 'capture_all',           // Capturou todas as peças
  BLOCK_ALL: 'block_all',               // Bloqueou todos os movimentos
  RESIGN: 'resign',                     // Adversário desistiu
  TIMEOUT: 'timeout',                   // Tempo esgotado
  DISCONNECT: 'disconnect',             // Adversário desconectou
} as const;

export type WinReason = (typeof WinReason)[keyof typeof WinReason];

/**
 * Configurações da partida
 */
export interface GameSettings {
  clockEnabled: boolean;
  initialTimeMs: number;
  incrementMs: number;
  allowDrawOffers: boolean;
  allowResign: boolean;
}

/**
 * Resultado de validação de movimento
 */
export interface MoveValidationResult {
  valid: boolean;
  move?: Move;
  error?: string;
  mustCapture?: boolean;          // Existe captura obrigatória
  availableCaptures?: Move[];     // Capturas disponíveis
}

/**
 * Notação algébrica do lance
 */
export interface MoveNotation {
  algebraic: string;              // Ex: "a3xb4", "h8-g7"
  san: string;                    // Standard Algebraic Notation
  move: Move;
}

/**
 * Posição serializável (para histórico/empate)
 */
export interface SerializablePosition {
  pieces: Array<{
    id: string;
    color: PlayerColor;
    type: PieceType;
    row: number;
    col: number;
  }>;
  turn: PlayerColor;
  halfMoveClock: number;
}

// Zod schemas para validação runtime
export const CoordsSchema = z.object({
  row: z.number().int().min(0).max(7),
  col: z.number().int().min(0).max(7),
});

export const PieceSchema = z.object({
  id: z.string(),
  color: z.enum([PLAYER_COLORS.BLACK, PLAYER_COLORS.WHITE]),
  type: z.enum([PIECE_TYPES.MAN, PIECE_TYPES.KING]),
  position: CoordsSchema,
  hasMoved: z.boolean(),
});

export const SimpleMoveSchema = z.object({
  from: CoordsSchema,
  to: CoordsSchema,
  isCapture: z.boolean(),
  capturedPieceId: z.string().optional(),
  promotedToKing: z.boolean().optional(),
});

export const CompoundMoveSchema = z.object({
  moves: z.array(SimpleMoveSchema),
  startPosition: CoordsSchema,
  endPosition: CoordsSchema,
  totalCaptured: z.number().int().min(1),
  capturedPieceIds: z.array(z.string()),
  promotesToKing: z.boolean(),
});

export const MoveSchema = z.union([SimpleMoveSchema, CompoundMoveSchema]);

export const GameSettingsSchema = z.object({
  clockEnabled: z.boolean(),
  initialTimeMs: z.number().int().positive(),
  incrementMs: z.number().int().nonnegative(),
  allowDrawOffers: z.boolean(),
  allowResign: z.boolean(),
});
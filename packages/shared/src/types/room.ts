/**
 * Tipos relacionados a salas e matchmaking
 */

import { GameSettings, GameStatus } from './game';
import { PlayerColor, PLAYER_COLORS } from '../constants/board';
import { z } from 'zod';

/**
 * Configurações da sala
 */
export const GameMode = {
  SINGLES: '1v1', // Duelo: 2 jogadores (1 por cor)
  DOUBLES: '2v2', // Duplas: 4 jogadores (2 por time)
} as const;

export type GameMode = (typeof GameMode)[keyof typeof GameMode];

export interface RoomSettings {
  roomName: string;
  gameMode: GameMode;         // '1v1' (2 jogadores) ou '2v2' (4 jogadores)
  maxPlayers: 2 | 4;          // Derivado do gameMode
  isPrivate: boolean;         // Sala privada (precisa de código) vs pública
  gameSettings: GameSettings;
  allowSpectators: boolean;
}

/**
 * Sala de jogo
 */
export interface Room {
  id: string;                 // Código de 6 caracteres
  code: string;               // Código amigável para entrada
  name: string;
  hostId: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: RoomPlayer[];
  spectators: Spectator[];
  gameId?: string;            // ID da partida quando iniciada
  createdAt: number;
  updatedAt: number;
}

/**
 * Status da sala
 */
export const RoomStatus = {
  WAITING: 'waiting',         // Aguardando jogadores
  STARTING: 'starting',       // Iniciando partida
  IN_GAME: 'in_game',         // Partida em andamento
  FINISHED: 'finished',       // Partida finalizada
  CLOSED: 'closed',           // Sala fechada
} as const;

export type RoomStatus = (typeof RoomStatus)[keyof typeof RoomStatus];

/**
 * Jogador na sala
 */
export interface RoomPlayer {
  id: string;
  name: string;
  teamId?: 'A' | 'B';         // Time atribuído (A=pretas, B=brancas)
  preferredTeam?: 'A' | 'B' | 'any'; // Preferência do jogador
  color?: PlayerColor;        // Cor atribuída
  isReady: boolean;
  isHost: boolean;
  joinedAt: number;
  connectionId?: string;      // Socket ID
}

/**
 * Espectador
 */
export interface Spectator {
  id: string;
  name: string;
  joinedAt: number;
  connectionId?: string;
}

/**
 * Fila de matchmaking (para jogo rápido)
 */
export interface MatchmakingQueue {
  playerId: string;
  playerName: string;
  preferredColor?: PlayerColor;
  joinedAt: number;
  settings: GameSettings;
}

/**
 * Resultado de criar sala
 */
export interface CreateRoomResult {
  success: boolean;
  room?: Room;
  error?: string;
}

/**
 * Resultado de entrar na sala
 */
export interface JoinRoomResult {
  success: boolean;
  room?: Room;
  player?: RoomPlayer;
  error?: string;
  errorCode?: RoomErrorCode;
}

/**
 * Códigos de erro de sala
 */
export const RoomErrorCode = {
  ROOM_NOT_FOUND: 'ROOM_NOT_FOUND',
  ROOM_FULL: 'ROOM_FULL',
  ROOM_IN_GAME: 'ROOM_IN_GAME',
  ROOM_CLOSED: 'ROOM_CLOSED',
  INVALID_CODE: 'INVALID_CODE',
  NAME_TAKEN: 'NAME_TAKEN',
  ALREADY_IN_ROOM: 'ALREADY_IN_ROOM',
  NOT_HOST: 'NOT_HOST',
  GAME_ALREADY_STARTED: 'GAME_ALREADY_STARTED',
  TEAM_FULL: 'TEAM_FULL',
} as const;

export type RoomErrorCode = (typeof RoomErrorCode)[keyof typeof RoomErrorCode];

/**
 * Eventos de sala (para Socket.io)
 */
export const RoomSocketEvents = {
  // Client -> Server
  CREATE: 'room:create',
  JOIN: 'room:join',
  LEAVE: 'room:leave',
  READY: 'room:ready',
  UNREADY: 'room:unready',
  START_GAME: 'room:startGame',
  UPDATE_SETTINGS: 'room:updateSettings',
  CHANGE_TEAM: 'room:changeTeam',
  KICK_PLAYER: 'room:kickPlayer',

  // Server -> Client
  CREATED: 'room:created',
  JOINED: 'room:joined',
  PLAYER_JOINED: 'room:playerJoined',
  PLAYER_LEFT: 'room:playerLeft',
  PLAYER_READY: 'room:playerReady',
  SETTINGS_UPDATED: 'room:settingsUpdated',
  GAME_STARTED: 'room:gameStarted',
  ERROR: 'room:error',
  STATE: 'room:state',
} as const;

// Zod schemas
export const RoomSettingsSchema = z.object({
  roomName: z.string().min(1).max(50),
  gameMode: z.enum([GameMode.SINGLES, GameMode.DOUBLES]),
  maxPlayers: z.union([z.literal(2), z.literal(4)]),
  isPrivate: z.boolean(),
  gameSettings: z.object({
    clockEnabled: z.boolean(),
    initialTimeMs: z.number().int().positive(),
    incrementMs: z.number().int().nonnegative(),
    allowDrawOffers: z.boolean(),
    allowResign: z.boolean(),
  }),
  allowSpectators: z.boolean(),
});

export const RoomPlayerSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(30),
  teamId: z.enum(['A', 'B']).optional(),
  preferredTeam: z.enum(['A', 'B', 'any']).optional(),
  color: z.enum([PLAYER_COLORS.BLACK, PLAYER_COLORS.WHITE]).optional(),
  isReady: z.boolean(),
  isHost: z.boolean(),
  joinedAt: z.number(),
  connectionId: z.string().optional(),
});

export const CreateRoomInputSchema = z.object({
  playerName: z.string().min(1).max(30),
  settings: RoomSettingsSchema.partial().optional(),
});

export const JoinRoomInputSchema = z.object({
  roomCode: z.string().length(6).regex(/^[A-Z0-9]+$/),
  playerName: z.string().min(1).max(30),
  preferredTeam: z.enum(['A', 'B', 'any']).optional(),
});
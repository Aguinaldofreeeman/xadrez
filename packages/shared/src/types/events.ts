/**
 * Tipos de eventos Socket.io tipados
 * Define a interface completa de comunicação cliente-servidor
 */

import { Move, GameState, GameSettings, GameStatus, WinReason } from './game';
import { Room, RoomPlayer, RoomSettings, RoomStatus, RoomErrorCode } from './room';
import { PlayerColor, PLAYER_COLORS } from '../constants/board';

/**
 * Mapa de eventos Socket.io com tipos de payload
 */
export interface ServerToClientEvents {
  // Sala
  'room:created': (data: RoomCreatedPayload) => void;
  'room:joined': (data: RoomJoinedPayload) => void;
  'room:playerJoined': (data: PlayerJoinedPayload) => void;
  'room:playerLeft': (data: PlayerLeftPayload) => void;
  'room:playerReady': (data: PlayerReadyPayload) => void;
  'room:settingsUpdated': (data: SettingsUpdatedPayload) => void;
  'room:gameStarted': (data: GameStartedPayload) => void;
  'room:error': (data: RoomErrorPayload) => void;
  'room:state': (data: RoomStatePayload) => void;

  // Jogo
  'game:state': (data: GameStatePayload) => void;
  'game:moveMade': (data: MoveMadePayload) => void;
  'game:promotion': (data: PromotionPayload) => void;
  'game:capture': (data: CapturePayload) => void;
  'game:turnChanged': (data: TurnChangedPayload) => void;
  'game:over': (data: GameOverPayload) => void;
  'game:drawOffered': (data: DrawOfferedPayload) => void;
  'game:drawAccepted': (data: DrawAcceptedPayload) => void;
  'game:drawDeclined': (data: DrawDeclinedPayload) => void;
  'game:invalidMove': (data: InvalidMovePayload) => void;
  'game:mustCapture': (data: MustCapturePayload) => void;
  'game:resign': (data: ResignPayload) => void;

  // Chat
  'chat:message': (data: ChatMessagePayload) => void;
  'chat:system': (data: SystemMessagePayload) => void;

  // Timer
  'timer:update': (data: TimerUpdatePayload) => void;
  'timer:warning': (data: TimerWarningPayload) => void;
  'timer:timeout': (data: TimerTimeoutPayload) => void;
}

export interface ClientToServerEvents {
  // Sala
  'room:create': (data: CreateRoomInput) => void;
  'room:join': (data: JoinRoomInput) => void;
  'room:leave': (data: LeaveRoomInput) => void;
  'room:ready': (data: ReadyInput) => void;
  'room:unready': (data: UnreadyInput) => void;
  'room:startGame': (data: StartGameInput) => void;
  'room:updateSettings': (data: UpdateSettingsInput) => void;
  'room:changeTeam': (data: ChangeTeamInput) => void;
  'room:kickPlayer': (data: KickPlayerInput) => void;

  // Jogo
  'game:move': (data: MakeMoveInput) => void;
  'game:drawOffer': (data: DrawOfferInput) => void;
  'game:drawAccept': (data: DrawAcceptInput) => void;
  'game:drawDecline': (data: DrawDeclineInput) => void;
  'game:resign': (data: ResignInput) => void;

  // Chat
  'chat:message': (data: SendChatMessageInput) => void;

  // Ping/Pong
  'ping': () => void;
}

export interface InterServerEvents {
  // Para comunicação entre workers (se necessário)
}

export interface SocketData {
  userId: string;
  userName: string;
  roomId?: string;
  teamId?: 'A' | 'B';
  isHost: boolean;
}

/* ===== Payloads: Sala ===== */

export interface CreateRoomInput {
  playerName: string;
  settings?: Partial<RoomSettings>;
}

export interface RoomCreatedPayload {
  room: Room;
  player: RoomPlayer;
  playerId: string;
  teamId: 'A' | 'B';
}

export interface JoinRoomInput {
  roomCode: string;
  playerName: string;
  preferredTeam?: 'A' | 'B' | 'any';
}

export interface RoomJoinedPayload {
  room: Room;
  player: RoomPlayer;
  playerId: string;
  teamId: 'A' | 'B';
  gameState?: GameState;
}

export interface PlayerJoinedPayload {
  player: RoomPlayer;
  room: Room;
}

export interface PlayerLeftPayload {
  playerId: string;
  playerName: string;
  teamId?: 'A' | 'B';
  room: Room;
  newHostId?: string;
}

export interface LeaveRoomInput {
  roomId: string;
}

export interface ReadyInput {
  roomId: string;
}

export interface PlayerReadyPayload {
  playerId: string;
  isReady: boolean;
  room: Room;
}

export interface UnreadyInput {
  roomId: string;
}

export interface UpdateSettingsInput {
  roomId: string;
  settings: Partial<RoomSettings>;
}

export interface SettingsUpdatedPayload {
  settings: RoomSettings;
  updatedBy: string;
}

export interface StartGameInput {
  roomId: string;
}

export interface GameStartedPayload {
  gameState: GameState;
  room: Room;
}

export interface ChangeTeamInput {
  roomId: string;
  teamId: 'A' | 'B';
}

export interface KickPlayerInput {
  roomId: string;
  targetPlayerId: string;
}

export interface RoomErrorPayload {
  code: RoomErrorCode;
  message: string;
  roomId?: string;
}

export interface RoomStatePayload {
  room: Room;
}

/* ===== Payloads: Jogo ===== */

export interface GameStatePayload {
  gameState: GameState;
}

export interface MakeMoveInput {
  gameId: string;
  move: Move;
  // Para captura múltipla: confirmação de cada passo
  stepIndex?: number;
}

export interface MoveMadePayload {
  move: Move;
  nextPlayerId: string;
  nextTeamId: 'A' | 'B';
  capturedCount: number;
  promoted: boolean;
  gameState: GameState;
}

export interface PromotionPayload {
  position: { row: number; col: number };
  pieceId: string;
  color: PlayerColor;
}

export interface CapturePayload {
  capturedPieceIds: string[];
  captureCount: number;
  byColor: PlayerColor;
}

export interface TurnChangedPayload {
  currentTeamId: 'A' | 'B';
  currentPlayerId: string;
  playerName: string;
  color: PlayerColor;
  mustCapture: boolean;
  availableCaptures?: Move[];
}

export interface GameOverPayload {
  winner: 'A' | 'B';
  reason: WinReason;
  finalState: GameState;
  winningTeamPlayers: Array<{ id: string; name: string }>;
}

export interface DrawOfferInput {
  gameId: string;
}

export interface DrawOfferedPayload {
  offeredByPlayerId: string;
  offeredByName: string;
  teamId: 'A' | 'B';
}

export interface DrawAcceptInput {
  gameId: string;
}

export interface DrawAcceptedPayload {
  acceptedByPlayerId: string;
  acceptedByName: string;
}

export interface DrawDeclineInput {
  gameId: string;
}

export interface DrawDeclinedPayload {
  declinedByPlayerId: string;
  declinedByName: string;
}

export interface ResignInput {
  gameId: string;
}

export interface ResignPayload {
  resignedPlayerId: string;
  resignedPlayerName: string;
  winnerTeamId: 'A' | 'B';
  reason: 'resign';
}

export interface InvalidMovePayload {
  error: string;
  code: string;
  mustCapture?: boolean;
  availableCaptures?: Move[];
}

export interface MustCapturePayload {
  availableCaptures: Move[];
  piecePositions: Array<{ row: number; col: number }>;
}

/* ===== Payloads: Chat ===== */

export interface SendChatMessageInput {
  roomId: string;
  text: string;
}

export interface ChatMessagePayload {
  id: string;
  fromPlayerId: string;
  fromPlayerName: string;
  teamId: 'A' | 'B' | 'spectator';
  text: string;
  timestamp: number;
  type: 'user' | 'system';
}

export interface SystemMessagePayload {
  id: string;
  text: string;
  timestamp: number;
  type: 'info' | 'warning' | 'error';
}

/* ===== Payloads: Timer ===== */

export interface TimerUpdatePayload {
  teamA: { timeMs: number; active: boolean };
  teamB: { timeMs: number; active: boolean };
}

export interface TimerWarningPayload {
  teamId: 'A' | 'B';
  timeRemainingMs: number;
}

export interface TimerTimeoutPayload {
  teamId: 'A' | 'B';
  winnerTeamId: 'A' | 'B';
}

/* ===== Tipos auxiliares para uso no cliente ===== */

export type ServerEventMap = ServerToClientEvents;
export type ClientEventMap = ClientToServerEvents;

export type EventHandler<T extends keyof ServerToClientEvents> = ServerToClientEvents[T];
export type ClientEventHandler<T extends keyof ClientToServerEvents> = ClientToServerEvents[T];
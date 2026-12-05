/**
 * Gerenciador de salas - cria, busca, remove salas
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Room,
  RoomPlayer,
  RoomSettings,
  RoomStatus,
  RoomErrorCode,
  createDefaultGameSettings,
  GameState,
  GameMode,
} from '@damas/shared';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Sem I, O, 0, 1 (ambíguos)

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private codeToId = new Map<string, string>();

  /**
   * Cria nova sala
   */
  createRoom(hostName: string, settings?: Partial<RoomSettings>): Room {
    const id = uuidv4();
    let code = generateRoomCode();
    while (this.codeToId.has(code)) {
      code = generateRoomCode();
    }

    const hostId = uuidv4();
    const now = Date.now();

    const gameMode = settings?.gameMode || GameMode.DOUBLES;
    const maxPlayers = gameMode === GameMode.SINGLES ? 2 : 4;

    const defaultSettings: RoomSettings = {
      ...settings,
      roomName: settings?.roomName || `${hostName}'s Sala`,
      gameMode,
      maxPlayers, // Sempre derivado do modo (cliente não pode sobrescrever)
      isPrivate: settings?.isPrivate ?? true,
      gameSettings: settings?.gameSettings || createDefaultGameSettings(),
      allowSpectators: settings?.allowSpectators ?? true,
    };

    const host: RoomPlayer = {
      id: hostId,
      name: hostName,
      teamId: 'A',
      preferredTeam: 'A',
      color: 'black',
      isReady: false,
      isHost: true,
      joinedAt: now,
    };

    const room: Room = {
      id,
      code,
      name: defaultSettings.roomName,
      hostId,
      status: RoomStatus.WAITING,
      settings: defaultSettings,
      players: [host],
      spectators: [],
      createdAt: now,
      updatedAt: now,
    };

    this.rooms.set(id, room);
    this.codeToId.set(code, id);

    return room;
  }

  /**
   * Busca sala por código
   */
  getRoomByCode(code: string): Room | undefined {
    const id = this.codeToId.get(code.toUpperCase());
    return id ? this.rooms.get(id) : undefined;
  }

  /**
   * Busca sala por ID
   */
  getRoomById(id: string): Room | undefined {
    return this.rooms.get(id);
  }

  /**
   * Adiciona jogador à sala
   */
  addPlayerToRoom(
    roomCode: string,
    playerName: string,
    preferredTeam?: 'A' | 'B' | 'any'
  ): { success: boolean; room?: Room; player?: RoomPlayer; error?: RoomErrorCode } {
    const room = this.getRoomByCode(roomCode);
    if (!room) {
      return { success: false, error: RoomErrorCode.ROOM_NOT_FOUND };
    }
    if (room.status !== RoomStatus.WAITING) {
      return { success: false, error: RoomErrorCode.ROOM_IN_GAME };
    }
    if (room.players.length >= room.settings.maxPlayers) {
      return { success: false, error: RoomErrorCode.ROOM_FULL };
    }
    if (room.players.some(p => p.name.toLowerCase() === playerName.toLowerCase())) {
      return { success: false, error: RoomErrorCode.NAME_TAKEN };
    }

    // Atribui time (balanceia automaticamente)
    const maxPerTeam = room.settings.gameMode === GameMode.SINGLES ? 1 : 2;
    const teamACount = room.players.filter(p => p.teamId === 'A').length;
    const teamBCount = room.players.filter(p => p.teamId === 'B').length;
    let teamId: 'A' | 'B';

    if (preferredTeam === 'A' && teamACount < maxPerTeam) {
      teamId = 'A';
    } else if (preferredTeam === 'B' && teamBCount < maxPerTeam) {
      teamId = 'B';
    } else {
      // Balanceia: coloca no time com menos jogadores
      teamId = teamACount <= teamBCount ? 'A' : 'B';
    }

    const player: RoomPlayer = {
      id: uuidv4(),
      name: playerName,
      teamId,
      preferredTeam: preferredTeam || 'any',
      color: teamId === 'A' ? 'black' : 'white',
      isReady: false,
      isHost: false,
      joinedAt: Date.now(),
    };

    room.players.push(player);
    // Host também recebe time
    const host = room.players.find(p => p.isHost);
    if (host && !host.teamId) {
      host.teamId = teamId === 'A' ? 'B' : 'A';
      host.color = host.teamId === 'A' ? 'black' : 'white';
    }
    room.updatedAt = Date.now();

    return { success: true, room, player };
  }

  /**
   * Remove jogador da sala
   */
  removePlayerFromRoom(roomId: string, playerId: string): { room?: Room; wasHost: boolean; newHostId?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { wasHost: false };

    const index = room.players.findIndex(p => p.id === playerId);
    if (index === -1) return { room, wasHost: false };

    const leavingPlayer = room.players[index];
    if (!leavingPlayer) return { room, wasHost: false };

    const wasHost = leavingPlayer.isHost;
    room.players.splice(index, 1);
    room.updatedAt = Date.now();

    let newHostId: string | undefined;
    if (wasHost && room.players.length > 0) {
      const newHost = room.players[0];
      if (newHost) {
        newHost.isHost = true;
        newHostId = newHost.id;
        room.hostId = newHost.id;
      }
    }

    // Remove sala se vazia
    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      this.codeToId.delete(room.code);
    }

    return { room, wasHost, newHostId };
  }

  /**
   * Marca jogador como pronto
   */
  setPlayerReady(roomId: string, playerId: string, ready: boolean): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;

    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.isReady = ready;
      room.updatedAt = Date.now();
    }
    return room;
  }

  /**
   * Verifica se todos estão prontos
   */
  allPlayersReady(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.players.length !== room.settings.maxPlayers) return false;
    return room.players.every(p => p.isReady);
  }

  /**
   * Atualiza configurações da sala
   */
  updateSettings(roomId: string, settings: Partial<RoomSettings>): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;

    room.settings = { ...room.settings, ...settings };
    room.name = room.settings.roomName;
    room.updatedAt = Date.now();
    return room;
  }

  /**
   * Inicia partida
   */
  startGame(roomId: string, gameState: GameState): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;

    room.status = RoomStatus.IN_GAME;
    room.gameId = gameState.id;
    room.updatedAt = Date.now();
    return room;
  }

  /**
   * Lista salas públicas
   */
  listPublicRooms(): Room[] {
    return Array.from(this.rooms.values()).filter(
      r => !r.settings.isPrivate && r.status === RoomStatus.WAITING
    );
  }

  /**
   * Limpa salas inativas (chamado periodicamente)
   */
  cleanupInactiveRooms(maxInactiveMs: number = 2 * 60 * 60 * 1000): number {
    const now = Date.now();
    let removed = 0;

    for (const [id, room] of this.rooms) {
      if (now - room.updatedAt > maxInactiveMs) {
        this.rooms.delete(id);
        this.codeToId.delete(room.code);
        removed++;
      }
    }

    return removed;
  }
}

export const roomManager = new RoomManager();

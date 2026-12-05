/**
 * Servidor de Damas Online - Regras Brasileiras (2v2)
 * Node.js + Express + Socket.io
 */

import express from 'express';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import { env, isOriginAllowed } from './config/env';
import { roomManager } from './rooms/RoomManager';
import { gameManager } from './game/GameManager';
import {
  GameEngine,
  RoomErrorCode,
  GameStatus,
  WinReason,
  SQUARE_COLORS,
  serializePosition,
  serializeGameState,
} from '@damas/shared';

const app = express();
app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) return callback(null, true);
    callback(new Error('Origem não permitida pelo CORS'));
  },
  credentials: true,
}));
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      callback(new Error('Origem não permitida pelo CORS'));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Mapa: socketId -> { playerId, playerName, roomId, teamId }
interface SocketData {
  playerId: string;
  playerName: string;
  roomId?: string;
  teamId?: 'A' | 'B';
  isHost: boolean;
}
const socketData = new Map<string, SocketData>();

function emitRoomError(socket: Socket, code: RoomErrorCode, message: string, roomId?: string) {
  socket.emit('room:error', { code, message, roomId });
}

function syncRoom(roomId: string) {
  const room = roomManager.getRoomById(roomId);
  if (!room) return;
  io.to(roomId).emit('room:state', { room });
}

function getSocketRoom(socket: Socket): string | undefined {
  return socketData.get(socket.id)?.roomId;
}

io.on('connection', (socket: Socket) => {
  console.log(`[connect] ${socket.id}`);

  // ===== SALA =====

  // Cliente solicita estado atual da sala (ex: ao recarregar ou navegar)
  socket.on('room:state', (data: { roomId: string }) => {
    const room = roomManager.getRoomById(data.roomId);
    if (room) {
      socket.emit('room:state', { room });
      // Se jogo já iniciou, envia estado do jogo também
      if (room.gameId) {
        const engine = gameManager.getGame(room.gameId);
        if (engine) {
          socket.emit('game:state', { gameState: serializeGameState(engine.getState()) });
        }
      }
    }
  });

  socket.on('room:create', (data: { playerName: string; settings?: Record<string, unknown> }) => {
    try {
      const { playerName, settings } = data;
      if (!playerName || playerName.trim().length === 0) {
        return emitRoomError(socket, RoomErrorCode.INVALID_CODE, 'Nome inválido');
      }

      const room = roomManager.createRoom(playerName.trim(), settings as never);
      const host = room.players[0];
      if (!host) {
        return emitRoomError(socket, RoomErrorCode.INVALID_CODE, 'Erro ao criar sala');
      }

      socket.join(room.id);
      socketData.set(socket.id, {
        playerId: host.id,
        playerName: host.name,
        roomId: room.id,
        teamId: host.teamId,
        isHost: true,
      });

      socket.emit('room:created', {
        room,
        player: host,
        playerId: host.id,
        teamId: host.teamId,
      });
      console.log(`[room:create] ${room.code} by ${playerName}`);
    } catch (error) {
      console.error('[room:create]', error);
      emitRoomError(socket, RoomErrorCode.INVALID_CODE, 'Erro ao criar sala');
    }
  });

  socket.on('room:join', (data: { roomCode: string; playerName: string; preferredTeam?: 'A' | 'B' | 'any' }) => {
    try {
      const { roomCode, playerName, preferredTeam } = data;
      const result = roomManager.addPlayerToRoom(roomCode, playerName.trim(), preferredTeam);

      if (!result.success || !result.room || !result.player) {
        return emitRoomError(socket, result.error || RoomErrorCode.ROOM_NOT_FOUND, 'Não foi possível entrar na sala');
      }

      const room = result.room;
      socket.join(room.id);
      socketData.set(socket.id, {
        playerId: result.player.id,
        playerName: result.player.name,
        roomId: room.id,
        teamId: result.player.teamId,
        isHost: false,
      });

      socket.emit('room:joined', {
        room,
        player: result.player,
        playerId: result.player.id,
        teamId: result.player.teamId,
      });

      socket.to(room.id).emit('room:playerJoined', { player: result.player, room });
      syncRoom(room.id);
      console.log(`[room:join] ${playerName} -> ${room.code} (${result.player.teamId})`);
    } catch (error) {
      console.error('[room:join]', error);
      emitRoomError(socket, RoomErrorCode.INVALID_CODE, 'Erro ao entrar na sala');
    }
  });

  socket.on('room:leave', () => {
    const data = socketData.get(socket.id);
    if (!data?.roomId) return;

    const roomId = data.roomId;
    const result = roomManager.removePlayerFromRoom(roomId, data.playerId);

    socket.leave(roomId);
    socketData.delete(socket.id);

    if (result.room) {
      socket.to(roomId).emit('room:playerLeft', {
        playerId: data.playerId,
        playerName: data.playerName,
        teamId: data.teamId,
        room: result.room,
        newHostId: result.newHostId,
      });
      syncRoom(roomId);
    }
  });

  socket.on('room:ready', () => {
    const data = socketData.get(socket.id);
    if (!data?.roomId) return;
    const room = roomManager.setPlayerReady(data.roomId, data.playerId, true);
    if (room) {
      io.to(data.roomId).emit('room:playerReady', {
        playerId: data.playerId,
        isReady: true,
        room,
      });
      syncRoom(data.roomId);
    }
  });

  socket.on('room:unready', () => {
    const data = socketData.get(socket.id);
    if (!data?.roomId) return;
    const room = roomManager.setPlayerReady(data.roomId, data.playerId, false);
    if (room) {
      io.to(data.roomId).emit('room:playerReady', {
        playerId: data.playerId,
        isReady: false,
        room,
      });
      syncRoom(data.roomId);
    }
  });

  socket.on('room:updateSettings', (data: { settings: Record<string, unknown> }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;

    const room = roomManager.getRoomById(sd.roomId);
    if (!room || room.hostId !== sd.playerId) {
      return emitRoomError(socket, RoomErrorCode.NOT_HOST, 'Apenas o host pode alterar configurações');
    }

    const updated = roomManager.updateSettings(sd.roomId, data.settings as never);
    if (updated) {
      io.to(sd.roomId).emit('room:settingsUpdated', {
        settings: updated.settings,
        updatedBy: sd.playerId,
      });
      syncRoom(sd.roomId);
    }
  });

  socket.on('room:startGame', () => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;

    const room = roomManager.getRoomById(sd.roomId);
    if (!room || room.hostId !== sd.playerId) {
      return emitRoomError(socket, RoomErrorCode.NOT_HOST, 'Apenas o host pode iniciar');
    }
    if (room.players.length !== room.settings.maxPlayers) {
      return emitRoomError(
        socket,
        RoomErrorCode.ROOM_FULL,
        `São necessários ${room.settings.maxPlayers} jogadores (${room.settings.gameMode})`
      );
    }
    if (!roomManager.allPlayersReady(sd.roomId)) {
      return emitRoomError(socket, RoomErrorCode.ROOM_FULL, 'Todos devem estar prontos');
    }

    // Cria engine e configura times via GameManager
    const engine = gameManager.createGame(room);
    const gameState = engine.getState();

    roomManager.startGame(sd.roomId, gameState as never);

    io.to(sd.roomId).emit('room:gameStarted', {
      gameState: serializeGameState(gameState),
      room: roomManager.getRoomById(sd.roomId),
    });
    console.log(`[game:start] ${gameState.id}`);
  });

  // ===== JOGO =====

  socket.on('game:move', (data: { gameId: string; from: { row: number; col: number }; to: { row: number; col: number } }) => {
    try {
      const sd = socketData.get(socket.id);
      if (!sd?.roomId) return;

      const engine = gameManager.getGame(data.gameId);
      if (!engine) {
        return socket.emit('game:invalidMove', { error: 'Partida não encontrada', code: 'GAME_NOT_FOUND' });
      }

      const result = engine.makeMove(sd.playerId, data.from, data.to);

      if (!result.success) {
        return socket.emit('game:invalidMove', {
          error: result.error || 'Movimento inválido',
          code: 'INVALID_MOVE',
        });
      }

      const state = engine.getState();
      const currentTeam = state.teams[state.currentTeamId];
      const nextPlayer = currentTeam.players[currentTeam.currentPlayerIndex];

      const payload = {
        move: result.move,
        nextPlayerId: nextPlayer?.id || '',
        nextTeamId: state.currentTeamId,
        capturedCount: 'totalCaptured' in result.move!
          ? result.move!.totalCaptured
          : (result.move!.isCapture ? 1 : 0),
        promoted: 'promotesToKing' in result.move! ? result.move!.promotesToKing : false,
        gameState: serializeGameState(state),
      };

      io.to(sd.roomId).emit('game:moveMade', payload);

      if (result.gameOver) {
        io.to(sd.roomId).emit('game:over', {
          winner: result.gameOver.winner,
          reason: result.gameOver.reason,
          finalState: serializeGameState(state),
          winningTeamPlayers: result.gameOver.winner
            ? state.teams[result.gameOver.winner].players.map(p => ({ id: p.id, name: p.name }))
            : [],
        });
      }
    } catch (error) {
      console.error('[game:move]', error);
      socket.emit('game:invalidMove', { error: 'Erro interno', code: 'INTERNAL_ERROR' });
    }
  });

  socket.on('game:drawOffer', (data: { gameId: string }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;
    const engine = gameManager.getGame(data.gameId);
    if (!engine) return;

    const result = engine.offerDraw(sd.playerId);
    if (!result.success) return socket.emit('game:invalidMove', { error: result.error, code: 'DRAW_ERROR' });

    io.to(sd.roomId).emit('game:drawOffered', {
      offeredByPlayerId: sd.playerId,
      offeredByName: sd.playerName,
      teamId: sd.teamId,
    });
  });

  socket.on('game:drawAccept', (data: { gameId: string }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;
    const engine = gameManager.getGame(data.gameId);
    if (!engine) return;

    const result = engine.acceptDraw(sd.playerId);
    if (!result.success) return socket.emit('game:invalidMove', { error: result.error, code: 'DRAW_ERROR' });

    io.to(sd.roomId).emit('game:over', {
      winner: undefined,
      reason: 'agreement',
      finalState: serializeGameState(engine.getState()),
      winningTeamPlayers: [],
    });
  });

  socket.on('game:drawDecline', (data: { gameId: string }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;
    const engine = gameManager.getGame(data.gameId);
    if (!engine) return;

    engine.declineDraw(sd.playerId);
    io.to(sd.roomId).emit('game:drawDeclined', {
      declinedByPlayerId: sd.playerId,
      declinedByName: sd.playerName,
    });
  });

  socket.on('game:resign', (data: { gameId: string }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;
    const engine = gameManager.getGame(data.gameId);
    if (!engine) return;

    const result = engine.resign(sd.playerId);
    if (!result.success) return;

    const state = engine.getState();
    io.to(sd.roomId).emit('game:over', {
      winner: result.winnerTeamId,
      reason: WinReason.RESIGN,
      finalState: serializeGameState(state),
      winningTeamPlayers: result.winnerTeamId
        ? state.teams[result.winnerTeamId].players.map(p => ({ id: p.id, name: p.name }))
        : [],
    });
  });

  // ===== CHAT =====

  socket.on('chat:message', (data: { roomId: string; text: string }) => {
    const sd = socketData.get(socket.id);
    if (!sd?.roomId) return;

    const text = data.text?.trim();
    if (!text || text.length > 500) return;

    io.to(sd.roomId).emit('chat:message', {
      id: `${Date.now()}-${socket.id}`,
      fromPlayerId: sd.playerId,
      fromPlayerName: sd.playerName,
      teamId: sd.teamId || 'spectator',
      text,
      timestamp: Date.now(),
      type: 'user',
    });
  });

  socket.on('disconnect', () => {
    const data = socketData.get(socket.id);
    if (data?.roomId) {
      const result = roomManager.removePlayerFromRoom(data.roomId, data.playerId);
      if (result.room) {
        socket.to(data.roomId).emit('room:playerLeft', {
          playerId: data.playerId,
          playerName: data.playerName,
          teamId: data.teamId,
          room: result.room,
          newHostId: result.newHostId,
        });
        syncRoom(data.roomId);
      }
    }
    socketData.delete(socket.id);
    console.log(`[disconnect] ${socket.id}`);
  });
});

// ===== ROTAS HTTP =====

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), rooms: roomManager.listPublicRooms().length });
});

app.get('/api/rooms', (_req, res) => {
  res.json(roomManager.listPublicRooms().map(r => ({
    code: r.code,
    name: r.name,
    players: r.players.length,
    maxPlayers: r.settings.maxPlayers,
  })));
});

// Limpeza periódica de salas inativas
setInterval(() => {
  roomManager.cleanupInactiveRooms();
}, 10 * 60 * 1000);

httpServer.listen(env.port, () => {
  console.log(`🚀 Servidor Damas Online rodando na porta ${env.port}`);
  console.log(`📡 CORS: ${env.corsOrigin}`);
});

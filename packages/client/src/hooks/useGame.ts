/**
 * Hook para gerenciar estado do jogo via Socket.io
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import {
  GameState,
  BoardState,
  Move,
  Coords,
  Room,
  RoomStatus,
  createInitialBoardState,
  isValidMove,
  getPieceMoves,
  isCaptureMove,
  getAllValidMoves,
  PLAYER_COLORS,
  ChatMessagePayload,
  deserializeGameState,
} from '@damas/shared';

export interface GameData {
  room: Room | null;
  gameState: GameState | null;
  playerId: string;
  playerName: string;
  teamId: 'A' | 'B' | null;
  myColor: 'black' | 'white';
  isMyTurn: boolean;
  isHost: boolean;
  connected: boolean;
  error: string | null;
  chat: ChatMessagePayload[];
  drawOffer: { fromPlayerId: string; fromName: string } | null;
}

export function useGame(roomId: string) {
  const { socket, connected } = useSocket();
  const location = useLocation();
  const navState = location.state as {
    room?: Room;
    playerId?: string;
    player?: { name: string };
    teamId?: 'A' | 'B';
  } | null;

  const [room, setRoom] = useState<Room | null>(navState?.room || null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [playerId, setPlayerId] = useState(navState?.playerId || '');
  const [playerName, setPlayerName] = useState(navState?.player?.name || '');
  const [teamId, setTeamId] = useState<'A' | 'B' | null>(navState?.teamId || null);
  const [isHost, setIsHost] = useState(navState?.teamId ? true : false);
  const [error, setError] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMessagePayload[]>([]);
  const [drawOffer, setDrawOffer] = useState<{ fromPlayerId: string; fromName: string } | null>(null);
  const [selectedPosition, setSelectedPosition] = useState<Coords | null>(null);
  const [lastMove, setLastMove] = useState<Move | undefined>(undefined);
  const initialized = useRef(false);

  useEffect(() => {
    if (!socket || initialized.current) return;
    initialized.current = true;

    // Tenta recuperar estado via room:state (registra listener ANTES de emitir)
    socket.on('room:state', (data: { room: Room }) => {
      setRoom(data.room);
    });
    socket.emit('room:state', { roomId });

    socket.on('room:created', (data: { room: Room; playerId: string; player: { name: string }; teamId: 'A' | 'B' }) => {
      setRoom(data.room);
      setPlayerId(data.playerId);
      setPlayerName(data.player.name);
      setTeamId(data.teamId);
      setIsHost(true);
    });

    socket.on('room:joined', (data: { room: Room; playerId: string; player: { name: string }; teamId: 'A' | 'B' }) => {
      setRoom(data.room);
      setPlayerId(data.playerId);
      setPlayerName(data.player.name);
      setTeamId(data.teamId);
    });

    socket.on('room:playerJoined', (data: { room: Room }) => setRoom(data.room));
    socket.on('room:playerLeft', (data: { room: Room }) => setRoom(data.room));
    socket.on('room:playerReady', (data: { room: Room }) => setRoom(data.room));
    socket.on('room:settingsUpdated', (data: { settings: Room['settings'] }) => {
      setRoom(prev => prev ? { ...prev, settings: data.settings } : null);
    });
    socket.on('room:error', (data: { message: string }) => setError(data.message));

    socket.on('room:gameStarted', (data: { gameState: GameState }) => {
      setGameState(deserializeGameState(data.gameState));
    });

    socket.on('game:state', (data: { gameState: GameState }) => {
      setGameState(deserializeGameState(data.gameState));
    });

    socket.on('game:moveMade', (data: { gameState: GameState; move: Move }) => {
      setGameState(deserializeGameState(data.gameState));
      setLastMove(data.move);
      setSelectedPosition(null);
    });

    socket.on('game:over', (data: { finalState: GameState }) => {
      setGameState(deserializeGameState(data.finalState));
    });

    socket.on('game:drawOffered', (data: { offeredByPlayerId: string; offeredByName: string }) => {
      setDrawOffer({ fromPlayerId: data.offeredByPlayerId, fromName: data.offeredByName });
    });

    socket.on('game:drawDeclined', () => setDrawOffer(null));
    socket.on('game:invalidMove', (data: { error: string }) => setError(data.error));

    socket.on('chat:message', (msg: ChatMessagePayload) => {
      setChat(prev => [...prev, msg]);
    });

    return () => {
      initialized.current = false;
    };
  }, [socket, roomId]);

  // Calcula se é a vez do jogador
  const isMyTurn = (() => {
    if (!gameState || !teamId || !playerId) return false;
    if (gameState.status !== 'in_progress') return false;
    const currentTeam = gameState.teams[gameState.currentTeamId];
    return currentTeam.id === teamId &&
      currentTeam.players[currentTeam.currentPlayerIndex]?.id === playerId;
  })();

  const myColor: 'black' | 'white' = teamId === 'A' ? 'black' : 'white';

  // Movimentos válidos para o jogador atual (simulados client-side para UI)
  const validMoves: Move[] = (() => {
    if (!gameState || !isMyTurn) return [];
    const currentTeam = gameState.teams[gameState.currentTeamId];
    return getAllValidMoves(gameState.board, currentTeam.color);
  })();

  // Peças que devem capturar
  const mustCapturePieces: Coords[] = (() => {
    const capturing = validMoves.filter(isCaptureMove);
    const positions = new Map<string, Coords>();
    for (const move of capturing) {
      if ('moves' in move) {
        positions.set(`${move.startPosition.row},${move.startPosition.col}`, move.startPosition);
      } else {
        positions.set(`${move.from.row},${move.from.col}`, move.from);
      }
    }
    return Array.from(positions.values());
  })();

  // Clique no tabuleiro
  function handleSquareClick(row: number, col: number) {
    if (!isMyTurn || !gameState || !socket) return;
    setError(null);

    // Se já há seleção, tenta mover
    if (selectedPosition) {
      // Verifica se clicou na própria peça novamente (desseleciona)
      if (selectedPosition.row === row && selectedPosition.col === col) {
        setSelectedPosition(null);
        return;
      }

      // Verifica se destino é válido
      const piece = Array.from(gameState.board.pieces.values()).find(
        p => p.position.row === selectedPosition.row && p.position.col === selectedPosition.col
      );

      if (piece) {
        const result = isValidMove(gameState.board, piece, { row, col });
        if (result.valid) {
          socket.emit('game:move', {
            gameId: gameState.id,
            from: selectedPosition,
            to: { row, col },
          });
          setSelectedPosition(null);
          return;
        }
      }

      // Senão, verifica se clicou em outra peça do jogador
    }

    // Seleciona peça se for do jogador
    const piece = Array.from(gameState.board.pieces.values()).find(
      p => p.position.row === row && p.position.col === col
    );

    if (piece && piece.color === myColor) {
      // Se há captura obrigatória, só permite selecionar peças que capturam
      if (mustCapturePieces.length > 0) {
        const canCapture = mustCapturePieces.some(p => p.row === row && p.col === col);
        if (!canCapture) {
          setError('Captura obrigatória! Selecione uma peça que pode capturar.');
          return;
        }
      }
      setSelectedPosition({ row, col });
    } else {
      setSelectedPosition(null);
    }
  }

  const actions = {
    ready: () => socket?.emit('room:ready'),
    unready: () => socket?.emit('room:unready'),
    startGame: () => socket?.emit('room:startGame'),
    leaveRoom: () => {
      socket?.emit('room:leave');
      setRoom(null);
    },
    sendMessage: (text: string) => {
      if (text.trim() && roomId) {
        socket?.emit('chat:message', { roomId, text: text.trim() });
      }
    },
    offerDraw: () => gameState && socket?.emit('game:drawOffer', { gameId: gameState.id }),
    acceptDraw: () => gameState && socket?.emit('game:drawAccept', { gameId: gameState.id }),
    declineDraw: () => {
      socket?.emit('game:drawDecline', { gameId: gameState?.id });
      setDrawOffer(null);
    },
    resign: () => gameState && socket?.emit('game:resign', { gameId: gameState.id }),
  };

  return {
    room,
    gameState,
    playerId,
    playerName,
    teamId,
    myColor,
    isMyTurn,
    isHost,
    connected,
    error,
    setError,
    chat,
    drawOffer,
    selectedPosition,
    lastMove,
    validMoves,
    mustCapturePieces,
    handleSquareClick,
    actions,
  };
}

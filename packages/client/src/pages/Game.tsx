import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { useGame } from '../hooks/useGame';
import { useLocalStorage } from '../hooks/useLocalStorage';
import Board from '../components/board/Board';
import { GameStatus, WinReason } from '@damas/shared';

function Game() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [showChat, setShowChat] = useState(true);
  const [copied, setCopied] = useState(false);

  const {
    room, gameState, playerId, playerName, teamId, myColor,
    isMyTurn, isHost, connected, error, setError, chat, drawOffer,
    selectedPosition, lastMove, validMoves, mustCapturePieces,
    handleSquareClick, actions,
  } = useGame(roomId!);

  useEffect(() => {
    if (!room && gameState === null && !connected) return;
    // Se sala não existe, volta ao início após delay
    // (implementado via timeout para evitar falsos positivos na conexão)
  }, [room, connected]);

  function copyCode() {
    if (!room?.code) return;
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    actions.sendMessage(message);
    setMessage('');
  }

  // Estado de carregamento
  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-4 border-violet-500 border-t-transparent rounded-full"
        />
        <span className="ml-4 text-white/70">Conectando à sala...</span>
      </div>
    );
  }

  const maxPlayers = room.settings.maxPlayers;
  const waitingForPlayers = room.players.length < maxPlayers;
  const allReady = room.players.length === maxPlayers && room.players.every(p => p.isReady);
  const gameActive = gameState?.status === GameStatus.IN_PROGRESS;
  const gameOver = gameState?.status === GameStatus.FINISHED;

  return (
    <div className="min-h-screen p-3 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center justify-between gap-3 mb-4"
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => { actions.leaveRoom(); navigate('/'); }}
              className="btn-secondary text-sm"
            >
              ← Sair
            </button>
            <div>
              <h1 className="text-xl font-bold">{room.name}</h1>
              <button
                onClick={copyCode}
                className="text-sm text-violet-300 hover:text-violet-200 flex items-center gap-2"
              >
                Código: <span className="font-mono font-bold tracking-widest">{room.code}</span>
                {copied ? '✓ Copiado!' : '📋 Copiar'}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'}`} />
            <span className="text-sm text-white/60">{connected ? 'Online' : 'Offline'}</span>
          </div>
        </motion.header>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
          {/* Coluna principal */}
          <div className="space-y-4">
            {/* Times / status */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="card p-4"
            >
              <div className="flex flex-wrap gap-4 justify-between items-center">
                <TeamPanel
                  label="Time A (Pretas)"
                  color="black"
                  players={room.players.filter(p => p.teamId === 'A')}
                  active={gameState?.currentTeamId === 'A'}
                  currentPlayerIndex={gameState?.teams.A.currentPlayerIndex}
                />
                <div className="text-2xl font-bold text-white/30">VS</div>
                <TeamPanel
                  label="Time B (Brancas)"
                  color="white"
                  players={room.players.filter(p => p.teamId === 'B')}
                  active={gameState?.currentTeamId === 'B'}
                  currentPlayerIndex={gameState?.teams.B.currentPlayerIndex}
                />
              </div>

              {/* Status do turno */}
              {gameActive && (
                <div className="mt-4 text-center">
                  <span className={`inline-block px-4 py-2 rounded-full text-sm font-semibold ${
                    isMyTurn
                      ? 'bg-green-500/20 text-green-300 border border-green-500/50'
                      : 'bg-white/10 text-white/60'
                  }`}>
                    {isMyTurn ? '🎯 Sua vez!' : '⏳ Aguardando adversário...'}
                  </span>
                  {mustCapturePieces.length > 0 && isMyTurn && (
                    <span className="ml-2 inline-block px-3 py-2 rounded-full text-sm bg-orange-500/20 text-orange-300 border border-orange-500/50">
                      ⚠️ Captura obrigatória
                    </span>
                  )}
                </div>
              )}
            </motion.div>

            {/* Tabuleiro ou Lobby */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="card p-4 flex justify-center"
            >
              {gameState && gameState.board ? (
                <div className="w-full max-w-[560px] px-6 pb-2">
                  <Board
                    board={gameState.board}
                    myColor={myColor}
                    validMoves={validMoves}
                    selectedPosition={selectedPosition}
                    lastMove={lastMove}
                    mustCapturePieces={mustCapturePieces}
                    onSquareClick={handleSquareClick}
                    disabled={!isMyTurn || !gameActive}
                    size={560}
                  />
                </div>
              ) : (
                <Lobby
                  room={room}
                  playerId={playerId}
                  isHost={isHost}
                  allReady={allReady}
                  onReady={actions.ready}
                  onUnready={actions.unready}
                  onStart={actions.startGame}
                />
              )}
            </motion.div>

            {/* Erro */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-sm flex justify-between items-center"
                >
                  <span>{error}</span>
                  <button onClick={() => setError(null)} className="text-white/60 hover:text-white">✕</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Ações do jogo */}
            {gameActive && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="card p-4">
                <h3 className="font-semibold mb-3">Ações</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={actions.offerDraw} className="btn-secondary text-sm">🤝 Empate</button>
                  <button onClick={actions.resign} className="btn-secondary text-sm hover:!bg-red-500/30">🏳️ Desistir</button>
                </div>
              </motion.div>
            )}

            {/* Chat */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="card p-4 flex flex-col"
              style={{ minHeight: 300, maxHeight: 500 }}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">💬 Chat</h3>
                <button onClick={() => setShowChat(!showChat)} className="text-white/50 text-sm">
                  {showChat ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>

              {showChat && (
                <>
                  <div className="flex-1 overflow-y-auto space-y-2 mb-3 pr-2">
                    {chat.length === 0 ? (
                      <p className="text-white/30 text-sm text-center py-8">Nenhuma mensagem</p>
                    ) : (
                      chat.map(msg => (
                        <div key={msg.id} className="text-sm">
                          <span className={`font-semibold ${
                            msg.teamId === 'A' ? 'text-gray-300' :
                            msg.teamId === 'B' ? 'text-blue-300' : 'text-violet-300'
                          }`}>
                            {msg.fromPlayerName}:
                          </span>{' '}
                          <span className="text-white/80">{msg.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={sendMessage} className="flex gap-2">
                    <input
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder="Mensagem..."
                      maxLength={500}
                      className="input-field flex-1 py-2 text-sm"
                    />
                    <button type="submit" className="btn-secondary px-3">➤</button>
                  </form>
                </>
              )}
            </motion.div>

            {/* Histórico / peças capturadas */}
            {gameState && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="card p-4">
                <h3 className="font-semibold mb-3">📊 Partida</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-white/60">Lances</span>
                    <span className="font-mono">{gameState.board.moveCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/60">Peças A</span>
                    <span>{Array.from(gameState.board.pieces.values()).filter(p => p.color === 'black').length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/60">Peças B</span>
                    <span>{Array.from(gameState.board.pieces.values()).filter(p => p.color === 'white').length}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Modal de oferta de empate */}
        <AnimatePresence>
          {drawOffer && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            >
              <motion.div
                initial={{ scale: 0.8, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="card p-6 max-w-sm w-full text-center"
              >
                <div className="text-4xl mb-4">🤝</div>
                <h2 className="text-xl font-bold mb-2">Oferta de Empate</h2>
                <p className="text-white/70 mb-6">{drawOffer.fromName} ofereceu empate.</p>
                <div className="flex gap-3">
                  <button onClick={actions.acceptDraw} className="btn-primary flex-1">Aceitar</button>
                  <button onClick={actions.declineDraw} className="btn-secondary flex-1">Recusar</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal de fim de jogo */}
        <AnimatePresence>
          {gameOver && gameState && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            >
              <motion.div
                initial={{ scale: 0.5, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 200 }}
                className="card p-8 max-w-md w-full text-center"
              >
                <div className="text-6xl mb-4">
                  {gameState.winner ? '🏆' : '🤝'}
                </div>
                <h2 className="text-3xl font-bold mb-2">
                  {gameState.winner ? `Vitória do Time ${gameState.winner}!` : 'Empate!'}
                </h2>
                <p className="text-white/60 mb-6">
                  {gameState.winner
                    ? gameState.teams[gameState.winner].players.map(p => p.name).join(' e ')
                    : 'Partida terminou em empate'}
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => { actions.leaveRoom(); navigate('/'); }}
                    className="btn-primary flex-1"
                  >
                    Nova Partida
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function TeamPanel({
  label, color, players, active, currentPlayerIndex,
}: {
  label: string;
  color: 'black' | 'white';
  players: Array<{ id: string; name: string; isReady: boolean; isHost: boolean }>;
  active?: boolean;
  currentPlayerIndex?: number;
}) {
  return (
    <div className={`flex-1 min-w-[180px] p-3 rounded-xl border-2 transition-all ${
      active
        ? color === 'black'
          ? 'border-gray-400 bg-gray-500/20'
          : 'border-blue-300 bg-blue-500/20'
        : 'border-white/10'
    }`}>
      <div className="flex items-center gap-2 mb-2">
        <span className={`w-4 h-4 rounded-full ${color === 'black' ? 'bg-gray-800 border border-gray-500' : 'bg-white'}`} />
        <span className="text-sm font-semibold">{label}</span>
      </div>
      {players.length === 0 ? (
        <p className="text-sm text-white/40">Aguardando...</p>
      ) : (
        <div className="space-y-1">
          {players.map((p, i) => (
            <div key={p.id} className="flex items-center justify-between text-sm">
              <span className={active && i === currentPlayerIndex ? 'text-yellow-300 font-semibold' : ''}>
                {active && i === currentPlayerIndex ? '▶ ' : ''}{p.name}
              </span>
              <div className="flex items-center gap-1">
                {p.isHost && <span title="Host">👑</span>}
                <span className={p.isReady ? 'text-green-400' : 'text-white/30'}>
                  {p.isReady ? '✓' : '○'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Lobby({
  room, playerId, isHost, allReady, onReady, onUnready, onStart,
}: {
  room: {
    players: Array<{ id: string; name: string; isReady: boolean; isHost: boolean; teamId?: string }>;
    settings: { maxPlayers: number; gameMode?: string };
  };
  playerId: string;
  isHost: boolean;
  allReady: boolean;
  onReady: () => void;
  onUnready: () => void;
  onStart: () => void;
}) {
  const me = room.players.find(p => p.id === playerId);
  const maxPlayers = room.settings.maxPlayers;
  const waiting = room.players.length < maxPlayers;

  return (
    <div className="text-center py-8 px-4 w-full">
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="text-5xl mb-4"
      >
        ⚫⚪
      </motion.div>
      <h2 className="text-2xl font-bold mb-2">
        {waiting ? 'Aguardando jogadores...' : 'Pronto para jogar!'}
      </h2>
      <p className="text-white/60 mb-6">
        {room.players.length}/{maxPlayers} jogadores na sala
        {room.settings.gameMode === '1v1' && ' • Duelo 1x1'}
        {waiting && ' • Compartilhe o código acima'}
      </p>

      {/* Lista de jogadores */}
      <div className="grid grid-cols-2 gap-2 max-w-md mx-auto mb-6">
        {room.players.map(p => (
          <div key={p.id} className="bg-white/5 rounded-lg p-2 text-sm flex justify-between items-center">
            <span>{p.name} {p.id === playerId && '(você)'}</span>
            <span className={p.isReady ? 'text-green-400' : 'text-white/40'}>
              {p.isReady ? '✓ Pronto' : '○ Aguardando'}
            </span>
          </div>
        ))}
        {Array.from({ length: maxPlayers - room.players.length }).map((_, i) => (
          <div key={`empty-${i}`} className="bg-white/5 rounded-lg p-2 text-sm text-white/30 border border-dashed border-white/20">
            + Jogador
          </div>
        ))}
      </div>

      {/* Botões */}
      <div className="flex gap-3 justify-center flex-wrap">
        {me && !me.isReady && (
          <button onClick={onReady} className="btn-primary">✓ Pronto</button>
        )}
        {me?.isReady && (
          <button onClick={onUnready} className="btn-secondary">↩ Cancelar</button>
        )}
        {isHost && allReady && (
          <button onClick={onStart} className="btn-primary pulse-glow">
            🎮 Iniciar Partida
          </button>
        )}
      </div>

      {isHost && !allReady && room.players.length === maxPlayers && (
        <p className="text-sm text-white/50 mt-4">Todos devem estar prontos para iniciar</p>
      )}
    </div>
  );
}

export default Game;

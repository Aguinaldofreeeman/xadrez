import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface RoomState {
  room: { id: string; code: string; name: string; players: unknown[] };
  player: { id: string; name: string };
  playerId: string;
  teamId: 'A' | 'B';
}

function Home() {
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const [playerName, setPlayerName] = useLocalStorage('damas-player-name', '');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [gameMode, setGameMode] = useState<'1v1' | '2v2'>('2v2');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleCreate() {
    if (!playerName.trim()) return setError('Digite seu nome');
    if (!socket || !connected) return setError('Conectando ao servidor...');

    setError('');
    setLoading(true);
    socket.emit('room:create', {
      playerName: playerName.trim(),
      settings: { gameMode },
    });

    socket.once('room:created', (data: RoomState) => {
      setLoading(false);
      navigate(`/game/${data.room.id}`, { state: data });
    });
    socket.once('room:error', (data: { message: string }) => {
      setLoading(false);
      setError(data.message);
    });
  }

  function handleJoin() {
    if (!playerName.trim()) return setError('Digite seu nome');
    if (roomCode.trim().length !== 6) return setError('Código inválido (6 caracteres)');
    if (!socket || !connected) return setError('Conectando ao servidor...');

    setError('');
    setLoading(true);
    socket.emit('room:join', {
      roomCode: roomCode.trim().toUpperCase(),
      playerName: playerName.trim(),
      preferredTeam: 'any',
    });

    socket.once('room:joined', (data: RoomState) => {
      setLoading(false);
      navigate(`/game/${data.room.id}`, { state: data });
    });
    socket.once('room:error', (data: { message: string }) => {
      setLoading(false);
      setError(data.message);
    });
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
            className="inline-block mb-4"
          >
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-4xl shadow-2xl">
              ⚫
            </div>
          </motion.div>
          <h1 className="text-4xl font-bold mb-2">Damas Online</h1>
          <p className="text-white/60">Duplas • Regras Brasileiras</p>
          <div className="mt-3 flex items-center justify-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'}`} />
            <span className="text-sm text-white/50">
              {connected ? 'Conectado' : 'Conectando...'}
            </span>
          </div>
        </div>

        {/* Card principal */}
        <div className="card p-6">
          {/* Tabs */}
          <div className="flex gap-2 mb-6 bg-white/5 rounded-xl p-1">
            <button
              onClick={() => { setMode('create'); setError(''); }}
              className={`flex-1 py-2 rounded-lg font-medium transition-all ${
                mode === 'create' ? 'bg-violet-600 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              Criar Sala
            </button>
            <button
              onClick={() => { setMode('join'); setError(''); }}
              className={`flex-1 py-2 rounded-lg font-medium transition-all ${
                mode === 'join' ? 'bg-violet-600 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              Entrar
            </button>
          </div>

          {/* Modalidade (apenas ao criar) */}
          {mode === 'create' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-white/70 mb-2">Modalidade</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setGameMode('1v1')}
                  className={`py-3 rounded-lg border-2 text-sm font-medium transition-all ${
                    gameMode === '1v1'
                      ? 'border-violet-500 bg-violet-500/20 text-white'
                      : 'border-white/10 text-white/60 hover:border-white/30'
                  }`}
                >
                  <div className="text-xl mb-1">⚔️</div>
                  1x1 <span className="text-xs opacity-70">(2 jogadores)</span>
                </button>
                <button
                  onClick={() => setGameMode('2v2')}
                  className={`py-3 rounded-lg border-2 text-sm font-medium transition-all ${
                    gameMode === '2v2'
                      ? 'border-violet-500 bg-violet-500/20 text-white'
                      : 'border-white/10 text-white/60 hover:border-white/30'
                  }`}
                >
                  <div className="text-xl mb-1">👥</div>
                  2x2 <span className="text-xs opacity-70">(4 jogadores)</span>
                </button>
              </div>
            </div>
          )}

          {/* Nome */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-white/70 mb-2">Seu nome</label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Como você quer ser chamado?"
              maxLength={30}
              className="input-field"
              onKeyDown={(e) => e.key === 'Enter' && (mode === 'create' ? handleCreate() : handleJoin())}
            />
          </div>

          {/* Código (apenas para entrar) */}
          {mode === 'join' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-4 overflow-hidden"
            >
              <label className="block text-sm font-medium text-white/70 mb-2">Código da sala</label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ABC123"
                maxLength={6}
                className="input-field text-center text-2xl tracking-[0.5em] font-bold uppercase"
                onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              />
            </motion.div>
          )}

          {/* Erro */}
          {error && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-sm text-red-200"
            >
              {error}
            </motion.div>
          )}

          {/* Botão */}
          <button
            onClick={mode === 'create' ? handleCreate : handleJoin}
            disabled={loading || !connected}
            className="btn-primary w-full"
          >
            {loading ? 'Aguarde...' : mode === 'create' ? 'Criar Sala' : 'Entrar na Sala'}
          </button>

          <p className="text-center text-xs text-white/40 mt-4">
            {mode === 'create'
              ? gameMode === '1v1'
                ? 'Duelo: 1 jogador por cor'
                : 'Duplas: 2 jogadores por time'
              : 'Entre com o código da sala'}
          </p>
        </div>

        {/* Regras resumidas */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-6 text-center text-sm text-white/50"
        >
          <p>📋 Captura obrigatória • Dama move 1 casa</p>
          <p>👥 Duplas: 2 jogadores por time, alternando lances</p>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default Home;

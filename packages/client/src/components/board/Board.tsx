/**
 * Tabuleiro de Damas em Canvas - Regras Brasileiras (8x8)
 * Suporta: seleção, movimentos válidos, capturas, última jogada, animações
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BOARD_SIZE,
  PIECE_TYPES,
  PLAYER_COLORS,
  BoardState,
  Coords,
  Move,
  isCaptureMove,
} from '@damas/shared';

interface BoardProps {
  board: BoardState;
  currentPlayerId?: string;
  myColor: 'black' | 'white';
  validMoves: Move[];
  selectedPosition: Coords | null;
  lastMove?: Move;
  mustCapturePieces?: { row: number; col: number }[];
  onSquareClick: (row: number, col: number) => void;
  disabled?: boolean;
  size?: number;
}

const COLORS = {
  light: '#f0d9b5',
  dark: '#b58863',
  selected: '#ffe066',
  validMove: '#51cf66',
  capture: '#ff6b6b',
  lastMove: '#339af0',
  mustCapture: '#ff922b',
  blackPiece: '#1f2937',
  whitePiece: '#f9fafb',
  blackPieceBorder: '#374151',
  whitePieceBorder: '#d1d5db',
  kingGold: '#fbbf24',
};

export default function Board({
  board,
  myColor,
  validMoves,
  selectedPosition,
  lastMove,
  mustCapturePieces = [],
  onSquareClick,
  disabled = false,
  size = 560,
}: BoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoverSquare, setHoverSquare] = useState<Coords | null>(null);

  const cellSize = size / BOARD_SIZE;

  // Obtém peça em uma posição
  const getPieceAt = useCallback((row: number, col: number) => {
    for (const piece of board.pieces.values()) {
      if (piece.position.row === row && piece.position.col === col) return piece;
    }
    return undefined;
  }, [board]);

  // Verifica se posição é destino válido
  const getMoveTo = useCallback((row: number, col: number): Move | undefined => {
    return validMoves.find(m => {
      if ('moves' in m) {
        return m.endPosition.row === row && m.endPosition.col === col;
      }
      return m.to.row === row && m.to.col === col;
    });
  }, [validMoves]);

  // Verifica se posição é origem de algum movimento válido
  const isValidOrigin = useCallback((row: number, col: number): boolean => {
    return validMoves.some(m => {
      if ('moves' in m) {
        return m.startPosition.row === row && m.startPosition.col === col;
      }
      return m.from.row === row && m.from.col === col;
    });
  }, [validMoves]);

  // Verifica se peça deve capturar
  const isMustCapture = useCallback((row: number, col: number): boolean => {
    return mustCapturePieces.some(p => p.row === row && p.col === col);
  }, [mustCapturePieces]);

  // Verifica se é casa da última jogada
  const isLastMoveSquare = useCallback((row: number, col: number): boolean => {
    if (!lastMove) return false;
    if ('moves' in lastMove) {
      return (lastMove.startPosition.row === row && lastMove.startPosition.col === col) ||
             (lastMove.endPosition.row === row && lastMove.endPosition.col === col);
    }
    return (lastMove.from.row === row && lastMove.from.col === col) ||
           (lastMove.to.row === row && lastMove.to.col === col);
  }, [lastMove]);

  // Desenha o tabuleiro
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Casas
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const x = col * cellSize;
        const y = row * cellSize;
        const isDark = (row + col) % 2 === 1;

        ctx.fillStyle = isDark ? COLORS.dark : COLORS.light;
        ctx.fillRect(x, y, cellSize, cellSize);

        // Casa da última jogada
        if (isLastMoveSquare(row, col)) {
          ctx.fillStyle = COLORS.lastMove + '55';
          ctx.fillRect(x, y, cellSize, cellSize);
        }

        // Peça deve capturar (destaque laranja pulsante)
        if (isMustCapture(row, col)) {
          ctx.strokeStyle = COLORS.mustCapture;
          ctx.lineWidth = 4;
          ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        }

        // Selecionada
        if (selectedPosition?.row === row && selectedPosition?.col === col) {
          ctx.fillStyle = COLORS.selected + 'aa';
          ctx.fillRect(x, y, cellSize, cellSize);
          ctx.strokeStyle = COLORS.selected;
          ctx.lineWidth = 4;
          ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        }

        // Hover
        if (hoverSquare?.row === row && hoverSquare?.col === col && !disabled) {
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(x, y, cellSize, cellSize);
        }

        // Movimento válido
        const move = getMoveTo(row, col);
        if (move && !disabled) {
          const isCapture = isCaptureMove(move);
          ctx.beginPath();
          ctx.arc(
            x + cellSize / 2,
            y + cellSize / 2,
            isCapture ? cellSize * 0.35 : cellSize * 0.18,
            0,
            2 * Math.PI
          );
          ctx.fillStyle = isCapture ? COLORS.capture + '99' : COLORS.validMove + '99';
          ctx.fill();
          ctx.strokeStyle = isCapture ? COLORS.capture : COLORS.validMove;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
    }

    // Peças
    for (const piece of board.pieces.values()) {
      const { row, col } = piece.position;
      const cx = col * cellSize + cellSize / 2;
      const cy = row * cellSize + cellSize / 2;
      const radius = cellSize * 0.38;

      // Sombra
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, radius, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fill();

      // Corpo da peça
      const gradient = ctx.createRadialGradient(
        cx - radius * 0.3, cy - radius * 0.3, radius * 0.1,
        cx, cy, radius
      );
      if (piece.color === PLAYER_COLORS.BLACK) {
        gradient.addColorStop(0, '#4b5563');
        gradient.addColorStop(1, COLORS.blackPiece);
      } else {
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, '#e5e7eb');
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = piece.color === PLAYER_COLORS.BLACK
        ? COLORS.blackPieceBorder
        : COLORS.whitePieceBorder;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Anel interno decorativo
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.7, 0, 2 * Math.PI);
      ctx.strokeStyle = piece.color === PLAYER_COLORS.BLACK
        ? 'rgba(255,255,255,0.15)'
        : 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Coroa de dama
      if (piece.type === PIECE_TYPES.KING) {
        ctx.fillStyle = COLORS.kingGold;
        ctx.font = `bold ${cellSize * 0.42}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♛', cx, cy + 1);
      }
    }

    // Indicador de vez (borda colorida)
    ctx.strokeStyle = myColor === PLAYER_COLORS.BLACK ? '#4b5563' : '#f3f4f6';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
  }, [
    board, cellSize, size, selectedPosition, validMoves,
    lastMove, mustCapturePieces, hoverSquare, disabled,
    getMoveTo, isLastMoveSquare, isMustCapture, myColor,
  ]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Converte clique em coordenadas
  function handleClick(event: React.MouseEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.floor(x / (rect.width / BOARD_SIZE));
    const row = Math.floor(y / (rect.height / BOARD_SIZE));
    if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
      onSquareClick(row, col);
    }
  }

  function handleMouseMove(event: React.MouseEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const col = Math.floor(x / (rect.width / BOARD_SIZE));
    const row = Math.floor(y / (rect.height / BOARD_SIZE));
    if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
      setHoverSquare({ row, col });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="relative inline-block"
    >
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverSquare(null)}
        style={{ width: '100%', height: 'auto', maxWidth: size }}
        className="rounded-lg shadow-2xl cursor-pointer"
      />
      {/* Coordenadas */}
      <div className="absolute -bottom-6 left-0 right-0 flex justify-between px-1 text-xs text-white/40 font-mono">
        {'abcdefgh'.split('').map(letter => <span key={letter}>{letter}</span>)}
      </div>
      <div className="absolute -left-6 top-0 bottom-0 flex flex-col justify-between py-1 text-xs text-white/40 font-mono">
        {[8, 7, 6, 5, 4, 3, 2, 1].map(n => <span key={n}>{n}</span>)}
      </div>
    </motion.div>
  );
}

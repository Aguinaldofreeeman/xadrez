/**
 * Configuração do tabuleiro - Regras Brasileiras (8x8)
 */

export const BOARD_SIZE = 8;
export const INITIAL_PIECES_PER_SIDE = 12;
export const PLAYABLE_ROWS_PER_SIDE = 3; // Linhas 0-2 (pretas) e 5-7 (brancas)

export const PLAYER_COLORS = {
  BLACK: 'black',
  WHITE: 'white',
} as const;

export type PlayerColor = (typeof PLAYER_COLORS)[keyof typeof PLAYER_COLORS];

export const PIECE_TYPES = {
  MAN: 'man',   // Peça comum
  KING: 'king', // Dama
} as const;

export type PieceType = (typeof PIECE_TYPES)[keyof typeof PIECE_TYPES];

export const DIRECTIONS = {
  // Para peças comuns (pretas descem, brancas sobem)
  black: { forward: 1, backward: -1 },
  white: { forward: -1, backward: 1 },
} as const;

export const SQUARE_COLORS = {
  LIGHT: '#f0d9b5',
  DARK: '#b58863',
  HIGHLIGHT_SELECTED: '#ffeb3b',
  HIGHLIGHT_VALID_MOVE: '#4caf50',
  HIGHLIGHT_CAPTURE: '#f44336',
  HIGHLIGHT_LAST_MOVE: '#2196f3',
  HIGHLIGHT_MUST_CAPTURE: '#ff9800',
} as const;

export function isDarkSquare(row: number, col: number): boolean {
  return (row + col) % 2 === 1;
}

export function getInitialPiecePositions(): Map<string, { color: PlayerColor; type: PieceType }> {
  const pieces = new Map<string, { color: PlayerColor; type: PieceType }>();

  // Peças pretas (linhas 0, 1, 2)
  for (let row = 0; row < PLAYABLE_ROWS_PER_SIDE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (isDarkSquare(row, col)) {
        pieces.set(`${row},${col}`, { color: PLAYER_COLORS.BLACK, type: PIECE_TYPES.MAN });
      }
    }
  }

  // Peças brancas (linhas 5, 6, 7)
  for (let row = BOARD_SIZE - PLAYABLE_ROWS_PER_SIDE; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (isDarkSquare(row, col)) {
        pieces.set(`${row},${col}`, { color: PLAYER_COLORS.WHITE, type: PIECE_TYPES.MAN });
      }
    }
  }

  return pieces;
}

export function algebraicToCoords(alg: string): { row: number; col: number } | null {
  // Notação: a1, b2, ..., h8 (coluna = letra, linha = número)
  // a=0, b=1, ..., h=7
  // 1=7 (baixo), 8=0 (topo) - perspectiva das brancas
  const match = alg.match(/^([a-h])([1-8])$/);
  if (!match || !match[1] || !match[2]) return null;

  const col = match[1].charCodeAt(0) - 'a'.charCodeAt(0);
  const row = 8 - parseInt(match[2], 10); // 1 -> 7, 8 -> 0

  return { row, col };
}

export function coordsToAlgebraic(row: number, col: number): string {
  const file = String.fromCharCode('a'.charCodeAt(0) + col);
  const rank = 8 - row;
  return `${file}${rank}`;
}

export function getOpponentColor(color: PlayerColor): PlayerColor {
  return color === PLAYER_COLORS.BLACK ? PLAYER_COLORS.WHITE : PLAYER_COLORS.BLACK;
}

export function getForwardDirection(color: PlayerColor): number {
  return DIRECTIONS[color].forward;
}

export function getBackwardDirection(color: PlayerColor): number {
  return DIRECTIONS[color].backward;
}
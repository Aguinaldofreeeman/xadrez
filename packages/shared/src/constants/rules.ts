/**
 * Regras Brasileiras de Damas - Constantes e Configurações
 */

export const BRAZILIAN_RULES = {
  // Tabuleiro
  boardSize: 8,
  piecesPerSide: 12,

  // Movimento da DAMA (difere da internacional: voa)
  kingMovesOneSquareOnly: true, // Dama move apenas 1 casa por vez
  kingCapturesOneSquareOnly: true, // Dama captura apenas 1 casa por vez

  // Captura obrigatória
  captureMandatory: true,

  // Prioridade de captura (regras brasileiras oficiais)
  // 1. Maior número de peças capturadas
  // 2. Se empate: captura com dama tem prioridade sobre peça comum
  // 3. Se ainda empate: jogador escolhe
  capturePriority: {
    maxPieces: true,        // Prioriza maior quantidade
    kingOverMan: true,      // Dama tem prioridade sobre peça comum
  },

  // Captura múltipla
  multiCapture: {
    allowed: true,
    mustCompleteSequence: true, // Deve completar toda a sequência
    cannotRecaptureSamePiece: true, // Não pode capturar a mesma peça duas vezes
    canChangeDirection: true, // Pode mudar direção durante a sequência
  },

  // Promoção
  promotion: {
    onLastRank: true,       // Promove ao chegar na última fileira
    becomesKingImmediately: true, // Vira dama imediatamente
    canContinueCapturing: false, // Não continua capturando após promoção (regra brasileira)
  },

  // Vitória
  winConditions: {
    captureAllPieces: true,
    blockAllMoves: true,    // Adversário sem movimentos válidos
    opponentResigns: true,
    opponentTimeout: true,  // Se houver relógio
  },

  // Empate
  drawConditions: {
    threefoldRepetition: true,     // 3 repetições de posição
    twentyMovesOnlyKings: true,    // 20 lances só com damas sem captura
    agreement: true,               // Acordo entre jogadores
    insufficientMaterial: false,   // Não aplica (sempre há material)
  },

  // Tempo (opcional)
  clock: {
    enabled: false,
    initialTimeMs: 10 * 60 * 1000, // 10 minutos default
    incrementMs: 0,
  },

  // Duplas (2v2)
  teams: {
    playersPerTeam: 2,
    turnAlternatesWithinTeam: true, // Alterna entre jogadores do mesmo time
  },
} as const;

export type BrazilianRules = typeof BRAZILIAN_RULES;

export const GAME_EVENTS = {
  MOVE_MADE: 'game:moveMade',
  PROMOTION: 'game:promotion',
  CAPTURE: 'game:capture',
  GAME_OVER: 'game:over',
  DRAW_OFFERED: 'game:drawOffered',
  DRAW_ACCEPTED: 'game:drawAccepted',
  DRAW_DECLINED: 'game:drawDeclined',
  RESIGN: 'game:resign',
  TURN_CHANGED: 'game:turnChanged',
  INVALID_MOVE: 'game:invalidMove',
  MUST_CAPTURE: 'game:mustCapture',
} as const;

export type GameEventType = (typeof GAME_EVENTS)[keyof typeof GAME_EVENTS];

export const ROOM_EVENTS = {
  CREATED: 'room:created',
  JOINED: 'room:joined',
  PLAYER_JOINED: 'room:playerJoined',
  PLAYER_LEFT: 'room:playerLeft',
  START_GAME: 'room:startGame',
  SETTINGS_UPDATED: 'room:settingsUpdated',
  ERROR: 'room:error',
} as const;

export type RoomEventType = (typeof ROOM_EVENTS)[keyof typeof ROOM_EVENTS];

export const CHAT_EVENTS = {
  MESSAGE: 'chat:message',
  SYSTEM: 'chat:system',
} as const;

export type ChatEventType = (typeof CHAT_EVENTS)[keyof typeof CHAT_EVENTS];
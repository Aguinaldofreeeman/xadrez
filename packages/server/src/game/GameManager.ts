/**
 * Gerenciador de partidas ativas
 */

import { GameEngine, GameState, Room, Player, Team, PLAYER_COLORS } from '@damas/shared';

export class GameManager {
  private games = new Map<string, GameEngine>();

  /**
   * Cria partida a partir de uma sala
   */
  createGame(room: Room): GameEngine {
    const teamAPlayers: Player[] = room.players
      .filter(p => p.teamId === 'A')
      .map(p => ({
        id: p.id,
        name: p.name,
        color: PLAYER_COLORS.BLACK,
        teamId: 'A' as const,
        isActive: false,
        connected: true,
        isHost: p.isHost,
      }));

    const teamBPlayers: Player[] = room.players
      .filter(p => p.teamId === 'B')
      .map(p => ({
        id: p.id,
        name: p.name,
        color: PLAYER_COLORS.WHITE,
        teamId: 'B' as const,
        isActive: false,
        connected: true,
        isHost: p.isHost,
      }));

    const engine = new GameEngine();
    const state = engine.getMutableState();

    // Configura times
    state.teams = {
      A: {
        id: 'A',
        color: PLAYER_COLORS.BLACK,
        players: teamAPlayers,
        currentPlayerIndex: 0,
      },
      B: {
        id: 'B',
        color: PLAYER_COLORS.WHITE,
        players: teamBPlayers,
        currentPlayerIndex: 0,
      },
    };

    state.settings = room.settings.gameSettings;
    state.currentTeamId = 'A';
    state.status = 'in_progress' as GameState['status'];
    state.teams.A.players.forEach((p, i) => { p.isActive = i === 0; });
    state.teams.B.players.forEach((p, i) => { p.isActive = i === 0; });
    state.board.turn = PLAYER_COLORS.BLACK;

    this.games.set(state.id, engine);
    return engine;
  }

  /**
   * Obtém partida por ID
   */
  getGame(gameId: string): GameEngine | undefined {
    return this.games.get(gameId);
  }

  /**
   * Remove partida
   */
  removeGame(gameId: string): boolean {
    return this.games.delete(gameId);
  }
}

export const gameManager = new GameManager();

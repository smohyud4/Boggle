export const PORT = Number(process.env.PORT || 3000);

type GAME_CONFIG_TYPE = {
  BOARD_SIZE: number;
  MAX_PLAYERS: number;
  MAX_ROUNDS: number;
  MIN_PLAYERS_TO_START: number;
  TOTAL_ROUNDS: number;
  ROUND_SECONDS: number;
  SUBMIT_GRACE_MS: number;
  SCORE_BY_LENGTH: Record<number, Record<number, number>>;
};

export const GAME_CONFIG: GAME_CONFIG_TYPE = {
  BOARD_SIZE: 4,
  MAX_PLAYERS: 5,
  MAX_ROUNDS: 6,
  MIN_PLAYERS_TO_START: 2,
  TOTAL_ROUNDS: 3,
  ROUND_SECONDS: 180,
  SUBMIT_GRACE_MS: 1000,
  SCORE_BY_LENGTH: {
    4: {
      3: 1,
      4: 1,
      5: 2,
      6: 3,
      7: 5,
    },
    5: {
      3: 1,
      4: 1,
      5: 2,
      6: 3,
      7: 5,
    },
  },
};

export enum GAME_STATUS {
  LOBBY = 'lobby',
  ROUND_IN_PROGRESS = 'round_in_progress',
  ROUND_OVER = 'round_over',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

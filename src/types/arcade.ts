export type GameId = 'star-drift' | 'brick-breaker' | 'serpent-run' | 'sky-hopper';

export type GameStatus = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameCategory = 'Shooter' | 'Paddle' | 'Classic' | 'Climber';

export interface GameMeta {
  id: GameId;
  cabinetNumber: string;
  title: string;
  category: GameCategory;
  accentHex: string;
  summary: string;
  controls: string;
  objective: string;
  artwork: string;
  aspectClass: string;
  difficultyNote: string;
  keyHints: { key: string; label: string }[];
}

export interface ScoreEntry {
  id: string;
  gameId: GameId;
  score: number;
  detail: string;
  date: string;
}

export interface GameRecord {
  highScore: number;
  plays: number;
  lastDetail: string;
  entries: ScoreEntry[];
}

export type ArcadeRecordsMap = Record<GameId, GameRecord>;

export interface GameCanvasProps {
  muted: boolean;
  highScore: number;
  onScoreCommit: (score: number, detail: string) => void;
  onStatusChange?: (status: GameStatus) => void;
  onHudUpdate?: (hud: GameHudSnapshot) => void;
  active: boolean;
}

export interface GameHudSnapshot {
  score: number;
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  status: GameStatus;
}

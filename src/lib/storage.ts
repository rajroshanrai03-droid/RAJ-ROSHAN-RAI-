import type { ArcadeRecordsMap, GameId, GameRecord, ScoreEntry } from '../types/arcade';

const RECORDS_STORAGE_KEY = 'cabinet_hall_records_v1';
const MUTED_STORAGE_KEY = 'cabinet_hall_muted_v1';

const EMPTY_RECORD: GameRecord = {
  highScore: 0,
  plays: 0,
  lastDetail: '',
  entries: [],
};

export function createEmptyRecords(): ArcadeRecordsMap {
  return {
    'star-drift': { ...EMPTY_RECORD, entries: [] },
    'brick-breaker': { ...EMPTY_RECORD, entries: [] },
    'serpent-run': { ...EMPTY_RECORD, entries: [] },
    'sky-hopper': { ...EMPTY_RECORD, entries: [] },
  };
}

export function loadArcadeRecords(): ArcadeRecordsMap {
  const base = createEmptyRecords();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<GameId, Partial<GameRecord>>>;
    (Object.keys(base) as GameId[]).forEach((gameId) => {
      const record = parsed[gameId];
      if (!record) return;
      base[gameId] = {
        highScore: typeof record.highScore === 'number' ? record.highScore : 0,
        plays: typeof record.plays === 'number' ? record.plays : 0,
        lastDetail: typeof record.lastDetail === 'string' ? record.lastDetail : '',
        entries: Array.isArray(record.entries) ? record.entries.slice(0, 5) : [],
      };
    });
  } catch {
    return createEmptyRecords();
  }
  return base;
}

export function saveArcadeRecords(records: ArcadeRecordsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage quota or privacy mode fallback
  }
}

export function recordGameResult(
  current: ArcadeRecordsMap,
  gameId: GameId,
  score: number,
  detail: string,
): ArcadeRecordsMap {
  const safeScore = Math.max(0, Math.floor(score));
  const prev = current[gameId];
  const entry: ScoreEntry = {
    id: `${gameId}-${Date.now()}`,
    gameId,
    score: safeScore,
    detail,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  };

  const entries =
    safeScore > 0
      ? [...prev.entries, entry].sort((a, b) => b.score - a.score).slice(0, 5)
      : prev.entries;

  const updated: ArcadeRecordsMap = {
    ...current,
    [gameId]: {
      highScore: Math.max(prev.highScore, safeScore),
      plays: prev.plays + 1,
      lastDetail: detail,
      entries,
    },
  };

  saveArcadeRecords(updated);
  return updated;
}

export function clearArcadeRecords(): ArcadeRecordsMap {
  const empty = createEmptyRecords();
  saveArcadeRecords(empty);
  return empty;
}

export function loadMutedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTED_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

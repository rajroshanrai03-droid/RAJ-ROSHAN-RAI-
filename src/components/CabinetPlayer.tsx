import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { ARCADE_GAMES } from '../data/catalog';
import { arcadeSound } from '../lib/audio';
import type { ArcadeRecordsMap, GameHudSnapshot, GameId, GameMeta } from '../types/arcade';
import { BrickBreakerGame } from './games/BrickBreakerGame';
import { SerpentRunGame } from './games/SerpentRunGame';
import { SkyHopperGame } from './games/SkyHopperGame';
import { StarDriftGame } from './games/StarDriftGame';

interface CabinetPlayerProps {
  game: GameMeta;
  records: ArcadeRecordsMap;
  muted: boolean;
  onToggleMute: () => void;
  onSelectGame: (gameId: GameId) => void;
  onBack: () => void;
  onScoreCommit: (gameId: GameId, score: number, detail: string) => void;
}

export function CabinetPlayer({
  game,
  records,
  muted,
  onToggleMute,
  onSelectGame,
  onBack,
  onScoreCommit,
}: CabinetPlayerProps) {
  const [hud, setHud] = useState<GameHudSnapshot>({
    score: 0,
    primaryLabel:
      game.id === 'star-drift'
        ? 'Wave'
        : game.id === 'brick-breaker'
          ? 'Stage'
          : game.id === 'serpent-run'
            ? 'Length'
            : 'Altitude',
    primaryValue: game.id === 'serpent-run' ? '4' : game.id === 'sky-hopper' ? '0m' : '1',
    secondaryLabel:
      game.id === 'star-drift'
        ? 'Hull'
        : game.id === 'brick-breaker'
          ? 'Balls'
          : game.id === 'serpent-run'
            ? 'Mode'
            : 'Tokens',
    secondaryValue:
      game.id === 'star-drift'
        ? '3 / 3'
        : game.id === 'brick-breaker'
          ? '3'
          : game.id === 'serpent-run'
            ? 'Walls'
            : '0',
    status: 'TITLE_MENU',
  });

  useEffect(() => {
    setHud({
      score: 0,
      primaryLabel:
        game.id === 'star-drift'
          ? 'Wave'
          : game.id === 'brick-breaker'
            ? 'Stage'
            : game.id === 'serpent-run'
              ? 'Length'
              : 'Altitude',
      primaryValue: game.id === 'serpent-run' ? '4' : game.id === 'sky-hopper' ? '0m' : '1',
      secondaryLabel:
        game.id === 'star-drift'
          ? 'Hull'
          : game.id === 'brick-breaker'
            ? 'Balls'
            : game.id === 'serpent-run'
              ? 'Mode'
              : 'Tokens',
      secondaryValue:
        game.id === 'star-drift'
          ? '3 / 3'
          : game.id === 'brick-breaker'
            ? '3'
            : game.id === 'serpent-run'
              ? 'Walls'
              : '0',
      status: 'TITLE_MENU',
    });
  }, [game.id]);

  const handleCommit = useCallback(
    (score: number, detail: string) => {
      onScoreCommit(game.id, score, detail);
    },
    [game.id, onScoreCommit],
  );

  const gameRecord = records[game.id];

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-6 pb-16">
      {/* Slim player bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              arcadeSound.play('click', muted);
              onBack();
            }}
            className="inline-flex items-center gap-2 text-sm text-[#A8B0BC] hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            All Games
          </button>
          <span className="text-white/15" aria-hidden="true">
            /
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F2EB] leading-none truncate">
              {game.title}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#D5DBE3] border border-white/[0.12] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#A8B0BC]" /> : <Volume2 className="w-4 h-4 text-[#F5F2EB]" />}
          {muted ? 'Sound Off' : 'Sound On'}
        </button>
      </div>

      {/* Main game workspace + side companion panel */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-8 items-start">
        <div className="flex flex-col gap-4">
          {/* Unobtrusive top numeric HUD strip */}
          <div className="grid grid-cols-4 gap-4 px-5 py-3.5 rounded-lg bg-[#1A1E26] border border-white/[0.08]">
            <div>
              <p className="text-xs text-[#8D96A5]">Score</p>
              <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#F5F2EB] tabular-nums">
                {hud.score.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8D96A5]">Best</p>
              <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold tabular-nums" style={{ color: game.accentHex }}>
                {gameRecord.highScore.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8D96A5]">{hud.primaryLabel}</p>
              <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#F5F2EB] tabular-nums">
                {hud.primaryValue}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8D96A5]">{hud.secondaryLabel}</p>
              <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#F5F2EB] tabular-nums">
                {hud.secondaryValue}
              </p>
            </div>
          </div>

          {/* Cabinet screen container */}
          <div className="rounded-xl bg-[#0D1015] border border-white/[0.1] p-2 sm:p-3">
            {game.id === 'star-drift' && (
              <StarDriftGame
                muted={muted}
                highScore={gameRecord.highScore}
                onScoreCommit={handleCommit}
                onHudUpdate={setHud}
                active
              />
            )}
            {game.id === 'brick-breaker' && (
              <BrickBreakerGame
                muted={muted}
                highScore={gameRecord.highScore}
                onScoreCommit={handleCommit}
                onHudUpdate={setHud}
                active
              />
            )}
            {game.id === 'serpent-run' && (
              <SerpentRunGame
                muted={muted}
                highScore={gameRecord.highScore}
                onScoreCommit={handleCommit}
                onHudUpdate={setHud}
                active
              />
            )}
            {game.id === 'sky-hopper' && (
              <SkyHopperGame
                muted={muted}
                highScore={gameRecord.highScore}
                onScoreCommit={handleCommit}
                onHudUpdate={setHud}
                active
              />
            )}
          </div>
        </div>

        {/* Right companion rail */}
        <aside className="flex flex-col gap-6">
          <div className="pb-6 border-b border-white/[0.08]">
            <h2 className="font-display text-xl font-bold text-[#F5F2EB]">How to Play</h2>
            <p className="mt-2 text-sm text-[#A8B0BC] leading-relaxed">{game.objective}</p>
            <dl className="mt-4 space-y-2.5">
              {game.keyHints.map((hint) => (
                <div key={hint.key} className="flex items-center justify-between gap-3 text-xs">
                  <dt className="font-mono text-[#F5F2EB] whitespace-nowrap">{hint.key}</dt>
                  <dd className="text-[#8D96A5] text-right">{hint.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="pb-6 border-b border-white/[0.08]">
            <h2 className="font-display text-xl font-bold text-[#F5F2EB]">Recent High Runs</h2>
            {gameRecord.entries.length === 0 ? (
              <p className="mt-2 text-sm text-[#8D96A5]">Finish a round to save your first score on this cabinet.</p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {gameRecord.entries.map((entry, idx) => (
                  <li key={entry.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="font-mono text-xs text-[#6B7482] tabular-nums">{idx + 1}.</span>
                      <span className="font-mono font-semibold text-[#F5F2EB] tabular-nums">
                        {entry.score.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-xs text-[#8D96A5] truncate">{entry.detail}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-[#F5F2EB]">Switch Cabinet</h2>
            <div className="mt-3 flex flex-col divide-y divide-white/[0.06]">
              {ARCADE_GAMES.filter((item) => item.id !== game.id).map((other) => (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => {
                    arcadeSound.play('click', muted);
                    onSelectGame(other.id);
                  }}
                  className="py-2.5 flex items-center justify-between gap-3 text-left group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#D5DBE3] group-hover:text-[#F5F2EB] transition-colors truncate">
                      {other.cabinetNumber}. {other.title}
                    </p>
                    <p className="text-xs text-[#7F8896]">
                      {other.category} · Best {records[other.id].highScore.toLocaleString()}
                    </p>
                  </div>
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0 opacity-80 group-hover:opacity-100 transition-opacity"
                    style={{ backgroundColor: other.accentHex }}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

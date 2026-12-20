/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useMemo, useState } from 'react';
import { ArrowRight, Play, RotateCcw } from 'lucide-react';
import { CabinetPlayer } from './components/CabinetPlayer';
import { ARCADE_GAMES, GAME_MAP, HERO_ARTWORK } from './data/catalog';
import { arcadeSound } from './lib/audio';
import {
  clearArcadeRecords,
  loadArcadeRecords,
  loadMutedPreference,
  recordGameResult,
  saveMutedPreference,
} from './lib/storage';
import type { ArcadeRecordsMap, GameCategory, GameId } from './types/arcade';

type FilterOption = 'All' | GameCategory;

export default function App() {
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [filter, setFilter] = useState<FilterOption>('All');
  const [records, setRecords] = useState<ArcadeRecordsMap>(() => loadArcadeRecords());
  const [muted, setMuted] = useState<boolean>(() => loadMutedPreference());
  const [confirmReset, setConfirmReset] = useState(false);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveMutedPreference(next);
      return next;
    });
  }, []);

  const handleScoreCommit = useCallback((gameId: GameId, score: number, detail: string) => {
    setRecords((prev) => recordGameResult(prev, gameId, score, detail));
  }, []);

  const handleSelectGame = useCallback(
    (gameId: GameId) => {
      arcadeSound.play('click', muted);
      setActiveGameId(gameId);
      setConfirmReset(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [muted],
  );

  const handlePlayRandom = useCallback(() => {
    const pool = activeGameId
      ? ARCADE_GAMES.filter((g) => g.id !== activeGameId)
      : ARCADE_GAMES;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    handleSelectGame(picked.id);
  }, [activeGameId, handleSelectGame]);

  const handleResetScores = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setRecords(clearArcadeRecords());
    setConfirmReset(false);
    arcadeSound.play('click', muted, 0.8);
  }, [confirmReset, muted]);

  const filteredGames = useMemo(
    () => (filter === 'All' ? ARCADE_GAMES : ARCADE_GAMES.filter((g) => g.category === filter)),
    [filter],
  );

  const totalPlays = useMemo(
    () => ARCADE_GAMES.reduce((sum, g) => sum + records[g.id].plays, 0),
    [records],
  );

  const activeGame = activeGameId ? GAME_MAP[activeGameId] : null;

  const filterTabs: FilterOption[] = ['All', 'Shooter', 'Paddle', 'Classic', 'Climber'];

  return (
    <div className="min-h-screen flex flex-col bg-[#111318] text-[#F5F2EB]">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#111318]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveGameId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-2xl font-bold tracking-tight text-[#F5F2EB] whitespace-nowrap shrink-0"
          >
            Cabinet Hall
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A8B0BC]">
            <a
              href="#cabinets"
              onClick={() => setActiveGameId(null)}
              className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
            >
              Cabinets
            </a>
            <a
              href="#scores"
              onClick={() => setActiveGameId(null)}
              className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
            >
              High Scores
            </a>
            <a
              href="#controls"
              onClick={() => setActiveGameId(null)}
              className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
            >
              Controls
            </a>
            <button
              type="button"
              onClick={() => handleSelectGame('star-drift')}
              className="hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
            >
              Quick Play
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePlayRandom}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#E85D04] text-[#111318] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play Random
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {activeGame ? (
          <CabinetPlayer
            game={activeGame}
            records={records}
            muted={muted}
            onToggleMute={handleToggleMute}
            onSelectGame={handleSelectGame}
            onBack={() => {
              setActiveGameId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onScoreCommit={handleScoreCommit}
          />
        ) : (
          <>
            {/* Hero Section */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16">
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 lg:gap-12 items-stretch">
                <div className="flex flex-col justify-center">
                  <p className="text-xs font-medium text-[#A8B0BC]">
                    4 playable games · Keyboard &amp; touch · Local leaderboards
                  </p>
                  <h1 className="mt-4 font-display text-[clamp(2.75rem,5.2vw,4.5rem)] font-bold leading-[0.98] tracking-tight text-[#F5F2EB] max-w-xl">
                    Four classic arcade games, built for instant play.
                  </h1>
                  <p className="mt-5 text-base text-[#A8B0BC] leading-relaxed max-w-lg">
                    Step up to a walnut-framed collection of crisp 60fps games with synthesized sound effects,
                    multi-stage challenges, and persistent local high scores saved right in your browser.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={() => handleSelectGame('star-drift')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-[#E85D04] text-[#111318] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Play Star Drift
                    </button>
                    <a
                      href="#cabinets"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D5DBE3] hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                    >
                      Browse all cabinets
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                <div className="relative rounded-xl overflow-hidden bg-[#1A1E26] border border-white/[0.08] min-h-[260px] lg:min-h-[380px]">
                  <img
                    src={HERO_ARTWORK}
                    alt="Warmly lit wooden arcade cabinets lining a dark slate hall"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#111318]/45 via-transparent to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </section>

            {/* Cabinet Selection Grid */}
            <section
              id="cabinets"
              className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-white/[0.08]"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EB]">
                    Choose a Cabinet
                  </h2>
                  <p className="mt-2 text-sm text-[#A8B0BC]">
                    Click any poster to load the game immediately with no downloads or sign-in.
                  </p>
                </div>

                {/* Interactive filter segmented control */}
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#1A1E26] border border-white/[0.08] self-start sm:self-auto overflow-x-auto max-w-full">
                  {filterTabs.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        arcadeSound.play('click', muted);
                        setFilter(tab);
                      }}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        filter === tab
                          ? 'bg-[#F5F2EB] text-[#111318]'
                          : 'text-[#A8B0BC] hover:text-[#F5F2EB]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
                {filteredGames.map((game) => {
                  const rec = records[game.id];
                  return (
                    <article
                      key={game.id}
                      className="group flex flex-col cursor-pointer"
                      onClick={() => handleSelectGame(game.id)}
                    >
                      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#1A1E26] border border-white/[0.08]">
                        <img
                          src={game.artwork}
                          alt={`${game.title} vintage screenprint arcade poster`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover scale-[1.11] transition-transform duration-300 ease-out group-hover:scale-[1.15]"
                        />
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-[#111318]/55 via-transparent to-transparent opacity-60 group-hover:opacity-35 transition-opacity duration-200 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-4">
                        <div className="text-xs text-[#8D96A5] tabular-nums">
                          <span>Cabinet {game.cabinetNumber}</span>
                          <span className="mx-2" aria-hidden="true">
                            ·
                          </span>
                          <span>{game.category}</span>
                          <span className="mx-2" aria-hidden="true">
                            ·
                          </span>
                          <span>{game.difficultyNote}</span>
                        </div>
                        <span
                          className="font-mono text-xs font-medium tabular-nums shrink-0"
                          style={{ color: game.accentHex }}
                        >
                          Best {rec.highScore.toLocaleString()}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between gap-4">
                        <h3 className="font-display text-3xl font-bold text-[#F5F2EB] group-hover:text-white transition-colors">
                          {game.title}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectGame(game.id);
                          }}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D5DBE3] group-hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                        >
                          Play
                          <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </button>
                      </div>

                      <p className="mt-2 text-sm text-[#A8B0BC] leading-relaxed max-w-xl">
                        {game.summary}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Local High Scores Table */}
            <section
              id="scores"
              className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-white/[0.08]"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EB]">
                    Local High Scores
                  </h2>
                  <p className="mt-2 text-sm text-[#A8B0BC] tabular-nums">
                    {totalPlays === 0
                      ? 'No runs logged yet. Play any cabinet to claim the top spot.'
                      : `${totalPlays} total ${totalPlays === 1 ? 'run' : 'runs'} stored locally in this browser.`}
                  </p>
                </div>

                {totalPlays > 0 && (
                  <button
                    type="button"
                    onClick={handleResetScores}
                    onBlur={() => setConfirmReset(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-[#D5DBE3] border border-white/[0.12] hover:bg-white/[0.06] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {confirmReset ? 'Click again to clear' : 'Reset Scores'}
                  </button>
                )}
              </div>

              <div className="mt-8 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.1] text-xs font-medium text-[#8D96A5]">
                      <th className="py-3 pr-4">Cabinet</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Runs</th>
                      <th className="py-3 px-4">Best Milestone</th>
                      <th className="py-3 pl-4 text-right">High Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {ARCADE_GAMES.map((game) => {
                      const rec = records[game.id];
                      const topEntry = rec.entries[0];
                      return (
                        <tr
                          key={game.id}
                          onClick={() => handleSelectGame(game.id)}
                          className="cursor-pointer hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-4 pr-4 font-medium text-[#F5F2EB] whitespace-nowrap">
                            {game.cabinetNumber}. {game.title}
                          </td>
                          <td className="py-4 px-4 text-[#A8B0BC] whitespace-nowrap">{game.category}</td>
                          <td className="py-4 px-4 text-right font-mono text-[#A8B0BC] tabular-nums">
                            {rec.plays}
                          </td>
                          <td className="py-4 px-4 text-[#A8B0BC] whitespace-nowrap">
                            {topEntry ? `${topEntry.detail} · ${topEntry.date}` : '—'}
                          </td>
                          <td
                            className="py-4 pl-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap"
                            style={{ color: rec.highScore > 0 ? game.accentHex : '#6B7482' }}
                          >
                            {rec.highScore > 0 ? rec.highScore.toLocaleString() : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Controls Reference */}
            <section
              id="controls"
              className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-white/[0.08]"
            >
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EB]">
                Controls &amp; Audio
              </h2>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {ARCADE_GAMES.map((game) => (
                  <div key={game.id}>
                    <h3 className="font-display text-xl font-bold text-[#F5F2EB]">{game.title}</h3>
                    <p className="mt-2 text-sm text-[#A8B0BC] leading-relaxed">{game.controls}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8D96A5]">
          <p>Cabinet Hall · All high scores save locally in your browser.</p>
          <button
            type="button"
            onClick={handleToggleMute}
            className="text-[#A8B0BC] hover:text-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
          >
            {muted ? 'Enable Sound Effects' : 'Mute Sound Effects'}
          </button>
        </div>
      </footer>
    </div>
  );
}

import type { ReactNode } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { GameStatus } from '../../types/arcade';

interface CanvasOverlayProps {
  status: GameStatus;
  title: string;
  accentHex: string;
  score: number;
  highScore: number;
  summaryLine?: string;
  description?: string;
  extraControls?: ReactNode;
  onStart: () => void;
  onResume: () => void;
}

export function CanvasOverlay({
  status,
  title,
  accentHex,
  score,
  highScore,
  summaryLine,
  description,
  extraControls,
  onStart,
  onResume,
}: CanvasOverlayProps) {
  if (status === 'PLAYING') return null;

  const isNewRecord = status === 'GAME_OVER' && score > 0 && score >= highScore;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D1015]/82 backdrop-blur-[3px] px-6 text-center transition-opacity duration-200">
      <div className="max-w-sm w-full flex flex-col items-center">
        {status === 'TITLE_MENU' && (
          <>
            <h2 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#F5F2EB] leading-none">
              {title}
            </h2>
            {description && (
              <p className="mt-3 text-sm text-[#A8B0BC] leading-relaxed">{description}</p>
            )}
            {extraControls && <div className="mt-5">{extraControls}</div>}
            <button
              type="button"
              onClick={onStart}
              style={{ backgroundColor: accentHex }}
              className="mt-6 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg text-sm font-semibold text-[#111318] transition-transform duration-150 hover:brightness-110 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Game
            </button>
            {highScore > 0 && (
              <p className="mt-4 font-mono text-xs text-[#8D96A5] tabular-nums">
                Best Score · {highScore.toLocaleString()}
              </p>
            )}
          </>
        )}

        {status === 'PAUSED' && (
          <>
            <h2 className="font-display text-5xl font-bold tracking-tight text-[#F5F2EB] leading-none">
              Paused
            </h2>
            <p className="mt-3 font-mono text-xs text-[#A8B0BC] tabular-nums">
              Current Score · {score.toLocaleString()}
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={onResume}
                style={{ backgroundColor: accentHex }}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-[#111318] transition-transform duration-150 hover:brightness-110 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-[#F5F2EB] border border-white/15 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
            </div>
          </>
        )}

        {status === 'GAME_OVER' && (
          <>
            <p className="text-xs font-medium tracking-wide text-[#A8B0BC]">
              {isNewRecord ? 'New Personal Best' : 'Run Complete'}
            </p>
            <h2 className="mt-1 font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#F5F2EB] leading-none tabular-nums">
              {score.toLocaleString()}
            </h2>
            <p className="mt-2 font-mono text-xs text-[#8D96A5] tabular-nums">
              Best {highScore.toLocaleString()}
              {summaryLine ? ` · ${summaryLine}` : ''}
            </p>
            {extraControls && <div className="mt-4">{extraControls}</div>}
            <button
              type="button"
              onClick={onStart}
              style={{ backgroundColor: accentHex }}
              className="mt-6 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg text-sm font-semibold text-[#111318] transition-transform duration-150 hover:brightness-110 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          </>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { arcadeSound } from '../../lib/audio';
import type { GameCanvasProps, GameStatus } from '../../types/arcade';
import { CanvasOverlay } from './CanvasOverlay';

const WIDTH = 640;
const HEIGHT = 520;
const COLS = 24;
const ROWS = 18;
const CELL = 24;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;
const OFFSET_X = (WIDTH - BOARD_W) / 2;
const OFFSET_Y = (HEIGHT - BOARD_H) / 2;

type Dir = { x: number; y: number };
type CellPos = { x: number; y: number };
type ArenaMode = 'walls' | 'wrap';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export function SerpentRunGame({
  muted,
  highScore,
  onScoreCommit,
  onStatusChange,
  onHudUpdate,
  active,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<GameStatus>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [summaryLine, setSummaryLine] = useState('');
  const [mode, setMode] = useState<ArenaMode>('walls');

  const mutedRef = useRef(muted);
  const activeRef = useRef(active);
  const modeRef = useRef<ArenaMode>('walls');
  const statusRef = useRef<GameStatus>('TITLE_MENU');
  const commitRef = useRef(onScoreCommit);
  const hudRef = useRef(onHudUpdate);
  const statusCbRef = useRef(onStatusChange);

  mutedRef.current = muted;
  activeRef.current = active;
  modeRef.current = mode;
  commitRef.current = onScoreCommit;
  hudRef.current = onHudUpdate;
  statusCbRef.current = onStatusChange;

  const updateStatus = useCallback((next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
    statusCbRef.current?.(next);
  }, []);

  const stateRef = useRef({
    snake: [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ] as CellPos[],
    prevSnake: [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ] as CellPos[],
    dir: { x: 1, y: 0 } as Dir,
    dirQueue: [] as Dir[],
    apple: { x: 17, y: 9 } as CellPos,
    goldApple: null as (CellPos & { life: number; maxLife: number }) | null,
    eaten: 0,
    score: 0,
    streak: 0,
    streakTimer: 0,
    stepTimer: 0,
    particles: [] as Particle[],
    touchStart: null as { x: number; y: number } | null,
    elapsed: 0,
  });

  const pushHud = useCallback(() => {
    const s = stateRef.current;
    hudRef.current?.({
      score: s.score,
      primaryLabel: 'Length',
      primaryValue: `${s.snake.length}`,
      secondaryLabel: 'Mode',
      secondaryValue: modeRef.current === 'walls' ? 'Walls' : 'Wrap',
      status: statusRef.current,
    });
  }, []);

  const findFreeCell = (snake: CellPos[], exclude?: CellPos | null): CellPos => {
    for (let attempt = 0; attempt < 400; attempt++) {
      const candidate = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
      const hitSnake = snake.some((seg) => seg.x === candidate.x && seg.y === candidate.y);
      const hitExclude = exclude && exclude.x === candidate.x && exclude.y === candidate.y;
      if (!hitSnake && !hitExclude) return candidate;
    }
    return { x: 0, y: 0 };
  };

  const spawnBurst = (cell: CellPos, color: string, count = 12) => {
    const s = stateRef.current;
    const cx = OFFSET_X + (cell.x + 0.5) * CELL;
    const cy = OFFSET_Y + (cell.y + 0.5) * CELL;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 115;
      s.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
      });
    }
  };

  const queueDirection = useCallback((next: Dir) => {
    const s = stateRef.current;
    const refDir = s.dirQueue.length > 0 ? s.dirQueue[s.dirQueue.length - 1] : s.dir;
    if (refDir.x + next.x === 0 && refDir.y + next.y === 0) return;
    if (refDir.x === next.x && refDir.y === next.y) return;
    if (s.dirQueue.length < 3) s.dirQueue.push(next);
  }, []);

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    const initial = [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    s.snake = initial.map((c) => ({ ...c }));
    s.prevSnake = initial.map((c) => ({ ...c }));
    s.dir = { x: 1, y: 0 };
    s.dirQueue = [];
    s.apple = findFreeCell(s.snake);
    s.goldApple = null;
    s.eaten = 0;
    s.score = 0;
    s.streak = 0;
    s.streakTimer = 0;
    s.stepTimer = 0;
    s.particles = [];
    setScore(0);
    setSummaryLine('');
    updateStatus('PLAYING');
    pushHud();
    arcadeSound.play('start', mutedRef.current);
  }, [pushHud, updateStatus]);

  const togglePause = useCallback(() => {
    if (statusRef.current === 'PLAYING') {
      updateStatus('PAUSED');
      pushHud();
    } else if (statusRef.current === 'PAUSED') {
      updateStatus('PLAYING');
      pushHud();
    }
  }, [pushHud, updateStatus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTime = performance.now();

    const stepInterval = () => Math.max(0.068, 0.145 - Math.floor(stateRef.current.eaten / 4) * 0.008);

    const endRun = () => {
      const s = stateRef.current;
      spawnBurst(s.snake[0], '#10B981', 18);
      arcadeSound.play('gameOver', mutedRef.current);
      const detail = `Length ${s.snake.length} · ${modeRef.current === 'walls' ? 'Walls' : 'Wrap'}`;
      setSummaryLine(detail);
      setScore(s.score);
      updateStatus('GAME_OVER');
      commitRef.current(s.score, detail);
      pushHud();
    };

    const tick = (dt: number) => {
      const s = stateRef.current;
      s.elapsed += dt;

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      if (statusRef.current !== 'PLAYING' || !activeRef.current) return;

      if (s.streakTimer > 0) {
        s.streakTimer -= dt;
        if (s.streakTimer <= 0) s.streak = 0;
      }

      if (s.goldApple) {
        s.goldApple.life -= dt;
        if (s.goldApple.life <= 0) s.goldApple = null;
      }

      s.stepTimer += dt;
      const interval = stepInterval();
      if (s.stepTimer >= interval) {
        s.stepTimer -= interval;
        s.prevSnake = s.snake.map((c) => ({ ...c }));

        if (s.dirQueue.length > 0) {
          const next = s.dirQueue.shift()!;
          if (next.x + s.dir.x !== 0 || next.y + s.dir.y !== 0) {
            s.dir = next;
          }
        }

        let nx = s.snake[0].x + s.dir.x;
        let ny = s.snake[0].y + s.dir.y;

        if (modeRef.current === 'wrap') {
          nx = (nx + COLS) % COLS;
          ny = (ny + ROWS) % ROWS;
        } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
          endRun();
          return;
        }

        const willEatApple = nx === s.apple.x && ny === s.apple.y;
        const willEatGold = s.goldApple && nx === s.goldApple.x && ny === s.goldApple.y;
        const bodyToCheck = willEatApple || willEatGold ? s.snake : s.snake.slice(0, -1);
        if (bodyToCheck.some((seg) => seg.x === nx && seg.y === ny)) {
          endRun();
          return;
        }

        s.snake.unshift({ x: nx, y: ny });

        if (willEatApple) {
          s.eaten += 1;
          s.streak = Math.min(5, s.streak + 1);
          s.streakTimer = 4.2;
          const bonus = 100 + (s.streak - 1) * 25;
          s.score += bonus;
          spawnBurst(s.apple, '#EF4444', 14);
          arcadeSound.play('eat', mutedRef.current, 0.95 + s.streak * 0.08);
          s.apple = findFreeCell(s.snake, s.goldApple);
          if (!s.goldApple && s.eaten % 5 === 0) {
            const gPos = findFreeCell(s.snake, s.apple);
            s.goldApple = { ...gPos, life: 6.5, maxLife: 6.5 };
          }
          setScore(s.score);
          pushHud();
        } else if (willEatGold && s.goldApple) {
          const pts = 250 + Math.round((s.goldApple.life / s.goldApple.maxLife) * 150);
          s.score += pts;
          spawnBurst(s.goldApple, '#F59E0B', 20);
          arcadeSound.play('goldEat', mutedRef.current);
          s.goldApple = null;
          setScore(s.score);
          pushHud();
        } else {
          s.snake.pop();
        }
      }
    };

    const draw = () => {
      const s = stateRef.current;
      const interval = stepInterval();
      const alpha = statusRef.current === 'PLAYING' ? Math.min(1, s.stepTimer / interval) : 1;

      ctx.fillStyle = '#11161C';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Arena surface
      ctx.fillStyle = '#171E26';
      ctx.beginPath();
      ctx.roundRect(OFFSET_X - 6, OFFSET_Y - 6, BOARD_W + 12, BOARD_H + 12, 8);
      ctx.fill();
      ctx.strokeStyle = modeRef.current === 'walls' ? 'rgba(245, 242, 235, 0.16)' : 'rgba(16, 185, 129, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle checkerboard grid
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.024)';
            ctx.fillRect(OFFSET_X + c * CELL, OFFSET_Y + r * CELL, CELL, CELL);
          }
        }
      }

      // Ruby apple
      const ax = OFFSET_X + (s.apple.x + 0.5) * CELL;
      const ay = OFFSET_Y + (s.apple.y + 0.5) * CELL;
      const pulse = 1 + Math.sin(s.elapsed * 5) * 0.08;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.beginPath();
      ctx.arc(ax, ay, 11 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(ax, ay, 7.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(ax - 2.3, ay - 2.5, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Golden bonus apple with countdown arc
      if (s.goldApple) {
        const gx = OFFSET_X + (s.goldApple.x + 0.5) * CELL;
        const gy = OFFSET_Y + (s.goldApple.y + 0.5) * CELL;
        const ratio = Math.max(0, s.goldApple.life / s.goldApple.maxLife);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 11, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(gx, gy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(gx - 2.2, gy - 2.2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snake segments (smoothly interpolated unless wrapping edge)
      for (let i = s.snake.length - 1; i >= 0; i--) {
        const cur = s.snake[i];
        const prev = s.prevSnake[Math.min(i, s.prevSnake.length - 1)] || cur;
        const wrapJump = Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1;
        const ix = wrapJump ? cur.x : prev.x + (cur.x - prev.x) * alpha;
        const iy = wrapJump ? cur.y : prev.y + (cur.y - prev.y) * alpha;
        const px = OFFSET_X + ix * CELL;
        const py = OFFSET_Y + iy * CELL;

        const isHead = i === 0;
        const isGoldBand = i > 0 && i % 3 === 0;
        ctx.fillStyle = isHead ? '#34D399' : isGoldBand ? '#D4A847' : '#10B981';
        const pad = isHead ? 1.5 : 2.5;
        ctx.beginPath();
        ctx.roundRect(px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, isHead ? 6 : 4);
        ctx.fill();

        if (isHead) {
          const cx = px + CELL / 2;
          const cy = py + CELL / 2;
          const perpX = -s.dir.y;
          const perpY = s.dir.x;
          ctx.fillStyle = '#111318';
          ctx.beginPath();
          ctx.arc(cx + s.dir.x * 4 + perpX * 4.2, cy + s.dir.y * 4 + perpY * 4.2, 2.2, 0, Math.PI * 2);
          ctx.arc(cx + s.dir.x * 4 - perpX * 4.2, cy + s.dir.y * 4 - perpY * 4.2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;

      if (statusRef.current === 'PLAYING' && s.streak > 1) {
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#F59E0B';
        ctx.textAlign = 'right';
        ctx.fillText(`Streak x${s.streak}`, OFFSET_X + BOARD_W, OFFSET_Y - 14);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      tick(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [pushHud, updateStatus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyP') {
        togglePause();
        return;
      }
      if (e.code === 'KeyR' && statusRef.current !== 'TITLE_MENU') {
        resetGame();
        return;
      }
      if (e.code === 'Space' && statusRef.current === 'TITLE_MENU') {
        resetGame();
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') queueDirection({ x: 0, y: -1 });
      if (e.code === 'ArrowDown' || e.code === 'KeyS') queueDirection({ x: 0, y: 1 });
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') queueDirection({ x: -1, y: 0 });
      if (e.code === 'ArrowRight' || e.code === 'KeyD') queueDirection({ x: 1, y: 0 });
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, resetGame, togglePause]);

  const modeSelector = (
    <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#1A1F28] border border-white/10">
      <button
        type="button"
        onClick={() => {
          setMode('walls');
          arcadeSound.play('click', mutedRef.current);
        }}
        className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
          mode === 'walls' ? 'bg-[#10B981] text-[#111318]' : 'text-[#A8B0BC] hover:text-[#F5F2EB]'
        }`}
      >
        Walls Mode
      </button>
      <button
        type="button"
        onClick={() => {
          setMode('wrap');
          arcadeSound.play('click', mutedRef.current);
        }}
        className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
          mode === 'wrap' ? 'bg-[#10B981] text-[#111318]' : 'text-[#A8B0BC] hover:text-[#F5F2EB]'
        }`}
      >
        Wrap Mode
      </button>
    </div>
  );

  return (
    <div className="relative w-full aspect-[640/520] bg-[#11161C] rounded-lg overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        onPointerDown={(e) => {
          stateRef.current.touchStart = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = stateRef.current.touchStart;
          stateRef.current.touchStart = null;
          if (!start || statusRef.current !== 'PLAYING') return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.hypot(dx, dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            queueDirection({ x: dx > 0 ? 1 : -1, y: 0 });
          } else {
            queueDirection({ x: 0, y: dy > 0 ? 1 : -1 });
          }
        }}
      />
      <CanvasOverlay
        status={status}
        title="Serpent Run"
        accentHex="#10B981"
        score={score}
        highScore={highScore}
        summaryLine={summaryLine}
        description="Guide the serpent with arrows, WASD, or swipes. Grab golden apples before their ring closes."
        extraControls={modeSelector}
        onStart={resetGame}
        onResume={togglePause}
      />
    </div>
  );
}

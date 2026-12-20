import { useCallback, useEffect, useRef, useState } from 'react';
import { arcadeSound } from '../../lib/audio';
import type { GameCanvasProps, GameStatus } from '../../types/arcade';
import { CanvasOverlay } from './CanvasOverlay';

const WIDTH = 640;
const HEIGHT = 520;
const GRAVITY = 1080;
const JUMP_VY = -555;
const SPRING_VY = -860;

type PlatformKind = 'solid' | 'moving' | 'crumble' | 'spring';

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  vx: number;
  broken: boolean;
}

interface Token {
  x: number;
  y: number;
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export function SkyHopperGame({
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

  const mutedRef = useRef(muted);
  const highScoreRef = useRef(highScore);
  const activeRef = useRef(active);
  const statusRef = useRef<GameStatus>('TITLE_MENU');
  const commitRef = useRef(onScoreCommit);
  const hudRef = useRef(onHudUpdate);
  const statusCbRef = useRef(onStatusChange);

  mutedRef.current = muted;
  highScoreRef.current = highScore;
  activeRef.current = active;
  commitRef.current = onScoreCommit;
  hudRef.current = onHudUpdate;
  statusCbRef.current = onStatusChange;

  const updateStatus = useCallback((next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
    statusCbRef.current?.(next);
  }, []);

  const stateRef = useRef({
    player: { x: WIDTH / 2, y: HEIGHT - 96, vx: 0, vy: JUMP_VY, w: 28, h: 32, squash: 0 },
    cameraY: 0,
    maxHeight: 0,
    tokensCollected: 0,
    bonusScore: 0,
    score: 0,
    platforms: [] as Platform[],
    tokens: [] as Token[],
    particles: [] as Particle[],
    highestPlatformY: HEIGHT - 40,
    keys: new Set<string>(),
    pointerDir: 0,
    elapsed: 0,
  });

  const pushHud = useCallback(() => {
    const s = stateRef.current;
    hudRef.current?.({
      score: s.score,
      primaryLabel: 'Altitude',
      primaryValue: `${Math.floor(s.maxHeight / 10)}m`,
      secondaryLabel: 'Tokens',
      secondaryValue: `${s.tokensCollected}`,
      status: statusRef.current,
    });
  }, []);

  const generateUpTo = (targetY: number) => {
    const s = stateRef.current;
    while (s.highestPlatformY > targetY) {
      const altitudeMeters = Math.max(0, (HEIGHT - s.highestPlatformY) / 10);
      const gap = 58 + Math.random() * Math.min(54, 34 + altitudeMeters * 0.08);
      const nextY = s.highestPlatformY - gap;
      const w = Math.max(66, 98 - altitudeMeters * 0.04);
      const x = 44 + Math.random() * (WIDTH - 88 - w);

      const roll = Math.random();
      let kind: PlatformKind = 'solid';
      let vx = 0;
      if (roll > 0.88) {
        kind = 'spring';
      } else if (altitudeMeters > 45 && roll > 0.72) {
        kind = 'crumble';
      } else if (altitudeMeters > 20 && roll > 0.5) {
        kind = 'moving';
        vx = (Math.random() < 0.5 ? -1 : 1) * (65 + Math.min(115, altitudeMeters * 0.3));
      }

      s.platforms.push({ x, y: nextY, w, h: 14, kind, vx, broken: false });

      if (Math.random() < 0.34) {
        s.tokens.push({ x: x + w / 2, y: nextY - 28, collected: false });
      }
      s.highestPlatformY = nextY;
    }
  };

  const spawnDust = (x: number, y: number, color: string, count = 8) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 90,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
        color,
      });
    }
  };

  const resetWorld = () => {
    const s = stateRef.current;
    s.player = { x: WIDTH / 2, y: HEIGHT - 84, vx: 0, vy: JUMP_VY, w: 28, h: 32, squash: 0 };
    s.cameraY = 0;
    s.maxHeight = 0;
    s.tokensCollected = 0;
    s.bonusScore = 0;
    s.score = 0;
    s.particles = [];
    s.tokens = [];
    s.platforms = [
      { x: 140, y: HEIGHT - 34, w: WIDTH - 280, h: 16, kind: 'solid', vx: 0, broken: false },
      { x: 190, y: HEIGHT - 108, w: 100, h: 14, kind: 'solid', vx: 0, broken: false },
      { x: 355, y: HEIGHT - 180, w: 96, h: 14, kind: 'solid', vx: 0, broken: false },
    ];
    s.highestPlatformY = HEIGHT - 180;
    generateUpTo(-HEIGHT);
  };

  if (stateRef.current.platforms.length === 0) {
    resetWorld();
  }

  const resetGame = useCallback(() => {
    resetWorld();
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

    const tick = (dt: number) => {
      const s = stateRef.current;
      s.elapsed += dt;

      if (statusRef.current !== 'PLAYING' || !activeRef.current) return;

      const p = s.player;
      p.squash = Math.max(0, p.squash - dt * 5);

      // Horizontal steering
      let input = 0;
      if (s.keys.has('ArrowLeft') || s.keys.has('KeyA')) input -= 1;
      if (s.keys.has('ArrowRight') || s.keys.has('KeyD')) input += 1;
      if (input === 0) input = s.pointerDir;

      const targetVx = input * 340;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 13);

      const prevY = p.y;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Wrap horizontally
      if (p.x < -14) p.x = WIDTH + 14;
      if (p.x > WIDTH + 14) p.x = -14;

      // Move platforms
      for (const pl of s.platforms) {
        if (pl.kind === 'moving') {
          pl.x += pl.vx * dt;
          if (pl.x < 28) {
            pl.x = 28;
            pl.vx = Math.abs(pl.vx);
          } else if (pl.x + pl.w > WIDTH - 28) {
            pl.x = WIDTH - 28 - pl.w;
            pl.vx = -Math.abs(pl.vx);
          }
        }
      }

      // Platform landing check (only when falling)
      if (p.vy > 0) {
        const footPrev = prevY + p.h / 2;
        const footNow = p.y + p.h / 2;
        for (const pl of s.platforms) {
          if (pl.broken) continue;
          const withinX = p.x + p.w * 0.36 >= pl.x && p.x - p.w * 0.36 <= pl.x + pl.w;
          const crossed = footPrev <= pl.y + 8 && footNow >= pl.y;
          if (withinX && crossed) {
            p.y = pl.y - p.h / 2;
            p.squash = 1;
            if (pl.kind === 'spring') {
              p.vy = SPRING_VY;
              spawnDust(p.x, pl.y, '#F59E0B', 14);
              arcadeSound.play('spring', mutedRef.current);
            } else if (pl.kind === 'crumble') {
              p.vy = JUMP_VY;
              pl.broken = true;
              spawnDust(pl.x + pl.w / 2, pl.y, '#C08457', 12);
              arcadeSound.play('jump', mutedRef.current, 0.85);
            } else {
              p.vy = JUMP_VY;
              spawnDust(p.x, pl.y, '#CBD5E1', 6);
              arcadeSound.play('jump', mutedRef.current);
            }
            break;
          }
        }
      }

      // Tokens
      for (const t of s.tokens) {
        if (t.collected) continue;
        if (Math.hypot(p.x - t.x, p.y - t.y) < 24) {
          t.collected = true;
          s.tokensCollected += 1;
          s.bonusScore += 150;
          spawnDust(t.x, t.y, '#F59E0B', 10);
          arcadeSound.play('coin', mutedRef.current);
        }
      }

      // Camera scrolls upward only
      const thresholdY = s.cameraY + HEIGHT * 0.42;
      if (p.y < thresholdY) {
        s.cameraY = p.y - HEIGHT * 0.42;
      }

      const currentHeight = Math.max(0, HEIGHT - 84 - p.y);
      if (currentHeight > s.maxHeight) {
        s.maxHeight = currentHeight;
      }
      const nextScore = Math.floor(s.maxHeight * 0.5) + s.bonusScore;
      if (nextScore !== s.score) {
        s.score = nextScore;
        setScore(s.score);
        pushHud();
      }

      generateUpTo(s.cameraY - HEIGHT * 0.8);

      // Cull below camera
      s.platforms = s.platforms.filter((pl) => pl.y < s.cameraY + HEIGHT + 60);
      s.tokens = s.tokens.filter((t) => !t.collected && t.y < s.cameraY + HEIGHT + 40);

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      // Fell below viewport
      if (p.y - s.cameraY > HEIGHT + 50) {
        arcadeSound.play('gameOver', mutedRef.current);
        const detail = `${Math.floor(s.maxHeight / 10)}m · ${s.tokensCollected} tokens`;
        setSummaryLine(detail);
        setScore(s.score);
        updateStatus('GAME_OVER');
        commitRef.current(s.score, detail);
        pushHud();
      }
    };

    const draw = () => {
      const s = stateRef.current;
      const altRatio = Math.min(1, s.maxHeight / 4500);

      // Evolving twilight-to-warm-dawn atmospheric gradient
      const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      if (altRatio < 0.5) {
        bg.addColorStop(0, '#132030');
        bg.addColorStop(1, '#263748');
      } else {
        bg.addColorStop(0, '#1A2438');
        bg.addColorStop(1, '#4A3A33');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Distant parallax ridge silhouettes
      ctx.fillStyle = 'rgba(15, 23, 35, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT);
      const ridgeOffset = (s.cameraY * 0.08) % 120;
      for (let x = 0; x <= WIDTH; x += 80) {
        const y = HEIGHT - 95 - Math.sin((x + ridgeOffset) * 0.012) * 38;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(WIDTH, HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(0, -s.cameraY);

      // Personal best altitude marker line
      if (highScoreRef.current > 0) {
        const bestHeightPx = highScoreRef.current * 2;
        const bestY = HEIGHT - 84 - bestHeightPx;
        if (bestY > s.cameraY - 40 && bestY < s.cameraY + HEIGHT + 40) {
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(20, bestY);
          ctx.lineTo(WIDTH - 20, bestY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '500 10px "IBM Plex Mono", monospace';
          ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
          ctx.textAlign = 'right';
          ctx.fillText('PREVIOUS BEST', WIDTH - 24, bestY - 6);
        }
      }

      // Platforms
      for (const pl of s.platforms) {
        if (pl.broken) continue;
        if (pl.kind === 'solid') {
          ctx.fillStyle = '#4E5D6C';
          ctx.beginPath();
          ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 5);
          ctx.fill();
          ctx.fillStyle = '#A8B8C7';
          ctx.fillRect(pl.x + 3, pl.y + 1, pl.w - 6, 4);
        } else if (pl.kind === 'moving') {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 5);
          ctx.fill();
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(pl.x + 4, pl.y + 2, pl.w - 8, 3);
        } else if (pl.kind === 'crumble') {
          ctx.fillStyle = '#8F5B3A';
          ctx.beginPath();
          ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 4);
          ctx.fill();
          ctx.strokeStyle = '#3B2314';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(pl.x + pl.w * 0.35, pl.y);
          ctx.lineTo(pl.x + pl.w * 0.45, pl.y + pl.h);
          ctx.moveTo(pl.x + pl.w * 0.65, pl.y);
          ctx.lineTo(pl.x + pl.w * 0.58, pl.y + pl.h);
          ctx.stroke();
        } else if (pl.kind === 'spring') {
          ctx.fillStyle = '#C9963B';
          ctx.beginPath();
          ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 5);
          ctx.fill();
          // Brass spring coil on top
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(pl.x + pl.w / 2 - 14, pl.y - 7, 28, 7, 3);
          ctx.stroke();
        }
      }

      // Tokens
      for (const t of s.tokens) {
        if (t.collected) continue;
        const bob = Math.sin(s.elapsed * 5 + t.x) * 3;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(t.x, t.y + bob, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(t.x - 2, t.y + bob - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Explorer character
      const p = s.player;
      ctx.save();
      ctx.translate(p.x, p.y);
      const sx = 1 + p.squash * 0.22;
      const sy = 1 - p.squash * 0.22;
      ctx.scale(sx, sy);

      // Backpack
      ctx.fillStyle = '#E85D04';
      ctx.beginPath();
      ctx.roundRect(p.vx >= 0 ? -16 : 6, -7, 10, 16, 3);
      ctx.fill();

      // Suit body
      ctx.fillStyle = '#F5F2EB';
      ctx.beginPath();
      ctx.roundRect(-12, -14, 24, 26, 9);
      ctx.fill();

      // Visor
      ctx.fillStyle = '#1E293B';
      const visorX = p.vx >= 0 ? -1 : -9;
      ctx.beginPath();
      ctx.roundRect(visorX, -10, 12, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(visorX + 2, -8, 4, 3);

      // Boots
      ctx.fillStyle = '#E85D04';
      ctx.fillRect(-10, 10, 8, 6);
      ctx.fillRect(2, 10, 8, 6);

      ctx.restore();

      // Particles
      for (const pt of s.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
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
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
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
      stateRef.current.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetGame, togglePause]);

  return (
    <div className="relative w-full aspect-[640/520] bg-[#132030] rounded-lg overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        onPointerDown={(e) => {
          if (statusRef.current !== 'PLAYING') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          stateRef.current.pointerDir = relX < 0.5 ? -1 : 1;
        }}
        onPointerMove={(e) => {
          if (stateRef.current.pointerDir === 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          stateRef.current.pointerDir = relX < 0.5 ? -1 : 1;
        }}
        onPointerUp={() => {
          stateRef.current.pointerDir = 0;
        }}
        onPointerCancel={() => {
          stateRef.current.pointerDir = 0;
        }}
      />
      <CanvasOverlay
        status={status}
        title="Sky Hopper"
        accentHex="#38BDF8"
        score={score}
        highScore={highScore}
        summaryLine={summaryLine}
        description="Steer with A/D, arrow keys, or press the left and right halves of the screen to climb."
        onStart={resetGame}
        onResume={togglePause}
      />
    </div>
  );
}

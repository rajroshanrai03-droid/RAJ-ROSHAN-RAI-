import { useCallback, useEffect, useRef, useState } from 'react';
import { arcadeSound } from '../../lib/audio';
import type { GameCanvasProps, GameStatus } from '../../types/arcade';
import { CanvasOverlay } from './CanvasOverlay';

const WIDTH = 640;
const HEIGHT = 520;
const PADDLE_Y = HEIGHT - 38;
const PADDLE_H = 14;
const BALL_R = 7.5;
const COLS = 10;
const BRICK_GAP = 6;
const BRICK_W = (WIDTH - 56 - BRICK_GAP * (COLS - 1)) / COLS;
const BRICK_H = 22;
const BRICK_TOP = 58;
const BRICK_LEFT = 28;

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: 'normal' | 'armor' | 'blast';
  color: string;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
}

interface Capsule {
  x: number;
  y: number;
  vy: number;
  kind: 'wide' | 'multi' | 'life';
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

const PALETTE = ['#E85D04', '#F59E0B', '#D9C5A0', '#38BDF8', '#10B981'];

function buildStage(stage: number): Brick[] {
  const bricks: Brick[] = [];
  const pattern = (stage - 1) % 5;
  const rows = pattern === 0 ? 5 : 6;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      let include = true;
      let hp = 1;
      let kind: Brick['kind'] = 'normal';

      if (pattern === 0) {
        hp = r === 0 ? 2 : 1;
        kind = r === 0 ? 'armor' : r === 2 && (c === 3 || c === 6) ? 'blast' : 'normal';
      } else if (pattern === 1) {
        include = c >= r - 1 && c <= COLS - r;
        hp = r < 2 ? 2 : 1;
        kind = r === 1 ? 'armor' : r === 3 && c === 4 ? 'blast' : 'normal';
      } else if (pattern === 2) {
        include = (r + c) % 2 === 0 || r === 0 || r === rows - 1;
        hp = r === 0 ? 3 : r === rows - 1 ? 2 : 1;
        kind = hp > 1 ? 'armor' : r === 2 && (c === 2 || c === 7) ? 'blast' : 'normal';
      } else if (pattern === 3) {
        include = !(c === 4 || c === 5) || r === 0 || r === rows - 1;
        hp = r <= 1 ? 2 : 1;
        kind = r === 2 && (c === 1 || c === 8) ? 'blast' : hp > 1 ? 'armor' : 'normal';
      } else {
        hp = r % 2 === 0 ? 2 : 1;
        kind = r === 2 && (c === 2 || c === 7) ? 'blast' : hp > 1 ? 'armor' : 'normal';
      }

      if (!include) continue;
      bricks.push({
        x: BRICK_LEFT + c * (BRICK_W + BRICK_GAP),
        y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
        w: BRICK_W,
        h: BRICK_H,
        hp,
        maxHp: hp,
        kind,
        color: kind === 'blast' ? '#EF4444' : kind === 'armor' ? '#94A3B8' : PALETTE[r % PALETTE.length],
      });
    }
  }
  return bricks;
}

export function BrickBreakerGame({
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
  const activeRef = useRef(active);
  const statusRef = useRef<GameStatus>('TITLE_MENU');
  const commitRef = useRef(onScoreCommit);
  const hudRef = useRef(onHudUpdate);
  const statusCbRef = useRef(onStatusChange);

  mutedRef.current = muted;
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
    paddleX: WIDTH / 2,
    paddleW: 108,
    wideTimer: 0,
    balls: [{ x: WIDTH / 2, y: PADDLE_Y - BALL_R - 2, vx: 190, vy: -320, stuck: true }] as Ball[],
    bricks: buildStage(1),
    capsules: [] as Capsule[],
    particles: [] as Particle[],
    stage: 1,
    lives: 3,
    score: 0,
    combo: 0,
    shake: 0,
    keys: new Set<string>(),
  });

  const pushHud = useCallback(() => {
    const s = stateRef.current;
    hudRef.current?.({
      score: s.score,
      primaryLabel: 'Stage',
      primaryValue: `${s.stage}`,
      secondaryLabel: 'Balls',
      secondaryValue: `${s.lives}`,
      status: statusRef.current,
    });
  }, []);

  const spawnBurst = (x: number, y: number, color: string, count = 10) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
      });
    }
  };

  const resetBallOnPaddle = () => {
    const s = stateRef.current;
    s.balls = [{ x: s.paddleX, y: PADDLE_Y - BALL_R - 1, vx: 160, vy: -325, stuck: true }];
    s.combo = 0;
  };

  const launchBalls = useCallback(() => {
    const s = stateRef.current;
    let launched = false;
    for (const ball of s.balls) {
      if (ball.stuck) {
        ball.stuck = false;
        const speed = Math.min(470, 345 + (s.stage - 1) * 22);
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.55;
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        launched = true;
      }
    }
    if (launched) arcadeSound.play('bounce', mutedRef.current, 1.15);
  }, []);

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    s.paddleX = WIDTH / 2;
    s.paddleW = 108;
    s.wideTimer = 0;
    s.stage = 1;
    s.lives = 3;
    s.score = 0;
    s.combo = 0;
    s.shake = 0;
    s.bricks = buildStage(1);
    s.capsules = [];
    s.particles = [];
    resetBallOnPaddle();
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

    const destroyBrick = (index: number) => {
      const s = stateRef.current;
      const brick = s.bricks[index];
      if (!brick) return;
      s.bricks.splice(index, 1);
      s.combo += 1;
      const pts = (brick.kind === 'armor' ? 90 : brick.kind === 'blast' ? 120 : 50) + Math.min(10, s.combo) * 10;
      s.score += pts;
      spawnBurst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, brick.kind === 'blast' ? 18 : 10);
      arcadeSound.play('brick', mutedRef.current, 0.9 + Math.min(0.6, s.combo * 0.06));

      if (brick.kind === 'blast') {
        s.shake = 10;
        arcadeSound.play('explode', mutedRef.current);
        const cx = brick.x + brick.w / 2;
        const cy = brick.y + brick.h / 2;
        for (let k = s.bricks.length - 1; k >= 0; k--) {
          const nb = s.bricks[k];
          if (Math.hypot(nb.x + nb.w / 2 - cx, nb.y + nb.h / 2 - cy) < 88) {
            spawnBurst(nb.x + nb.w / 2, nb.y + nb.h / 2, nb.color, 8);
            s.bricks.splice(k, 1);
            s.score += 60;
          }
        }
      } else if (Math.random() < 0.16) {
        const kinds: Capsule['kind'][] = ['wide', 'multi', 'life'];
        const roll = Math.random();
        const kind = roll < 0.45 ? kinds[0] : roll < 0.85 ? kinds[1] : kinds[2];
        s.capsules.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, vy: 135, kind });
      }
      setScore(s.score);
      pushHud();
    };

    const tick = (dt: number) => {
      const s = stateRef.current;
      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);
      if (statusRef.current !== 'PLAYING' || !activeRef.current) return;

      if (s.wideTimer > 0) {
        s.wideTimer -= dt;
        if (s.wideTimer <= 0) s.paddleW = 108;
      }

      const moveSpeed = 480;
      if (s.keys.has('ArrowLeft') || s.keys.has('KeyA')) s.paddleX -= moveSpeed * dt;
      if (s.keys.has('ArrowRight') || s.keys.has('KeyD')) s.paddleX += moveSpeed * dt;
      s.paddleX = Math.max(s.paddleW / 2 + 8, Math.min(WIDTH - s.paddleW / 2 - 8, s.paddleX));

      // Balls
      for (let i = s.balls.length - 1; i >= 0; i--) {
        const b = s.balls[i];
        if (b.stuck) {
          b.x = s.paddleX;
          b.y = PADDLE_Y - BALL_R - 1;
          continue;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Walls
        if (b.x < BALL_R + 6) {
          b.x = BALL_R + 6;
          b.vx = Math.abs(b.vx);
          arcadeSound.play('bounce', mutedRef.current, 0.9);
        } else if (b.x > WIDTH - BALL_R - 6) {
          b.x = WIDTH - BALL_R - 6;
          b.vx = -Math.abs(b.vx);
          arcadeSound.play('bounce', mutedRef.current, 0.9);
        }
        if (b.y < BALL_R + 6) {
          b.y = BALL_R + 6;
          b.vy = Math.abs(b.vy);
          arcadeSound.play('bounce', mutedRef.current, 1.0);
        }

        // Paddle collision
        if (
          b.vy > 0 &&
          b.y + BALL_R >= PADDLE_Y &&
          b.y - BALL_R <= PADDLE_Y + PADDLE_H &&
          b.x >= s.paddleX - s.paddleW / 2 - 4 &&
          b.x <= s.paddleX + s.paddleW / 2 + 4
        ) {
          const hitNorm = Math.max(-1, Math.min(1, (b.x - s.paddleX) / (s.paddleW / 2)));
          const speed = Math.min(510, Math.hypot(b.vx, b.vy) * 1.012);
          const angle = -Math.PI / 2 + hitNorm * 1.08;
          b.vx = Math.cos(angle) * speed;
          b.vy = Math.sin(angle) * speed;
          b.y = PADDLE_Y - BALL_R - 1;
          s.combo = 0;
          arcadeSound.play('bounce', mutedRef.current, 1.1 + Math.abs(hitNorm) * 0.25);
        }

        // Brick collision
        for (let k = s.bricks.length - 1; k >= 0; k--) {
          const br = s.bricks[k];
          const nearestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
          const nearestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
          const dx = b.x - nearestX;
          const dy = b.y - nearestY;
          if (dx * dx + dy * dy <= BALL_R * BALL_R) {
            const overlapX = Math.min(b.x + BALL_R - br.x, br.x + br.w - (b.x - BALL_R));
            const overlapY = Math.min(b.y + BALL_R - br.y, br.y + br.h - (b.y - BALL_R));
            if (overlapX < overlapY) {
              b.vx = -b.vx;
            } else {
              b.vy = -b.vy;
            }
            br.hp -= 1;
            if (br.hp <= 0) {
              destroyBrick(k);
            } else {
              arcadeSound.play('brickHard', mutedRef.current);
              spawnBurst(nearestX, nearestY, '#CBD5E1', 5);
            }
            break;
          }
        }

        // Bottom loss
        if (b.y > HEIGHT + 24) {
          s.balls.splice(i, 1);
        }
      }

      if (s.balls.length === 0) {
        s.lives -= 1;
        s.shake = 10;
        pushHud();
        if (s.lives <= 0) {
          arcadeSound.play('gameOver', mutedRef.current);
          const detail = `Stage ${s.stage}`;
          setSummaryLine(detail);
          setScore(s.score);
          updateStatus('GAME_OVER');
          commitRef.current(s.score, detail);
          pushHud();
        } else {
          arcadeSound.play('hurt', mutedRef.current);
          resetBallOnPaddle();
        }
      }

      // Stage clear
      if (s.bricks.length === 0 && statusRef.current === 'PLAYING') {
        s.stage += 1;
        s.score += 400;
        s.bricks = buildStage(s.stage);
        s.capsules = [];
        resetBallOnPaddle();
        setScore(s.score);
        pushHud();
        arcadeSound.play('levelUp', mutedRef.current);
      }

      // Capsules
      for (let i = s.capsules.length - 1; i >= 0; i--) {
        const cap = s.capsules[i];
        cap.y += cap.vy * dt;
        if (
          cap.y + 10 >= PADDLE_Y &&
          cap.y - 10 <= PADDLE_Y + PADDLE_H &&
          Math.abs(cap.x - s.paddleX) <= s.paddleW / 2 + 12
        ) {
          if (cap.kind === 'wide') {
            s.paddleW = 156;
            s.wideTimer = 11;
          } else if (cap.kind === 'multi') {
            const ref = s.balls[0];
            if (ref) {
              const spd = Math.hypot(ref.vx, ref.vy) || 350;
              s.balls.push(
                { x: ref.x, y: ref.y, vx: spd * 0.55, vy: -spd * 0.83, stuck: false },
                { x: ref.x, y: ref.y, vx: -spd * 0.55, vy: -spd * 0.83, stuck: false },
              );
            }
          } else if (cap.kind === 'life') {
            s.lives = Math.min(5, s.lives + 1);
          }
          s.score += 100;
          setScore(s.score);
          pushHud();
          arcadeSound.play('powerup', mutedRef.current);
          s.capsules.splice(i, 1);
          continue;
        }
        if (cap.y > HEIGHT + 20) s.capsules.splice(i, 1);
      }

      // Particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
    };

    const draw = () => {
      const s = stateRef.current;
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      ctx.fillStyle = '#151922';
      ctx.fillRect(-16, -16, WIDTH + 32, HEIGHT + 32);

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let x = 32; x < WIDTH; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
      }
      for (let y = 32; y < HEIGHT; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
      }

      // Bricks
      for (const br of s.bricks) {
        ctx.fillStyle = br.color;
        ctx.beginPath();
        ctx.roundRect(br.x, br.y, br.w, br.h, 4);
        ctx.fill();

        // Top highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(br.x + 2, br.y + 2, br.w - 4, 4);

        if (br.kind === 'armor' && br.hp > 1) {
          ctx.strokeStyle = '#F5F2EB';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(br.x + 2, br.y + 2, br.w - 4, br.h - 4, 3);
          ctx.stroke();
        } else if (br.kind === 'blast') {
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(br.x + br.w / 2, br.y + br.h / 2, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Capsules
      for (const cap of s.capsules) {
        const bg = cap.kind === 'wide' ? '#38BDF8' : cap.kind === 'multi' ? '#F59E0B' : '#10B981';
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(cap.x - 16, cap.y - 9, 32, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#111318';
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cap.kind === 'wide' ? 'W+' : cap.kind === 'multi' ? 'x3' : '+1', cap.x, cap.y + 0.5);
      }

      // Brass deflector paddle
      const px = s.paddleX - s.paddleW / 2;
      const pGrad = ctx.createLinearGradient(px, PADDLE_Y, px, PADDLE_Y + PADDLE_H);
      pGrad.addColorStop(0, '#F5D08A');
      pGrad.addColorStop(0.5, '#D49E3A');
      pGrad.addColorStop(1, '#9A6C1F');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.roundRect(px, PADDLE_Y, s.paddleW, PADDLE_H, 7);
      ctx.fill();

      ctx.fillStyle = '#111318';
      ctx.fillRect(s.paddleX - 10, PADDLE_Y + 4, 20, 6);

      // Balls
      for (const b of s.balls) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF8DC';
        ctx.beginPath();
        ctx.arc(b.x - 2.2, b.y - 2.2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;

      if (statusRef.current === 'PLAYING' && s.balls.some((b) => b.stuck)) {
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(245, 242, 235, 0.7)';
        ctx.textAlign = 'center';
        ctx.fillText('Press Space or Click to Launch', WIDTH / 2, PADDLE_Y - 36);
      }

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
  }, [pushHud]);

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
      if (e.code === 'Space') {
        if (statusRef.current === 'TITLE_MENU') {
          resetGame();
        } else if (statusRef.current === 'PLAYING') {
          launchBalls();
        }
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
  }, [launchBalls, resetGame, togglePause]);

  const movePaddleByClientX = (clientX: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((clientX - rect.left) / rect.width) * WIDTH;
    const s = stateRef.current;
    s.paddleX = Math.max(s.paddleW / 2 + 8, Math.min(WIDTH - s.paddleW / 2 - 8, x));
  };

  return (
    <div className="relative w-full aspect-[640/520] bg-[#151922] rounded-lg overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        onPointerMove={(e) => {
          if (statusRef.current !== 'PLAYING') return;
          movePaddleByClientX(e.clientX);
        }}
        onPointerDown={(e) => {
          if (statusRef.current !== 'PLAYING') return;
          movePaddleByClientX(e.clientX);
          launchBalls();
        }}
      />
      <CanvasOverlay
        status={status}
        title="Brick Breaker"
        accentHex="#F59E0B"
        score={score}
        highScore={highScore}
        summaryLine={summaryLine}
        description="Glide the paddle with mouse, touch, or A/D keys. Click or press Space to launch."
        onStart={resetGame}
        onResume={togglePause}
      />
    </div>
  );
}

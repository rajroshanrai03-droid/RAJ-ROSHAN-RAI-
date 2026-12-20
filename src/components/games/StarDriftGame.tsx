import { useCallback, useEffect, useRef, useState } from 'react';
import { arcadeSound } from '../../lib/audio';
import type { GameCanvasProps, GameStatus } from '../../types/arcade';
import { CanvasOverlay } from './CanvasOverlay';

const WIDTH = 640;
const HEIGHT = 520;

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  alpha: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  fromEnemy?: boolean;
}

type EnemyKind = 'scout' | 'striker' | 'cruiser' | 'asteroid';

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  fireTimer: number;
  points: number;
  verts?: { x: number; y: number }[];
}

type PowerKind = 'spread' | 'rapid' | 'shield';

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: PowerKind;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

function makeAsteroidVerts(radius: number) {
  const count = 8;
  const verts = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const mag = radius * (0.76 + Math.random() * 0.3);
    verts.push({ x: Math.cos(angle) * mag, y: Math.sin(angle) * mag });
  }
  return verts;
}

export function StarDriftGame({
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
  const statusRef = useRef<GameStatus>('TITLE_MENU');
  const activeRef = useRef(active);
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
    player: { x: WIDTH / 2, y: HEIGHT - 70, vx: 0, vy: 0, lives: 3, shield: 0, invuln: 0, fireCooldown: 0 },
    spreadTimer: 0,
    rapidTimer: 0,
    score: 0,
    wave: 1,
    waveKills: 0,
    waveTarget: 12,
    combo: 1,
    comboTimer: 0,
    spawnTimer: 0.6,
    asteroidTimer: 1.5,
    shake: 0,
    flash: 0,
    nextId: 1,
    elapsed: 0,
    stars: [] as Star[],
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    texts: [] as FloatingText[],
    keys: new Set<string>(),
    pointerActive: false,
    pointerX: WIDTH / 2,
    pointerY: HEIGHT - 70,
  });

  if (stateRef.current.stars.length === 0) {
    for (let i = 0; i < 90; i++) {
      stateRef.current.stars.push({
        x: Math.random() * WIDTH,
        y: Math.random() * HEIGHT,
        speed: 18 + Math.random() * 88,
        size: Math.random() < 0.25 ? 2.2 : 1.3,
        alpha: 0.2 + Math.random() * 0.65,
      });
    }
  }

  const pushHud = useCallback(() => {
    const s = stateRef.current;
    hudRef.current?.({
      score: s.score,
      primaryLabel: 'Wave',
      primaryValue: `${s.wave}`,
      secondaryLabel: 'Hull',
      secondaryValue: `${s.player.lives} / 3`,
      status: statusRef.current,
    });
  }, []);

  const spawnParticles = (x: number, y: number, color: string, count: number, speed = 160) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * speed;
      const maxLife = 0.25 + Math.random() * 0.38;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: maxLife,
        maxLife,
        size: 1.8 + Math.random() * 2.8,
        color,
      });
    }
  };

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    s.player = { x: WIDTH / 2, y: HEIGHT - 68, vx: 0, vy: 0, lives: 3, shield: 0, invuln: 1.2, fireCooldown: 0 };
    s.spreadTimer = 0;
    s.rapidTimer = 0;
    s.score = 0;
    s.wave = 1;
    s.waveKills = 0;
    s.waveTarget = 12;
    s.combo = 1;
    s.comboTimer = 0;
    s.spawnTimer = 0.4;
    s.asteroidTimer = 1.4;
    s.shake = 0;
    s.flash = 0;
    s.elapsed = 0;
    s.bullets = [];
    s.enemies = [];
    s.powerUps = [];
    s.particles = [];
    s.texts = [];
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

  const damagePlayer = useCallback(() => {
    const s = stateRef.current;
    if (s.player.invuln > 0) return;

    if (s.player.shield > 0) {
      s.player.shield = 0;
      s.player.invuln = 1.1;
      s.shake = 8;
      spawnParticles(s.player.x, s.player.y, '#38BDF8', 16, 170);
      arcadeSound.play('bounce', mutedRef.current, 0.7);
      return;
    }

    s.player.lives -= 1;
    s.player.invuln = 1.7;
    s.combo = 1;
    s.comboTimer = 0;
    s.shake = 14;
    s.flash = 0.25;
    spawnParticles(s.player.x, s.player.y, '#E85D04', 22, 200);
    pushHud();

    if (s.player.lives <= 0) {
      arcadeSound.play('gameOver', mutedRef.current);
      const detail = `Wave ${s.wave}`;
      setSummaryLine(detail);
      setScore(s.score);
      updateStatus('GAME_OVER');
      commitRef.current(s.score, detail);
      pushHud();
    } else {
      arcadeSound.play('hurt', mutedRef.current);
    }
  }, [pushHud, updateStatus]);

  const handleStart = useCallback(() => {
    resetGame();
  }, [resetGame]);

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

    const spawnEnemy = () => {
      const s = stateRef.current;
      const roll = Math.random();
      const waveFactor = 1 + (s.wave - 1) * 0.1;
      if (s.wave >= 2 && roll > 0.78) {
        const radius = 21;
        s.enemies.push({
          id: s.nextId++,
          kind: 'cruiser',
          x: 56 + Math.random() * (WIDTH - 112),
          y: -36,
          vx: (Math.random() < 0.5 ? -1 : 1) * 32,
          vy: 58 * waveFactor,
          radius,
          hp: 4 + Math.floor(s.wave / 2),
          maxHp: 4 + Math.floor(s.wave / 2),
          rot: 0,
          rotSpeed: 0,
          phase: Math.random() * Math.PI * 2,
          fireTimer: 1.1 + Math.random() * 1.1,
          points: 250,
        });
      } else if (roll > 0.48) {
        s.enemies.push({
          id: s.nextId++,
          kind: 'striker',
          x: 64 + Math.random() * (WIDTH - 128),
          y: -26,
          vx: 0,
          vy: 105 * waveFactor,
          radius: 15,
          hp: 2,
          maxHp: 2,
          rot: 0,
          rotSpeed: 0,
          phase: Math.random() * Math.PI * 2,
          fireTimer: 1.6 + Math.random(),
          points: 150,
        });
      } else {
        s.enemies.push({
          id: s.nextId++,
          kind: 'scout',
          x: 42 + Math.random() * (WIDTH - 84),
          y: -22,
          vx: (Math.random() - 0.5) * 36,
          vy: 132 * waveFactor,
          radius: 13,
          hp: 1,
          maxHp: 1,
          rot: 0,
          rotSpeed: 0,
          phase: Math.random() * Math.PI * 2,
          fireTimer: 99,
          points: 100,
        });
      }
    };

    const spawnAsteroid = () => {
      const s = stateRef.current;
      const radius = 18 + Math.random() * 14;
      s.enemies.push({
        id: s.nextId++,
        kind: 'asteroid',
        x: 44 + Math.random() * (WIDTH - 88),
        y: -radius - 10,
        vx: (Math.random() - 0.5) * 48,
        vy: 64 + Math.random() * 44,
        radius,
        hp: radius > 25 ? 3 : 2,
        maxHp: radius > 25 ? 3 : 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.2,
        phase: 0,
        fireTimer: 99,
        points: 80,
        verts: makeAsteroidVerts(radius),
      });
    };

    const tick = (dt: number) => {
      const s = stateRef.current;
      s.elapsed += dt;

      // Ambient starfield always moves for living arcade backdrop
      const starBoost = statusRef.current === 'PLAYING' ? 1.25 + s.wave * 0.08 : 0.45;
      for (const star of s.stars) {
        star.y += star.speed * starBoost * dt;
        if (star.y > HEIGHT + 4) {
          star.y = -4;
          star.x = Math.random() * WIDTH;
        }
      }

      if (statusRef.current !== 'PLAYING' || !activeRef.current) return;

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 36);
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 1.4);
      if (s.player.invuln > 0) s.player.invuln = Math.max(0, s.player.invuln - dt);
      if (s.spreadTimer > 0) s.spreadTimer = Math.max(0, s.spreadTimer - dt);
      if (s.rapidTimer > 0) s.rapidTimer = Math.max(0, s.rapidTimer - dt);
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) s.combo = 1;
      }

      // Movement
      const speed = 340;
      let moveX = 0;
      let moveY = 0;
      if (s.keys.has('ArrowLeft') || s.keys.has('KeyA')) moveX -= 1;
      if (s.keys.has('ArrowRight') || s.keys.has('KeyD')) moveX += 1;
      if (s.keys.has('ArrowUp') || s.keys.has('KeyW')) moveY -= 1;
      if (s.keys.has('ArrowDown') || s.keys.has('KeyS')) moveY += 1;

      if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        s.player.x += (moveX / len) * speed * dt;
        s.player.y += (moveY / len) * speed * dt;
        s.player.vx = (moveX / len) * speed;
      } else if (s.pointerActive) {
        const dx = s.pointerX - s.player.x;
        const dy = s.pointerY - 34 - s.player.y;
        s.player.x += dx * Math.min(1, dt * 14);
        s.player.y += dy * Math.min(1, dt * 14);
        s.player.vx = dx * 8;
      } else {
        s.player.vx *= 0.85;
      }

      s.player.x = Math.max(24, Math.min(WIDTH - 24, s.player.x));
      s.player.y = Math.max(58, Math.min(HEIGHT - 28, s.player.y));

      // Firing
      s.player.fireCooldown = Math.max(0, s.player.fireCooldown - dt);
      const wantsFire = s.keys.has('Space') || s.pointerActive || s.keys.has('KeyZ');
      if (wantsFire && s.player.fireCooldown <= 0) {
        const interval = s.rapidTimer > 0 ? 0.095 : 0.165;
        s.player.fireCooldown = interval;
        const px = s.player.x;
        const py = s.player.y - 16;
        if (s.spreadTimer > 0) {
          s.bullets.push({ x: px, y: py, vx: 0, vy: -590, damage: 1 });
          s.bullets.push({ x: px - 6, y: py + 2, vx: -135, vy: -565, damage: 1 });
          s.bullets.push({ x: px + 6, y: py + 2, vx: 135, vy: -565, damage: 1 });
        } else {
          s.bullets.push({ x: px - 7, y: py + 4, vx: 0, vy: -600, damage: 1 });
          s.bullets.push({ x: px + 7, y: py + 4, vx: 0, vy: -600, damage: 1 });
        }
        arcadeSound.play('shoot', mutedRef.current, s.rapidTimer > 0 ? 1.15 : 1);
      }

      // Spawners
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        spawnEnemy();
        s.spawnTimer = Math.max(0.38, 1.18 - s.wave * 0.09) + Math.random() * 0.35;
      }

      s.asteroidTimer -= dt;
      if (s.asteroidTimer <= 0) {
        spawnAsteroid();
        s.asteroidTimer = Math.max(1.1, 2.4 - s.wave * 0.1) + Math.random() * 0.8;
      }

      // Update bullets
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -20 || b.y > HEIGHT + 20 || b.x < -20 || b.x > WIDTH + 20) {
          s.bullets.splice(i, 1);
          continue;
        }
        if (b.fromEnemy) {
          if (Math.hypot(b.x - s.player.x, b.y - s.player.y) < 16) {
            s.bullets.splice(i, 1);
            damagePlayer();
          }
        }
      }

      // Update enemies
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        e.phase += dt * 3;
        e.rot += e.rotSpeed * dt;

        if (e.kind === 'striker') {
          e.x += Math.sin(e.phase) * 95 * dt;
        } else if (e.kind === 'cruiser') {
          if (e.x < 50 || e.x > WIDTH - 50) e.vx *= -1;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        // Enemy fire
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 24 && e.y < HEIGHT - 140) {
          const angle = Math.atan2(s.player.y - e.y, s.player.x - e.x);
          const spd = e.kind === 'cruiser' ? 240 : 210;
          s.bullets.push({
            x: e.x,
            y: e.y + e.radius * 0.6,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            damage: 1,
            fromEnemy: true,
          });
          e.fireTimer = e.kind === 'cruiser' ? 1.55 : 2.1;
        }

        // Player collision
        if (Math.hypot(e.x - s.player.x, e.y - s.player.y) < e.radius + 14) {
          spawnParticles(e.x, e.y, e.kind === 'asteroid' ? '#C08457' : '#F59E0B', 14, 150);
          s.enemies.splice(i, 1);
          damagePlayer();
          continue;
        }

        // Bullet collision
        let destroyed = false;
        for (let j = s.bullets.length - 1; j >= 0; j--) {
          const b = s.bullets[j];
          if (b.fromEnemy) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + 5) {
            s.bullets.splice(j, 1);
            e.hp -= b.damage;
            spawnParticles(b.x, b.y, '#F5F2EB', 4, 85);
            if (e.hp <= 0) {
              destroyed = true;
              const gained = e.points * s.combo;
              s.score += gained;
              s.combo = Math.min(8, s.combo + 1);
              s.comboTimer = 2.6;
              s.waveKills += 1;
              s.shake = Math.max(s.shake, e.kind === 'cruiser' ? 7 : 3.5);
              spawnParticles(
                e.x,
                e.y,
                e.kind === 'asteroid' ? '#C58B4B' : e.kind === 'cruiser' ? '#38BDF8' : '#E85D04',
                e.kind === 'cruiser' ? 20 : 12,
                165,
              );
              s.texts.push({
                x: e.x,
                y: e.y,
                text: s.combo > 2 ? `+${gained} x${s.combo}` : `+${gained}`,
                life: 0.72,
                color: s.combo > 2 ? '#F59E0B' : '#F5F2EB',
              });
              arcadeSound.play('explode', mutedRef.current);

              if (Math.random() < (e.kind === 'cruiser' ? 0.55 : 0.12)) {
                const kinds: PowerKind[] = ['spread', 'rapid', 'shield'];
                s.powerUps.push({
                  x: e.x,
                  y: e.y,
                  vy: 90,
                  kind: kinds[Math.floor(Math.random() * kinds.length)],
                  life: 8,
                });
              }

              if (s.waveKills >= s.waveTarget) {
                s.wave += 1;
                s.waveKills = 0;
                s.waveTarget = 12 + s.wave * 4;
                s.score += 500 * (s.wave - 1);
                s.texts.push({
                  x: WIDTH / 2,
                  y: HEIGHT * 0.34,
                  text: `WAVE ${s.wave}`,
                  life: 1.25,
                  color: '#F59E0B',
                });
                arcadeSound.play('levelUp', mutedRef.current);
              }
              setScore(s.score);
              pushHud();
              break;
            } else {
              arcadeSound.play('hit', mutedRef.current);
            }
          }
        }

        if (destroyed || e.y > HEIGHT + 48) {
          s.enemies.splice(i, 1);
        }
      }

      // Powerups
      for (let i = s.powerUps.length - 1; i >= 0; i--) {
        const p = s.powerUps[i];
        p.y += p.vy * dt;
        p.life -= dt;
        if (Math.hypot(p.x - s.player.x, p.y - s.player.y) < 26) {
          if (p.kind === 'spread') s.spreadTimer = 9;
          if (p.kind === 'rapid') s.rapidTimer = 9;
          if (p.kind === 'shield') s.player.shield = 1;
          s.score += 120;
          s.texts.push({
            x: p.x,
            y: p.y - 10,
            text: p.kind === 'spread' ? 'SPREAD' : p.kind === 'rapid' ? 'RAPID' : 'SHIELD',
            life: 0.9,
            color: '#10B981',
          });
          arcadeSound.play('powerup', mutedRef.current);
          setScore(s.score);
          pushHud();
          s.powerUps.splice(i, 1);
          continue;
        }
        if (p.y > HEIGHT + 24 || p.life <= 0) {
          s.powerUps.splice(i, 1);
        }
      }

      // Particles & floating texts
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.97;
        pt.vy *= 0.97;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.texts.length - 1; i >= 0; i--) {
        const tx = s.texts[i];
        tx.y -= 36 * dt;
        tx.life -= dt;
        if (tx.life <= 0) s.texts.splice(i, 1);
      }
    };

    const draw = () => {
      const s = stateRef.current;
      ctx.save();

      if (s.shake > 0.2) {
        const ox = (Math.random() - 0.5) * s.shake;
        const oy = (Math.random() - 0.5) * s.shake;
        ctx.translate(ox, oy);
      }

      // Deep slate-indigo space backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      grad.addColorStop(0, '#0E1420');
      grad.addColorStop(1, '#18202D');
      ctx.fillStyle = grad;
      ctx.fillRect(-16, -16, WIDTH + 32, HEIGHT + 32);

      // Subtle starfield
      for (const star of s.stars) {
        ctx.fillStyle = `rgba(245, 242, 235, ${star.alpha})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }

      // Subtle coordinate grid lines for vintage cabinet depth
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let x = 80; x < WIDTH; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
      }

      // Powerups
      for (const p of s.powerUps) {
        const color = p.kind === 'shield' ? '#38BDF8' : p.kind === 'rapid' ? '#F59E0B' : '#10B981';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111318';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#111318';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.kind === 'spread' ? 'W' : p.kind === 'rapid' ? 'R' : 'S', 0, 0.5);
        ctx.restore();
      }

      // Bullets
      for (const b of s.bullets) {
        if (b.fromEnemy) {
          ctx.fillStyle = '#F87171';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF2F2';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = s.spreadTimer > 0 ? '#10B981' : '#F59E0B';
          ctx.fillRect(b.x - 2, b.y - 9, 4, 15);
          ctx.fillStyle = '#FFF8E7';
          ctx.fillRect(b.x - 1, b.y - 9, 2, 9);
        }
      }

      // Enemies
      for (const e of s.enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.kind === 'asteroid' && e.verts) {
          ctx.rotate(e.rot);
          ctx.beginPath();
          e.verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
          ctx.closePath();
          ctx.fillStyle = '#735334';
          ctx.fill();
          ctx.strokeStyle = '#C9965E';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (e.kind === 'scout') {
          ctx.fillStyle = '#E85D04';
          ctx.beginPath();
          ctx.moveTo(0, 14);
          ctx.lineTo(-13, -10);
          ctx.lineTo(0, -4);
          ctx.lineTo(13, -10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#F5F2EB';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (e.kind === 'striker') {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(0, 16);
          ctx.lineTo(-16, 0);
          ctx.lineTo(-9, -13);
          ctx.lineTo(9, -13);
          ctx.lineTo(16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#111318';
          ctx.fillRect(-5, -4, 10, 6);
        } else if (e.kind === 'cruiser') {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 22);
          ctx.lineTo(-22, 6);
          ctx.lineTo(-18, -16);
          ctx.lineTo(18, -16);
          ctx.lineTo(22, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // HP bar above cruiser
          const w = 36;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(-w / 2, -26, w, 4);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(-w / 2, -26, w * (e.hp / e.maxHp), 4);
        }
        ctx.restore();
      }

      // Player ship
      const showPlayer =
        statusRef.current === 'PLAYING' &&
        (s.player.invuln <= 0 || Math.floor(s.elapsed * 16) % 2 === 0);
      if (showPlayer) {
        ctx.save();
        ctx.translate(s.player.x, s.player.y);
        const tilt = Math.max(-0.22, Math.min(0.22, s.player.vx / 1300));
        ctx.rotate(tilt);

        // Engine thruster
        const flicker = 8 + Math.sin(s.elapsed * 45) * 4;
        ctx.fillStyle = '#E85D04';
        ctx.beginPath();
        ctx.moveTo(-6, 12);
        ctx.lineTo(0, 14 + flicker);
        ctx.lineTo(6, 12);
        ctx.closePath();
        ctx.fill();

        // Main hull
        ctx.fillStyle = '#F5F2EB';
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(-17, 13);
        ctx.lineTo(-6, 9);
        ctx.lineTo(0, 14);
        ctx.lineTo(6, 9);
        ctx.lineTo(17, 13);
        ctx.closePath();
        ctx.fill();

        // Burnt-orange wing stripe
        ctx.fillStyle = '#E85D04';
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(-6, 7);
        ctx.lineTo(6, 7);
        ctx.closePath();
        ctx.fill();

        // Shield bubble
        if (s.player.shield > 0) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (const pt of s.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // Floating score popups
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (const tx of s.texts) {
        ctx.globalAlpha = Math.min(1, tx.life * 1.6);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, tx.x, tx.y);
      }
      ctx.globalAlpha = 1;

      // Active buff indicators inside bottom corner (non-clutter)
      if (statusRef.current === 'PLAYING') {
        const buffs: string[] = [];
        if (s.spreadTimer > 0) buffs.push(`Spread ${Math.ceil(s.spreadTimer)}s`);
        if (s.rapidTimer > 0) buffs.push(`Rapid ${Math.ceil(s.rapidTimer)}s`);
        if (s.player.shield > 0) buffs.push('Shield Active');
        if (buffs.length > 0) {
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#A8B0BC';
          ctx.textAlign = 'left';
          ctx.fillText(buffs.join(' · '), 14, HEIGHT - 14);
        }
        if (s.combo > 1) {
          ctx.font = '600 12px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#F59E0B';
          ctx.textAlign = 'right';
          ctx.fillText(`Combo x${s.combo}`, WIDTH - 14, HEIGHT - 14);
        }
      }

      if (s.flash > 0) {
        ctx.fillStyle = `rgba(232, 93, 4, ${s.flash})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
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
  }, [damagePlayer, pushHud]);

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

  const toLogical = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: WIDTH / 2, y: HEIGHT - 70 };
    return {
      x: ((clientX - rect.left) / rect.width) * WIDTH,
      y: ((clientY - rect.top) / rect.height) * HEIGHT,
    };
  };

  return (
    <div className="relative w-full aspect-[640/520] bg-[#0E1420] rounded-lg overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        onPointerDown={(e) => {
          if (statusRef.current !== 'PLAYING') return;
          const pt = toLogical(e.clientX, e.clientY);
          stateRef.current.pointerActive = true;
          stateRef.current.pointerX = pt.x;
          stateRef.current.pointerY = pt.y;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!stateRef.current.pointerActive) return;
          const pt = toLogical(e.clientX, e.clientY);
          stateRef.current.pointerX = pt.x;
          stateRef.current.pointerY = pt.y;
        }}
        onPointerUp={() => {
          stateRef.current.pointerActive = false;
        }}
        onPointerCancel={() => {
          stateRef.current.pointerActive = false;
        }}
      />
      <CanvasOverlay
        status={status}
        title="Star Drift"
        accentHex="#E85D04"
        score={score}
        highScore={highScore}
        summaryLine={summaryLine}
        description="Steer with WASD, arrows, or touch drag. Hold Space to fire and clear incoming waves."
        onStart={handleStart}
        onResume={togglePause}
      />
    </div>
  );
}

import type { GameMeta } from '../types/arcade';

export const HERO_ARTWORK = '/src/assets/images/arcade_hero_hall_1797746552754.jpg';

export const ARCADE_GAMES: GameMeta[] = [
  {
    id: 'star-drift',
    cabinetNumber: '01',
    title: 'Star Drift',
    category: 'Shooter',
    accentHex: '#E85D04',
    summary:
      'Weave between tumbling bronze asteroids and intercept incoming scout wings with rapid blasters, spread shots, and energy shields.',
    controls: 'Arrow keys or WASD to steer, Space to fire, or drag directly on screen.',
    objective: 'Clear enemy waves and chain hits to build your score multiplier.',
    artwork: '/src/assets/images/cabinet_star_drift_1797746552584.jpg',
    aspectClass: 'aspect-[3/4]',
    difficultyNote: 'Escalating waves',
    keyHints: [
      { key: 'WASD / Arrows', label: 'Move ship' },
      { key: 'Space / Drag', label: 'Fire blaster' },
      { key: 'P', label: 'Pause' },
      { key: 'R', label: 'Restart' },
    ],
  },
  {
    id: 'brick-breaker',
    cabinetNumber: '02',
    title: 'Brick Breaker',
    category: 'Paddle',
    accentHex: '#F59E0B',
    summary:
      'Angle every bounce off your brass deflector paddle to crack armored tiles, trigger blast bricks, and catch falling multi-ball capsules.',
    controls: 'Mouse or touch to glide the paddle, or use Left and Right arrows.',
    objective: 'Clear each handcrafted wall layout before running out of balls.',
    artwork: '/src/assets/images/cabinet_brick_breaker_1797746567442.jpg',
    aspectClass: 'aspect-[4/3]',
    difficultyNote: '5 handcrafted stages',
    keyHints: [
      { key: 'Mouse / Touch', label: 'Glide paddle' },
      { key: 'A / D or Arrows', label: 'Step paddle' },
      { key: 'Space / Click', label: 'Launch ball' },
      { key: 'P', label: 'Pause' },
    ],
  },
  {
    id: 'serpent-run',
    cabinetNumber: '03',
    title: 'Serpent Run',
    category: 'Classic',
    accentHex: '#10B981',
    summary:
      'Guide an articulated emerald serpent through tight grid turns, snatch ruby fruit, and chase timed golden apples for streak bonuses.',
    controls: 'Arrow keys, WASD, or swipe in any direction. Choose Walls or Wrap mode.',
    objective: 'Grow as long as possible without crossing your own tail.',
    artwork: '/src/assets/images/cabinet_serpent_run_1797746552741.jpg',
    aspectClass: 'aspect-[1/1]',
    difficultyNote: 'Walls or Wrap mode',
    keyHints: [
      { key: 'WASD / Arrows', label: 'Turn' },
      { key: 'Swipe', label: 'Touch turn' },
      { key: 'P', label: 'Pause' },
      { key: 'R', label: 'Restart' },
    ],
  },
  {
    id: 'sky-hopper',
    cabinetNumber: '04',
    title: 'Sky Hopper',
    category: 'Climber',
    accentHex: '#38BDF8',
    summary:
      'Ascend endlessly across shifting ledges, crumbling stone slabs, and brass spring pads while collecting altitude tokens past your best line.',
    controls: 'Left and Right arrows, A/D, or drag horizontally to steer mid-air.',
    objective: 'Climb higher than your personal altitude record without falling.',
    artwork: '/src/assets/images/cabinet_sky_hopper_1797746551960.jpg',
    aspectClass: 'aspect-[3/4]',
    difficultyNote: 'Endless ascent',
    keyHints: [
      { key: 'A / D or Arrows', label: 'Steer air' },
      { key: 'Drag / Tap sides', label: 'Touch steer' },
      { key: 'P', label: 'Pause' },
      { key: 'R', label: 'Restart' },
    ],
  },
];

export const GAME_MAP: Record<string, GameMeta> = Object.fromEntries(
  ARCADE_GAMES.map((game) => [game.id, game]),
);

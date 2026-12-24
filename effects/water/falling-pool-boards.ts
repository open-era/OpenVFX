import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { splash as splashCrown } from '../../shapes/matter.ts';
import { poolFloorTiles, poolSplashWet } from '../../shapes/falling-pool-boards.ts';

type Param =
  | 'boards'
  | 'drop'
  | 'boardSize'
  | 'spread'
  | 'wetReach'
  | 'tiles'
  | 'droplets'
  | 'interval'
  | 'splash'
  | 'tumble';

/** Total play length in seconds. */
const DURATION = 3.0;
/** Half-size of the tiled pool floor in effect units. */
const POOL = 2.15;
/** Downward acceleration of the falling boards in units per second squared (scaled by the game's gravity). */
const FALL = 13;
/** Seconds a board takes to sink out of sight after it hits the water. */
const SINK = 0.16;

/** A pool deck plank: chamfered rectangular outline with a bevelled edge, cut from one flat outline. */
const PLANK_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.91, -0.34], [0.91, -0.34], [1, -0.25], [1, 0.25],
  [0.91, 0.34], [-0.91, 0.34], [-1, 0.25], [-1, -0.25],
];
const PLANK = { kind: 'extrude' as const, outline: PLANK_OUTLINE, depth: 0.16, bevel: 0.032 };

/** Shared builder for the full play and the calm reduced-motion version. */
function assemble(fx: Fx<Param>, calm: boolean): void {
  const { boards, drop, boardSize, spread, wetReach, tiles, droplets, interval, splash, tumble } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(4, Math.round(boards)));
  // A board's fall obeys the game's gravity option; when it is turned off the boards hang and the splash follows.
  const pull = FALL * fx.look.gravity;
  const falling = pull > 0.6;
  const flight = falling ? Math.sqrt((2 * drop) / pull) : 0.36;
  const start = 0.02;
  const firstHit = start + flight;
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, Math.PI * 2);
  const dropStep = interval * (calm ? 0.88 : 1);
  const splashForce = splash * (calm ? 0.74 : 1);
  const splashScale = splashForce * k;
  const tumbleScale = tumble * (calm ? 0.46 : 1);

  // Boards land along the centre line of the pool, spread across its width; the same seeded spots drive every
  // splash, wet patch and ripple on the tiles. Ground coordinates are (right, away) with away = 0 here, which also
  // keeps the flat 2D projection of the tumbling ground meshes and upright splashes lined up with the tiles.
  const spots: number[] = [];
  for (let i = 0; i < n; i++) {
    const lane = n > 1 ? (2 * i) / (n - 1) - 1 : 0;
    const jitter = fx.rand.range(-0.12, 0.12) * spread;
    spots.push(Math.max(-POOL * 0.7, Math.min(POOL * 0.7, lane * spread + jitter)));
  }

  // ---- 1. The pool floor: a square mosaic of glazed tiles lying on the ground (the object the action happens to).
  const floorCurve = keys([0, 0.86], [0.045, 1], [0.92, 1], [0.975, 0], [1, 0]);
  fx.shape(poolFloorTiles, {
    name: 'tiles', space: 'ground', at: 0, dur: fx.duration,
    size: (u: number) => POOL * floorCurve(u),
    glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { tiles, seed },
  });

  // ---- 2. Wet splash film on the tiles: one shader layer draws the wet mosaic, expanding ripple rings, a bright
  // wet front and moving glints from all four impact slots at once, then dries back to dry tiles before the end.
  const slot = (i: number): number => (i < n ? Math.max(-0.92, Math.min(0.92, spots[i]! / POOL)) : 9);
  fx.shape(poolSplashWet, {
    name: 'wetTiles', space: 'ground', at: 0, dur: fx.duration,
    size: (u: number) => POOL * floorCurve(u),
    glow: 0.22,
    color: 'core', color2: 'secondary', color3: 'accent',
    p: {
      tiles, seed, first: firstHit, gap: dropStep, spread: wetReach / POOL, soak: 0.32 + 0.08 * splash,
      x1: slot(0), x2: slot(1), x3: slot(2), x4: slot(3),
    },
  });

  // ---- 3, 4, 5. Each board falls in space under gravity, splashes a crown of water and flings droplets.
  const perBoard = Math.max(6, Math.round(droplets * fx.intensity));
  const crownDur = 0.48 * (0.9 + 0.1 * splash) * (calm ? 1.06 : 1);
  const pop = (u: number): number => (u <= 0.07 ? 0.94 + 0.06 * (u / 0.07) : u <= 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.16));
  for (let i = 0; i < n; i++) {
    const x = spots[i]!;
    const release = start + i * dropStep;
    const hit = release + flight;
    const yaw = (i - (n - 1) / 2) * 0.22 + fx.rand.range(-0.12, 0.12);

    // The solid plank: a chamfered extruded board that spins end over end and vanishes into the water on impact.
    const dur = flight + SINK;
    const sinkAt = flight / dur;
    const size = boardSize * k;
    const spin = (i % 2 === 0 ? 1 : -1) * (2.1 + fx.rand.range(-0.5, 0.5)) * tumbleScale;
    const tilt = fx.rand.range(0.28, 0.95);
    const turn = fx.rand.range(-0.9, 0.9) + phase * 0.12;
    fx.mesh({
      name: 'boards', geometry: PLANK, at: release, dur,
      pos: [x, 0, drop], count: 1, variation: 0, size: keys([0, size], [sinkAt, size], [1, 0]),
      rot: turn, tilt, spin, speed: 0, lift: 0, gravity: FALL, drag: 0,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.08,
      fallback: 'none',
    });

    // Upright splash crown rising from the impact point, drawn in space with a slight yaw per board.
    const hh = 1.0 * splashScale;
    const hw = hh * 1.34;
    fx.shape(splashCrown, {
      name: 'splash', at: hit - 0.012, dur: crownDur,
      pos: [x, 0.72 * hh, 0],
      facing: [Math.sin(yaw), 0, Math.cos(yaw)],
      size: [(u: number) => hw * pop(u), (u: number) => hh * pop(u)],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.4,
      p: { age: (u: number) => Math.min(1, Math.max(0, u)), lift: 1, spread: 1 },
    });

    // Spray: a dense field of droplets shot up in a 3D cone from the impact, curving back down under gravity.
    fx.field({
      name: 'droplets', sprite: 'drop', at: hit, emit: 0.06 + 0.04 * splash,
      count: perBoard, life: [0.34, 0.70],
      from3d: { shape: 'cone', at: [x, 0.06, 0], r: 0.15 * splashScale + 0.02, h: 0.13 * splashScale + 0.02 },
      speed: [1.6 * splashScale, 3.8 * splashScale], gravity: 12, drag: 0.85,
      size: [0.06 * k, 0.12 * k], aspect: [1.05, 1.85], rot: 'velocity',
      sizeOver: keys([0, 0.35], [0.07, 1], [0.72, 0.88], [1, 0.05]),
      alphaOver: keys([0, 0], [0.05, 1], [0.62, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.55,
    });

    fx.sound('splash', { at: hit, volume: 0.4, pitch: 0.86 + (n > 1 ? i / (n - 1) : 0.5) * 0.26 });
  }
  fx.feel({ at: firstHit, shake: Math.min(0.3, 0.09 + 0.07 * splash) });
}

export default defineEffect({
  id: 'water.falling-pool-boards',
  title: 'Pool boards splashing tiles',
  category: 'water',
  use: 'Place at the centre of a tiled swimming pool when loose pool boards drop from above into the water and splash across the tiles.',
  find: {
    en: ['falling pool boards splash tiles', 'boards falling into a pool', 'planks drop into pool water', 'pool deck boards splash pool tiles', 'diving board splashes tiled pool'],
    zh: ['木板落入泳池溅起水花', '泳池木板砸水', '跳板掉进瓷砖泳池', '木板落水打湿瓷砖'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION,
  center: [0, 0.55], extent: 2.8, extentMax: 3.0,
  kind: 'debris', objects: ['tiles'],
  params: {
    boards: { default: 3, min: 2, max: 4, about: 'How many boards fall into the pool.' },
    drop: { default: 2.1, min: 1.4, max: 2.6, about: 'Height above the pool floor where the boards start to fall.' },
    boardSize: { default: 0.55, min: 0.42, max: 0.7, about: 'Half-length of each falling board.' },
    spread: { default: 0.72, min: 0.5, max: 0.88, about: 'How far apart across the pool width the boards land.' },
    wetReach: { default: 0.62, min: 0.45, max: 0.85, about: 'Radius the wet splash spreads over the tiles from each impact.' },
    tiles: { default: 8, min: 5, max: 12, about: 'Number of tiles across the pool floor.' },
    droplets: { default: 70, min: 24, max: 110, about: 'Spray droplets thrown up by each board splash.' },
    interval: { default: 0.2, min: 0.06, max: 0.32, about: 'Seconds between one board dropping and the next.' },
    splash: { default: 1, min: 0.65, max: 1.35, about: 'Size and force of each splash crown and its spray.' },
    tumble: { default: 1, min: 0.3, max: 1.9, about: 'How fast the boards tumble while falling.' },
  },
  variants: {
    timber: {
      about: 'Big warm deck boards plunge slowly one by one into a calm pale-blue pool with a wide wet spread.',
      colors: ['#e3a65a', '#7a4420', '#59c6e8', '#f4fcff'],
      params: { boardSize: 0.68, spread: 0.78, tiles: 6, tumble: 0.55, splash: 0.9, interval: 0.28, wetReach: 0.85, drop: 2.35, droplets: 60 },
      speed: 0.82,
    },
    cascade: {
      about: 'A fast chain of four narrow cold-blue boards pelts the pool, throwing tall spray across fine tiles.',
      colors: ['#5fd3ff', '#0b2f6b', '#b9f4ff', '#ffffff'],
      params: { boards: 4, interval: 0.07, boardSize: 0.5, tumble: 1.7, splash: 1.28, droplets: 108, drop: 2.45, spread: 0.86, wetReach: 0.85, tiles: 10 },
      speed: 1.28,
    },
    quietPool: {
      about: 'Two broad boards flop quietly into still green-tinted water, leaving gentle rings on large pale tiles.',
      colors: ['#b8d8c8', '#345a5c', '#f1e2a6', '#fffbe8'],
      params: { boards: 2, boardSize: 0.68, drop: 1.55, spread: 0.6, splash: 0.68, droplets: 30, interval: 0.32, tumble: 0.85, tiles: 5, wetReach: 0.56 },
      speed: 0.88,
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});

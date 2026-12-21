import { defineEffect, keys, type Fx, type Role } from '../../core/index.ts';
import { candyScatter } from '../../shapes/candy-drizzle.ts';

type Params = 'count' | 'size' | 'area' | 'depth' | 'fall' | 'curl' | 'sugar' | 'settle';

// Three seconds is a whole number of drawings at 15 fps (45) and 12 fps (36), so loops never stutter.
const PERIOD = 3;
// Seconds the drizzle thins out after stop().
const RELEASE = 0.9;
// Candy pieces live 1.5 s: two streams of falls per period, so the loop closes exactly.
const LIFE = 1.5;
// Fine sugar dust drifts down slowly over one whole period, so it repeats with the loop.
const DUST_LIFE = 3;
// Air drag on the falling pieces: gravity is `fall * DRAG`, so terminal speed is exactly `fall`.
const DRAG = 3.5;
// With this drag a piece born near its terminal speed falls 1.33 x fall in LIFE seconds: the floor sits there.
const SPAN_PER_FALL = 1.33;
// The drizzle falls here by default (used for the effect's declared centre).
const DEFAULT_FALL = 3.8;
// Default half-depth of the drizzle, the reference the `depth` parameter scales.
const DEFAULT_DEPTH = 1.6;
// Distance from the floor to the centre of the declared framing square at default parameters.
const CENTER_Y = (DEFAULT_FALL * SPAN_PER_FALL) / 2;
// How the falling candy pieces are split over the three colour roles; they share one look.
const SPRINKLE_SHARE: readonly (readonly [Role, number])[] = [
  ['primary', 0.28],
  ['accent', 0.28],
  ['secondary', 0.18],
];

/**
 * Shared builder for the full and reduced-motion versions. The effect is designed in space: the drizzle is a
 * three-dimensional curtain of falling pieces (width `area`, height from the floor at the play's origin up to the
 * release height, depth `depth` front to back). Pieces fall under real gravity, are drawn inward toward the landing
 * spot with `pull`, and in the 3D floor view a tilted launch, z drag and a z curl proportional to `depth` fan each
 * fall out in depth as it descends (the flat projection keeps the same fall in the effect plane). The landed
 * scatter is a shape lying flat on the floor.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, area, depth, fall, curl, sugar, settle } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const total = count * fx.intensity;
  // The floor sits at local y = 0; pieces are released at y = span and reach the floor at the end of their life.
  const span = fall * SPAN_PER_FALL;
  const pieceSize = size * (calm ? 1.12 : 1) * (flat ? 1 : 1.25);
  // A hint of the birth spread in height stands in for the depth's perspective in the flat projection.
  const birthH = 0.3 + depth * 0.16;
  // Inward curl: pieces are drawn toward the landing spot (the floor at the origin) as they near the floor.
  const curlNow = curl * (calm ? 0.5 : 1);
  const curlOver = (u: number): number => curlNow * 0.3 * u * u;
  const swirl = calm ? 0.35 : 1;
  const depthScale = depth / DEFAULT_DEPTH;
  // The curl in the effect plane, plus a z curl in the 3D floor view that grows with the depth parameter.
  const flow = { strength: (0.22 + 0.55 * curl) * swirl, scale: 1.1, scroll: 0.7, z: (0.4 + 1.6 * curl) * swirl * depthScale };
  const launchTilt = 0.16 * Math.min(1.6, Math.max(0.4, depthScale));
  const spinNow = calm ? 0.25 : 1;
  // Flat themes shrink marks shut; soft themes fade them out.
  const closeShrink = keys([0, 0.34], [1, 0], [1, 0]);
  const pieceAlpha = keys([0, 0], [0.06, 1], [0.92, 1], [1, 0]);

  // ---- 1. Candy sprinkle rods tumbling down: three colour roles, one shared fall and look
  const sprinkle = (color: Role, share: number): void => {
    fx.field({
      name: 'sprinkles',
      sprite: 'shard',
      rate: total * share,
      life: LIFE,
      from: { shape: 'box', w: 2 * area, h: birthH, at: [0, span] },
      dir: -Math.PI / 2,
      spread: 0.3,
      tilt: launchTilt,
      speed: [0.15 * fall, 0.4 * fall],
      gravity: fall * DRAG,
      drag: DRAG,
      dragZ: DRAG,
      flow,
      pull: { to: [0, 0], over: curlOver },
      size: [0.36 * pieceSize, 0.48 * pieceSize],
      aspect: [2, 3],
      rot: [-Math.PI, Math.PI],
      spin: [-7 * spinNow, 7 * spinNow],
      color,
      alphaOver: pieceAlpha,
      glow: 0.45,
      close: { size: closeShrink },
    });
  };
  for (const [role, share] of SPRINKLE_SHARE) sprinkle(role, share);

  // ---- 2. Round candy beads: the same fall, rounder and in the second colour
  fx.field({
    name: 'beads',
    sprite: 'mote',
    rate: total * 0.14,
    life: LIFE,
    from: { shape: 'box', w: 2 * area, h: birthH, at: [0, span] },
    dir: -Math.PI / 2,
    spread: 0.32,
    tilt: launchTilt,
    speed: [0.15 * fall, 0.42 * fall],
    gravity: fall * DRAG,
    drag: DRAG,
    dragZ: DRAG,
    flow,
    pull: { to: [0, 0], over: curlOver },
    size: [0.42 * pieceSize, 0.62 * pieceSize],
    aspect: [1, 1.15],
    rot: [-Math.PI, Math.PI],
    spin: [-3 * spinNow, 3 * spinNow],
    color: 'secondary',
    alphaOver: pieceAlpha,
    glow: 0.7,
    close: { size: closeShrink },
  });

  // ---- 3. Fine sugar dust drifting down slowly with the pieces; smaller, lighter, longer-lived
  const dustDrag = 1.3;
  // Terminal speed that covers the same floor-to-release height over DUST_LIFE.
  const dustTerminal = 0.54 * fall;
  fx.field({
    name: 'sugarDust',
    sprite: 'mote',
    rate: total * 0.45 * sugar,
    life: DUST_LIFE,
    from: { shape: 'box', w: 2 * area, h: birthH, at: [0, span] },
    dir: -Math.PI / 2,
    spread: 0.5,
    tilt: launchTilt * 1.3,
    speed: [0.03 * fall, 0.14 * fall],
    gravity: dustTerminal * dustDrag,
    drag: dustDrag,
    dragZ: dustDrag,
    flow: { ...flow, strength: flow.strength * 1.25, z: flow.z * 1.3 },
    pull: { to: [0, 0], over: curlOver },
    size: [0.18 * pieceSize, 0.36 * pieceSize],
    aspect: [1, 1],
    rot: [-Math.PI, Math.PI],
    spin: [-1.5 * spinNow, 1.5 * spinNow],
    color: ['core', 'accent'],
    alphaOver: keys([0, 0], [0.05, 1], [0.9, 1], [1, 0]),
    glow: 0.7,
    close: { size: closeShrink },
  });

  // ---- 4. Landed candy scatter on the floor around the landing spot (flat on the ground in space)
  const groundHalfW = area * 0.92 * settle;
  const groundHalfD = depth * 0.95 * settle;
  const qUnit = Math.max(0.16, groundHalfD);
  const pieceQ = (pieceSize * 1.25) / qUnit;
  fx.shape(candyScatter, {
    name: 'groundCandy',
    space: 'ground',
    pos: [0, 0],
    size: [groundHalfW, groundHalfD],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { seed: fx.rand.next(), pieces: 0.85, size: pieceQ, cell: pieceQ * 3.8 },
    glow: 0.12,
    close: { size: closeShrink },
  });

  fx.sound('rain', { loop: true, volume: 0.32, pitch: 1.45 });
}

export default defineEffect({
  id: 'ambient.candy-drizzle',
  title: 'Tiny candy drizzle',
  category: 'ambient',
  use: 'Play over a sweet shop, party stall or birthday spot where tiny candy pieces should drizzle from above and settle on the floor, and stop it to clear the air.',
  find: {
    en: ['tiny candy drizzle falling', 'candy rain', 'falling sprinkles', 'sugar drizzle', 'candy sprinkle shower', 'sweet confetti rain'],
    zh: ['糖果细雨飘落', '糖果雨', '糖针飘落', '撒糖粒子', '糖果碎屑落下'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 4.4,
  extentMax: 5.7,
  center: [0, CENTER_Y],
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 240, min: 90, max: 420, about: 'Candy pieces born each second across the drizzle zone.' },
    size: { default: 0.12, min: 0.07, max: 0.17, about: 'Half-length of a falling candy piece in units.' },
    area: { default: 3, min: 2.2, max: 3.6, about: 'Half-width of the drizzle zone in units.' },
    depth: { default: DEFAULT_DEPTH, min: 0.5, max: 2.6, about: 'Half-depth of the drizzle zone front to back in the scene, which also sets how far the landed scatter reaches toward the viewer.' },
    fall: { default: DEFAULT_FALL, min: 2.4, max: 5, about: 'Terminal fall speed of the candy pieces in units per second.' },
    curl: { default: 0.55, min: 0, max: 1, about: 'How strongly the drizzle curls inward toward the landing spot; 0 falls straight down.' },
    sugar: { default: 0.55, min: 0.1, max: 1.2, about: 'Thickness of the fine sugar dust drifting down with the pieces.' },
    settle: { default: 1, min: 0.45, max: 1.5, about: 'Reach of the landed candy scatter on the floor relative to the drizzle footprint.' },
  },
  variants: {
    party: {
      about: 'A bright party drizzle of big multicoloured sprinkles that curls in tightly.',
      colors: ['#ff5d8f', '#38d6ff', '#ffe14d'],
      params: { count: 320, size: 0.12, curl: 0.85, fall: 4.4, sugar: 0.45 },
    },
    powder: {
      about: 'A soft, slow snowfall of fine powdered sugar with plenty of tiny candy pieces.',
      colors: ['#ffb3d1', '#c9a2ff', '#ffe38f'],
      params: { count: 200, size: 0.11, fall: 2.6, sugar: 1.2, curl: 0.25, settle: 0.9 },
    },
    swirl: {
      about: 'A wide, heavy candy storm that sweeps and curls hard onto a tight landing spot.',
      colors: ['#ffb347', '#ff6f61', '#ffe8a3'],
      params: { count: 260, area: 3.6, depth: 2.6, curl: 1, fall: 3.4, settle: 1.35, size: 0.11 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

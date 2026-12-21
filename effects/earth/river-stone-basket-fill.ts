import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stoneMound, wovenBasket, wovenRim } from '../../shapes/river-stone-basket.ts';

type Param =
  | 'count'
  | 'stoneSize'
  | 'dropSpread'
  | 'riseHeight'
  | 'fillTime'
  | 'bulge'
  | 'pile'
  | 'weave'
  | 'wobble'
  | 'droplets'
  | 'sheen';

const DURATION = 3.1;
// Shape quad half-size at intensity 1, in units.
const BASE = 1.1;
// Rim centre height and sag in the shape quad's uv space (the ground line is at uv y = -0.62).
const RIM_C = 0.40;
const GROUND = -0.62;
const GRAVITY = 12;
const TAIL_START = 0.88;
const TAIL_END = 0.99;

function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const markK = soft ? 1.45 : 1;
  const beadK = soft ? 1.3 : 1;
  const S = BASE * k;
  const cy = -GROUND * S;
  const rimYw = cy + RIM_C * S;
  const tOf = (u: number): number => u * DURATION;

  // Closing tail: the whole basket, heap and pile shrink cleanly away before the effect ends in every theme.
  const tail = (u: number): number => 1 - ease.smooth(clamp01((u - TAIL_START) / (TAIL_END - TAIL_START)));

  // How full the basket becomes over time: the heap grows once the first stones land, the belly lags a little.
  const fillP = (u: number): number => ease.smooth(clamp01((tOf(u) - 0.40) / (p.fillTime + 0.32)));
  const bulgeP = (u: number): number => p.bulge * ease.outCubic(clamp01((tOf(u) - 0.46) / (p.fillTime + 0.35)));

  // Fall time from the spawn height down to the top of the growing heap, so stones vanish at the pile surface.
  const pileTop = (0.13 + 0.42 * p.pile) * S * 0.92;
  const dropDist = Math.max(0.35 * k, (p.riseHeight + 0.14) * k - pileTop);
  const fallT = (1.0 + Math.sqrt(1.0 + 2 * GRAVITY * dropDist)) / GRAVITY;
  const land0 = 0.12 + 0.78 * fallT;
  const land1 = 0.12 + p.fillTime + 0.98 * fallT;

  // Basket rock: a quick kick as each stone lands, then a damped settle once the last one is in.
  const rockPhase = fx.rand.range(0, Math.PI * 2);
  const rockAmp = (calm ? 0.3 : 1) * 0.13 * p.wobble;
  const rock = (u: number): number => {
    const t = tOf(u);
    if (t < land0) return 0;
    const rampIn = clamp01((t - land0) / 0.18);
    const dropping = clamp01((land1 - t) / 0.22);
    const kick = Math.sin((t - land0) * 30 + rockPhase) * (0.55 + 0.45 * Math.sin((t - land0) * 11 + rockPhase));
    const dt = Math.max(0, t - land1);
    const settle = Math.sin(dt * 14) * Math.exp(-dt * 4.2);
    return rockAmp * rampIn * (dropping * kick * 0.55 + settle * 1.35);
  };

  // 1. Heap of wet river stones, drawn first so the basket body hides its lower part inside the bowl.
  fx.shape(stoneMound, {
    name: 'stones',
    at: 0,
    dur: DURATION,
    pos: [0, cy],
    size: (u) => S * tail(u),
    rot: rock,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12,
    p: { fill: fillP, height: p.pile, wet: p.sheen },
  });

  // 2. Woven wicker basket body and braided rim; the belly swells and the whole basket rocks with the impacts.
  fx.shape(wovenBasket, {
    name: 'basket',
    at: 0,
    dur: DURATION,
    pos: [0, cy],
    size: (u) => S * tail(u),
    rot: rock,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.1,
    p: { bulge: bulgeP, weave: p.weave },
  });
  fx.shape(wovenRim, {
    name: 'basket',
    at: 0,
    dur: DURATION,
    pos: [0, cy],
    size: (u) => S * tail(u),
    rot: rock,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.22,
    p: { bulge: bulgeP, weave: p.weave, wet: p.sheen },
  });

  // 3. River pebbles raining down into the basket under real gravity.
  const stoneMin = p.stoneSize * k * markK * 0.85;
  const stoneMax = p.stoneSize * k * markK * 1.15;
  const spawnY = rimYw + (p.riseHeight + 0.14) * k;
  fx.sprites({
    name: 'fallingStones',
    at: 0.12,
    emit: p.fillTime,
    sprite: 'mote',
    count: Math.round(p.count * fx.intensity),
    life: [0.84 * fallT, 1.05 * fallT],
    from: { shape: 'box', w: 0.9 * k, h: 0.14 * k, at: [0, spawnY] },
    dir: -Math.PI / 2,
    spread: p.dropSpread,
    speed: [0.55, 1.4],
    gravity: GRAVITY,
    drag: 0.15,
    size: [stoneMin, stoneMax],
    aspect: [1.12, 1.5],
    rot: [0, Math.PI * 2],
    spin: [-2.4, 2.4],
    color: ['core', 'primary', 'secondary'],
    sizeOver: keys([0, 0.85], [0.2, 1], [0.82, 1], [1, 0.45]),
    alphaOver: keys([0, 1], [0.8, 1], [1, 0]),
    glow: 0.45,
  });

  // 4. A few pebbles jostled over the rim, bouncing off the fuller pile toward the ground.
  fx.sprites({
    name: 'fallingStones',
    at: 0.12 + 0.35 * p.fillTime,
    emit: p.fillTime * 0.55,
    sprite: 'mote',
    count: Math.max(1, Math.round(p.count * 0.2 * fx.intensity)),
    life: [0.42, 0.6],
    from: { shape: 'box', w: 0.84 * k, h: 0.12 * k, at: [0, rimYw + 0.32 * k] },
    dir: Math.PI / 2,
    spread: 0.95,
    speed: [0.8, 1.8],
    gravity: 10,
    drag: 0.35,
    size: [stoneMin * 0.95, stoneMax * 0.95],
    aspect: [1.12, 1.5],
    rot: [0, Math.PI * 2],
    spin: [-5, 5],
    color: ['core', 'primary', 'secondary'],
    sizeOver: keys([0, 1], [0.7, 1], [1, 0.7]),
    alphaOver: keys([0, 1], [0.72, 1], [1, 0]),
    glow: 0.32,
  });

  // 5. River water beads flung up from the wet stones at each landing.
  fx.sprites({
    name: 'droplets',
    at: 0.12 + 0.55 * fallT,
    emit: p.fillTime,
    sprite: 'drop',
    count: Math.round(p.droplets * fx.intensity),
    life: [0.3, 0.5],
    from: { shape: 'disc', r: 0.44 * k, at: [0, rimYw + 0.18 * k] },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [0.6, 1.9],
    gravity: 9,
    drag: 0.7,
    size: [0.042 * k * beadK, 0.08 * k * beadK],
    aspect: [1.2, 1.8],
    rot: 'velocity',
    color: ['core', 'accent'],
    sizeOver: keys([0, 0.7], [0.25, 1], [1, 0.35]),
    alphaOver: keys([0, 1], [0.6, 1], [1, 0]),
    glow: 0.55,
  });

  // 6. Wet glints twinkling over the fresh stones as the pile grows.
  fx.sprites({
    name: 'glints',
    at: 0.5,
    emit: p.fillTime,
    sprite: 'flare',
    count: Math.max(4, Math.round(22 * (0.4 + 0.6 * p.sheen) * fx.intensity)),
    life: [0.28, 0.52],
    from: { shape: 'disc', r: 0.46 * k, at: [0, rimYw + 0.3 * k] },
    dir: Math.PI / 2,
    spread: 1.2,
    speed: [0.1, 0.5],
    gravity: -1.5,
    drag: 0.4,
    size: [0.042 * k * beadK, 0.085 * k * beadK],
    aspect: [1.2, 2.2],
    rot: [0, Math.PI * 2],
    spin: [-1.2, 1.2],
    color: ['core', 'accent'],
    sizeOver: keys([0, 0.4], [0.25, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 1], [1, 0]),
    glow: 1,
  });

  fx.feel({ at: land0, shake: calm ? 0 : 0.05 });
  fx.sound('whoosh', { at: 0.06, volume: 0.24, pitch: 0.78 });
  fx.sound('splash', { at: land0 + 0.02, volume: 0.28, pitch: 0.9 });
  fx.sound('pop', { at: land0 + 0.1, volume: 0.22, pitch: 0.62 });
  fx.sound('drip', { at: 0.12 + 0.6 * p.fillTime, volume: 0.2, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.5 + 0.6 * p.fillTime, volume: 0.16, pitch: 1.1 });
}

export default defineEffect({
  id: 'earth.river-stone-basket-fill',
  title: 'River stones fill basket',
  category: 'earth',
  use: 'Play at a woven basket on the ground when river stones rain in, heap up over the rim and bulge its woven sides.',
  find: {
    en: ['river stones in basket', 'piling river stones basket', 'basket bulging with stones', 'pebbles filling woven basket', 'stones heaped in basket'],
    zh: ['河石堆满篮子', '石头装进篮子', '篮子里堆满鹅卵石', '篮子被石头撑鼓'],
  },
  events: ['spawn', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.15,
  center: [0, 1.35],
  kind: 'debris',
  objects: ['basket'],
  params: {
    count: { default: 28, min: 10, max: 48, about: 'River pebbles dropped into the basket.' },
    stoneSize: { default: 0.115, min: 0.075, max: 0.17, about: 'Half-width of each falling pebble in units.' },
    dropSpread: { default: 0.3, min: 0.08, max: 0.7, about: 'Cone angle of the falling pebbles in radians.' },
    riseHeight: { default: 1.15, min: 0.9, max: 1.6, about: 'How high above the rim the pebbles start their fall, in units.' },
    fillTime: { default: 1.5, min: 0.9, max: 1.75, about: 'Seconds over which the pebbles rain into the basket.' },
    bulge: { default: 0.8, min: 0.25, max: 1, about: 'How far the full basket belly pushes out.' },
    pile: { default: 0.85, min: 0.45, max: 1, about: 'How high the stone heap rises over the rim.' },
    weave: { default: 1, min: 0.4, max: 1.6, about: 'Relief of the woven wicker pattern.' },
    wobble: { default: 0.6, min: 0.15, max: 1, about: 'How strongly the basket rocks as stones land.' },
    droplets: { default: 18, min: 4, max: 32, about: 'Water beads flung up from the wet stones as they land.' },
    sheen: { default: 0.85, min: 0.3, max: 1.35, about: 'Wet glint on the river stones and braided rim.' },
  },
  variants: {
    brimming: {
      about: 'A basket packed full, its belly bulging hard over the rim under a heap of stones.',
      params: { count: 44, bulge: 1, pile: 1, fillTime: 1.4, droplets: 26, wobble: 0.85 },
    },
    pebbleRain: {
      about: 'A long light drizzle of tiny pebbles that barely swells the basket.',
      params: { count: 44, stoneSize: 0.085, dropSpread: 0.62, fillTime: 1.7, bulge: 0.35, pile: 0.55, droplets: 6, wobble: 0.35 },
    },
    heavyRocks: {
      about: 'A few big river rocks thumping into the basket and making it rock hard.',
      params: { count: 10, stoneSize: 0.165, dropSpread: 0.16, riseHeight: 1.35, fillTime: 1.0, bulge: 0.95, pile: 0.9, wobble: 1, droplets: 28 },
    },
    dry: {
      about: 'Dry stones piling in with no water splash or wet glints.',
      params: { count: 18, sheen: 0.35, fillTime: 1.2 },
      parts: { droplets: { off: true }, glints: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

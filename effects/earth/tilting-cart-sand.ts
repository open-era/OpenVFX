import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cart2d, sandHeap, sandSpill } from '../../shapes/tilting-cart-sand.ts';

type Params = 'tilt' | 'tipTime' | 'spread' | 'throw' | 'grain' | 'count' | 'scatter' | 'pile' | 'dust';

const DURATION = 2.0;
const LEAD = 0.06;
const CLOSE_AT = 1.56;
const CLOSE_FOR = 0.32;

// The wooden handcart in ground units [right, away, height]. The bed pivots on the axle line at BED_Z.
const AX = -0.38;
const WHEEL_R = 0.46;
const WHEEL_Y = 0.46;
const BED_Z = 0.86;
const BED_HALF = 0.66;
const BOARD_Y = 0.235;
const HANDLE_LEN = 0.84;
const HANDLE_Y = 0.4;

// The sand spray leaves the front lip as a fan in the vertical plane, moving slightly toward the viewer.
const LIP_DIR = 0.2;
const LIP_TILT = 0.24;
const LIP_DEPTH = 0.52;
const FALL = 5.4;
const DRAG = 1.1;

const CQ = 1.6;

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const tilt = p.tilt;
  const tipTime = p.tipTime;
  const spread = p.spread;
  const throwSpeed = p.throw;
  const grain = p.grain * k;
  const count = Math.max(1, Math.round(p.count * fx.intensity));
  const scatter = Math.max(1, Math.round(p.scatter * fx.intensity));
  const dust = Math.max(1, Math.round(p.dust * fx.intensity));
  const pileSize = p.pile * k;
  const phase = fx.rand.range(0, TAU);
  const bounceAmp = 0.055 * fx.rand.range(0.8, 1.15);
  const tipHit = LEAD + tipTime;
  const spillAt = LEAD + tipTime * 0.4;
  const spillDur = 0.82;

  // ---- timing: the bed tips about the axle, jerks onto its stop, and everything collapses before the end ----
  const phiRaw = (t: number): number => {
    if (t <= LEAD) return 0.04;
    const u = clamp01((t - LEAD) / tipTime);
    return 0.04 + (tilt - 0.04) * (calm ? ease.inOut(u) : ease.outCubic(u));
  };
  const bounceAt = (t: number): number => {
    if (calm || t <= tipHit) return 0;
    const tau = t - tipHit;
    const env = Math.exp(-8.5 * tau) * clamp01(1 - tau / 0.55);
    return bounceAmp * env * Math.sin(13.5 * tau) * Math.min(1, tilt / 0.6);
  };
  const phi = (u: number): number => phiRaw(u * DURATION) + bounceAt(u * DURATION);
  const closeAt = (t: number): number => 1 - ease.inOut(clamp01((t - CLOSE_AT) / CLOSE_FOR));
  const close = (u: number): number => closeAt(u * DURATION);
  const growAt = (t: number): number => ease.smooth(clamp01((t - 0.32) / 0.96));
  const grow = (u: number): number => growAt(u * DURATION) * close(u);

  // ---- where the front lip sits when the bed has tipped, and where the fan of sand comes down ----
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const lipX = AX + BED_HALF * cosT;
  const worldLip = BED_Z - BED_HALF * sinT + 0.06;
  const lipY = 0.866 * worldLip + 0.06;

  // One grain's flight, as the field computes it: launched along `theta` at `speed` from the lip, dragged, falling.
  const landing = (theta: number, speed: number, height: number): number => {
    const ct = Math.cos(LIP_TILT);
    const vx = Math.cos(theta) * ct * speed;
    const vy = Math.sin(theta) * ct * speed;
    const yAt = (t: number): number => {
      const dd = (1 - Math.exp(-DRAG * t)) / DRAG;
      const ga = (t - dd) / DRAG;
      return height + vy * dd - FALL * ga;
    };
    if (yAt(0) <= 0) return lipX;
    let lo = 0;
    let hi = 3;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) * 0.5;
      if (yAt(mid) > 0) lo = mid;
      else hi = mid;
    }
    const t = (lo + hi) * 0.5;
    const dd = (1 - Math.exp(-DRAG * t)) / DRAG;
    return lipX + vx * dd;
  };

  const sLo = throwSpeed * 0.8;
  const sHi = throwSpeed * 1.2;
  let pileX = 0;
  let pileN = 0;
  for (let i = 0; i < 5; i += 1) {
    const theta = LIP_DIR + (i / 4 - 0.5) * spread;
    for (let j = 0; j < 3; j += 1) {
      pileX += landing(theta, sLo + ((sHi - sLo) * j) / 2, lipY);
      pileN += 1;
    }
  }
  pileX = Math.max(lipX + 0.55, pileX / pileN);
  const pileR = pileSize * 0.76;
  const apronW = pileR * 2.0;
  const apronH = pileR * 0.95;
  const scatterBase = Math.max(0.1, pileR * 0.4);

  // ---- 1. Soft shadow under the cart on the ground ----
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: [AX + 0.04, 0.02],
    size: [u => 1.08 * close(u), u => 0.37 * close(u)],
    color: 'dark',
    color2: 'dark',
    alpha: 0.34,
    glow: 0,
    p: { radius: 0.93, hole: -0.1, bloom: 0 },
  });

  // ---- 2. Apron of spilled sand spreading over the ground around the growing heap ----
  fx.shape(sandSpill, {
    name: 'sandPile',
    space: 'ground',
    dur: DURATION,
    pos: [pileX, 0],
    size: [u => apronW * grow(u), u => apronH * grow(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.08 : 0,
    p: { grow: u => growAt(u * DURATION), phase: phase * 0.7 },
  });

  // ---- 3. Wheels: two 3D tori on the axle, facing the viewer, resting on the ground ----
  fx.mesh({
    name: 'cart',
    geometry: 'ring3',
    dur: DURATION,
    count: 2,
    variation: 0,
    pos: [AX, 0, WHEEL_R],
    radius: WHEEL_Y,
    rot: Math.PI / 2,
    tilt: Math.PI / 2,
    size: u => WHEEL_R * close(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.62,
    emissive: 0.05,
    fallback: {
      shape: cart2d,
      spec: {
        dur: DURATION,
        pos: [AX, BED_Z],
        size: [u => CQ * close(u), u => CQ * close(u)],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0,
        p: { tip: phi, phase },
      },
    },
  });

  // ---- 4. The plank bed: three logs side by side, split at the axle so each half pitches about it ----
  const boardY = [-BOARD_Y, 0, BOARD_Y] as const;
  for (let i = 0; i < 3; i += 1) {
    const y = boardY[i]!;
    fx.mesh({
      name: 'cart',
      geometry: 'column',
      dur: DURATION,
      pos: [AX, y, BED_Z],
      rot: 0,
      tilt: u => Math.PI / 2 + phi(u),
      size: u => BED_HALF * close(u),
      variation: 0,
      color: y < -0.1 ? 'primary' : y > 0.1 ? 'secondary' : 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.08,
      fallback: 'none',
    });
    fx.mesh({
      name: 'cart',
      geometry: 'column',
      dur: DURATION,
      pos: [AX, y, BED_Z],
      rot: Math.PI,
      tilt: u => Math.PI / 2 - phi(u),
      size: u => BED_HALF * close(u),
      variation: 0,
      color: y < -0.1 ? 'primary' : y > 0.1 ? 'secondary' : 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.08,
      fallback: 'none',
    });
  }

  // ---- 5. Two wooden shafts behind the pivot, lifting as the bed goes over ----
  for (const y of [-HANDLE_Y, HANDLE_Y]) {
    fx.mesh({
      name: 'cart',
      geometry: 'column',
      dur: DURATION,
      pos: [AX, y, BED_Z],
      rot: Math.PI,
      tilt: u => Math.PI / 2 - phi(u),
      size: u => HANDLE_LEN * close(u),
      variation: 0,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      rim: 0.45,
      emissive: 0.06,
      fallback: 'none',
    });
  }

  // ---- 6. The growing heap: a 3D dome on the ground, shaded with its lit crest ----
  fx.mesh({
    name: 'sandPile',
    geometry: 'dome',
    dur: DURATION,
    pos: [pileX, 0, 0],
    size: u => pileR * grow(u),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.58,
    emissive: 0.12,
    fallback: {
      shape: sandHeap,
      spec: {
        dur: DURATION,
        pos: u => [pileX, pileR * grow(u)],
        size: [u => pileR * grow(u), u => pileR * grow(u)],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.1 : 0,
        p: { phase },
      },
    },
  });

  // ---- 7. The fan of sand leaving the lip in 3D: born along the depth of the lip and fanned down to the ground ----
  fx.field({
    name: 'sandStream',
    sprite: 'mote',
    at: spillAt,
    emit: spillDur,
    count,
    from3d: { shape: 'box', w: 0.18, h: 0.09, d: LIP_DEPTH, at: [lipX - 0.02, lipY, 0] },
    dir: LIP_DIR,
    spread,
    tilt: LIP_TILT,
    speed: [sLo, sHi],
    gravity: FALL,
    drag: DRAG,
    life: [0.46, 0.78],
    size: [grain * 0.55, grain * 1.15],
    aspect: [0.85, 1.25],
    rot: [0, TAU],
    spin: [-3, 3],
    sizeOver: keys([0, 0.6], [0.08, 0.85], [0.55, 1], [0.8, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.78, 1], [0.92, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.32,
  });

  // ---- 8. Coarse grains kicked off the heap where the pour lands, hopping out and settling ----
  fx.field({
    name: 'grains',
    sprite: 'shard',
    at: spillAt + 0.1,
    emit: spillDur * 0.85,
    count: scatter,
    from3d: { shape: 'sphere', r: scatterBase, at: [pileX, 0.16, 0] },
    dir: 0.62,
    spread: 1.45,
    tilt: 0.14,
    speed: [0.8, 2.0],
    gravity: FALL * 0.95,
    drag: 0.55,
    life: [0.26, 0.5],
    size: [grain * 0.62, grain * 1.4],
    aspect: [1, 1.55],
    rot: [0, TAU],
    spin: [-9, 9],
    sizeOver: keys([0, 0.62], [0.14, 1], [0.78, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.7, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.3,
  });

  // ---- 9. Dust puffs billowing up around the heap as the sand lands ----
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: spillAt + 0.12,
    emit: spillDur * 0.85,
    count: dust,
    from3d: { shape: 'box', w: pileR * 1.5, h: 0.22, d: pileR * 1.05, at: [pileX, 0.1, 0] },
    dir: 1.02,
    spread: 1.2,
    tilt: 0.15,
    speed: [0.22, 0.72],
    gravity: -0.38,
    drag: 1.25,
    life: [0.5, 0.86],
    size: [grain * 1.4, grain * 2.5],
    aspect: [0.85, 1.28],
    rot: [0, TAU],
    spin: [-0.9, 0.9],
    sizeOver: keys([0, 0.5], [0.18, 0.9], [0.45, 1], [0.8, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.62], [0.55, 0.48], [0.85, 0.22], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.07 : 0.02,
  });

  // ---- 10. Sound and feel ----
  fx.signal('tip', tipHit);
  fx.signal('spill', spillAt);
  if (!calm) fx.feel({ at: tipHit, shake: 0.07, zoom: 0.012 });
  fx.sound('sweep', { at: LEAD, pitch: 0.82, volume: 0.5 });
  fx.sound('hiss', { at: spillAt, pitch: 0.86, volume: 0.55 });
  fx.sound('heavy', { at: tipHit, pitch: 0.6, volume: 0.42 });
}

export default defineEffect({
  id: 'earth.tilting-cart-sand',
  title: 'Tilting cart spraying sand',
  category: 'earth',
  kind: 'grains',
  objects: ['cart'],
  elemental: true,
  use: 'Play at a wooden cart when its bed tips over and pours a fan of sand onto the ground, building a growing heap.',
  find: {
    en: [
      'tilting wooden cart spraying sand',
      'cart tipping sand',
      'wooden cart spilling sand',
      'tipcart dumping sand',
      'cart pouring sand pile',
      'handcart spraying sand',
    ],
    zh: ['倾斜木车倒沙', '木推车撒沙', '木车倾倒沙土', '撒沙的小车', '推车倒出沙子'],
  },
  events: ['spawn', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 2.9,
  center: [0.55, 0.55],
  params: {
    tilt: { default: 0.62, min: 0.3, max: 0.95, about: 'Angle in radians the cart bed tips to pour its load.' },
    tipTime: { default: 0.36, min: 0.2, max: 0.58, about: 'Seconds the bed takes to tip over.' },
    spread: { default: 0.62, min: 0.3, max: 0.95, about: 'Spread of the sand fan in radians; a narrower value sprays a tight stream.' },
    throw: { default: 3.4, min: 2.4, max: 4.2, about: 'Speed in units per second the sand leaves the lip.' },
    grain: { default: 0.07, min: 0.042, max: 0.09, about: 'Half-width of a sand grain in units.' },
    count: { default: 210, min: 60, max: 280, about: 'Number of sand grains poured from the cart.' },
    scatter: { default: 26, min: 6, max: 40, about: 'Number of coarse grains kicked off the heap as sand lands on it.' },
    pile: { default: 0.6, min: 0.28, max: 0.85, about: 'Size of the sand heap that grows on the ground.' },
    dust: { default: 16, min: 4, max: 36, about: 'Number of dust puffs billowing up around the heap.' },
  },
  variants: {
    heavyLoad: {
      about: 'A heavily loaded cart tips slowly and dumps a dense, coarse stream of dark sand into a broad mound.',
      colors: ['#d49a5a', '#6b3f22', '#ffe0a3', '#fff6e3'],
      speed: 0.86,
      params: { tilt: 0.78, tipTime: 0.5, throw: 3.0, grain: 0.085, count: 265, scatter: 32, pile: 0.75, spread: 0.52, dust: 24 },
    },
    fineDust: {
      about: 'Fine pale sand billows off a quickly tipped cart in a tall cloud of dust.',
      colors: ['#e8d9a8', '#a08a5c', '#fff4cc', '#fffdf0'],
      params: { grain: 0.045, dust: 34, spread: 0.7, throw: 3.5, tipTime: 0.24, tilt: 0.54, count: 240, scatter: 10 },
    },
    snapDump: {
      about: 'The bed snaps over in a blink and throws a wide fan of sand that scatters far past the heap.',
      colors: ['#ffb14d', '#a3491c', '#ffe07a', '#fff7d1'],
      speed: 1.18,
      params: { tipTime: 0.2, spread: 0.95, throw: 4.0, tilt: 0.86, scatter: 34, count: 220, pile: 0.45, dust: 12 },
    },
    lightTip: {
      about: 'A small, gentle tip lets a thin trickle of sand build a modest heap with little dust.',
      colors: ['#c9b18b', '#7c6248', '#f2e3c0', '#fffaf0'],
      speed: 0.92,
      scale: 0.86,
      params: { tilt: 0.42, tipTime: 0.5, spread: 0.42, throw: 2.6, grain: 0.056, count: 85, scatter: 8, pile: 0.36, dust: 7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

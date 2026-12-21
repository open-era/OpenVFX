import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { kiteCrest, kitePool, kiteSail, kiteStripes } from '../../shapes/kite-stripe-sequence.ts';

type Params = 'stripes' | 'stepTime' | 'kiteSize' | 'breeze' | 'tails' | 'tailLength' | 'sparks' | 'glints' | 'glowSize';

/** Whole play in seconds: the kite opens, each stripe changes colour in turn, then the wind lifts it away. */
const DURATION = 3;
/** Height of the kite's centre above the play point on the floor. */
const HOVER = 0.86;
/** The floor beneath the kite, in the ground plane's own coordinates. */
const GROUND_Y = -0.88;
/** Seconds the sail takes to open out of the gust. */
const APPEAR = 0.3;
/** Seconds into the play when the first (top) stripe starts changing colour. */
const FLIP_START = 0.36;
/** Sail geometry shared with the shapes. */
const WIDE = 0.66;
const TOP = 0.94;
const BOTTOM = 0.92;
const CROSS = 0.16;
const SPAR = 0.034;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const rot2 = (x: number, y: number, a: number): Vec2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Shared builder for the full play and the reduced-motion one, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(9, Math.round(p.stripes)));
  const step = p.stepTime;
  const S = 1.25 * p.kiteSize * (0.97 + 0.06 * fx.rand.next());
  const b = p.breeze * (calm ? 0.28 : 1);
  const nTail = Math.max(1, Math.min(4, Math.round(p.tails)));
  const L = 0.95 * p.tailLength * (0.55 + 0.45 * p.kiteSize);
  const gs = p.glowSize * k;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const sweepEnd = FLIP_START + n * step;
  const liftAt0 = Math.max(2.28, sweepEnd + 0.26);
  const liftSpan = Math.max(0.3, DURATION - 0.06 - liftAt0);
  const phase0 = fx.rand.next() * TAU;
  const phase1 = fx.rand.next() * TAU;
  const tailPh = Array.from({ length: nTail }, () => fx.rand.next() * TAU);

  // The kite's motion: it hangs in the breeze, rocks and bobs, then rises and shrinks into the distance.
  const tiltAt = (t: number): number => b * (0.12 * Math.sin((TAU * t) / 1.5 + phase0) + 0.035 * Math.sin((TAU * t) / 0.6 + phase1));
  const swayAt = (t: number): number => 0.19 * b * Math.sin((TAU * t) / 1.5 + phase0 + 0.6);
  const bobAt = (t: number): number => 0.05 * b * Math.sin((TAU * t) / 0.9 + phase1);
  const liftAt = (t: number): number => clamp01((t - liftAt0) / liftSpan);
  const growAt = (t: number): number => 0.15 + 0.85 * ease.outCubic(clamp01(t / APPEAR));
  const shrinkAt = (t: number): number => 1 - smooth((liftAt(t) - 0.1) / 0.85);
  const scaleAt = (t: number): number => growAt(t) * shrinkAt(t);
  const posAt = (t: number): readonly [number, number] => {
    const lp = liftAt(t);
    const e = lp * lp;
    return [swayAt(t) + 0.26 * e, HOVER + bobAt(t) + 0.85 * Math.pow(lp, 1.4)];
  };
  const rotAt = (t: number): number => tiltAt(t) + 0.3 * (1 - growAt(t)) / 0.85 + 0.26 * liftAt(t) * liftAt(t);
  const sizeAt = (t: number): number => S * scaleAt(t);
  const endFade = (u: number): number => (u < 0.94 ? 1 : Math.max(0, 1 - (u - 0.94) / 0.055));
  const heatShow = (t: number): number => smooth((t - (FLIP_START - 0.16)) / 0.16) * (1 - smooth((t - (sweepEnd + 0.06)) / 0.22));

  // 1. The kite's shadow on the ground, sliding and shrinking as the kite moves and lifts away.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION,
    pos: (u) => [posAt(u * DURATION)[0] * 0.72, GROUND_Y + 0.02],
    size: [(u) => S * 0.86 * scaleAt(u * DURATION), (u) => S * 0.34 * scaleAt(u * DURATION)],
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.4,
    p: { radius: 0.92, hole: -0.1, bloom: 0 },
  });

  // 2. The pool of coloured light on the ground and its ripple rings, one ring stepping out for every stripe.
  const poolW = 0.74 * gs;
  const poolH = 0.25 * gs;
  const poolGrow = (t: number): number => (0.55 + 0.45 * growAt(t)) * shrinkAt(t);
  fx.shape(kitePool, {
    name: 'pool', space: 'ground', dur: DURATION,
    pos: (u) => [posAt(u * DURATION)[0] * 0.55 + 0.06, GROUND_Y],
    size: [(u) => poolW * poolGrow(u * DURATION), (u) => poolH * poolGrow(u * DURATION)],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.35 : 0.05,
    alpha: endFade,
    p: { stripes: n, progress: (u) => (u * DURATION - FLIP_START) / step, grow: 0.46, ringW: 0.05 },
  });

  // 3. The kite: sail, panels and frame held upright in the air, rocking in the breeze.
  fx.shape(kiteSail, {
    name: 'kite', dur: DURATION,
    pos: (u) => posAt(u * DURATION), rot: (u) => rotAt(u * DURATION),
    size: [(u) => sizeAt(u * DURATION), (u) => sizeAt(u * DURATION)],
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.16 : 0,
    alpha: endFade,
    p: { wide: WIDE, top: TOP, bottom: -BOTTOM, cross: CROSS, spar: SPAR, inset: 0.05 },
  });

  // 4. The stripes: each band flips from its old colour to the new one as the wave reaches it, nose to tail.
  const kiteOff = fx.partOff('kite');
  fx.shape(kiteStripes, {
    name: 'stripes', dur: DURATION,
    pos: (u) => posAt(u * DURATION), rot: (u) => rotAt(u * DURATION),
    size: [(u) => sizeAt(u * DURATION), (u) => sizeAt(u * DURATION)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.22 : 0,
    alpha: endFade,
    p: {
      wide: WIDE, top: TOP, bottom: -BOTTOM, cross: CROSS, spar: SPAR, inset: 0.05, gap: kiteOff ? 0 : 1,
      stripes: n, phase: (u) => (u * DURATION - FLIP_START) / step,
    },
  });

  // 5. The hot front that sweeps down across the bands, marking the stripe that is changing now.
  fx.shape(kiteCrest, {
    name: 'stripes', dur: DURATION,
    pos: (u) => posAt(u * DURATION), rot: (u) => rotAt(u * DURATION),
    size: [(u) => sizeAt(u * DURATION), (u) => sizeAt(u * DURATION)],
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.85 : 0.1,
    alpha: endFade,
    p: {
      wide: WIDE, top: TOP, bottom: -BOTTOM, cross: CROSS, spar: SPAR, inset: 0.03,
      stripes: n, progress: (u) => (u * DURATION - FLIP_START) / step, show: (u) => heatShow(u * DURATION),
      band: 0.11, lead: 0.036,
    },
  });

  // 6. The tail: streamers tied to the foot of the kite, knotted with bows and whipped by the breeze.
  const tailW = 0.14 * Math.sqrt(chunk) * (0.75 + 0.25 * p.kiteSize);
  for (let i = 0; i < nTail; i += 1) {
    const lane = nTail > 1 ? (i - (nTail - 1) / 2) / ((nTail - 1) / 2) : 0;
    const ang = -0.48 + 0.14 * lane;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const ph = tailPh[i] ?? 0;
    const Li = L * (i % 2 === 0 ? 1 : 0.75);
    fx.ribbon({
      name: 'tail', dur: DURATION, segments: 18,
      path: (s, u) => {
        const t = u * DURATION;
        const [cx, cy] = posAt(t);
        const r = rotAt(t);
        const [ax, ay] = rot2(0, -BOTTOM * S * scaleAt(t), r);
        const len = Li * scaleAt(t);
        const amp = 0.24 * b * len;
        const w1 = Math.sin(TAU * (s * 1.35 - t * 1.9) + ph);
        const w2 = Math.sin(TAU * (s * 2.7 - t * 2.9) + ph * 1.7);
        const off = amp * Math.pow(s, 1.2) * w1 + 0.3 * amp * s * s * w2;
        const bend = 0.25 * b * len * Math.sin((TAU * t) / 1.5 + phase0) * s;
        return [
          cx + ax + dx * s * len + px * (off + bend) + 0.06 * lane * s * len,
          cy + ay + dy * s * len + py * (off + bend) + 0.08 * lane * s * len,
        ];
      },
      head: (u) => ease.outCubic(clamp01((u * DURATION - 0.04) / 0.3)),
      tail: 0,
      width: (u) => tailW * clamp01(1 - liftAt(u * DURATION) * 1.25) * (0.6 + 0.4 * ease.outCubic(clamp01((u * DURATION) / 0.2))),
      taper: (s) => (0.82 + 0.18 * Math.cos(s * TAU * 3))
        * (0.6 + 0.4 * smooth(s / 0.05)) * (1 - 0.9 * smooth((s - 0.86) / 0.14)),
      color: ['primary', 'secondary', 'accent'],
      alpha: keys([0, 1], [0.94, 1], [0.995, 0]),
      glow: soft ? 0.25 : 0.02,
    });
  }

  // 7. Sparks shaken off the sail in three dimensions while the stripes change colour.
  const sparkCount = Math.round(p.sparks * fx.intensity * (calm ? 0.6 : 1));
  if (sparkCount > 0) {
    fx.field({
      name: 'sparks', sprite: 'spark', at: Math.max(0.02, FLIP_START - 0.05), emit: n * step + 0.06,
      count: sparkCount, life: [0.34, 0.58],
      from3d: { shape: 'box', at: [0, HOVER, 0], w: 0.82 * S, h: 1.12 * S, d: 0.28 * S },
      tilt: 0.24, speed: [0.6 * k, 1.8 * k], drag: 2.4, gravity: 0.9, gravityZ: -0.25,
      size: [0.055 * k, 0.11 * k], aspect: [1.5, 2.8], rot: 'velocity',
      sizeOver: (u) => 1 - 0.85 * u * u,
      alphaOver: keys([0, 0], [0.08, 1], [0.6, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // 8. Motes drifting through the air around the kite, in front and behind it.
  const glintCount = Math.round(p.glints * fx.intensity * (calm ? 0.6 : 1));
  if (glintCount > 0) {
    fx.field({
      name: 'glints', sprite: 'mote', at: 0.02, emit: 1.35, count: glintCount, life: [0.55, 1.05],
      from3d: { shape: 'sphere', at: [0, HOVER, 0], r: 1.12 * S },
      speed: [0.05, 0.3], drag: 0.5, gravity: -0.14, gravityZ: 0.06,
      flow: { strength: 0.32, scale: 0.85, scroll: 0.7, z: 0.18 },
      size: [0.05 * k, 0.1 * k], spin: [-1.5, 1.5],
      sizeOver: keys([0, 0.6], [0.25, 1], [0.8, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.8,
    });
  }

  // Sounds: the gust, one tick for every stripe that changes, a chime as the last one flips, then the lift-off.
  fx.sound('whoosh', { at: 0.03, pitch: 1.22, volume: 0.34 });
  for (let i = 0; i < n; i += 1) {
    const rank = i / Math.max(n - 1, 1);
    fx.sound('tick', { at: FLIP_START + i * step, pitch: 0.98 + 0.34 * rank, volume: 0.22 + 0.1 * (1 - rank) });
  }
  fx.sound('shimmer', { at: sweepEnd - 0.05, pitch: 1.08, volume: 0.28 });
  fx.sound('whoosh', { at: liftAt0, pitch: 0.85, volume: 0.32 });
}

export default defineEffect({
  id: 'wind.kite-stripe-sequence',
  title: 'Kite stripes changing colour in sequence',
  category: 'wind',
  use: 'Place in the air where a kite flies when its striped sail changes colour band by band from the nose to the tail.',
  find: {
    en: [
      'kite stripes change color sequentially',
      'kite stripes changing colour in sequence',
      'striped kite recolouring stripe by stripe',
      'kite bands flipping colour one after another',
      'colour chase along a kite sail',
      'kite stripes ripple colour',
    ],
    zh: ['风筝条纹依次变色', '风筝条纹逐个变色', '风筝颜色依次变化', '条纹风筝变色', '风筝条纹颜色依次改变'],
  },
  events: ['pickup.powerup', 'jump'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  center: [0.03, 0.4],
  extentMax: 2.35,
  kind: 'wave',
  objects: ['kite', 'tail'],
  params: {
    stripes: { default: 6, min: 3, max: 9, about: 'Number of colour bands across the sail, rounded to a whole number.' },
    stepTime: { default: 0.18, min: 0.09, max: 0.22, about: 'Seconds between one stripe changing colour and the next.' },
    kiteSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the kite relative to the usual.' },
    breeze: { default: 0.55, min: 0, max: 1, about: 'How much the breeze rocks the kite and whips its tail; 0 holds it still.' },
    tails: { default: 2, min: 1, max: 4, about: 'Number of tail streamers tied to the foot of the kite, rounded to a whole number.' },
    tailLength: { default: 1, min: 0.55, max: 1.5, about: 'Length of the tail streamers relative to the usual.' },
    sparks: { default: 22, min: 6, max: 36, about: 'Sparks shaken off the sail in three dimensions as the stripes change colour.' },
    glints: { default: 12, min: 0, max: 24, about: 'Motes drifting in the air around the kite; 0 for none.' },
    glowSize: { default: 1, min: 0.7, max: 1.45, about: 'Size of the pool of coloured light and ripple rings on the ground beneath the kite.' },
  },
  variants: {
    festival: {
      about: 'Eight bright festival stripes flip in a quick ripple with a spray of sparks and three tails.',
      colors: ['#ff3b3b', '#ffcf2e', '#2ea8ff', '#ffffff'],
      params: { stripes: 8, stepTime: 0.11, sparks: 30, tails: 3, kiteSize: 1.12, breeze: 0.75 },
    },
    slow: {
      about: 'Five broad stripes change one slow beat at a time in a gentle breeze, with a longer tail.',
      colors: ['#8fe3ff', '#5b6bff', '#ffd166'],
      params: { stripes: 5, stepTime: 0.22, breeze: 0.3, sparks: 12, glints: 16, tailLength: 1.35 },
      speed: 0.9,
    },
    minimal: {
      about: 'Only the kite, its stripes and a single tail, with no sparks, no motes and no pool of light.',
      params: { tails: 1, breeze: 0.25, kiteSize: 0.9, sparks: 6, glints: 0, glowSize: 0.72 },
      parts: { sparks: { off: true }, glints: { off: true }, pool: { off: true } },
    },
    storm: {
      about: 'A big storm kite whips four long tails in a hard wind as its stripes snap over in quick order.',
      colors: ['#9fb8d8', '#4d6485', '#e6f1ff', '#ffffff'],
      params: { breeze: 1, kiteSize: 1.28, tails: 4, tailLength: 1.45, stepTime: 0.13, sparks: 36, glints: 22, glowSize: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

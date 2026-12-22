import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { spinStackRing } from '../../shapes/spin-stack-ring.ts';

type Param =
  | 'count'
  | 'radius'
  | 'gap'
  | 'width'
  | 'spin'
  | 'interval'
  | 'dashes'
  | 'sparks'
  | 'motes';

/** Whole effect length in seconds: rings stack from the first hit, persist, then close in sequence. */
const DURATION = 3;
/** Seconds for a new ring to snap from its overshoot radius into its fixed slot. */
const SETTLE = 0.38;
/** Seconds for the arrival ripple to travel out of the new slot. */
const RIPPLE = 0.34;
/** Seconds each ring takes to contract and vanish at the end. */
const CLOSE = 0.32;
/** Seconds the last ring finishes closing before the effect ends, so no ghost survives the last frame. */
const CLOSE_MARGIN = 0.12;
/** Gap in seconds between one ring closing and the next in the fixed sequence. */
const CLOSE_STEP = 0.1;
/** Main ring radius in the shape's own uv units. */
const UV_RADIUS = 0.6;

/** Shared builder for the normal and reduced-motion plays; `calm` slows the spin and steady the shake. */
function make(fx: Fx<Param>, calm: boolean): void {
  const count = Math.round(fx.p.count);
  const radius = fx.p.radius;
  const gap = fx.p.gap;
  const width = fx.p.width;
  const spin = fx.p.spin;
  const interval = fx.p.interval;
  const dashes = Math.round(fx.p.dashes);
  const sparkCount = Math.round(fx.p.sparks);
  const moteRate = fx.p.motes;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flatW = flat ? 1.3 + 0.28 * fx.look.chunk : 1;
  const phase = fx.rand.angle();
  const spinRate = spin * (calm ? 0.08 : 1);
  const outerSlot = (radius + (count - 1) * gap) * k;
  const closeStart = (i: number): number => DURATION - CLOSE_MARGIN - CLOSE - (count - 1 - i) * CLOSE_STEP;

  // ---- Ground spinner rings: each landed hit adds the next fixed slot outward, snaps into it, spins and persists.
  for (let i = 0; i < count; i += 1) {
    const slot = radius + i * gap;
    const slotR = slot * k;
    const quad = slotR / UV_RADIUS;
    const hitAt = i * interval;
    const closeEnd = closeStart(i) + CLOSE;
    const dur = Math.max(0.5, closeEnd - hitAt);
    const closeU = 1 - CLOSE / dur;
    const openFrac = SETTLE / dur;
    const dir = i % 2 === 0 ? 1 : -1;
    const widthUV = (width * flatW * UV_RADIUS) / Math.max(0.05, slot);

    // Arrival flash: hard at the hit, settles to the steady band.
    const hotCurve = keys(
      [0, 1],
      [Math.min(0.5, openFrac * 0.2), 1],
      [Math.min(0.8, openFrac * 0.7), 0.32],
      [Math.min(0.98, openFrac * 1.5), 0],
    );
    // Settle the ring into its slot: overshoots outward first, then snaps in with a soft elastic dip.
    const radiusCurve = (u: number): number => {
      const t = u * dur;
      return UV_RADIUS * (1 + 0.25 * (1 - ease.outBack(clamp01(t / SETTLE))));
    };
    const rippleCurve = (u: number): number => ease.outCubic(clamp01((u * dur) / RIPPLE));
    const closeCurve = (u: number): number => clamp01((u - closeU) / Math.max(0.02, 1 - closeU));

    fx.shape(spinStackRing, {
      name: 'rings',
      space: 'ground',
      at: hitAt,
      dur,
      size: quad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.85 : 0.14,
      p: {
        radius: radiusCurve,
        width: widthUV,
        dashes,
        gap: 0.36,
        spin: (u: number): number => phase + dir * TAU * spinRate * (hitAt + u * dur),
        hot: hotCurve,
        ripple: rippleCurve,
        close: closeCurve,
      },
    });

    // Sparks thrown out along the floor as the new ring snaps into its slot.
    const burst = Math.max(2, Math.round(sparkCount * fx.intensity * (calm ? 0.5 : 1)));
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: hitAt,
      emit: 0.06,
      count: burst,
      life: [0.24, 0.48],
      from: { shape: 'ring', r: slotR },
      flight: { from3d: { shape: 'sphere', r: slotR * 0.85, at: [0, 0.08, 0] }, dragZ: 1.5 },
      speed: [0.8 * k, 1.6 * k],
      gravity: 3,
      drag: 1.5,
      size: [0.05 * k, 0.075 * k],
      aspect: [2, 3.2],
      rot: 'velocity',
      sizeOver: fall(0.34),
      alphaOver: fall(0.5),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.92 : 0.12,
    });

    if (!calm) fx.feel({ at: hitAt, shake: 0.05 + 0.008 * i, zoom: 0.01 });
    fx.sound('tick', { at: hitAt, pitch: 0.86 + 0.09 * i, volume: 0.32 });
  }

  // ---- Slow buoyant motes rising through the stack as the rings settle.
  const moteLife: [number, number] = [0.65, 1.1];
  const moteDur = Math.max(0.2, DURATION - 0.04 - moteLife[1] - 0.06);
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.04,
    dur: moteDur,
    rate: moteRate * fx.intensity * (calm ? 0.5 : 1),
    life: moteLife,
    from: { shape: 'disc', r: outerSlot * 0.98 },
    flight: { from3d: { shape: 'sphere', r: outerSlot * 0.72, at: [0, 0.1, 0] }, dragZ: 1.2, flowZ: 0.18 },
    speed: [0.06, 0.24],
    gravity: -0.5,
    drag: 1.2,
    size: [0.045 * k, 0.072 * k],
    sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 0.8], [1, 0]),
    alphaOver: keys([0, 0.2], [0.15, 1], [0.7, 0.85], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.88 : 0.1,
  });

  // ---- One point light over the stack that pulses with every new ring and dies with the closing rings.
  const pulse = (u: number): number => {
    const t = u * DURATION;
    let v = 0;
    for (let i = 0; i < count; i += 1) {
      const dt = t - i * interval;
      if (dt >= 0 && dt < 0.7) {
        const a = 1 - dt / 0.7;
        v += a * a;
      }
    }
    return Math.min(1.6, v);
  };
  fx.light({
    name: 'rings',
    at: 0,
    dur: DURATION,
    color: 'primary',
    radius: outerSlot * 2.2 + 0.6,
    intensity: (u: number): number => (calm ? 0.72 : 1.15) * k * pulse(u),
  });

  fx.sound('charge', { at: 0, pitch: 0.95, volume: 0.28 });
  fx.sound('shimmer', { at: closeStart(0), pitch: 1.05, volume: 0.26 });
}

export default defineEffect({
  id: 'energy.stacking-spin-rings',
  title: 'Stacking spin rings',
  category: 'energy',
  use: 'Play where each landed hit adds another spinning ring that settles into the next fixed slot on the ground and persists while the sequence builds.',
  find: {
    en: [
      'spinning rings stacking per hit',
      'stacking spin rings',
      'persistent hit rings',
      'access rings stacking',
      'spinning ring sequence',
      'combo ring stack',
    ],
    zh: ['每次命中叠加旋转光环', '旋转光环叠加', '连击叠环', '逐层叠加的旋转环', '命中叠环'],
  },
  events: ['hit.light', 'hit.heavy', 'hit.crit'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.3,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of rings stacked by successive hits.' },
    radius: { default: 0.52, min: 0.36, max: 0.68, about: 'Radius of the innermost ring slot in units.' },
    gap: { default: 0.3, min: 0.2, max: 0.4, about: 'Spacing between neighbouring ring slots in units.' },
    width: { default: 0.085, min: 0.055, max: 0.13, about: 'Stroke thickness of each ring band in units.' },
    spin: { default: 1.3, min: 0.4, max: 2.6, about: 'Turns each ring makes per second, alternating direction by slot.' },
    interval: { default: 0.34, min: 0.2, max: 0.4, about: 'Seconds between one hit settling its ring and the next hitting.' },
    dashes: { default: 5, min: 2, max: 8, about: 'Number of broken arc segments on each ring band.' },
    sparks: { default: 12, min: 4, max: 24, about: 'Sparks thrown outward as each ring snaps into its slot.' },
    motes: { default: 10, min: 0, max: 24, about: 'Slow motes rising per second from the stack; 0 for none.' },
  },
  variants: {
    rapid: {
      about: 'A tight, fast stack of light broken rings that snap in quickly and spin hard.',
      params: { interval: 0.2, spin: 2.2, radius: 0.46, gap: 0.26, width: 0.07, sparks: 8 },
      speed: 1.1,
    },
    titan: {
      about: 'A wide, heavy tower of thick many-dashed rings with a dense burst of sparks and motes.',
      params: { count: 5, radius: 0.68, gap: 0.36, width: 0.12, spin: 0.9, interval: 0.38, dashes: 8, sparks: 22, motes: 18 },
    },
    quietJade: {
      about: 'A calm jade stack with no sparks, fewer slow rings and only the drifting motes.',
      colors: ['#7cffe0', '#2a9d8f', '#e8fff8'],
      params: { count: 3, spin: 0.55, dashes: 3, interval: 0.3, motes: 6 },
      parts: { sparks: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

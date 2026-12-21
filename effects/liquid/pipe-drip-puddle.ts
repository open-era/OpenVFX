import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { liquidDrop, pipeSpout, puddleEdge, puddlePool } from '../../shapes/pipe-drip-puddle.ts';

type Params =
  | 'height'
  | 'puddle'
  | 'dropSize'
  | 'ripple'
  | 'splash'
  | 'droplets'
  | 'drips'
  | 'irregular'
  | 'arm';

const D = 2.65;
const UP = Math.PI / 2;
const TAU = Math.PI * 2;
const V0 = 0.35;

/** Shared builder for normal and reduced-motion versions; `calm` softens the splash hop. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height: H, puddle: puddleParam, dropSize, ripple: rippleParam, splash: splashParam, droplets, drips, irregular, arm } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;

  // Drip schedule: n impacts spread between t0 and tLast, each preceded by a bead and a fall.
  const n = Math.max(2, Math.round(drips));
  const t0 = 0.85;
  const tLast = D - 0.97;
  const gap = n > 1 ? (tLast - t0) / (n - 1) : 0;
  const fallDur = 0.34 + 0.045 * H;
  const hang = Math.min(0.36, Math.max(0.16, gap * 0.82));
  const imp: number[] = [];
  for (let i = 0; i < n; i++) imp.push(t0 + i * gap);

  // Per-play natural variation: puddle shoreline phase, mouth jitter and drop sizes.
  const seed = fx.rand.next() * TAU;
  const beadR = 0.21 * dropSize * k;

  // Pipe spout: mouth at (0, H), horizontal arm running off to the left.
  const pipeHalfW = arm / 2 + 0.5;
  const pipeVis = (u: number): number => keys([0, 1], [0.86, 1], [0.92, 0])(u);
  fx.shape(pipeSpout, {
    name: 'pipe',
    dur: D,
    pos: [0.6 - pipeHalfW, H + 0.32],
    size: solid ? [(u) => pipeHalfW * pipeVis(u), (u) => 0.46 * pipeVis(u)] : [pipeHalfW, 0.46],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: solid ? 1 : keys([0, 1], [0.86, 1], [0.92, 0]),
    p: { gloss: 1 },
  });

  // Puddle: each impact spreads it wider and it holds between drips, then sinks away at the end.
  const R = puddleParam * k;
  const rk: number[] = [];
  for (let i = 0; i < n; i++) rk.push(R * (0.38 + 0.62 * (i + 1) / n));
  const growDur = (i: number): number => (i < n - 1 ? Math.min(0.36, Math.max(0.08, gap - 0.012)) : 0.42);
  const closeStart = imp[n - 1]! + 0.42 + 0.06;
  const closeDur = 0.27;

  const radiusAt = (t: number): number => {
    let r = 0;
    for (let i = 0; i < n; i++) {
      const tI = imp[i]!;
      if (t > tI) {
        const prev = i === 0 ? 0 : rk[i - 1]!;
        const p = ease.outCubic(clamp01((t - tI) / growDur(i)));
        r = prev + (rk[i]! - prev) * p;
      }
    }
    return r;
  };
  const closeFactor = (t: number): number => {
    if (t <= closeStart) return 1;
    return 1 - ease.smooth(clamp01((t - closeStart) / closeDur));
  };

  const puddleScale = (u: number): number => {
    const t = u * D;
    if (t <= imp[0]!) return 0;
    return (radiusAt(t) / R) * closeFactor(t);
  };
  const puddleAlpha = solid
    ? 1
    : (u: number): number => {
        const t = u * D;
        if (t < imp[0]!) return 0;
        if (t <= closeStart) return 1;
        return clamp01(1 - (t - closeStart) / closeDur);
      };
  fx.shape(puddlePool, {
    name: 'puddle',
    space: 'ground',
    dur: D,
    pos: [0, 0],
    size: [(u) => R * 1.22 * puddleScale(u), (u) => R * 0.915 * puddleScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    alpha: puddleAlpha,
    p: { radius: 1, irregular, seed, gloss: 1 },
  });
  fx.shape(puddleEdge, {
    name: 'puddle',
    space: 'ground',
    dur: D,
    pos: [0, 0],
    size: [(u) => R * 1.22 * puddleScale(u), (u) => R * 0.915 * puddleScale(u)],
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.25 : 0,
    alpha: puddleAlpha,
    p: { radius: 1, irregular, seed, gloss: 1 },
  });

  // Pipe geometry helper: falling drop starts with its belly just under the mouth.
  const yStart = H + 0.05 - 0.50 * beadR;
  const gBase = (2 * Math.max(0.05, yStart - V0 * fallDur)) / (fallDur * fallDur);

  for (let i = 0; i < n; i++) {
    const tI = imp[i]!;
    const detach = Math.max(0.05, tI - fallDur);
    const eventX = (fx.rand.next() - 0.5) * 0.14;
    const r = beadR * (0.86 + 0.28 * fx.rand.next());

    // Swelling bead at the pipe mouth, pinned near the opening as it grows.
    const beadStart = Math.max(0, detach - hang);
    const beadDur = Math.max(0.05, detach - beadStart);
    const beadSize = (u: number): number => r * (0.14 + 0.86 * ease.outCubic(clamp01(u)));
    fx.shape(liquidDrop, {
      name: 'drops',
      at: beadStart,
      dur: beadDur,
      pos: (u) => [eventX, H + 0.05 - 0.50 * beadSize(u)],
      size: beadSize,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.35 : 0.05,
      p: { tail: (u) => 0.18 + 0.20 * ease.in(clamp01(u)), gloss: 1 },
    });

    // Falling drop: real gravity, wind and lift from the host's forces.
    const dropPath = (u: number): Vec2 => {
      const t = u * fallDur;
      const acc = 0.5 * t * t;
      const y = yStart - V0 * t + (fx.look.lift - gBase * fx.look.gravity) * acc;
      return [eventX + fx.look.wind * acc, y];
    };
    fx.shape(liquidDrop, {
      name: 'drops',
      at: detach,
      dur: fallDur,
      pos: dropPath,
      size: r,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.45 : 0.06,
      p: { tail: (u) => 0.30 + 0.68 * Math.pow(clamp01(u), 1.5), gloss: 1 },
    });

    // Ripple ring spreading over the floor from the impact.
    const rReach = rippleParam * k * (0.70 + 0.30 * (i + 1) / n);
    const rippleDur = 0.62;
    fx.shape(ring, {
      name: 'ripples',
      at: tI,
      dur: rippleDur,
      space: 'ground',
      pos: [eventX, 0],
      size: [rReach, rReach * 0.75],
      color: 'accent',
      color2: 'core',
      alpha: soft ? (u) => Math.pow(1 - clamp01(u), 0.85) : 1,
      glow: soft ? 0.85 : 0.12,
      p: {
        radius: (u) => 0.12 + 0.82 * ease.outCubic(clamp01(u)),
        width: (u) => Math.max(0, 0.115 * Math.pow(1 - clamp01(u * 1.02), 1.0)),
        bloom: 1,
      },
    });

    // Splash droplets: real gravity so the host's gravity and wind carry them.
    const hop = (calm ? 0.55 : 1) * (0.65 + 0.35 * splashParam) * Math.sqrt(dropSize);
    const count = Math.max(1, Math.round(droplets * (0.55 + 0.45 * splashParam) * fx.intensity));
    const sz = (0.72 + 0.28 * dropSize) * k;
    fx.sprites({
      name: 'splash',
      at: tI,
      sprite: 'mote',
      count,
      emit: 0.015,
      life: [0.28, 0.46],
      from: { shape: 'line', from: [eventX - 0.06, 0.02], to: [eventX + 0.06, 0.02] },
      dir: UP,
      spread: 1.45,
      speed: [1.8 * hop, 3.5 * hop],
      drag: 0.7,
      gravity: 13,
      size: [0.08 * sz, 0.14 * sz],
      sizeOver: keys([0, 0.15], [0.22, 1], [0.72, 0.82], [1, 0]),
      alphaOver: keys([0, 0.5], [0.12, 1], [0.70, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.7 : 0.14,
    });

    fx.sound('drip', { at: detach, pitch: 1.05 + 0.18 * (i % 3), volume: 0.34 });
    fx.sound('splash', { at: tI, pitch: 1.25 + 0.15 * (i % 2), volume: 0.24 * (0.7 + 0.3 * splashParam) });
  }
}

export default defineEffect({
  id: 'liquid.pipe-drip-puddle',
  title: 'Pipe drip puddle',
  category: 'liquid',
  use: 'Place under a leaking pipe over a floor: successive drips splash and each spreads the puddle wider beneath it.',
  find: {
    en: ['pipe dripping into spreading puddle', 'leaking pipe drip puddle', 'dripping pipe puddle grows', 'drops widen a puddle', 'pipe leak water pool'],
    zh: ['水管滴水积成水洼', '漏水管道滴水扩散', '滴落汇成水滩', '管道滴成水坑'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.2,
  extentMax: 2.75,
  center: [0, 0.75],
  kind: 'liquid',
  objects: ['pipe'],
  params: {
    height: { default: 1.9, min: 1.2, max: 2.6, about: 'Distance in units from the pipe mouth down to the puddle.' },
    puddle: { default: 1.4, min: 0.85, max: 2.0, about: 'Half-width of the puddle once the last drip has landed.' },
    dropSize: { default: 1.0, min: 0.55, max: 1.6, about: 'Size multiplier of each hanging bead and falling drop.' },
    ripple: { default: 1.55, min: 0.8, max: 2.3, about: 'How far each impact ripple ring spreads across the floor.' },
    splash: { default: 1.0, min: 0.4, max: 1.7, about: 'Size and height of the splash droplets thrown up at each impact.' },
    droplets: { default: 8, min: 2, max: 14, about: 'Number of splash droplets thrown up at each impact.' },
    drips: { default: 4, min: 3, max: 7, about: 'How many drops fall and each spread the puddle wider.' },
    irregular: { default: 0.55, min: 0, max: 1, about: 'How lopsided the puddle shoreline is; 0 for a round puddle.' },
    arm: { default: 1.25, min: 0.6, max: 1.9, about: 'How far the horizontal pipe reaches to the left of the spout.' },
  },
  variants: {
    downpour: {
      about: 'A fast heavy leak: a tall pipe rattles out six quick drips and floods a wide puddle.',
      colors: ['#5fd4ff', '#1d5f9e', '#e8fbff'],
      speed: 1.18,
      params: { height: 2.4, puddle: 1.75, drips: 6, droplets: 12, splash: 1.5, ripple: 1.6, dropSize: 1.1 },
    },
    sludge: {
      about: 'Thick toxic goo oozes from a low pipe in three fat slow drops that barely spread.',
      colors: ['#c3e84a', '#3d5c14', '#f6ffc4'],
      speed: 0.66,
      params: { height: 1.35, dropSize: 1.5, puddle: 1.0, drips: 3, droplets: 4, splash: 0.55, ripple: 0.85, irregular: 0.9 },
    },
    seep: {
      about: 'A quiet thin seep: tiny drops from a short pipe build a small neat puddle with no splash.',
      speed: 0.82,
      params: { height: 1.3, puddle: 1.05, drips: 3, dropSize: 0.72, droplets: 3, ripple: 0.85, irregular: 0.15 },
      parts: { splash: { off: true } },
    },
    amber: {
      about: 'Warm amber syrup drips from a copper pipe into a broad golden pool.',
      colors: { primary: '#ffb347', secondary: '#8a431a', accent: '#ffe29a', core: '#fff6d6' },
      params: { height: 1.7, puddle: 1.6, drips: 5, dropSize: 1.2, splash: 1.2, irregular: 0.7, ripple: 1.3 },
      parts: { pipe: { colors: ['#c47a3d', '#5a2f18', '#ffd9a0'] } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

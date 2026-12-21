import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { meltSeam, mouldHalf, strapBand } from '../../shapes/mold-strap-clamp.ts';

type Params = 'moldSize' | 'openGap' | 'clampTime' | 'bandCount' | 'bandWidth' | 'squeeze' | 'sparkCount' | 'seamGlow';

const DURATION = 1.45;
const PULL_START = 0.08;

/** Shared builder for the full and calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { moldSize, openGap, clampTime, bandCount, bandWidth, squeeze, sparkCount, seamGlow } =
    fx.p as Record<Params, number>;
  const S = moldSize;
  const W = 0.5 * S;
  const lockT = clampTime;
  const lockU = lockT / DURATION;
  const n = Math.max(2, Math.min(5, Math.round(bandCount)));
  const bw = bandWidth;
  const sq = squeeze;
  const soft = fx.look.edge > 0.2;
  const grain = fx.rand.next() * 8.4;
  const bandJit: number[] = [];
  for (let i = 0; i < n; i += 1) bandJit.push(fx.rand.range(-0.016, 0.016));

  const pullP = (u: number): number =>
    clamp01((u * DURATION - PULL_START) / Math.max(1e-4, lockT - PULL_START));

  // Gap between the two mould halves: stays wide until the straps bite, closes in a firm squeeze, with a
  // small damped rattle after the clamp unless reduced motion is on.
  const gapAt = (u: number): number => {
    const t = u * DURATION;
    if (t < PULL_START) return openGap * (0.92 + 0.08 * ease.out(clamp01(t / PULL_START)));
    if (t <= lockT) return openGap * (1 - ease.inOut(pullP(u)));
    if (calm) return 0;
    const a = t - lockT;
    return 0.011 * S * sq * Math.abs(Math.sin(a * 46)) * Math.exp(-a * 15);
  };

  // Everything shrinks together toward the origin near the end so flat themes leave no ghost.
  const env = (u: number): number => 1 - ease.in(clamp01((u - 0.84) / 0.085));

  // Mould cavity heat: hot while open, flashes at the clamp, then cools to dark steel.
  const heatAt = (u: number): number => {
    const t = u * DURATION;
    if (t < lockT) return 0.85;
    return 0.16 + 0.84 * Math.exp(-(t - lockT) * 7.5);
  };

  // Hot parting lip along the mating faces.
  const lipAt = (u: number): number => {
    const t = u * DURATION;
    if (t < lockT) return 0.72 * ease.out(clamp01(t / 0.1));
    return 0.22 + 1.15 * Math.exp(-(t - lockT) * 11);
  };

  // ---- 1. Molten glow inside the open gap, later pinched to a hot seam line.
  const moltenLife = keys([0, 1], [0.5, 1], [Math.min(0.92, lockU + 0.05), 0.94], [0.86, 0.42], [0.93, 0]);
  const moltenW = (u: number): number => (gapAt(u) * 0.5 + 0.11 * S * moltenLife(u)) * env(u);
  const moltenH = (u: number): number => 0.87 * S * moltenLife(u) * env(u);
  const moltenQuadW = (u: number): number => Math.max(moltenW(u), 0.45 * moltenH(u));
  fx.shape(meltSeam, {
    name: 'molten',
    size: [moltenQuadW, moltenH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.85 : 0.12,
    p: {
      w: (u) => {
        const qh = moltenH(u);
        return qh > 0.0001 ? Math.min(1, moltenW(u) / moltenQuadW(u)) : 0;
      },
    },
  });

  // ---- 2. The two steel mould halves: left half has its mating face on +x, right half on -x.
  for (const side of [1, -1] as const) {
    const face = side === -1 ? 1 : -1;
    fx.shape(mouldHalf, {
      name: 'mold',
      pos: (u) => [side * (gapAt(u) * 0.5 + W) * env(u), 0],
      size: (u) => S * env(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.14 : 0,
      p: { face, heat: heatAt, lip: lipAt, grain },
    });
  }

  // Soft halo bleeding from the hot gap (soft themes only; flat themes would show it as a translucent patch).
  if (soft) {
    const haloAlive = keys([0, 1], [0.86, 1], [0.93, 0]);
    fx.shape(glow, {
      name: 'molten',
      size: [(u) => Math.max(0, (gapAt(u) * 0.5 + 0.4 * S) * haloAlive(u)), (u) => 1.04 * S * haloAlive(u)],
      color: 'accent',
      color2: 'core',
      glow: 0.8,
      alpha: (u) => {
        const t = u * DURATION;
        if (t < lockT) return 0.5 + 0.08 * Math.sin(t * 7);
        return 0.18 + 0.72 * Math.exp(-(t - lockT) * 5.5);
      },
    });
  }

  // ---- 3. The cinching steel straps: band, rivets and ratchet buckle per strap.
  const bh = bw * 3.2;
  const overhang = bw * 0.85;
  const padX = 0.42 * bh;
  const strainAt = (u: number): number => {
    const t = u * DURATION;
    if (t < PULL_START) return 0;
    if (t <= lockT) return ease.in(pullP(u));
    return 0.72 + 0.28 * Math.exp(-(t - lockT) * 8);
  };
  const bowAt = (u: number): number => {
    const t = u * DURATION;
    const slack = (0.12 / bh) * (1 + 0.1 * sq) * (1 - ease.smooth(pullP(u)));
    if (calm || t <= lockT) return slack;
    const a = t - lockT;
    return slack + (0.02 / bh) * Math.sin(a * 44) * Math.exp(-a * 13);
  };
  const thickAt = (u: number): number => 1 + 0.15 * sq * strainAt(u);
  const sheenAt = (u: number): number => pullP(u);
  const shineAt = (u: number): number => {
    const t = u * DURATION;
    if (t <= PULL_START || t >= lockT + 0.16) return 0;
    if (t < lockT) return 1;
    return 1 - ease.out(clamp01((t - lockT) / 0.16));
  };
  const bandSpan = (u: number): number => (gapAt(u) * 0.5 + S + overhang + padX) * env(u);

  for (let i = 0; i < n; i += 1) {
    const y = (((i + 0.5) / n - 0.5) * 1.5 + (bandJit[i] ?? 0)) * S;
    fx.shape(strapBand, {
      name: 'straps',
      pos: (u) => [0, y * env(u)],
      size: [bandSpan, (u) => bh * env(u)],
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.16 : 0,
      p: { bow: bowAt, thigh: thickAt, tight: strainAt, sheen: sheenAt, shine: shineAt, grain: grain + i * 1.7 },
    });
  }

  // ---- 4. Lock flash, pressure ring and light as the bands slam the halves together.
  const flashScale = (0.65 + 0.35 * seamGlow) * (0.92 + 0.08 * sq);
  const flashDur = 0.34;
  const flashPop = (u: number): number => {
    const up = 0.26 + 0.74 * ease.outCubic(clamp01(u / 0.16));
    const down = 1 - ease.in(clamp01((u - 0.26) / 0.6));
    return up * down;
  };
  fx.shape(disc, {
    name: 'seam',
    at: lockT,
    dur: flashDur,
    size: [(u) => 0.34 * S * flashPop(u) * flashScale, (u) => 1.04 * S * flashPop(u) * flashScale],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.95 : 0.22,
    p: { radius: 0.82, hole: -0.1, bloom: 0.1 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'seam',
      at: lockT,
      dur: flashDur + 0.08,
      size: [(u) => 0.46 * S * flashScale * flashPop(u), (u) => 1.22 * S * flashScale * flashPop(u)],
      color: 'core',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0.45], [0.18, 0.9], [1, 0]),
    });
  }
  fx.shape(ring, {
    name: 'seam',
    at: lockT,
    dur: 0.3,
    size: (u) => S * (0.9 + 0.1 * sq) * (0.72 + 0.33 * ease.outCubic(u)),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.16,
    p: { radius: ramp(0.35, 0.92, ease.outCubic), width: ramp(0.1, 0, ease.out), bloom: 0.4 },
  });
  fx.light({
    name: 'seam',
    at: lockT,
    dur: 0.5,
    pos: [0, 0],
    color: 'core',
    radius: S * 2.7,
    intensity: (u) => (0.75 + 0.55 * seamGlow) * (0.8 + 0.2 * sq) * bump(0.16)(u),
  });

  // ---- 5. Steel sparks flung sideways out of the parting seam at the clamp.
  if (sparkCount > 0) {
    const fleck = 1 / Math.sqrt(fx.look.chunk);
    const perSide = Math.max(1, Math.round(sparkCount * fx.intensity * 0.5));
    for (const dir of [0, Math.PI]) {
      fx.sprites({
        name: 'sparks',
        at: lockT,
        sprite: 'spark',
        count: perSide,
        emit: 0.05,
        from: { shape: 'line', from: [0, -0.62 * S], to: [0, 0.62 * S] },
        dir,
        spread: 1.15,
        life: [0.22, 0.42],
        speed: [2.0 * S, 4.8 * S],
        gravity: 6.5 * S,
        drag: 3.4,
        size: [0.06 * fleck, 0.1 * fleck],
        aspect: [1.8, 3.0],
        rot: 'velocity',
        sizeOver: fall(0.3),
        alphaOver: fade(0.04, 0.5),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 1 : 0.22,
      });
    }
  }

  // ---- 6. Foundry dust squeezed out of the top and bottom of the parting seam.
  fx.sprites({
    name: 'dust',
    at: lockT + 0.01,
    sprite: 'puff',
    count: Math.max(3, Math.round(8 * fx.intensity)),
    emit: 0.06,
    from: { shape: 'line', from: [-0.04 * S, 0.94 * S], to: [0.04 * S, 0.94 * S] },
    dir: Math.PI / 2,
    spread: 1.25,
    life: [0.3, 0.52],
    speed: [0.85 * S, 1.95 * S],
    gravity: -0.4 * S,
    drag: 2.2,
    size: [0.11 * S, 0.19 * S],
    sizeOver: keys([0, 0.42], [0.28, 1], [1, 0]),
    alphaOver: keys([0, 0.8], [0.35, 0.55], [1, 0]),
    wobble: { amp: calm ? 0 : 0.05, freq: 1.1 },
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.25 : 0.08,
  });
  fx.sprites({
    name: 'dust',
    at: lockT + 0.01,
    sprite: 'puff',
    count: Math.max(2, Math.round(5 * fx.intensity)),
    emit: 0.06,
    from: { shape: 'line', from: [-0.04 * S, -0.94 * S], to: [0.04 * S, -0.94 * S] },
    dir: -Math.PI / 2,
    spread: 1.15,
    life: [0.28, 0.46],
    speed: [0.7 * S, 1.65 * S],
    gravity: 2.6 * S,
    drag: 2.4,
    size: [0.1 * S, 0.17 * S],
    sizeOver: keys([0, 0.42], [0.28, 1], [1, 0]),
    alphaOver: keys([0, 0.8], [0.35, 0.55], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.22 : 0.08,
  });

  // ---- Sound and feel.
  fx.sound('charge', { at: 0.04, volume: 0.36, pitch: 0.7 });
  fx.sound('heavy', { at: lockT, volume: 0.82, pitch: 0.9 });
  fx.sound('click', { at: lockT + 0.03, volume: 0.55, pitch: 0.78 });
  if (!calm) fx.feel({ at: lockT, shake: 0.11 + 0.04 * sq, zoom: 0.022 });
}

export default defineEffect({
  id: 'tech.mold-strap-clamp',
  title: 'Mould strap clamp',
  category: 'tech',
  use: 'Play at a foundry mould when steel straps cinch its two halves shut and squeeze the casting closed.',
  find: {
    en: [
      'metal straps squeezing mold shut',
      'mould halves clamped by steel bands',
      'foundry mould clamp shut',
      'cinched casting mould',
      'straps tighten around a mould',
    ],
    zh: ['金属带勒紧模具', '模具合拢', '铸造模具夹紧', '钢带箍紧模具', '模具被挤压闭合'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.35,
  kind: 'cord',
  objects: ['mold'],
  elemental: true,
  params: {
    moldSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the two mould halves and the straps around them.' },
    openGap: { default: 0.52, min: 0.22, max: 0.8, about: 'Gap between the two mould halves at the start of the pull, in units.' },
    clampTime: { default: 0.62, min: 0.45, max: 0.78, about: 'Seconds until the straps slam the mould shut.' },
    bandCount: { default: 3, min: 2, max: 5, about: 'How many metal straps cinch around the mould.' },
    bandWidth: { default: 0.14, min: 0.085, max: 0.19, about: 'Thickness of each steel strap and its rivets.' },
    squeeze: { default: 1, min: 0.5, max: 1.5, about: 'How hard the straps cinch: heavier bands, a tighter hold and a stronger flare.' },
    sparkCount: { default: 20, min: 6, max: 34, about: 'Sparks thrown sideways from the parting seam at the clamp.' },
    seamGlow: { default: 1, min: 0.4, max: 1.8, about: 'Size and brightness of the hot lock flash and its light.' },
  },
  variants: {
    quickSnap: {
      about: 'A fast light clamp: a small narrow mould with two slim straps that snap shut early.',
      colors: ['#a8e4ff', '#2c5f92', '#ffe27a'],
      speed: 1.15,
      volume: 0.8,
      params: { moldSize: 0.9, openGap: 0.28, clampTime: 0.47, bandCount: 2, bandWidth: 0.095, squeeze: 0.65, sparkCount: 9, seamGlow: 0.75 },
    },
    heavyForge: {
      about: 'A massive hot-iron mould clamp: a wide opening, five heavy straps, dense sparks and a bright amber flare.',
      colors: ['#ff9a2e', '#8f2f10', '#ffe465'],
      shake: 1.5,
      pitch: 0.8,
      params: { moldSize: 1.2, openGap: 0.66, clampTime: 0.7, bandCount: 5, bandWidth: 0.185, squeeze: 1.45, sparkCount: 32, seamGlow: 1.65 },
    },
    coldCast: {
      about: 'A cool blue-grey precision clamp with four slim straps, no molten glow and a quiet flare.',
      colors: ['#7fd7ff', '#254a6b', '#e8fbff'],
      params: { moldSize: 1, openGap: 0.38, clampTime: 0.6, bandCount: 4, bandWidth: 0.11, squeeze: 0.85, sparkCount: 13, seamGlow: 0.5 },
      parts: { molten: { off: true } },
    },
    slowCinch: {
      about: 'A slow brass-trimmed squeeze that drags the mould together under heavy tension.',
      colors: ['#ffd58a', '#6e5028', '#fff4cf'],
      speed: 0.72,
      pitch: 0.85,
      params: { moldSize: 1.05, openGap: 0.55, clampTime: 0.5, bandCount: 3, bandWidth: 0.155, squeeze: 1.2, sparkCount: 14, seamGlow: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

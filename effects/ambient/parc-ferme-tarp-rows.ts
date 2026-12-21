import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { seamBead, tarpSheet } from '../../shapes/ambient-parc-ferme-tarp-rows.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'tarpWidth'
  | 'seamSag'
  | 'dripRate'
  | 'sheenGain'
  | 'foldCount'
  | 'dropScale'
  | 'rippleReach'
  | 'drizzle';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Two seconds: exact whole drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) and cleanly
// divides 1, 2, 3 or 4 drip cycles per period (2s, 1s, 2/3s, 0.5s are all exact integer frames at 12 and 15 fps).
const PERIOD = 2;
const OPEN = 0.25;
const RELEASE = 0.55;
// Extra quad margin around soft puddle rings so bloom never clips.
const ROOM = 1.24;

function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(clamp01((e - 0.14) / 0.72)));
}

const closeRibbonSize = keys([0, 1], [0.08, 1.04], [0.42, 0]);

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), drops drip calmly without rapid ripple flutter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.tarpWidth;
  const sag = fx.p.seamSag;
  const cycles = calm ? 1 : Math.round(fx.p.dripRate);
  const sheen = fx.p.sheenGain;
  const folds = Math.round(fx.p.foldCount);
  const dropK = fx.p.dropScale;
  const puddleR = fx.p.rippleReach;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onDark = fx.look.backdrop !== 'light';
  const breathe = pulse(1);

  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');
  const closeRibbon = {
    size: closeRibbonSize,
    alpha: flat ? (e: number) => (e < 0.44 ? 1 : 0) : keys([0, 1], [0.34, 1], [0.48, 0]),
  };
  const closeShape = flat
    ? { size: (e: number) => (closeIn(e) < 0.34 ? 0 : closeIn(e)) }
    : { size: closeIn };
  const closeBead = flat
    ? { size: (e: number) => (e < 0.36 ? 1 - ease.in(e / 0.36) : 0) }
    : { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) };

  // Layout in effect units: stretched tarp draped across the upper half; sagging belly dips around y = 0.2 - sag;
  // wet tarmac puddle sits below at y = -0.92.
  const tarpCenterY = 0.64;
  const tarpQuadW = 0.65 * W + 0.28;
  const tarpQuadH = 0.78 + 0.44 * sag;
  const halfWUv = 0.8;
  const baseYUv = -0.14;
  const sagUv = Math.min(0.62, sag / Math.max(tarpQuadH, 0.35));
  // World-space sagging catenary seam coordinates along s in 0..1.
  const seamHalfX = tarpQuadW * halfWUv;
  const seamEdgeY = tarpCenterY + baseYUv * tarpQuadH;
  const bellyY = seamEdgeY - sagUv * tarpQuadH;
  const puddleY = Math.min(-0.88, bellyY - 0.82);

  const cycleDur = PERIOD / cycles;

  // ---- 1. Tarp (draped rain-slicked waterproof canvas with sagging seam, wet sheen & surface ripples) ----
  const tarpParams = {
    halfW: halfWUv,
    topY: 0.32,
    baseY: baseYUv,
    sag: sagUv,
    folds,
    sheen,
    ripples: cycles,
    bloom: soft ? 0.75 : 0,
  };
  fx.shape(tarpSheet, {
    name: 'tarp',
    loop: false,
    dur: OPEN,
    pos: [0, tarpCenterY],
    size: [(u) => tarpQuadW * (0.35 + 0.65 * ease.outBack(u)), (u) => tarpQuadH * (0.5 + 0.5 * ease.out(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: tarpParams,
  });
  fx.shape(tarpSheet, {
    name: 'tarp',
    at: OPEN,
    pos: [0, tarpCenterY],
    size: [tarpQuadW, tarpQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      ...tarpParams,
      // Subtle wind breath in the sagging seam.
      sag: (u) => sagUv * (0.96 + 0.08 * breathe(u)),
    },
    close: closeShape,
  });

  // Overhead parc ferme mast-lamp pool illuminating the wet folds.
  fx.light({
    name: 'tarp',
    at: OPEN,
    pos: [0, tarpCenterY + 0.35],
    color: 'primary',
    intensity: (u) => (0.55 + 0.25 * sheen) * (0.9 + 0.1 * breathe(u)),
    radius: 1.6 * W + 1.0,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- 2. Seam (gleaming water-beaded hem ribbon carrying a travelling ripple out to the folds after each drip) ----
  const seamW = (0.095 + 0.05 * sheen) * (flat ? 0.95 : 1.15);
  fx.ribbon({
    name: 'seam',
    at: OPEN,
    dur: cycleDur,
    path: (s, u) => {
      const xn = lerp(-1, 1, s);
      const x = xn * seamHalfX;
      const belly = 1 - xn * xn;
      // Travelling transverse ripple outward from centre s = 0.5 toward the outer folds after drop release.
      const dist = Math.abs(xn);
      const rip = calm ? 0 : Math.sin(dist * 10 - u * TAU) * Math.exp(-dist * 1.4) * Math.sin(u * Math.PI) * 0.06 * (0.5 + 0.5 * sheen);
      const y = seamEdgeY - sagUv * tarpQuadH * belly + rip;
      return [x, y];
    },
    head: 1,
    tail: 0,
    width: (u) => seamW * (0.84 + 0.32 * Math.sin(u * Math.PI)),
    taper: (s) => 0.38 + 0.62 * Math.sin(s * Math.PI),
    color: soft ? ['accent', 'primary', 'accent'] : 'accent',
    alpha: flat ? 1 : 0.92,
    glow: soft ? 0.88 : 0.1,
    segments: 26,
    close: closeRibbon,
  });

  // ---- 3. Bead (heavy gathering raindrop swelling at the lowest belly sag and stretching before snapping free) ----
  const beadSize = (0.17 + 0.09 * dropK) * Math.sqrt(chunk);
  fx.shape(seamBead, {
    name: 'bead',
    at: OPEN,
    dur: cycleDur,
    pos: (u) => {
      // Hangs right at the sagging belly, drooping lower as it swells, then snaps back to gather the next drop.
      const droop = u < 0.82 ? ease.in(u / 0.82) * 0.18 * dropK : 0;
      return [0, bellyY - 0.04 - droop];
    },
    size: (u) => {
      if (u < 0.8) return beadSize * (0.38 + 0.78 * ease.out(u / 0.8));
      const snap = clamp01((u - 0.8) / 0.2);
      const s = 1.16 * (1 - ease.in(snap));
      return flat && s < 0.3 ? 0 : beadSize * Math.max(0, s);
    },
    color: 'accent',
    color2: 'primary',
    color3: hot('bead'),
    glow: soft ? 0.92 : 0.1,
    alpha: flat ? (u) => (u < 0.92 ? 1 : 0) : keys([0, 0.45], [0.15, 0.95], [0.8, 1], [0.95, 0.2], [1, 0.45]),
    p: {
      radius: 0.5,
      stretch: (u) => (u < 0.82 ? 0.15 + 0.68 * ease.in(u / 0.82) : 0.15),
      bloom: soft ? 0.92 : 0,
    },
    close: closeBead,
  });

  // ---- 4. Drops (heavy drops falling with real gravity from the sagging seam + fine tarp drizzle spatter) ----
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const inked = fx.look.outline > 0 && !pix;
  const dropSize: readonly [number, number] = pix ? [0.062 * dropK, 0.092 * dropK] : [0.068 * dropK, 0.108 * dropK];
  const dropSizeOver = pix ? keys([0, 0.6], [0.15, 1], [0.82, 0.85], [1, 0]) : keys([0, 0.5], [0.14, 1], [0.85, 0.9], [1, 0.2]);
  const dropAlphaOver = pix ? undefined : fade(0.06, 0.22);

  // Heavy seam drops breaking free from the belly and accelerating downward under real positive gravity.
  // In inked flat themes use a round droplet mark with mild stretch so drops read as liquid beads rather than sharp spikes.
  fx.sprites({
    name: 'drops',
    sprite: inked ? 'mote' : 'spark',
    rate: Math.max(4, cycles * 3.5) * fx.intensity,
    life: [0.42, 0.5],
    from: { shape: 'line', from: [-0.18 * W, bellyY - 0.02], to: [0.18 * W, bellyY - 0.02] },
    dir: DOWN,
    spread: 0.1,
    speed: [0.35, 0.8],
    gravity: 5.4,
    drag: 0.4,
    rot: 'velocity',
    size: dropSize,
    aspect: pix ? 1 : inked ? [1.2, 1.55] : [2.0, 3.0],
    sizeOver: dropSizeOver,
    alphaOver: dropAlphaOver,
    color: onDark ? ['accent', 'primary', 'secondary'] : ['accent', 'primary'],
    glow: soft ? 0.88 : 0.1,
    close: shrinkOut,
  });

  // Fine drizzle rain beads spattering along the wet tarp folds (0 for none).
  if (fx.p.drizzle > 0) {
    fx.sprites({
      name: 'drops',
      sprite: 'mote',
      rate: fx.p.drizzle * fx.intensity,
      life: [0.38, 0.5],
      from: { shape: 'box', w: 0.92 * W, h: 0.35, at: [0, tarpCenterY + 0.15] },
      dir: DOWN,
      spread: 0.35,
      speed: [0.4, 1.0],
      gravity: 4.4,
      drag: 0.8,
      size: pix ? [0.042 * dropK, 0.065 * dropK] : [0.048 * dropK, 0.08 * dropK],
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      color: ['accent', 'primary'],
      glow: soft ? 0.78 : 0,
      close: shrinkOut,
    });
  }

  // ---- 5. Puddle (concentric wet tarmac ripple rings & tiny splash droplets where heavy drops land) ----
  const puddleSize = 1.2 * puddleR;
  if (flat) {
    fx.shape(solidRing, {
      name: 'puddle',
      at: OPEN,
      dur: cycleDur,
      space: 'ground',
      pos: [0, puddleY],
      size: puddleSize,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.84, ease.outCubic),
        width: keys([0, 0], [0.06, 0.095 * chunk], [0.85, 0], [1, 0]),
      },
      close: closeShape,
    });
  } else {
    fx.shape(ring, {
      name: 'puddle',
      at: OPEN,
      dur: cycleDur,
      space: 'ground',
      pos: [0, puddleY],
      size: puddleSize * ROOM,
      color: 'accent',
      color2: 'primary',
      glow: 0.88,
      alpha: keys([0, 0], [0.1, 0.94], [0.88, 0], [1, 0]),
      p: {
        radius: ramp(0.14 / ROOM, 0.84 / ROOM, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.035 / ROOM, ease.out),
        bloom: 0.85,
      },
      close: { size: closeIn, alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // Small upward-hopping splash droplets bouncing off the wet tarmac puddle with real gravity.
  fx.sprites({
    name: 'puddle',
    sprite: 'mote',
    rate: Math.max(4, cycles * 4) * fx.intensity,
    life: [0.28, 0.5],
    from: { shape: 'ring', r: 0.22 * puddleR, at: [0, puddleY] },
    dir: UP,
    spread: 1.5,
    speed: [0.85 * dropK, 1.55 * dropK],
    gravity: 5.5,
    drag: 0.9,
    size: pix ? [0.042 * dropK, 0.066 * dropK] : [0.048 * dropK, 0.078 * dropK],
    sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.78, 0.7], [1, 0]) : keys([0, 0.4], [0.2, 1], [1, 0.1]),
    alphaOver: pix ? undefined : fade(0.05, 0.35),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.8 : 0.1,
    close: shrinkOut,
  });

  // Brief final splash scatter on stop().
  fx.sprites({
    name: 'puddle',
    when: 'stop',
    sprite: 'mote',
    count: Math.round(6 * k),
    emit: 0.08,
    life: [0.16, 0.24],
    from: { shape: 'ring', r: 0.25 * puddleR, at: [0, puddleY] },
    dir: UP,
    spread: 1.4,
    speed: [0.8, 1.4],
    gravity: 5.2,
    drag: 1.2,
    size: pix ? [0.04, 0.065] : [0.048, 0.075],
    sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0),
    color: ['accent', 'primary'],
    glow: soft ? 0.8 : 0.1,
  });

  // ---- Feel & sound ----
  fx.feel({ at: 0, shake: 0.03 });
  fx.sound('rain', { loop: true, pitch: 0.92, volume: 0.45 });
  fx.sound('pop', { at: OPEN + 0.08, pitch: 1.32, volume: 0.38 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.85, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.parc-ferme-tarp-rows',
  title: 'Parc Ferme Tarp Rows',
  category: 'ambient',
  kind: 'drops',
  objects: ['tarp'],
  use: 'Rain beads gather in the sagging seam of a wet canvas tarp over a parked car, breaking free in steady heavy drops that ripple the sheet and tarmac puddle: place over a covered prop or shelter and stop when the rain clears.',
  find: {
    en: ['tarp', 'rain drip', 'parc ferme', 'car cover', 'canvas', 'wet sheet', 'puddle ripple', 'seam sag', 'rain ambient'],
    zh: ['篷布滴雨', '车罩', '雨滴涟漪', '湿篷布', '赛场雨夜', '积水波纹'],
  },
  events: ['weather.rain', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.6,
  center: [0, -0.1],
  extentMax: 4.5,
  elemental: true,
  source: 'parc-ferme-tarp-rows/tarp-seam-rain-drip',
  params: {
    tarpWidth: {
      default: 2.6,
      min: 1.5,
      max: 3.9,
      about: 'Width of the stretched canvas tarp sheet in units.',
    },
    seamSag: {
      default: 0.48,
      min: 0.15,
      max: 0.92,
      about: 'How deeply the rain-heavy tarp seam sags in the middle between folds, in units.',
    },
    dripRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Heavy raindrop cycles breaking free from the sagging seam per 2 s loop; rounded to a whole number so the loop has no jump.',
    },
    sheenGain: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Strength of the wet overhead mast-lamp specular sheen and surface ripples across the tarp folds.',
    },
    foldCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of draped canvas creases across the tarp sheet catching the rain light; rounded to a whole number.',
    },
    dropScale: {
      default: 1,
      min: 0.6,
      max: 1.65,
      about: 'Size of the gathering rain bead, falling drops and tarmac splash droplets.',
    },
    rippleReach: {
      default: 1.05,
      min: 0.55,
      max: 1.7,
      about: 'Radius of the wet tarmac puddle ripple ring where each heavy drop lands, in units.',
    },
    drizzle: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Fine rain beads spattering down off the wet tarp folds per second; 0 for none.',
    },
  },
  variants: {
    downpour: {
      about: 'A heavy overnight track storm: deeply sagged slate-blue tarp, brisk quadruple drips, wide puddle rings and thick spatter.',
      colors: ['#5cb8ff', '#223859', '#c2f0ff'],
      params: { seamSag: 0.85, dripRate: 4, rippleReach: 1.55, drizzle: 22, dropScale: 1.35 },
    },
    sodiumNight: {
      about: 'Under an amber parc ferme mast lamp: warm gold-lit wet folds, rich sheen and slow deliberate drips.',
      colors: ['#ffbe4d', '#54351d', '#fff0a6'],
      speed: 0.8,
      params: { sheenGain: 1.7, foldCount: 4, dripRate: 1, seamSag: 0.6, drizzle: 6 },
    },
    oilSheen: {
      about: 'A pit-lane puddle with rainbow oil-film sheen: emerald-violet wet folds, brisk triple drips and crisp teal ripples.',
      colors: ['#3fe8b8', '#48266e', '#d6ff5c'],
      params: { sheenGain: 1.6, dripRate: 3, foldCount: 5, rippleReach: 1.35 },
    },
    quietWatch: {
      about: 'A calm post-shower lull: taut narrow cover with gentle sheen, single slow drop, no drizzle and no ground puddle.',
      colors: ['#8fa8c2', '#394657', '#d9ebff'],
      speed: 0.7,
      params: { tarpWidth: 1.9, seamSag: 0.24, dripRate: 1, sheenGain: 0.6, drizzle: 0 },
      parts: { puddle: { off: true } },
    },
    shiftingLamp: {
      about: 'A warm lamplight sweeping across the wet canvas folds: copper-gold sheen with fast travelling highlights over deep draped creases and no ground puddle.',
      colors: ['#ff9e3d', '#2b170c', '#ffe8b0'],
      speed: 1.15,
      glow: 1.4,
      params: { tarpWidth: 3.1, seamSag: 0.68, dripRate: 4, sheenGain: 1.85, foldCount: 4, dropScale: 0.82, drizzle: 0 },
      parts: { puddle: { off: true }, tarp: { speed: 1.5 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

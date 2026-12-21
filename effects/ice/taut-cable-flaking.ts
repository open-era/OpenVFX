import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { tautCable } from '../../shapes/taut-cable.ts';

type Param =
  | 'span'
  | 'thickness'
  | 'sag'
  | 'rime'
  | 'count'
  | 'size'
  | 'drop'
  | 'spin'
  | 'drift';

// Four seconds: an exact whole number of drawings in stepped themes (60 at 15 fps, 48 at 12 fps).
const PERIOD = 4;
const RELEASE = 1;
const DRAG = 1.5;
const MOST = 260;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, thickness, sag, rime, count, size, drop, drift } = fx.p;
  const spin = calm ? 0 : fx.p.spin;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const halfSpan = span * 0.5;
  const halfX = halfSpan + 0.36 + 0.1 * size;
  const topY = sag + thickness * 1.8 + 0.26;
  const botY = -(drop + 0.32 + 0.12 * size);

  // ---- Cable shape framing: the quad hugs the catenary bow and its rime teeth.
  const halfH = Math.max(sag + thickness * 1.4, thickness * (1.35 + 3.75 * rime)) + 0.08;
  const halfW = halfSpan + thickness * 1.7 + 0.15;
  const reachU = halfSpan / halfH;
  const radU = thickness / halfH;
  const sagU = sag / halfH;
  const shiverU = (calm ? 0 : 0.007) / halfH;

  // ---- Scales
  const softBoost = 1 + 0.45 * fx.look.edge;
  const scale = size * (flat ? 0.78 : softBoost) * (calm ? 1.12 : 1) * (fx.look.theme.pixel ? 0.9 : 1.05);
  const puffScale = (0.75 + 0.45 * rime) * (calm ? 1.12 : 1);

  // Gravity scales with the fall height so flakes drift all the way down the drop; real gravity obeys io.gravity and io.wind.
  const heightScale = Math.max(0.55, drop / 4);
  const calmG = calm ? 0.82 : 1;
  const gMain = 4.25 * heightScale * calmG;
  const gChip = gMain * 1.08;
  const gDust = gMain * 0.72;
  const gPuff = gMain * 0.42;
  const gGlint = 1.55 * heightScale * calmG;

  // ---- Emission zone hugging the cable underside along its sagged run
  const emitW = span * 0.86;
  const emitH = 0.1 + thickness * 1.1 + rime * thickness * 1.2 + sag * 0.6;
  const emitY = sag * 0.3 - thickness * 0.35;
  const breezeDir = Math.atan2(-1, drift * 0.4);

  // ---- Rates with a soft in-air cap
  const spanFactor = (span / 4.6) * (0.7 + 0.3 * (drop / 4));
  const sheetRate = 8.0 * spanFactor * (0.7 + 0.3 * rime);
  const chipRate = 7.0 * spanFactor;
  const dustRate = 5.0 * spanFactor * (0.7 + 0.3 * rime);
  const puffRate = 2.0 * spanFactor * (0.5 + 0.5 * rime);
  const glintRate = 3.2 * spanFactor * (0.6 + 0.4 * rime);
  const rawInAir = (sheetRate * 2 + chipRate * 2 + dustRate * 2 + puffRate * 2 + glintRate * 1) * count;
  const k = count * fx.intensity * Math.min(1, MOST / Math.max(1e-6, rawInAir * fx.intensity));

  // ---- Bounds clipping: soft alpha in soft themes, crisp shrink in flat themes.
  const sideBand = Math.min(0.5, halfX * 0.2);
  const vertBand = Math.min(0.5, 0.32 + 0.05 * drop);
  const clipEdge = (p: Particle): void => {
    const ex = clamp01((halfX - Math.abs(p.x)) / sideBand);
    const ey = clamp01(Math.min(topY - p.y, p.y - botY) / vertBand);
    const e = ease.smooth(ex) * ease.smooth(ey);
    if (flat) {
      p.size *= e;
      if (e < 0.08) p.alpha = 0;
    } else {
      p.alpha *= e;
    }
  };

  const closeCurve = flat
    ? { size: keys([0, 1], [0.34, 0]) }
    : { size: keys([0, 1], [0.85, 0.25], [0.98, 0]), alpha: keys([0, 1], [0.65, 0.4], [0.95, 0]) };
  const sizeOver = flat
    ? keys([0, 0], [0.12, 1], [0.85, 0.92], [1, 0])
    : keys([0, 0.52], [0.12, 1.06], [0.85, 0.9], [1, 0.28]);
  const alphaOver = flat ? 1 : fade(0.12, 0.28);

  // ---- 1. Cold powder puffs knocked loose as the crust peels
  const puffColors: readonly Role[] = ['secondary', 'primary', 'accent'];
  fx.sprites({
    name: 'chillPuff',
    sprite: 'puff',
    rate: puffRate * k,
    life: [1, 2],
    from: { shape: 'box', w: emitW * 0.94, h: Math.max(0.16, emitH * 0.6), at: [0, emitY - 0.06] },
    dir: breezeDir,
    spread: 0.85,
    speed: [0.1, 0.38],
    gravity: [drift * gPuff * 0.4, -gPuff],
    drag: 1.9,
    size: flat
      ? [0.07 * puffScale, 0.125 * puffScale]
      : [0.19 * puffScale, 0.34 * puffScale],
    aspect: flat ? [1.5, 2.15] : [1.2, 1.75],
    sizeOver: flat
      ? keys([0, 0], [0.16, 1], [0.8, 0.86], [1, 0])
      : keys([0, 0.34], [0.24, 1], [0.76, 0.9], [1, 0.3]),
    rot: [0, TAU],
    spin: [-0.5 * spin, 0.5 * spin],
    color: puffColors,
    alpha: flat ? 1 : 0.34,
    alphaOver: flat ? 1 : fade(0.18, 0.34),
    glow: soft ? 0.22 : 0,
    each: clipEdge,
    close: closeCurve,
  });

  // ---- 2. Fine rime dust sifting down below the line
  const dustColors: readonly Role[] = ['primary', 'secondary', 'accent'];
  fx.sprites({
    name: 'rimeDust',
    sprite: 'mote',
    rate: dustRate * k,
    life: [1.2, 2],
    from: { shape: 'box', w: emitW, h: emitH, at: [0, emitY] },
    dir: breezeDir,
    spread: 0.7,
    speed: [0.15, 0.55],
    gravity: [drift * gDust * 0.45, -gDust],
    drag: DRAG,
    size: [0.07 * scale, 0.115 * scale],
    aspect: [1.1, 1.45],
    sizeOver,
    rot: [0, TAU],
    spin: [-1.3 * spin, 1.3 * spin],
    wobble: spin > 0 ? { amp: 0.2 * spin, freq: 1.25 } : undefined,
    color: dustColors,
    alpha: flat ? 1 : 0.76,
    alphaOver,
    glow: soft ? 0.46 : 0,
    each: clipEdge,
    close: closeCurve,
  });

  // ---- 3. Frosted taut cable (object part; leaves only the falling ice when objects are off)
  fx.shape(tautCable, {
    name: 'cable',
    pos: [0, 0],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: soft ? 0.32 + 0.26 * rime : 0,
    p: {
      reach: reachU,
      radius: radU,
      sag: sagU,
      rime,
      shiver: shiverU,
    },
    close: flat
      ? { size: keys([0, 1], [0.34, 0]) }
      : { size: keys([0, 1], [0.85, 0.35], [0.98, 0]), alpha: keys([0, 1], [0.65, 0.35], [0.95, 0]) },
  });

  // ---- 4. Hero ice plates peeling off the cable and tumbling down
  const sheetColors: readonly Role[] = ['core', 'accent', 'primary'];
  fx.sprites({
    name: 'frostSheets',
    sprite: 'shard',
    rate: sheetRate * k,
    life: [1.6, 2],
    from: { shape: 'box', w: emitW * 0.94, h: emitH * 0.85, at: [0, emitY] },
    dir: breezeDir,
    spread: 0.42,
    speed: [0.14, 0.46],
    gravity: [drift * gMain * 0.42, -gMain],
    drag: DRAG,
    size: [0.148 * scale, 0.238 * scale],
    aspect: [1.35, 2.25],
    sizeOver,
    rot: [0, TAU],
    spin: [-3 * spin, 3 * spin],
    wobble: spin > 0 ? { amp: 0.32 * spin, freq: 1.45 } : undefined,
    color: sheetColors,
    alpha: flat ? 1 : 0.95,
    alphaOver,
    glow: soft ? 0.68 : 0,
    each: clipEdge,
    close: closeCurve,
  });

  // ---- 5. Smaller ice chips and crumbs breaking away faster
  const chipColors: readonly Role[] = ['accent', 'primary', 'secondary'];
  fx.sprites({
    name: 'iceChips',
    sprite: 'shard',
    rate: chipRate * k,
    life: [1.4, 2],
    from: { shape: 'box', w: emitW, h: emitH * 1.05, at: [0, emitY] },
    dir: breezeDir,
    spread: 0.8,
    speed: [0.28, 0.75],
    gravity: [drift * gChip * 0.45, -gChip],
    drag: 1.35,
    size: [0.085 * scale, 0.145 * scale],
    aspect: [1.2, 1.72],
    sizeOver,
    rot: [0, TAU],
    spin: [-4 * spin, 4 * spin],
    wobble: spin > 0 ? { amp: 0.22 * spin, freq: 1.7 } : undefined,
    color: chipColors,
    alpha: flat ? 1 : 0.92,
    alphaOver,
    glow: soft ? 0.42 : 0,
    each: clipEdge,
    close: closeCurve,
  });

  // ---- 6. Sharp glints flashing where fresh ice lips crack open along the cable
  const glintColors: readonly Role[] = ['core', 'accent', 'primary'];
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glintRate * k,
    life: [0.5, 1],
    from: { shape: 'box', w: emitW * 0.92, h: Math.max(0.2, emitH * 0.8), at: [0, emitY + 0.05] },
    dir: breezeDir,
    spread: 0.9,
    speed: [0.1, 0.36],
    gravity: [drift * gGlint * 0.4, -gGlint],
    drag: 2.2,
    size: [0.098 * scale, 0.172 * scale],
    sizeOver: flat
      ? keys([0, 0], [0.3, 1], [0.72, 0.72], [1, 0])
      : keys([0, 0], [0.32, 1], [0.7, 0.75], [1, 0]),
    rot: [0, TAU],
    spin: [-1.4 * spin, 1.4 * spin],
    color: glintColors,
    alpha: 1,
    alphaOver: flat ? 1 : fade(0.18, 0.32),
    glow: soft ? 0.95 : 0,
    each: clipEdge,
    close: closeCurve,
  });

  fx.sound('wind', {
    loop: true,
    pitch: 1.5,
    volume: Math.min(1, 0.16 + 0.1 * count),
  });
}

export default defineEffect({
  id: 'ice.taut-cable-flaking',
  title: 'Ice flaking off taut cable',
  category: 'ice',
  kind: 'debris',
  objects: ['cable'],
  elemental: true,
  use: 'Place along a tight overhead or mooring cable while its rime crust cracks, peels and drops off the unbroken line.',
  find: {
    en: [
      'ice flaking off taut cable',
      'ice peeling off a taut cable',
      'ice sheets dropping off a tight wire',
      'rime cracking off a taut line',
      'frost shedding from a stretched cable',
      'ice falling from a taut rope',
    ],
    zh: ['绷紧缆绳上的冰片剥落', '缆绳掉冰', '冰从紧绷的缆索上剥落', '紧绷钢索落霜', '绳索结冰碎裂掉落'],
  },
  events: ['debuff.freeze', 'weather.snow', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.8,
  extentMax: 4.2,
  center: [0, -1.6],
  params: {
    span: { default: 4.6, min: 3.2, max: 6.6, about: 'Full length of the taut cable span in units.' },
    thickness: { default: 0.11, min: 0.07, max: 0.18, about: 'Radius of the cable and thickness of its ice crust in units.' },
    sag: { default: 0.12, min: 0, max: 0.42, about: 'Downward bow at the middle of the cable in units, 0 for a perfectly taut line.' },
    rime: { default: 0.75, min: 0.25, max: 1, about: 'How thickly lumpy rime and hanging ice teeth coat the cable.' },
    count: { default: 1, min: 0.45, max: 2.2, about: 'How thickly ice plates, chips, dust and glints shed off the line.' },
    size: { default: 1.15, min: 0.7, max: 1.8, about: 'Size scale of the peeling ice plates, chips and glints.' },
    drop: { default: 3.4, min: 2, max: 5.2, about: 'How far the shed ice falls below the cable before fading out, in units.' },
    spin: { default: 1, min: 0, max: 2, about: 'How strongly falling ice tumbles and flutters; 0 drops without tumbling.' },
    drift: { default: 0.2, min: -1, max: 1, about: 'Sideways breeze on the falling ice: negative blows left, 0 falls straight, positive blows right.' },
  },
  variants: {
    heavyCrust: {
      about: 'A thick, heavy rime crust shedding a few big slow slabs off a stout cable.',
      colors: ['#cfe8ff', '#5d7fa6', '#eaf7ff'],
      speed: 0.8,
      params: { rime: 0.95, thickness: 0.1, size: 1.35, drop: 4.8, count: 1.3, spin: 0.6, drift: 0.15, span: 5, sag: 0.18 },
    },
    windShear: {
      about: 'A gust whips a dense shower of small ice chips sideways off a long, taut line.',
      colors: ['#a9e2ff', '#2f6fa8', '#ffe9a8'],
      speed: 1.25,
      params: { count: 1.55, size: 0.8, drop: 3.6, spin: 1.8, drift: 0.65, rime: 0.45, span: 5.4, thickness: 0.072, sag: 0.2 },
    },
    glazedLine: {
      about: 'A slim, nearly bare line drops a few large glassy plates slowly, catching the light.',
      colors: ['#d8f4ff', '#3a79b8', '#9fe8ff'],
      glow: 1.15,
      speed: 0.85,
      params: { rime: 0.25, thickness: 0.072, count: 0.7, size: 1.55, drop: 4.4, spin: 0.5, drift: -0.1, span: 5.2, sag: 0.06 },
    },
    quickShed: {
      about: 'An almost straight cable snaps out a rapid burst of dense little chips in high spin.',
      colors: ['#9fd8ff', '#1f5e9c', '#d6f3ff'],
      speed: 1.35,
      params: { count: 2.1, size: 0.7, drop: 4.6, spin: 1.9, rime: 0.7, sag: 0, thickness: 0.07, span: 4.8, drift: -0.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { breathVeil, skiGoggles } from '../../shapes/smoke-goggle-fog-clearing.ts';

type Params =
  | 'veilDensity'
  | 'breathRate'
  | 'veilSpread'
  | 'goggleSize'
  | 'frostEdge'
  | 'breathPuffs'
  | 'beadRate'
  | 'glintAmount';

const UP = Math.PI / 2;
// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for a stutter-free seamless loop.
const PERIOD = 2;
// Opening breath bloom duration; standing looping layers take over seamlessly at OPEN.
const OPEN = 0.35;
// Release duration after stop(): top vents wipe the fog clear, lens gleams bright, then retracts cleanly.
const RELEASE = 0.6;
const ROOM = 1.25;

/** Goggle frame closing scale: holds clear while the vent wipe finishes, then smoothly retracts to 0. */
function goggleCloseSize(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.42) return 1;
    if (e >= 0.76) return 0;
    const s = 1 - ease.in((e - 0.42) / 0.34);
    return flat && s < 0.28 ? 0 : s;
  };
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const density = fx.p.veilDensity;
  const cycles = calm ? 0 : Math.round(fx.p.breathRate);
  const spread = fx.p.veilSpread;
  const goggleR = fx.p.goggleSize;
  const frost = fx.p.frostEdge;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const softBoost = soft ? 1.4 : 1;

  const phase = fx.rand.next();
  const halfW = 0.7;
  const halfH = 0.42;
  const goggleQuad = goggleR / halfW;
  const visorH = goggleQuad * halfH;

  const closeGoggle = goggleCloseSize(flat);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

  const goggleParams = { halfW, halfH, solid: flat ? 1 : 0, phase };
  const veilParams = { halfW, halfH, density, cycles, spread, frostEdge: frost, solid: flat ? 1 : 0, phase };

  // ---- Opening (0 .. OPEN): ski goggles settle in and warm breath fog blooms upward across the glass.
  const introScale = (u: number): number => 0.42 + 0.58 * ease.outCubic(u);
  fx.shape(skiGoggles, {
    name: 'goggles',
    loop: false,
    dur: OPEN,
    size: (u) => goggleQuad * introScale(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.14 : 0,
    p: { ...goggleParams, clearGleam: 0 },
  });
  fx.shape(breathVeil, {
    name: 'fogVeil',
    loop: false,
    dur: OPEN,
    size: (u) => goggleQuad * introScale(u),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.16 : 0,
    p: { ...veilParams, cycles: 0, grow: ramp(0.15, 1, ease.outCubic), clearWipe: 0 },
  });

  // ---- Standing hold (at: OPEN, seamless PERIOD loop): breath veil pulses slowly on the mirrored lens.
  fx.shape(skiGoggles, {
    name: 'goggles',
    at: OPEN,
    size: goggleQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.14 : 0,
    p: { ...goggleParams, clearGleam: 0 },
    close: {
      size: closeGoggle,
      p: { clearGleam: keys([0, 0], [0.06, 0.1], [0.42, 1], [1, 1]) },
    },
  });
  fx.shape(breathVeil, {
    name: 'fogVeil',
    at: OPEN,
    size: goggleQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.16 : 0,
    p: { ...veilParams, grow: 1, clearWipe: 0 },
    close: {
      size: (e) => (e >= 0.38 ? 0 : 1),
      p: { clearWipe: keys([0, 0], [0.36, 1], [1, 1]) },
    },
  });

  // Warm buoyant breath vapour puffs curling upward from the nose bridge (negative gravity = buoyancy).
  if (fx.p.breathPuffs > 0) {
    const liftMult = calm ? 0.5 : 1;
    fx.sprites({
      name: 'breath',
      sprite: 'puff',
      rate: fx.p.breathPuffs * n,
      life: [0.55, 1],
      from: { shape: 'box', w: goggleR * 0.78, h: visorH * 0.26, at: [0, -visorH * 0.45] },
      dir: UP,
      spread: 0.72,
      speed: [0.38 * liftMult, 0.92 * liftMult],
      gravity: -2.0 * liftMult,
      drag: 0.95,
      size: [0.15 * softBoost, 0.25 * softBoost],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.72, 0.85], [1, 0]) : keys([0, 0.3], [0.24, 1], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      wobble: calm ? undefined : { amp: 0.1, freq: 1.9 },
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.35 : 0.05,
      close: shrinkOut,
    });
  }

  // Condensation water beads forming along the lower goggle rim and trickling downward (positive gravity).
  if (fx.p.beadRate > 0) {
    fx.sprites({
      name: 'beads',
      sprite: 'mote',
      rate: fx.p.beadRate * n,
      life: [0.45, 1],
      from: { shape: 'line', from: [-goggleR * 0.72, -visorH * 0.55], to: [goggleR * 0.72, -visorH * 0.55] },
      dir: -UP,
      spread: 0.55,
      speed: [calm ? 0.1 : 0.2, calm ? 0.3 : 0.55],
      gravity: 2.0,
      drag: 0.8,
      size: [0.062 * softBoost, 0.105 * softBoost],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.2, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['core', 'accent', 'secondary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // Crisp alpine sun glints winking along the frosted goggle lens rim.
  if (fx.p.glintAmount > 0) {
    fx.sprites({
      name: 'glare',
      sprite: 'flare',
      rate: fx.p.glintAmount * 0.55 * n,
      life: [0.26, 0.5],
      from: { shape: 'box', w: goggleR * 1.45, h: visorH * 1.1 },
      speed: [0.06, 0.2],
      drag: 3,
      size: [0.09 * softBoost, 0.16 * softBoost],
      sizeOver: bump(0.3),
      alphaOver: pix ? undefined : bump(0.3),
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // Soft alpine sun/breath light.
  const breathe = pulse(Math.max(1, cycles));
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, 0.1],
    color: 'accent',
    intensity: (u) => 0.55 + (calm ? 0 : 0.25 * breathe(u)),
    radius: goggleR * 3.1,
    close: { alpha: keys([0, 1], [0.2, 1.35], [0.74, 0]) },
  });

  // ---- Vent-clear ending (when: 'stop'): top vents send a crisp fresh-air wipe & clear-lens shimmer ring.
  if (flat) {
    fx.shape(solidRing, {
      name: 'glare',
      when: 'stop',
      dur: 0.28,
      size: [goggleR * 1.32, visorH * 1.35],
      color: 'core',
      color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.32, 0.94, ease.outCubic), width: ramp(0.13 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'glare',
      when: 'stop',
      dur: 0.32,
      size: [goggleR * 1.28 * ROOM, visorH * 1.32 * ROOM],
      color: 'core',
      color2: 'accent',
      glow: 0.95,
      alpha: keys([0, 0.2], [0.25, 0.95], [1, 0]),
      p: { radius: ramp(0.3 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.12 / ROOM, 0.03 / ROOM, ease.out) },
    });
    fx.shape(glow, {
      name: 'glare',
      when: 'stop',
      at: 0.04,
      dur: 0.28,
      size: [goggleR * 1.1, visorH * 1.05],
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.6 * bump(0.28)(u),
      p: { power: 1.5 },
    });
  }

  // Fresh-air vent streaks sweeping downward off the top vent ports as the fog clears.
  if (fx.p.glintAmount > 0) {
    fx.sprites({
      name: 'glare',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(5, fx.p.glintAmount * 0.7) * k,
      emit: 0.08,
      life: [0.18, 0.3],
      from: { shape: 'line', from: [-goggleR * 0.68, visorH * 0.72], to: [goggleR * 0.68, visorH * 0.72] },
      dir: -UP,
      spread: 0.85,
      speed: [calm ? 0.9 : 1.8, calm ? 1.6 : 3.2],
      gravity: 1.8,
      drag: 1.8,
      size: [0.055 * softBoost, 0.09 * softBoost],
      aspect: [1.8, 3.2],
      sizeOver: keys([0, 1], [0.55, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // Breath-and-vent sound palette.
  fx.sound('whoosh', { volume: 0.35, pitch: 0.85 });
  fx.sound('rain', { loop: true, volume: 0.22, pitch: 0.75 });
  fx.sound('sweep', { when: 'stop', volume: 0.5, pitch: 1.3 });
  fx.sound('sparkle', { when: 'stop', at: 0.06, volume: 0.42, pitch: 1.25 });
}

export default defineEffect({
  id: 'smoke.goggle-fog-clearing',
  title: 'Goggle Fog Clearing',
  category: 'smoke',
  kind: 'fog',
  objects: ['goggles'],
  source: 'goggle-fog-clearing/ski-lens-breath-veil',
  use: 'Warm breath condenses into a breathing grey fog veil across the inside of mirrored ski goggles, holding until stopped when the top airflow vents wipe the lens gleaming clear.',
  find: {
    en: [
      'goggle fog clearing',
      'ski goggles fog',
      'breath veil',
      'lens condensation',
      'visor mist',
      'winter frost',
      'defogging vents',
      'condensation beads',
      'alpine glare',
    ],
    zh: ['滑雪镜起雾除雾', '护目镜哈气白雾', '镜片凝雾消散', '冬季镜面结霜', '风镜雾气清除', '水珠凝结'],
  },
  events: ['debuff.blind', 'weather.fog', 'debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  center: [0, 0.05],
  extentMax: 3.35,
  elemental: true,
  params: {
    veilDensity: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Thickness and opacity of the warm breath fog veil condensing inside the ski goggle lens.',
    },
    breathRate: {
      default: 1,
      min: 0,
      max: 3,
      about: 'Slow exhale cycles pulsing the fog veil per 2 s loop; 0 holds steady haze. Rounded to a whole number.',
    },
    veilSpread: {
      default: 0.85,
      min: 0.4,
      max: 1.35,
      about: 'How far across the inside of the ski goggle lens the condensation veil spreads.',
    },
    goggleSize: {
      default: 1.38,
      min: 0.75,
      max: 1.8,
      about: 'Half-width of the ski goggle frame and mirrored lens visor, in units.',
    },
    frostEdge: {
      default: 0.8,
      min: 0.2,
      max: 1.6,
      about: 'Strength of the crystalline frosted condensation rim hugging the inner goggle seal.',
    },
    breathPuffs: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Warm buoyant breath vapour puffs curling upward from the nose bridge per second; 0 for none.',
    },
    beadRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Condensation water beads trickling downward from the lower goggle rim per second; 0 for none.',
    },
    glintAmount: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Alpine sun glints on the lens and fresh-air vent streaks on clear; 0 for none.',
    },
  },
  variants: {
    alpineMirror: {
      about: 'Iridium orange-mirrored ski goggles breathing bright icy condensation under high alpine sun.',
      colors: ['#e3f6ff', '#2a3342', '#ff8c2e'],
      params: { veilDensity: 1.25, frostEdge: 1.35, glintAmount: 22, breathPuffs: 18 },
    },
    whiteoutFrost: {
      about: 'Heavy sub-zero glacier fog sealing nearly the whole lens with thick icy rim crystals and slow breath.',
      colors: ['#d4f0ff', '#163859', '#66d9ff'],
      params: { veilDensity: 1.75, veilSpread: 1.3, frostEdge: 1.55, breathRate: 1, beadRate: 6 },
      speed: 0.7,
    },
    steamyClimb: {
      about: 'Rapid heavy breathing on an uphill climb with dense rising vapour puffs and heavy condensation drips.',
      colors: ['#f0f4f8', '#3c4856', '#72e8b0'],
      params: { breathRate: 3, breathPuffs: 30, beadRate: 26, veilSpread: 1.1 },
    },
    lightMist: {
      about: 'Compact goggles with a delicate, lightly frosted breath haze and no rising vapour puffs.',
      params: { goggleSize: 0.88, veilDensity: 0.48, veilSpread: 0.55, breathPuffs: 0, beadRate: 6 },
      parts: { breath: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

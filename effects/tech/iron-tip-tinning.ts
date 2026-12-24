import { defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ironTipVeil } from '../../shapes/tech-iron-tip-tinning.ts';

type Param =
  | 'veilThickness'
  | 'matteLevel'
  | 'tipWidth'
  | 'tipSize'
  | 'flakeRate'
  | 'flakeFall'
  | 'specks'
  | 'glints';

// 2 seconds = 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.54;
const UP = Math.PI / 2;

/**
 * Closing curve over the release (0 at stop, 1 at end): draws cleanly to zero before the release finishes
 * so flat themes show no lingering grey ghost or stray pixel.
 */
function closeIn(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.74)));
}

/**
 * Shared builder for normal and reduced-motion plays. `calm` holds the oxide thinning breath gentle, slows falling
 * flakes and drifting dust, and keeps the bevelled iron tip silhouette and subtle bench sounds intact.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const S = fx.p.tipSize * k;
  const tipW = fx.p.tipWidth;
  const veil = fx.p.veilThickness;
  const matte = fx.p.matteLevel;
  const fall = fx.p.flakeFall;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightSoft = soft && fx.look.backdrop === 'light';
  const glintCore: Role = lightSoft ? 'accent' : 'core';

  // One slow oxide-thinning / bench-lamp breath per 2 s cycle.
  const breathe = pulse(1);
  const tipQuadW = S * 1.12;
  const tipQuadH = S * 1.24;
  const chiselW = Math.min(0.27, Math.max(0.065, 0.13 * tipW)) * tipQuadW;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const flatTipClose = flat
    ? { size: (e: number) => (closeIn(e) < 0.26 ? 0 : closeIn(e)) }
    : { size: closeIn };

  // ---- 1. Bevelled Soldering Iron Tip & Patchy Oxide Veil (`tip`).
  const introOpen = (u: number): number => 0.45 + 0.55 * ease.outBack(u);
  fx.shape(ironTipVeil, {
    name: 'tip', loop: false, dur: OPEN, size: [tipQuadW, tipQuadH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.3 * (1 - 0.45 * matte) : 0,
    alpha: flat ? 1 : (u) => (u < 1 ? fade(0.08, 0)(u) : 0),
    p: { tipW, veil, matte, breath: 0, open: introOpen },
  });
  fx.shape(ironTipVeil, {
    name: 'tip', at: OPEN, size: [tipQuadW, tipQuadH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.3 * (1 - 0.45 * matte) : 0,
    p: {
      tipW,
      veil,
      matte,
      breath: (u) => (calm ? 0.35 : 1) * breathe(u),
      open: 1,
    },
    close: flatTipClose,
  });

  // ---- 2. Exposed Bevel Edge Sheen (`sheen`): twin lamp-lit highlights hugging the exact conical bevel rim.
  const sheenW = (0.045 + 0.048 * (1 - 0.55 * matte)) * (flat ? Math.sqrt(chunk) : 1);
  const chiselHalfUv = Math.min(0.27, Math.max(0.065, 0.13 * tipW));
  const shoulderHalfUv = Math.min(0.52, Math.max(0.36, 0.34 + 0.09 * tipW));
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'sheen', at: OPEN,
      path: (s, u) => {
        const b = breathe(u);
        const y = tipQuadH * (-0.72 + 0.92 * s);
        const ny = (y / tipQuadH + 0.76) / 1.54;
        const t = Math.min(1, Math.max(0, ny / 0.7));
        const sm = t * t * (3 - 2 * t);
        const half = (chiselHalfUv + (shoulderHalfUv - chiselHalfUv) * sm) * tipQuadW;
        const x = side * (half * (0.94 + 0.03 * b));
        return [x, y];
      },
      width: (u) => sheenW * (0.78 + 0.32 * breathe(u)),
      taper: (s) => Math.sin(s * Math.PI),
      color: side < 0 ? ['secondary', 'accent', glintCore] : ['primary', 'accent', glintCore],
      alpha: flat ? 1 : (u) => (0.48 + 0.44 * (1 - 0.55 * matte)) * (0.78 + 0.22 * breathe(u)),
      glow: soft ? 0.88 * (1 - 0.38 * matte) : 0,
      segments: 12,
      close: flat
        ? { size: keys([0, 1], [0.42, 0.6], [0.54, 0]), alpha: keys([0, 1], [0.539, 1], [0.54, 0]) }
        : { size: keys([0, 1], [0.5, 0.5], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- 3. Shedding Oxide Flakes (`flakes`): small oxide chips peeling outward off the bevel edges and falling.
  const flakeRate = fx.p.flakeRate * n;
  const flakeSize = pix ? [0.062, 0.098] as const : [0.058, 0.102] as const;
  if (flakeRate > 0) {
    fx.sprites({
      name: 'flakes', sprite: 'shard', rate: flakeRate, life: [0.55, 1.0],
      from: { shape: 'box', w: chiselW * 3.0, h: tipQuadH * 0.45, at: [0, -tipQuadH * 0.38] },
      dir: -UP, spread: 2.1,
      speed: calm ? [0.35, 0.7] : [0.65, 1.35],
      drag: 1.8,
      gravity: (calm ? 1.8 : 3.5) * fall,
      size: flakeSize,
      aspect: [1.2, 2.2],
      rot: [0, 6.28],
      spin: calm ? [-1.4, 1.4] : [-4.5, 4.5],
      sizeOver: flat
        ? keys([0, 0.5], [0.16, 1], [0.68, 0.62], [0.72, 0])
        : keys([0, 0.35], [0.16, 1], [0.78, 0.65], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.36),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.38 : 0,
      close: shrinkOut,
    });
    // Small burst of oxide flakes loosening when the iron first settles under the bench lamp.
    fx.sprites({
      name: 'flakes', loop: false, sprite: 'shard', count: Math.max(3, Math.round(fx.p.flakeRate * 0.4)) * n,
      emit: 0.12, life: [0.35, 0.55],
      from: { shape: 'box', w: chiselW * 2.8, h: tipQuadH * 0.4, at: [0, -tipQuadH * 0.36] },
      dir: -UP, spread: 2.1, speed: [0.65, 1.3], drag: 1.9, gravity: 3.1 * fall,
      size: flakeSize, aspect: [1.2, 2.1], rot: [0, 6.28], spin: [-3.5, 3.5],
      sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.68, 0.6], [0.72, 0]) : keys([0, 0.3], [0.2, 1], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.4),
      color: ['secondary', 'primary'],
      glow: soft ? 0.38 : 0,
    });
    // Final flake-off scatter on stop.
    fx.sprites({
      name: 'flakes', when: 'stop', sprite: 'shard', count: Math.max(3, Math.round(fx.p.flakeRate * 0.45)) * n,
      emit: 0.1, life: [0.22, 0.32],
      from: { shape: 'box', w: chiselW * 2.6, h: tipQuadH * 0.38, at: [0, -tipQuadH * 0.36] },
      dir: -UP, spread: 2.2, speed: [0.7, 1.35], drag: 2.0, gravity: 2.9 * fall,
      size: flakeSize, aspect: [1.2, 2.0], rot: [0, 6.28], spin: [-3, 3],
      sizeOver: keys([0, 1], [0.65, 0.7], [0.85, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.4),
      color: ['secondary', 'accent'],
      glow: soft ? 0.38 : 0,
    });
  }

  // ---- 4. Drifting Metallic & Flux Specks (`specks`): buoyant fine dust lifting off the tip face.
  const speckRate = fx.p.specks * n;
  if (speckRate > 0) {
    fx.sprites({
      name: 'specks', sprite: 'mote', rate: speckRate, life: [0.65, 1.0],
      from: { shape: 'box', w: tipQuadW * 1.1, h: tipQuadH * 0.9, at: [0, -tipQuadH * 0.15] },
      dir: UP, spread: 1.45,
      speed: calm ? [0.2, 0.45] : [0.35, 0.8],
      drag: 1.1,
      gravity: -(calm ? 0.55 : 1.2),
      wobble: { amp: 0.08, freq: 1.4 },
      size: [0.055, 0.095],
      sizeOver: flat
        ? keys([0, 0.5], [0.2, 1], [0.66, 0.6], [0.7, 0])
        : keys([0, 0.3], [0.2, 1], [0.74, 0.7], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.38),
      color: [glintCore, 'accent', 'secondary'],
      glow: soft ? 0.85 : 0,
      close: shrinkOut,
    });
  }

  // ---- 5. Bench-Lamp Edge Glints (`glints`): crisp specular pinpoints catching the exposed bevel rim.
  const glintRate = fx.p.glints * n;
  const glintSize = pix ? [0.1, 0.155] as const : [0.105, 0.195] as const;
  if (glintRate > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', rate: glintRate, life: [0.45, 1.0],
      from: { shape: 'box', w: chiselW * 2.8, h: tipQuadH * 0.68, at: [0, -tipQuadH * 0.26] },
      speed: [0.04, 0.15], drag: 2.5,
      size: glintSize,
      sizeOver: flat
        ? keys([0, 0.35], [0.22, 1], [0.66, 0.6], [0.7, 0])
        : keys([0, 0.18], [0.22, 1], [0.72, 0.8], [1, 0]),
      rot: pix ? 0 : [0, 1.5],
      spin: calm || pix ? 0 : [-1.2, 1.2],
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.35),
      color: [glintCore, 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 6. Bench-Lamp Reflection Light & Subtle Tactile Sounds.
  fx.light({
    name: 'light', at: OPEN, pos: [0, -tipQuadH * 0.2], color: 'primary',
    intensity: (u) => (0.45 + 0.35 * (1 - 0.55 * matte) + 0.2 * breathe(u)),
    radius: S * 2.6,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });
  fx.sound('pop', { volume: 0.32, pitch: 0.88 });
  fx.sound('charge', { loop: true, volume: 0.22, pitch: 0.72 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.92 });
}

export default defineEffect({
  id: 'tech.iron-tip-tinning',
  title: 'Iron Tip Tinning',
  category: 'tech',
  kind: 'creep',
  objects: ['tip'],
  source: 'iron-tip-tinning/dull-oxide-veil-on-iron-tip',
  use: 'A worn soldering iron tip sits under a bench lamp with a patchy matte oxide veil flaking away along its bevel edges: play on the tip and stop when wiped clean or shelved.',
  find: {
    en: ['soldering iron', 'iron tip', 'tinning', 'oxide veil', 'oxide flakes', 'tarnish', 'solder bench', 'chisel tip', 'metal oxidation'],
    zh: ['烙铁头', '上锡', '氧化膜', '焊台', '氧化剥落', '电烙铁', '金属氧化'],
  },
  events: ['fire.burn', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  center: [0, -0.2],
  // At max params (tipSize 1.9, tipWidth 1.65, flakeFall 1.8) the chisel tip and falling oxide flakes stay within 3.6 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    veilThickness: { default: 0.65, min: 0.15, max: 1.0, about: 'Coverage of the patchy matte oxide veil over the tip face: 0.15 leaves mostly bare metal, 1 coats the face.' },
    matteLevel: { default: 0.65, min: 0.1, max: 1.0, about: 'How dull and matte the oxide film reads under the bench light: 0.1 is glossy tinned metal, 1 is flat matte.' },
    tipWidth: { default: 1.0, min: 0.55, max: 1.65, about: 'Width of the chisel iron working face: 0.55 is a fine needle tip, 1.65 a broad chisel.' },
    tipSize: { default: 1.15, min: 0.65, max: 1.9, about: 'Overall scale of the soldering iron tip in units.' },
    flakeRate: { default: 12, min: 0, max: 30, about: 'Oxide flakes peeling off the tip edges and falling per second; 0 for none.' },
    flakeFall: { default: 1.0, min: 0.45, max: 1.8, about: 'Gravity and fall speed of the shedding oxide flakes.' },
    specks: { default: 10, min: 0, max: 28, about: 'Fine metallic and flux specks drifting around the tip per second; 0 for none.' },
    glints: { default: 6, min: 0, max: 20, about: 'Bench-lamp specular glints catching the exposed bevel edge per second; 0 for none.' },
  },
  variants: {
    coldOxide: {
      about: 'A cold, heavily oxidised bench tip: thick chalky slate veil shedding steady dark flakes with almost no sheen.',
      colors: ['#8f9aa8', '#3c434d', '#d2dce6', '#f2f6fa'],
      params: { veilThickness: 0.95, matteLevel: 1.0, flakeRate: 20, glints: 2, specks: 6 },
      speed: 0.8,
    },
    freshTin: {
      about: 'Freshly wetted molten tin: bright mirror-silver chisel face with minimal oxide veil, crisp glints and few flakes.',
      colors: ['#c4e8ff', '#4b6c8c', '#fff6c4', '#ffffff'],
      params: { veilThickness: 0.2, matteLevel: 0.15, tipWidth: 1.3, glints: 18, flakeRate: 3, specks: 14 },
    },
    copperCore: {
      about: 'Overheated copper-cored chisel tip: warm bronze-orange bare metal flaking off scorched crusts fast.',
      colors: ['#f08742', '#6b2a14', '#ffe07a', '#fff7db'],
      params: { tipWidth: 1.45, veilThickness: 0.72, flakeRate: 26, flakeFall: 1.45, specks: 22 },
      speed: 1.2,
    },
    needlePoint: {
      about: 'A fine precision needle tip: slender profile with gentle metallic glints and no falling flakes.',
      scale: 0.82,
      params: { tipWidth: 0.58, tipSize: 0.9, veilThickness: 0.5, flakeRate: 0, glints: 12, specks: 12 },
      parts: { flakes: { off: true } },
    },
    heavyChisel: {
      about: 'A wide industrial grounding iron: huge broad chisel face shedding a heavy cascade of oxide scales.',
      colors: ['#7ab8ff', '#253966', '#9cf7ff', '#ffffff'],
      params: { tipSize: 1.65, tipWidth: 1.6, veilThickness: 0.85, flakeRate: 28, flakeFall: 1.6, glints: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

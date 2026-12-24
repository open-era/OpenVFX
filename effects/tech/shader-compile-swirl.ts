import { bump, defineEffect, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { compileTurnstileFrame, permutationTileGrid } from '../../shapes/tech-shader-compile-swirl.ts';

type Params =
  | 'tileCount'
  | 'spinSpeed'
  | 'lockDelay'
  | 'latticeSize'
  | 'swirlWidth'
  | 'ringDetail'
  | 'lockSparks'
  | 'compileMotes';

/** Seamless 2 s loop period (exact integer frame count in 15 fps toon and 12 fps pixel). */
const PERIOD = 2;

/** Shared builder for normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const R = fx.p.latticeSize * k;
  const gridN = Math.round(fx.p.tileCount);
  const spinTurns = Math.round(fx.p.spinSpeed);
  const lockFrac = fx.p.lockDelay;
  const swirlW = fx.p.swirlWidth * k;
  const detail = fx.p.ringDetail;
  const phase0 = fx.rand.angle();

  // Clean release closing curves: tiles tuck away cleanly ahead of the outer frame; quad size also closes to 0
  // right after shader cutoff so flat themes exit with zero ink hash, zero ghost, and zero pop at the end!
  const frameClose = flat
    ? { size: keys([0, 1], [0.56, 1], [0.7, 0]), p: { close: keys([0, 1], [0.56, 0]) } }
    : { size: keys([0, 1], [0.64, 0.2], [0.76, 0]), alpha: keys([0, 1], [0.56, 0]), p: { close: keys([0, 1], [0.64, 0]) } };
  const tileClose = flat
    ? { size: keys([0, 1], [0.46, 1], [0.6, 0]), p: { close: keys([0, 1], [0.46, 0]) } }
    : { size: keys([0, 1], [0.56, 0.2], [0.68, 0]), alpha: keys([0, 1], [0.52, 0]), p: { close: keys([0, 1], [0.56, 0]) } };
  const ribbonClose = {
    size: keys([0, 1], [0.48, 0]),
    alpha: keys([0, 1], [0.52, 0]),
  };
  const spriteClose = flat
    ? { size: keys([0, 1], [0.35, 0]) }
    : { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.46, 0]) };

  // Generous quad half-size so outer bezel glow & ink outlines never clip.
  const quadR = R * 1.28;

  // ---- 1. Outer rotating turnstile bezel & octagonal compile frame ----
  fx.shape(compileTurnstileFrame, {
    name: 'latticeFrame',
    size: quadR,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.45,
    close: frameClose,
    p: {
      radius: 0.8,
      turns: calm ? 0 : 1,
      sweep: 0,
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. N x N permutation tile grid (each tile carries a distinct ring pattern & locks in turn) ----
  fx.shape(permutationTileGrid, {
    name: 'tileMatrix',
    size: quadR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.55,
    close: tileClose,
    p: {
      gridN,
      span: 0.6,
      spinTurns,
      lockFrac,
      detail,
      animate: calm ? 0 : 1,
      close: 1,
      solid: flat ? 1 : 0,
      specBoost: own('tileMatrix') ? 0 : 1,
    },
  });

  // ---- 3. Orbiting shader-pipeline swirl ribbons around the turnstile rim ----
  // Integer orbit turns per 2 s period so the loop closes seamlessly at U = 0 and U = 1.
  const orbitTurns = calm ? 0 : Math.max(1, Math.round(spinTurns * 0.5));
  const arcSpan = 1.45;
  for (let i = 0; i < 2; i += 1) {
    const baseAngle = phase0 + i * Math.PI;
    const orbitR = R * (1.06 + i * 0.08);
    const dir = i === 0 ? 1 : -1;
    fx.ribbon({
      name: 'swirlArcs',
      path: (s, u) => {
        const a = baseAngle + dir * (u * orbitTurns * TAU + lerp(-arcSpan * 0.5, arcSpan * 0.5, s));
        return [Math.cos(a) * orbitR, Math.sin(a) * orbitR];
      },
      head: 1,
      tail: 0,
      width: (u) => swirlW * (0.85 + 0.15 * Math.cos(u * TAU + i * Math.PI)),
      taper: (s) => Math.sin(s * Math.PI),
      color: own('swirlArcs')
        ? ['primary', 'secondary']
        : flat
          ? i === 0
            ? 'accent'
            : 'primary'
          : i === 0
            ? ['accent', hot('swirlArcs'), 'primary']
            : ['primary', hot('swirlArcs'), 'accent'],
      alpha: flat ? 1 : 0.92,
      glow: 0.85,
      segments: 20,
      close: ribbonClose,
    });
  }

  // ---- 4. Crisp compile-lock sparks kicked off as tiles snap into place ----
  // Max life 0.5 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.lockSparks >= 0.5) {
    fx.sprites({
      name: 'lockSparks',
      sprite: 'spark',
      rate: fx.p.lockSparks * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'box', w: R * 1.45, h: R * 1.45 },
      speed: calm ? [0.35, 0.8] : [0.85, 2.05],
      drag: 3.4,
      gravity: 2.6,
      size: pixel ? [0.055, 0.085] : [0.055, 0.1],
      aspect: pixel ? [1, 1.35] : [1.8, 3.2],
      rot: pixel ? 0 : 'velocity',
      sizeOver: fall(0.32),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: own('lockSparks') ? ['primary', 'secondary'] : [hot('lockSparks'), 'primary', 'secondary'],
      glow: 0.9,
      close: spriteClose,
    });
  }

  // ---- 5. Buoyant data-glint flares rising from the humming turnstile rim ----
  // Max life 1.0 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.compileMotes >= 0.5) {
    fx.sprites({
      name: 'compileMotes',
      sprite: 'flare',
      rate: fx.p.compileMotes * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: R * 1.04 },
      speed: calm ? [0.1, 0.25] : [0.22, 0.55],
      orbit: calm ? 0 : [0.45, 0.95],
      drag: 1.8,
      gravity: -1.45,
      size: [0.08, 0.145],
      sizeOver: bump(0.38),
      ...(flat ? {} : { alphaOver: bump(0.4) }),
      spin: calm || pixel ? 0 : [-2.2, 2.2],
      color: own('compileMotes') ? ['primary', 'secondary'] : [hot('compileMotes'), 'accent'],
      glow: 0.95,
      close: spriteClose,
    });
  }

  // ---- 6. Steady pulsing compile-hum light ----
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => 0.72 + 0.22 * Math.sin(u * TAU),
    radius: Math.max(2.4, R * 2.1),
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- Sounds & subtle stop feel ----
  fx.sound('charge', { loop: true, pitch: 0.85 + 0.1 * spinTurns, volume: 0.62 });
  fx.sound('sparkle', { at: 0.45, pitch: 1.1, volume: 0.42 });
  fx.sound('sparkle', { at: 1.45, pitch: 1.24, volume: 0.42 });
  fx.sound('pop', { when: 'stop', volume: 0.58 });
  if (!calm) {
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'tech.shader-compile-swirl',
  title: 'Shader Compile Swirl',
  category: 'tech',
  kind: 'orbit',
  objects: ['latticeFrame'],
  use: 'A looping lattice of ring-patterned permutation tiles spins and locks into place during shader warm-up, loading, or calibration; place it where the compile indicator sits.',
  find: {
    en: ['shader compile', 'loading swirl', 'permutation tiles', 'turnstile lattice', 'calibration grid', 'warm up spinner', 'tech loader', 'tile spin'],
    zh: ['着色器编译', '加载漩涡', '排列方块', '校准网格', '预热旋转', '科技加载'],
  },
  events: ['charge.gather', 'ui.target', 'portal.open'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0.2,
  extent: 2.1,
  extentMax: 3.05,
  elemental: true,
  source: 'shader-compile-swirl/permutation-tile-turnstile-hum',
  params: {
    tileCount: {
      default: 4,
      min: 2,
      max: 5,
      about: 'Grid side length of permutation tiles across the lattice (4 draws 4x4 = 16 tiles); rounded to a whole number.',
    },
    spinSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Whole rotations each permutation tile makes during its spin-in window per 2 s loop; rounded to a whole number.',
    },
    lockDelay: {
      default: 0.42,
      min: 0.12,
      max: 0.78,
      about: 'Share of each 2 s loop cycle a tile stays locked steady in its square before turning again.',
    },
    latticeSize: {
      default: 1.35,
      min: 0.75,
      max: 2.05,
      about: 'Half-size radius of the permutation tile lattice and outer turnstile bezel, in units.',
    },
    swirlWidth: {
      default: 0.11,
      min: 0.04,
      max: 0.22,
      about: 'Thickness of the orbiting shader-pipeline swirl ribbons around the turnstile, in units.',
    },
    ringDetail: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Line weight and prominence of the distinct ring permutation patterns etched on each tile.',
    },
    lockSparks: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Crisp compile-lock sparks kicked off as tiles snap into their sockets per second; 0 for none.',
    },
    compileMotes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Buoyant data-glint flares rising from the humming turnstile rim per second; 0 for none.',
    },
  },
  variants: {
    amberCache: {
      about: 'Warm amber-and-gold kiln shader warm-up with bold 3x3 ring glyphs and steady rising motes.',
      colors: ['#ffb84d', '#8c3b16', '#fff29c', '#ffffff'],
      params: { tileCount: 3, ringDetail: 1.5, lockDelay: 0.55, compileMotes: 22 },
    },
    turboCompile: {
      about: 'High-speed 5x5 permutation rush in electric cyan-magenta with rapid spins, thick swirl arcs and intense lock sparks.',
      colors: ['#38e8ff', '#4b2be0', '#ff4fd8'],
      speed: 1.35,
      params: { tileCount: 5, spinSpeed: 4, lockDelay: 0.18, swirlWidth: 0.18, lockSparks: 36 },
    },
    emeraldTerminal: {
      about: 'Retro phosphor-green 4x4 shader matrix with crisp medium cadence and slender orbital arcs.',
      colors: ['#4dff88', '#145c38', '#d2ff70'],
      params: { tileCount: 4, spinSpeed: 2, lockDelay: 0.62, swirlWidth: 0.07, lockSparks: 10 },
    },
    compactLoader: {
      about: 'A small, quiet 2x2 corner loading spinner with thin arcs and no flying sparks or rising motes.',
      params: { tileCount: 2, latticeSize: 0.85, swirlWidth: 0.06, lockSparks: 0, compileMotes: 0 },
      volume: 0.5,
    },
    monolithGrid: {
      about: 'A large, stately slow-turning violet-gold lattice with thick pipeline arcs and long calm lock holds.',
      colors: ['#a78bfa', '#3b1d7a', '#ffd166'],
      speed: 0.75,
      params: { latticeSize: 1.9, tileCount: 4, spinSpeed: 1, lockDelay: 0.72, swirlWidth: 0.19, ringDetail: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

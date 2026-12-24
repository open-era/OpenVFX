import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { fractureGlint, sandstoneShell } from '../../shapes/destruction-sandstone-shell-crumble.ts';

type Params =
  | 'crackLength'
  | 'glintStrength'
  | 'shellSize'
  | 'crackWidth'
  | 'strataBands'
  | 'crumbleSpread'
  | 'chipCount'
  | 'dustCount';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const cLen = fx.p.crackLength;
  const glint = fx.p.glintStrength;
  const size = fx.p.shellSize;
  const cW = fx.p.crackWidth;
  const strata = Math.round(fx.p.strataBands);
  const spread = fx.p.crumbleSpread;
  const chips = Math.round(fx.p.chipCount);
  const dust = Math.round(fx.p.dustCount);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const quadSize = size * 1.38;

  // 1. Stratified carved sandstone shell splitting along branching hairline fractures and crumbling away.
  fx.shape(sandstoneShell, {
    name: 'shell',
    at: 0,
    dur: calm ? 0.74 : 0.80,
    size: quadSize,
    color: 'primary',
    color2: own('shell') ? 'primary' : 'secondary',
    color3: own('shell') ? 'primary' : 'accent',
    glow: soft ? 0.28 : 0,
    alpha: flat ? 1 : keys([0, 0.35], [0.06, 1], [0.84, 1], [1, 0]),
    p: {
      progress: calm ? ramp(0.04, 0.98, ease.inOut) : ramp(0.02, 1, ease.inOut),
      crackLen: cLen,
      crackW: cW,
      glint,
      strata,
      split: calm ? spread * 0.55 : spread,
    },
  });

  // 2. Dusk-light specular glint running along the primary diagonal hairline crack and flashing at its fork.
  const glintSize = size * (0.48 + 0.24 * glint);
  fx.shape(fractureGlint, {
    name: 'seamGlint',
    at: 0.12,
    dur: calm ? 0.38 : 0.44,
    pos: [-0.03 * size, 0.04 * size],
    size: glintSize,
    color: 'primary',
    color2: hot('seamGlint'),
    color3: own('seamGlint') ? 'primary' : 'accent',
    glow: soft ? 0.88 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.22, 1], [0.68, 0.9], [1, 0]),
    p: {
      radius: keys([0, 0.08], [0.34, 0.64], [0.65, 0.48], [0.92, 0.04], [1, 0]),
      width: keys([0, 0.025], [0.32, 0.075], [0.70, 0.05], [0.94, 0]),
      streak: keys([0, 0.12], [0.34, Math.min(0.82, 0.56 * cLen + 0.18)], [0.76, 0.45], [0.94, 0]),
    },
  });

  fx.light({
    name: 'seamGlint',
    at: 0.10,
    dur: 0.52,
    pos: [-0.02 * size, 0.04 * size],
    color: own('seamGlint') ? 'primary' : 'accent',
    intensity: keys([0, 0.1], [0.38, 1.45 * glint * k], [0.75, 0.45 * glint * k], [1, 0]),
    radius: size * 2.5,
  });

  // 3. Angular sandstone chips breaking loose along the widening fissures and tumbling outward (real gravity!).
  const chipN = Math.round(chips * k * (calm ? 0.5 : 1));
  if (chipN > 0) {
    fx.sprites({
      name: 'stoneChips',
      at: 0.26,
      emit: 0.24,
      sprite: 'shard',
      count: chipN,
      life: [0.24, 0.36],
      from: {
        shape: 'line',
        from: [-0.46 * size, 0.58 * size],
        to: [0.46 * size, -0.58 * size],
      },
      speed: calm ? [0.55 * spread, 1.15 * spread] : [1.05 * spread, 2.35 * spread],
      drag: 1.4,
      gravity: 3.7,
      spin: calm ? [-2, 2] : [-8.5, 8.5],
      size: [0.085 * Math.sqrt(size), 0.155 * Math.sqrt(size)],
      aspect: [1.1, 1.9],
      sizeOver: keys([0, 0.85], [0.2, 1], [0.82, 0.72], [1, 0]),
      alphaOver: flat ? 1 : fall(0.55, ease.out),
      color: own('stoneChips') ? ['primary'] : ['primary', 'secondary', 'accent'],
      glow: soft ? 0.38 : 0,
    });
  }

  // 4. Dry ochre sandstone dust puffs escaping from the widening fracture seams and drifting outward.
  const dustN = Math.round(dust * k * (calm ? 0.5 : 1));
  if (dustN > 0) {
    fx.sprites({
      name: 'dustPuffs',
      at: 0.22,
      emit: 0.28,
      sprite: 'puff',
      count: dustN,
      life: [0.24, 0.36],
      from: {
        shape: 'line',
        from: [-0.44 * size, 0.54 * size],
        to: [0.44 * size, -0.54 * size],
      },
      speed: calm ? [0.35 * spread, 0.8 * spread] : [0.65 * spread, 1.55 * spread],
      drag: 2.4,
      gravity: 0.7,
      spin: [-2.5, 2.5],
      size: [0.115 * Math.sqrt(size), 0.21 * Math.sqrt(size)],
      sizeOver: keys([0, 0.45], [0.28, 1], [0.82, 0.68], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0], [0.2, 0.78], [0.7, 0.50], [1, 0]),
      color: own('dustPuffs') ? ['primary'] : ['secondary', 'primary', 'accent'],
      glow: soft ? 0.28 : 0,
    });
  }

  // 5. Mineral quartz sparks ticking off the branching hairline crack as dusk light hits the fresh edge.
  const sparkN = Math.max(4, Math.round((8 + 8 * glint) * k * (calm ? 0.45 : 1)));
  fx.sprites({
    name: 'quartzSparks',
    at: 0.14,
    emit: 0.28,
    sprite: 'spark',
    count: sparkN,
    life: [0.20, 0.34],
    from: {
      shape: 'line',
      from: [-0.36 * size, 0.44 * size],
      to: [0.36 * size, -0.44 * size],
    },
    speed: calm ? [0.6, 1.3] : [1.2 * spread, 2.4 * spread],
    drag: 3.1,
    gravity: -0.85,
    rot: 'velocity',
    size: [0.05 * Math.sqrt(size), 0.088 * Math.sqrt(size)],
    aspect: flat ? [1.2, 1.8] : [2.2, 3.8],
    sizeOver: keys([0, 0.85], [0.22, 1], [0.82, 0.25], [1, 0]),
    alphaOver: flat ? 1 : fall(0.4, ease.out),
    color: own('quartzSparks') ? ['primary'] : [hot('quartzSparks'), 'accent', 'primary'],
    glow: soft ? 0.92 : 0,
  });

  // Crisp fracture snap, dry stone crumble and subtle camera shudder.
  if (!calm) {
    fx.feel({ at: 0.16, shake: 0.08 });
    fx.feel({ at: 0.38, shake: 0.12, zoom: 0.018 });
  }
  fx.sound('hit', { at: 0.10, pitch: 1.25, volume: 0.72 });
  fx.sound('heavy', { at: 0.34, pitch: 0.82, volume: 0.78 });
  fx.sound('sparkle', { at: 0.24, pitch: 1.05, volume: 0.55 });
}

export default defineEffect({
  id: 'destruction.sandstone-shell-crumble',
  title: 'Sandstone Shell Crumble',
  category: 'destruction',
  kind: 'branch',
  objects: ['shell'],
  source: 'sandstone-shell-crumble/sandstone-hairline-first-crack',
  use: 'Play on a stone statue, petrified enemy or desert monolith when its outer sandstone shell cracks along branching hairlines, catches dusk light and crumbles away.',
  find: {
    en: ['sandstone', 'stone crumble', 'shell crack', 'hairline fracture', 'statue break', 'ochre dust', 'petrify break', 'desert rock', 'fissure'],
    zh: ['砂岩崩解', '石壳碎裂', '发丝裂纹', '雕像破壳', '赭色尘土', '石化碎裂'],
  },
  events: ['break.stone', 'shield.break'],
  timing: 'once',
  duration: 0.88,
  extent: 1.95,
  extentMax: 3.3,
  elemental: true,
  params: {
    crackLength: {
      default: 1,
      min: 0.45,
      max: 1.5,
      about: 'How far the main hairline fracture and its diagonal branches race across the sandstone shell.',
    },
    glintStrength: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Brightness and reach of the dusk light catching along the cracked stone lips and seam flash.',
    },
    shellSize: {
      default: 1.2,
      min: 0.72,
      max: 1.75,
      about: 'Overall scale of the carved stratified sandstone shell monolith, in units.',
    },
    crackWidth: {
      default: 1,
      min: 0.5,
      max: 1.9,
      about: 'Width of the jagged fracture fissures opening between the crumbling stone plates.',
    },
    strataBands: {
      default: 5,
      min: 2,
      max: 9,
      about: 'Number of horizontal sedimentary sandstone bands carved across the shell; rounded to a whole number.',
    },
    crumbleSpread: {
      default: 1,
      min: 0.4,
      max: 1.7,
      about: 'How far the cracked stone plates separate and fling chips outward as the shell crumbles.',
    },
    chipCount: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Number of angular sandstone chips breaking loose and tumbling from the fissures; 0 for none.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of dry ochre dust puffs escaping along the cracking stone seams; 0 for none.',
    },
  },
  variants: {
    duskOchre: {
      about: 'Warm desert sunset sandstone: terracotta and pale ochre strata, golden seam glint, rich chips and ochre dust.',
      colors: ['#d97b38', '#e6cba0', '#ffd86b'],
      params: { crackLength: 1.25, glintStrength: 1.45, strataBands: 6, chipCount: 28, dustCount: 24 },
    },
    bleachedLimestone: {
      about: 'Pale moonlit temple limestone: tall ivory and slate stele, crisp fine hairlines, cool glint and minimal dry dust.',
      colors: ['#d6dce6', '#8d9cb0', '#7ee6ff'],
      params: { shellSize: 1.48, crackWidth: 0.62, strataBands: 8, dustCount: 4, chipCount: 14 },
    },
    obsidianFault: {
      about: 'Volcanic dark basalt fault: blazing ember seam glint, wide heavy fissure, forceful chip scatter and brisk break.',
      colors: ['#4b4463', '#2d283d', '#ff6b2b'],
      speed: 1.25,
      params: { crackWidth: 1.7, glintStrength: 1.75, crumbleSpread: 1.5, chipCount: 34, strataBands: 3 },
    },
    silentHairline: {
      about: 'Quiet dusk micro-fracture: delicate short crack, soft low glint, unhurried pace and zero loose chips or dust.',
      colors: ['#c49a6c', '#dfd1bd', '#f0c987'],
      speed: 0.78,
      params: { crackLength: 0.55, crackWidth: 0.55, glintStrength: 0.5, chipCount: 0, dustCount: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fissureCut, fissureMoss, fissureSlab } from '../../shapes/moss-fissure-spread.ts';

type Params =
  | 'radius' | 'arms' | 'crackWidth' | 'branches' | 'creep' | 'spreadTime'
  | 'tufts' | 'tuftSize' | 'spores' | 'sporeSize' | 'grit';

const DURATION = 2.9;
/** Seconds the fissure takes to open across the stone. */
const OPEN = 0.55;
/** Seconds before the moss begins creeping out of the crack. */
const START = 0.18;
/** Seconds the moss holds before receding back into the fissure. */
const HOLD = 2.05;
/** Seconds the moss takes to recede. */
const RECEDE = 0.45;
/** Seconds the stone and moss begin their final fade. */
const FADE = 2.5;
/** Seconds the final fade takes. */
const OUT = 0.34;

function make(fx: Fx<Params>): void {
  const { radius, arms, crackWidth, branches, creep, spreadTime, tufts, tuftSize, spores, sporeSize, grit } = fx.p;
  const R = radius;
  const n = Math.max(3, Math.round(arms));
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const tOf = (u: number): number => u * DURATION;

  // Shared progress curves: the fissure opens from the centre out, the moss fills it and creeps across
  // the stone, holds, then recedes back toward the crack before everything fades.
  const reach = (u: number): number => ease.outCubic(clamp01(tOf(u) / OPEN));
  const growOf = (t: number): number => {
    const x = clamp01((t - START) / Math.max(0.05, spreadTime));
    return 0.45 * x + 0.55 * ease.inOut(x);
  };
  const recOf = (t: number): number => 1 - ease.inOut(clamp01((t - HOLD) / RECEDE));
  const front = (u: number): number => creep * growOf(tOf(u)) * recOf(tOf(u));
  const fadeAt = (t: number): number => 1 - ease.inOut(clamp01((t - FADE) / OUT));
  const out = (u: number): number => fadeAt(tOf(u));

  // ---- 1. The broken rock slab the fissure splits and the moss grows across.
  fx.shape(fissureSlab, {
    name: 'slab', space: 'ground', dur: DURATION, size: R,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: out,
    p: { rim: 0.1, grain: grit, strata: 1 },
  });

  // ---- 2. The velvety lobed mat of moss creeping out of the fissure over the rock.
  fx.shape(fissureMoss, {
    name: 'moss', space: 'ground', dur: DURATION, size: R,
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.08 : 0.03,
    alpha: out,
    p: { open: reach, front, jag: 1, forks: branches, arms: n, ph: phase, grain: grit, lobe: 1, edgeGlow: 0.85 },
  });

  // ---- 3. The jagged fissure cutting across the stone and the moss, with chipped lips and a dark crevice.
  fx.shape(fissureCut, {
    name: 'fissures', space: 'ground', dur: DURATION, size: R,
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.1 : 0.03,
    alpha: out,
    p: { open: reach, width: crackWidth, jag: 1, forks: branches, arms: n, ph: phase, lip: 1 },
  });

  // ---- 4. Rounded cushions of moss rising from the colonized stone as solid clumps.
  const tuftAt = 0.3;
  const tuftDur = FADE - tuftAt;
  fx.mesh({
    name: 'cushions', geometry: 'chunks', at: tuftAt, dur: tuftDur,
    count: Math.max(4, Math.round(tufts * fx.intensity)), radius: R * 0.4,
    pos: [0, 0, tuftSize * 0.55],
    size: (u) => tuftSize * 1.35 * ease.outBack(clamp01(u / 0.16)) * (1 - ease.in(clamp01((u - 0.86) / 0.14))),
    variation: 0.8, rot: phase * Math.PI * 2, tilt: 0.04,
    speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: soft ? 0.12 : 0.05,
    fallback: 'none',
  });

  // ---- 5. Buoyant moss spores lifting off the creeping growth in a shallow volume over the slab.
  fx.field({
    name: 'spores', sprite: 'mote', space: 'ground',
    at: 0.3, emit: Math.min(1.2, spreadTime * 0.65),
    count: Math.max(12, Math.round(spores * fx.intensity)),
    life: [0.55, 1.05],
    from: { shape: 'disc', r: R * creep * 0.8 },
    from3d: { shape: 'box', w: R * creep * 1.5, h: R * creep * 0.9, d: 0.05, at: [0, 0, 0.1] },
    tilt: 0.95,
    speed: [0.22, 0.85],
    gravity: 0, gravityZ: 0.32, drag: 0.7, dragZ: 0.35,
    flow: { strength: 0.16, scale: 0.75, scroll: 0.6, z: 0.12 },
    size: [0.55 * sporeSize, 1.35 * sporeSize],
    sizeOver: keys([0, 0.2], [0.16, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.3,
  });

  // ---- 6. Loose rock grit kicked up along the fissure as it splits open.
  fx.field({
    name: 'grit', sprite: 'shard', space: 'ground',
    at: 0.05, emit: 0.5,
    count: Math.max(6, Math.round(24 * k * grit)),
    life: [0.4, 0.7],
    from: { shape: 'disc', r: R * 0.42 },
    from3d: { shape: 'box', w: R * 0.85, h: R * 0.45, d: 0.04, at: [0, 0, 0.05] },
    tilt: 1.05,
    speed: [0.55, 1.35],
    gravity: 0, gravityZ: -4.6, drag: 0.7, dragZ: 0.7,
    size: [0.028, 0.062], aspect: [1.15, 1.8],
    sizeOver: keys([0, 0.22], [0.14, 1], [0.75, 0.8], [1, 0.15]),
    rot: [0, Math.PI * 2], spin: [-6, 6],
    color: ['accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]),
    glow: soft ? 0.45 : 0.1,
  });

  // ---- 7. A soft ground light following the moss and going out with it.
  fx.light({
    name: 'moss', color: 'primary', radius: R * 1.35,
    intensity: (u) => {
      const t = tOf(u);
      return fadeAt(t) * clamp01(reach(u) * 1.5) * (0.06 + 0.34 * growOf(t) * recOf(t));
    },
  });

  // ---- 8. A dry crack and a soft leafy shimmer as the moss blooms.
  if (!flat) fx.feel({ at: 0.02, shake: 0.04 });
  fx.sound('charge', { at: 0, pitch: 1.25, volume: 0.24 });
  fx.sound('rise', { at: 0.2, pitch: 0.9, volume: 0.3 });
  fx.sound('sparkle', { at: Math.min(1.6, 0.32 + spreadTime * 0.7), pitch: 1.3, volume: 0.32 });
}

export default defineEffect({
  id: 'nature.moss-fissure-spread',
  title: 'Moss spreading through rock fissure',
  category: 'nature',
  use: 'Play on a cracked boulder or stone floor as moss creeps out of the fissure, spills across the rock and lifts spores into the air.',
  find: {
    en: [
      'moss spreading through rock fissure', 'moss creeping out of rock cracks', 'moss growing in stone fissure',
      'lichen and moss on split boulder', 'green moss bursting from cracked rock', 'fissure moss bloom',
    ],
    zh: ['苔藓从岩石裂缝蔓延', '石缝长满青苔', '岩石裂缝青苔扩散', '裂缝长出苔藓', '青苔填满石缝'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['slab'],
  elemental: true,
  params: {
    radius: { default: 1.7, min: 1.2, max: 2.2, about: 'Half-size of the cracked rock slab and its fissure network.' },
    arms: { default: 6, min: 4, max: 8, about: 'Number of main branches forking off the fissure.' },
    crackWidth: { default: 0.045, min: 0.024, max: 0.075, about: 'Width of the dark fissure as a share of the slab half-size.' },
    branches: { default: 1, min: 0.3, max: 1.6, about: 'Length of the side fissures branching off the main crack.' },
    creep: { default: 0.3, min: 0.14, max: 0.46, about: 'How far the moss creeps out from the fissure across the stone, as a share of the slab half-size.' },
    spreadTime: { default: 1.2, min: 0.6, max: 1.8, about: 'Seconds the moss takes to creep out to its full spread.' },
    tufts: { default: 18, min: 8, max: 28, about: 'Number of rounded moss cushions rising from the stone.' },
    tuftSize: { default: 0.075, min: 0.045, max: 0.13, about: 'Radius of each moss cushion in units.' },
    spores: { default: 110, min: 30, max: 200, about: 'Number of buoyant spores lifting off the new growth.' },
    sporeSize: { default: 0.085, min: 0.055, max: 0.13, about: 'Size of each spore in units.' },
    grit: { default: 1, min: 0.5, max: 1.7, about: 'Coarseness of the rock grain and the amount of loose grit kicked out of the crack.' },
  },
  variants: {
    lush: {
      about: 'Deep forest-green moss floods the fissure and spreads wide over the slab with tall cushions and a thick cloud of spores.',
      colors: ['#4f9a36', '#274a2a', '#b7e35e', '#f4ffd0'],
      params: {
        creep: 0.45, spreadTime: 0.85, arms: 7, branches: 1.35, crackWidth: 0.038,
        tufts: 26, tuftSize: 0.11, spores: 180, sporeSize: 0.105, grit: 1.2,
      },
      speed: 1.1,
    },
    deepFissure: {
      about: 'A dark slate slab split by one wide deep chasm, with moss packed close along the crack and sparse spores.',
      colors: ['#7b8b93', '#22303a', '#93d45c', '#f3ffe4'],
      params: {
        radius: 2.0, arms: 4, crackWidth: 0.075, branches: 1.55, creep: 0.2, spreadTime: 1.45,
        tufts: 12, tuftSize: 0.1, spores: 55, sporeSize: 0.07, grit: 1.4,
      },
      speed: 0.86,
    },
    quickCreep: {
      about: 'A small, quick moss bloom racing out from many thin hairline fissures with lots of bright spores.',
      params: {
        radius: 1.4, arms: 8, crackWidth: 0.026, branches: 0.65, creep: 0.42, spreadTime: 0.62,
        tufts: 28, tuftSize: 0.06, spores: 190, sporeSize: 0.09, grit: 0.8,
      },
      speed: 1.2,
    },
    paleLichen: {
      about: 'Silvery pale lichen and dry moss spread slowly from hairline cracks with very few spores.',
      colors: ['#91a89a', '#3f4c47', '#e3efe6', '#ffffff'],
      params: {
        arms: 7, crackWidth: 0.024, branches: 1.45, creep: 0.24, spreadTime: 1.55,
        tufts: 9, tuftSize: 0.08, spores: 36, sporeSize: 0.06, grit: 0.6,
      },
      speed: 0.95,
    },
  },
  build(fx) {
    make(fx);
  },
});

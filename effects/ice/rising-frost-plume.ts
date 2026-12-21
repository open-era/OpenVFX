import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostCap, frostColumn, frostRime } from '../../shapes/frost-plume.ts';

type Params =
  | 'height'
  | 'spread'
  | 'columnWidth'
  | 'capThickness'
  | 'riseTime'
  | 'spreadTime'
  | 'curl'
  | 'mist'
  | 'shards'
  | 'glints';

const DURATION = 2.6;
const UP = Math.PI / 2;
const FADE_FROM = 1.82;
const FADE_TO = 2.48;

/** Shared builder for the full and reduced-motion versions so both keep the rising, flattening plume. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.height;
  const spread = fx.p.spread;
  const columnWidth = fx.p.columnWidth;
  const capThickness = fx.p.capThickness;
  const riseTime = fx.p.riseTime;
  const spreadTime = fx.p.spreadTime;
  const curl = fx.p.curl * (calm ? 0.45 : 1);
  const mist = fx.p.mist;
  const shards = fx.p.shards;
  const glints = fx.p.glints;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Per-play character: a slight lean, a phase for every billow, and how ragged the rime lies.
  const lean = fx.rand.range(-1, 1) * 0.10;
  const phase = fx.rand.next();
  const ragged = 0.40 + 0.45 * fx.p.curl;

  const capAt = riseTime * 0.5;
  const capSpreadStart = capAt + 0.08;
  const spreadEnd = capSpreadStart + spreadTime;
  const groundEnd = Math.max(0.4, spreadEnd);

  const riseAt = (t: number): number => ease.outCubic(clamp01(t / riseTime));
  const openAt = (t: number): number => ease.outCubic(clamp01((t - capSpreadStart) / spreadTime));
  const groundAt = (t: number): number => ease.outCubic(clamp01((t - 0.04) / Math.max(0.2, groundEnd - 0.04)));
  const vanishAt = (t: number): number => 1 - ease.inOut(clamp01((t - FADE_FROM) / (FADE_TO - FADE_FROM)));
  const alphaAt = (t: number): number => {
    if (t <= 0.02) return 0;
    if (t < 0.16) return ease.out((t - 0.02) / 0.14);
    if (t < FADE_FROM) return 1;
    return 1 - ease.inOut(clamp01((t - FADE_FROM) / (FADE_TO - FADE_FROM)));
  };

  const capHalfW = spread * 1.25;
  const capHalfH = capThickness * 1.6;
  const groundGeom = spread * 0.62;
  const colHalf = columnWidth * 1.3;
  const solidP = flat ? 1 : 0;
  const softGlow = (g: number): number => (soft ? g : flat ? g * 0.12 : 0);
  const capT = (u: number): number => capAt + u * (DURATION - capAt);

  // ---- 1. Ground rime: ragged frost spreading flat across the floor from the vent, then shrinking away.
  fx.shape(frostRime, {
    name: 'groundFrost',
    space: 'ground',
    at: 0,
    dur: DURATION,
    pos: [0, 0],
    size: [(u) => groundGeom * vanishAt(u * DURATION), (u) => groundGeom * vanishAt(u * DURATION)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: softGlow(0.35),
    alpha: (u) => alphaAt(u * DURATION),
    p: { grow: (u) => groundAt(u * DURATION), jag: ragged, phase, solid: solidP },
  });

  // ---- 2. Column: the upright stem climbs out of the vent and keeps its crown up while the cap opens.
  fx.shape(frostColumn, {
    name: 'column',
    at: 0,
    dur: DURATION,
    pos: (u) => [0, (height * riseAt(u * DURATION)) * 0.5],
    size: [
      (u) => colHalf,
      (u) => Math.max(0.0001, height * riseAt(u * DURATION) * 0.5 * vanishAt(u * DURATION)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: softGlow(0.45),
    alpha: (u) => alphaAt(u * DURATION),
    p: {
      curl,
      flare: (u) => 0.10 + 0.34 * openAt(u * DURATION),
      lean,
      phase,
      rim: 0.6,
      solid: solidP,
    },
  });

  // ---- 3. Cap: a billowing crown that flattens and spreads sideways into a wide anvil.
  fx.shape(frostCap, {
    name: 'cap',
    at: capAt,
    dur: DURATION - capAt,
    pos: (u) => [0, height * riseAt(capT(u))],
    size: [(u) => capHalfW * vanishAt(capT(u)), (u) => capHalfH * vanishAt(capT(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: softGlow(0.5),
    alpha: (u) => alphaAt(capT(u)),
    p: {
      grow: (u) => 0.15 + 0.83 * openAt(capT(u)),
      open: (u) => openAt(capT(u)),
      billow: (u) => (0.42 + 0.55 * curl) * (1 - 0.22 * openAt(capT(u))),
      phase,
      solid: solidP,
    },
  });

  // ---- 4. Mist: cool puffs climb the stem, then spill outward along the flat crown.
  if (mist > 0) {
    fx.sprites({
      name: 'mist',
      at: 0.04,
      sprite: 'puff',
      count: Math.max(1, Math.round(mist * 0.8 * fx.intensity)),
      emit: Math.max(0.12, riseTime * 0.7),
      from: { shape: 'disc', r: colHalf * 0.32, at: [0, 0.05] },
      dir: UP,
      spread: 0.5,
      life: [0.55, 0.9],
      speed: [height * 0.68, height * 1.02],
      gravity: -1.2 * (height / 2.2),
      drag: 0.5,
      wobble: calm ? undefined : { amp: 0.08 * columnWidth, freq: 1.7 },
      size: [0.24 * k, 0.4 * k],
      sizeOver: keys([0, 0.26], [0.28, 1], [0.72, 1.16], [1, 0.12]),
      alpha: flat ? 1 : 0.75,
      alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.86], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: softGlow(0.55),
    });
    fx.sprites({
      name: 'mist',
      at: capSpreadStart,
      sprite: 'puff',
      count: Math.max(1, Math.round(mist * 0.9 * fx.intensity)),
      emit: Math.max(0.12, spreadTime * 0.75),
      from: { shape: 'ring', r: spread * 0.34, at: [0, height * 0.94] },
      life: [0.5, 0.85],
      speed: [spread * 0.5, spread * 0.95],
      gravity: -0.35,
      drag: 1.1,
      wobble: calm ? undefined : { amp: 0.06 * spread, freq: 1.3 },
      size: [0.24 * k, 0.4 * k],
      sizeOver: keys([0, 0.26], [0.3, 1], [0.74, 1.14], [1, 0.12]),
      alpha: flat ? 1 : 0.7,
      alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.82], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: softGlow(0.55),
    });
  }

  // ---- 5. Shards: splinters of ice are thrown flat outward where the anvil opens, then fall away.
  if (shards > 0) {
    fx.sprites({
      name: 'shards',
      at: capSpreadStart + spreadTime * 0.18,
      sprite: 'shard',
      count: Math.max(1, Math.round(shards * fx.intensity)),
      emit: Math.max(0.12, spreadTime * 0.6),
      from: { shape: 'ring', r: spread * 0.32, at: [0, height * 0.94] },
      life: [0.55, 0.95],
      speed: [spread * 0.6, spread * 1.15],
      gravity: 2.2,
      drag: 0.7,
      rot: [0, Math.PI * 2],
      spin: [-4, 4],
      size: [0.1 * k, 0.19 * k],
      sizeOver: keys([0, 0.18], [0.2, 1], [0.7, 0.9], [1, 0]),
      alpha: flat ? 1 : 0.95,
      alphaOver: keys([0, 0], [0.1, 1], [0.74, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: softGlow(0.5),
    });
  }

  // ---- 6. Glints: pinpoints of hoarfrost twinkle and drift off the widening cap.
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      at: capSpreadStart + spreadTime * 0.08,
      sprite: 'flare',
      count: Math.max(1, Math.round(glints * fx.intensity)),
      emit: Math.max(0.15, spreadTime * 0.8 + 0.25),
      from: { shape: 'ring', r: spread * 0.5, at: [0, height * 0.98] },
      life: [0.35, 0.62],
      speed: [spread * 0.22, spread * 0.68],
      gravity: -0.45,
      drag: 1.5,
      size: [0.065 * k, 0.12 * k],
      sizeOver: bump(0.4),
      alpha: flat ? 1 : 0.92,
      alphaOver: fade(0.15, 0.4),
      color: ['core', 'accent'],
      glow: softGlow(1),
    });
  }

  fx.sound('rise', { at: 0, volume: 0.4, pitch: 1.35 });
  fx.sound('hiss', { at: capSpreadStart + spreadTime * 0.15, volume: 0.25, pitch: 1.45 });
  fx.sound('sparkle', { at: capSpreadStart + spreadTime * 0.35, volume: 0.42, pitch: 1.4 });
}

export default defineEffect({
  id: 'ice.rising-frost-plume',
  title: 'Rising frost plume',
  category: 'ice',
  kind: 'vapour',
  objects: [],
  use: 'A frost vent erupts: a cold plume climbs out of the ground and flattens into a wide icy anvil while rime spreads flat across the floor. Play it at an icy vent, a frozen trap or a cold spell impact point.',
  find: {
    en: ['rising frost plume spreading flat', 'rising frost plume', 'frost plume', 'ice plume rising', 'cold vapour plume', 'frost geyser', 'freezing mist column', 'rising ice cloud spreading flat'],
    zh: ['霜雾升腾平展', '升起的霜羽', '霜柱扩散', '冰雾喷涌', '寒霜气柱', '霜羽上升'],
  },
  events: ['explode.small', 'spell.cast', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  center: [0, 1.25],
  extentMax: 3.9,
  elemental: true,
  params: {
    height: { default: 2.2, min: 1.4, max: 3.2, about: 'How high the column climbs before its cap flattens, in units.' },
    spread: { default: 2, min: 1.2, max: 3, about: 'Radius the flat cap and the ground rime reach, in units.' },
    columnWidth: { default: 0.55, min: 0.35, max: 0.85, about: 'Thickness of the rising column, in units.' },
    capThickness: { default: 0.46, min: 0.28, max: 0.62, about: 'Depth of the flattened cloud cap, in units.' },
    riseTime: { default: 0.9, min: 0.5, max: 1.15, about: 'Seconds the column takes to climb to its height.' },
    spreadTime: { default: 0.85, min: 0.5, max: 1, about: 'Seconds the cap takes to spread out flat once it starts opening.' },
    curl: { default: 0.45, min: 0, max: 1, about: 'How wavy and billowy the column and cap are; 0 for smooth edges.' },
    mist: { default: 10, min: 0, max: 24, about: 'Soft puffs of frost mist rising and fanning out; 0 for none.' },
    shards: { default: 8, min: 0, max: 20, about: 'Ice shards thrown outward as the cap flattens; 0 for none.' },
    glints: { default: 8, min: 0, max: 20, about: 'Twinkling frost glints around the cap; 0 for none.' },
  },
  variants: {
    geyser: {
      about: 'A tall, narrow geyser: the plume shoots high and fast in a tight column whose cap barely widens.',
      params: { height: 3.1, spread: 1.3, columnWidth: 0.44, capThickness: 0.36, riseTime: 0.55, spreadTime: 0.6, curl: 0.15, mist: 14, shards: 12, glints: 12 },
    },
    hoarfrost: {
      about: 'A low, broad anvil: the plume rises a short way and flattens into a wide sheet of rime over the ground.',
      params: { height: 1.5, spread: 2.9, columnWidth: 0.72, capThickness: 0.36, riseTime: 0.7, spreadTime: 1, curl: 0.65, mist: 20, shards: 6, glints: 8 },
    },
    shardBurst: {
      about: 'A violent icy burst: hard blue-white frost throws a heavy ring of splinters out where the cap flattens.',
      colors: ['#e8fbff', '#3a7cc4', '#9be9ff', '#ffffff'],
      params: { shards: 20, glints: 4, mist: 4, spread: 2.3, riseTime: 0.7, spreadTime: 0.55, capThickness: 0.46 },
    },
    mistCloud: {
      about: 'A soft vapour cloud: pale grey-blue mist billows out of the vent with almost no splinters.',
      colors: ['#d9eef2', '#6f93a6', '#f4ffff', '#ffffff'],
      params: { mist: 24, shards: 0, glints: 6, spread: 2.4, capThickness: 0.56, curl: 0.6, spreadTime: 1 },
      parts: { shards: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

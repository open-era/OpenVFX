import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ashStain, leafBush } from '../../shapes/gray-curse-leaves.ts';

type Params =
  | 'count' | 'size' | 'fallSpeed' | 'drift' | 'turbulence'
  | 'leafCount' | 'leafSize' | 'darken' | 'creep' | 'spread' | 'settle' | 'stain';

/** One held cycle in seconds: a whole number of drawings in toon (30) and pixel (24), so the loop never stutters. */
const PERIOD = 2;
/** Seconds the departing curse takes to clear after stop(). */
const RELEASE = 0.9;
/** Length of the fresh foliage layers: the curse front finishes crossing the bush before they end. */
const FRESH = 2;
/** Longest an opening mote takes to fall and fade. */
const LIFE: readonly [number, number] = [0.8, 1.0];
/** Cycle of the settled specks on the leaves: a little over the gate's long hold, so they cling while held. */
const SPECK_CYCLE = 10;
/** Lifetime of the standing foliage layers in seconds: long enough to cover any hold a game plays. */
const HOLD = 60;
const SPECK_LIFE: readonly [number, number] = [8.0, 9.0];
const DOWN = -Math.PI / 2;

interface Ring {
  count: number;
  /** Height of the ring of leaf roots above the ground, in units. */
  h: number;
  /** Radius of the ring of leaf roots, in units. */
  r: number;
  /** Tilt of each leaf away from vertical, in radians. */
  tilt: number;
  /** Length of each leaf (cone height), in units. */
  len: number;
  /** Angular half-span of the 2D leaf-fan fallback. */
  fan: number;
}

/** Shared builder for the playing and the calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, fallSpeed, drift, turbulence, leafCount, leafSize, darken, creep, spread, settle, stain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const spin0 = phase * TAU;

  // ---- 1. Standing foliage (`foliage`): three rings of pointed leaf blades around a woody stem, built in space.
  //        Fresh bright blades erode away as the curse front crosses them, uncovering a smaller, darker leaf
  //        beneath: the leaf visibly blackens from the crown down.
  const leafN = Math.max(6, Math.round(leafCount));
  const topN = Math.max(1, Math.round(leafN * 0.26));
  const midN = Math.max(1, Math.round(leafN * 0.34));
  const lowN = Math.max(2, leafN - topN - midN);
  const rings: readonly Ring[] = [
    { count: topN, h: 0.44 * spread, r: 0.08 * spread, tilt: 0.42, len: 0.92 * leafSize * spread, fan: 0.5 },
    { count: midN, h: 0.30 * spread, r: 0.16 * spread, tilt: 0.78, len: 0.88 * leafSize * spread, fan: 0.9 },
    { count: lowN, h: 0.17 * spread, r: 0.22 * spread, tilt: 1.12, len: 0.80 * leafSize * spread, fan: 1.2 },
  ];
  const closeBush = keys([0, 1], [0.16, 0.98], [0.6, 0.46], [0.82, 0.12], [0.93, 0], [1, 0]);

  // Woody stem at the heart of the bush, rooted on the floor.
  fx.mesh({
    name: 'foliage', geometry: 'column', loop: false, dur: HOLD,
    pos: [0, 0, 0], size: 0.5 * spread, radius: 0, variation: 0.04,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: soft ? 0.08 : 0.02, alpha: 1,
    fallback: 'none', close: { size: closeBush },
  });

  for (let j = 0; j < rings.length; j += 1) {
    const ring = rings[j]!;
    const ringCount = Math.max(1, Math.round(ring.count * k));
    // The curse front reaches the crown first and the outer low leaves last.
    const start = 0.1 + creep * 0.22 * j;
    const end = start + Math.max(0.22, creep * 0.52);
    const erodeAt = (u: number): number => {
      const t = u * FRESH;
      const x = clamp01((t - start) / (end - start));
      return x * x * (3 - 2 * x) * 1.08 * darken;
    };
    // Dark, cursed leaf inside the fresh one, revealed as the fresh blade erodes away. Drawn first so flat
    // renderers keep the fresh blade on top while it is opaque.
    fx.mesh({
      name: 'foliage', geometry: 'spikes', loop: false, dur: HOLD,
      count: ringCount, size: ring.len * 0.94, radius: ring.r, pos: [0, 0, ring.h],
      tilt: ring.tilt, rot: spin0, spin: 0, variation: 0.3,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.3, emissive: soft ? 0.04 : 0.02, alpha: 1,
      fallback: 'none', close: { size: closeBush },
    });
    fx.mesh({
      name: 'foliage', geometry: 'spikes', loop: false, dur: FRESH,
      count: ringCount, size: ring.len, radius: ring.r, pos: [0, 0, ring.h],
      tilt: ring.tilt, rot: spin0, spin: 0, variation: 0.3,
      color: 'primary', color2: 'accent', color3: 'core',
      rim: 0.32, emissive: soft ? 0.08 : 0.03, alpha: 1,
      erode: erodeAt,
      close: { size: closeBush },
      fallback: {
        shape: leafBush,
        spec: {
          name: 'foliage', loop: false, dur: FRESH,
          pos: [0, ring.h * 0.9 + ring.len * 0.42],
          size: [ring.r + ring.len * Math.sin(ring.tilt) * 0.8 + 0.06, ring.len * 0.62],
          color: 'primary', color2: 'accent', color3: 'secondary',
          alpha: 1, glow: 0,
          p: { leaves: Math.min(8, ring.count), fan: ring.fan, dark: erodeAt, seed: phase },
          close: { size: closeBush },
        },
      },
    });
  }

  // ---- 2. Falling gray curse motes (`motes`): a 3D volume of slow ashen motes dropping from above the bush
  //        through its canopy in a world-space spray (from3d box with curl flow and z depth).
  const boxW = 2.0 * spread;
  const boxD = 1.55 * spread;
  const spawnY = 1.32 + 0.42 * spread;
  const moteSize: readonly [number, number] = [size * 0.7, size * 1.45];
  const floorFall = 0.95 * fallSpeed;
  const launch: readonly [number, number] = [0.16, 0.62 * fallSpeed];
  const driftK = (calm ? 0.35 : 1) * drift;
  const flow = {
    strength: 0.08 + 0.5 * driftK,
    scale: 1.15 - 0.55 * turbulence,
    scroll: calm ? 0.45 : 0.55 + 1.1 * turbulence,
    z: (0.1 + 0.32 * turbulence) * (calm ? 0.35 : 1),
  };
  const closeMotes = {
    size: keys([0, 0.3], [0.5, 0.86], [0.85, 0.28], [1, 0]),
    alpha: keys([0, 0.3], [0.6, 0.85], [1, 0]),
  };
  const moteLook = {
    sprite: 'mote' as const,
    life: LIFE,
    dir: DOWN, spread: 0.42,
    speed: launch,
    gravity: floorFall,
    drag: 0.62,
    flow,
    size: moteSize,
    aspect: [1.05, 1.5] as readonly [number, number],
    rot: [0, TAU] as readonly [number, number],
    spin: calm ? ([0, 0] as readonly [number, number]) : ([-1.8, 1.8] as readonly [number, number]),
    sizeOver: keys([0, 0.12], [0.62, 1], [0.86, 0.86], [1, 0.2]),
    alpha: 0.96,
    alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.92], [1, 0]),
    color: ['core', 'primary', 'secondary'] as readonly Role[],
    glow: soft ? 0.85 : 0.06,
    close: closeMotes,
  };
  // Opening shower: falls once as the curse lands.
  fx.field({
    ...moteLook, name: 'motes', loop: false,
    at: 0.02, count: Math.round(count * k), emit: 0.92,
    from3d: { shape: 'box', at: [0, spawnY, 0], w: boxW, h: 0.42, d: boxD },
  });
  // Held trickle: keeps drifting down in depth while the curse is held, looping cleanly every period.
  fx.field({
    ...moteLook, name: 'motes',
    at: 0.36, count: Math.round(count * 0.45 * k), emit: 0.88,
    from3d: { shape: 'box', at: [0, spawnY, 0], w: boxW * 0.9, h: 0.42, d: boxD * 0.9 },
  });

  // ---- 3. Specks settled on the leaves (`specks`): tiny gray grains that settle across the 3D canopy volume and
  //        cling there, slowly dimming from bright to ashen while the curse holds.
  const speckCount = Math.round(settle * 70 * k);
  if (speckCount > 0) {
    fx.sprites({
      name: 'specks', sprite: 'mote', dur: SPECK_CYCLE,
      at: 0.24, emit: 0.9, count: speckCount, life: SPECK_LIFE,
      from: { shape: 'disc', r: 0.62 * spread, at: [0, 0.72 * spread] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.72 * spread, 0], r: 0.58 * spread } },
      speed: 0, gravity: 0, drag: 1.2,
      size: [0.026, 0.056],
      sizeOver: keys([0, 0.4], [0.04, 1], [0.86, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.05, 1], [0.82, 0.9], [1, 0]),
      aspect: [1, 1.4], rot: [0, TAU],
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0.08,
      close: {
        size: keys([0, 0.3], [0.45, 0.88], [0.8, 0.24], [1, 0]),
        alpha: keys([0, 0.3], [0.55, 0.85], [1, 0]),
      },
    });
  }

  // ---- 4. Settled ash under the canopy (`ash`): a floor contact mark in the ground plane that spreads outward
  //        as the motes land, with crisp settled grains.
  const ashSize: readonly [number, number] = [1.05 * stain, 0.5 * stain];
  fx.shape(ashStain, {
    name: 'ash', space: 'ground', loop: false, at: 0.08, dur: 1.42, pos: [0, -0.06], size: ashSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.08 : 0.02, alpha: 1,
    p: {
      cover: keys([0, 0.08], [0.5, 0.7], [0.82, 0.96], [1, 1]),
      speck: keys([0, 0.12], [0.55, 1], [1, 1]),
      patch: 0.55, phase,
    },
  });
  fx.shape(ashStain, {
    name: 'ash', space: 'ground', at: 1.5, pos: [0, -0.06], size: ashSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.08 : 0.02, alpha: 1,
    p: { cover: 1, speck: 1, patch: 0.55, phase },
    close: { size: keys([0, 1], [0.15, 0.98], [0.6, 0.6], [0.86, 0.12], [0.96, 0], [1, 0]) },
  });

  // ---- Sounds and feel: a whispered curse wind, a dry hiss as the motes bite, and a clean pop when it lifts.
  fx.sound('wind', { at: 0.03, pitch: calm ? 1.0 : 1.12, volume: 0.22 });
  fx.sound('hiss', { at: 0.24, pitch: calm ? 0.9 : 0.82, volume: 0.26 });
  fx.sound('sparkle', { at: 0.55, pitch: 0.72, volume: 0.16 });
  fx.sound('pop', { when: 'stop', pitch: 0.9, volume: 0.28 });
  if (!calm) fx.feel({ at: 0.22, shake: 0.045 });
}

export default defineEffect({
  id: 'debuff.gray-curse-leaves',
  title: 'Gray curse leaves',
  category: 'debuff',
  use: 'Play it on a bush or sprout when a gray curse settles onto the foliage as drifting motes and darkens its leaves.',
  find: {
    en: ['gray curse leaves', 'leaves darkening curse', 'motes settling on foliage', 'ash curse plant', 'foliage blight motes', 'graying leaf curse'],
    zh: ['灰咒叶片', '灰烬诅咒植物', '叶片变暗诅咒', '灰色微粒枯萎', '枝叶灰化'],
  },
  events: ['debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.4,
  center: [0, 0.65],
  extentMax: 2.0,
  kind: 'motes',
  objects: ['foliage'],
  params: {
    count: { default: 170, min: 70, max: 320, about: 'Number of gray curse motes in the opening shower as the curse lands.' },
    size: { default: 0.046, min: 0.028, max: 0.072, about: 'Half-width of each falling curse mote, in units.' },
    fallSpeed: { default: 1.5, min: 0.8, max: 2.4, about: 'How fast the motes drop through the air onto the foliage.' },
    drift: { default: 0.35, min: 0, max: 1, about: 'How far the falling motes sway sideways while they descend.' },
    turbulence: { default: 0.4, min: 0, max: 1, about: 'Fine curling swirl of the mote cloud and its depth wobble.' },
    leafCount: { default: 28, min: 16, max: 44, about: 'Number of leaves on the cursed bush; rounded to a whole number.' },
    leafSize: { default: 0.82, min: 0.6, max: 1.05, about: 'Length of each leaf blade of the bush, in units.' },
    darken: { default: 0.85, min: 0, max: 1, about: 'How deeply the settled curse darkens the leaves; 0 leaves the foliage fresh.' },
    creep: { default: 0.85, min: 0.35, max: 1.5, about: 'Seconds the gray curse takes to spread from the crown down across the foliage.' },
    spread: { default: 1, min: 0.78, max: 1.22, about: 'Overall size of the bush and the width of the falling mote fan.' },
    settle: { default: 0.55, min: 0, max: 1, about: 'Share of the curse that clings to the leaves as settled specks; 0 for none.' },
    stain: { default: 0.9, min: 0.45, max: 1.3, about: 'Size of the settled ash deposit on the floor beneath the bush.' },
  },
  variants: {
    ashen: {
      about: 'A cold gray blight: slate-colored motes coat the bush and turn every leaf ashen gray.',
      colors: ['#9aa4b0', '#4d5560', '#d2d8e0', '#f4f7fa'],
      params: { darken: 0.95, settle: 0.8, creep: 0.7, count: 200 },
    },
    thick: {
      about: 'A thick, swift blight: a dense shower of motes smothers a full bush and blackens it at once.',
      params: { count: 300, leafCount: 38, darken: 1, creep: 0.45, settle: 0.85, stain: 1.15, size: 0.056 },
    },
    thin: {
      about: 'A thin lingering curse: a few slow motes drift over a small sprig, graying the leaves only lightly.',
      params: { count: 80, settle: 0.25, darken: 0.55, creep: 1.35, leafCount: 18, stain: 0.6, drift: 0.7 },
    },
    breeze: {
      about: 'A wind-whipped curse: fast motes swirl sideways through a wide bush and strip it dark.',
      params: { drift: 1, turbulence: 1, fallSpeed: 2.2, count: 240, creep: 0.6, spread: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

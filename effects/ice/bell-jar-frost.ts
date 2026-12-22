import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { bellJarFrost, groundFrost } from '../../shapes/bell-jar-frost.ts';

type Params = 'size' | 'creep' | 'floorReach' | 'crystals' | 'crystalSize' | 'mist' | 'glints' | 'branches';

const D = 3.6;
const CREEP_FROM = 0.12;
const CREEP_TO = 2.05;
const MELT_FROM = 2.74;
const MELT_TO = 3.52;
const FOOT = 0.19;
const FOOT_RADIUS = 0.62;
const TOP = 1.425;
const JAR_CY = 0.72;
const JAR_HALF = 0.76;
const GROUND_HALF = 1.15;

/** Glass bell jar turned around the up axis: [radius, height], bottom rim to knob top. */
const GLASS_PROFILE: readonly Vec2[] = [
  [0, 0.19], [0.44, 0.19], [0.455, 0.235], [0.475, 0.42], [0.482, 0.68], [0.475, 0.9],
  [0.445, 1.0], [0.385, 1.09], [0.295, 1.16], [0.185, 1.215], [0.105, 1.245], [0.055, 1.265],
  [0.048, 1.3], [0.082, 1.335], [0.09, 1.365], [0.072, 1.395], [0.035, 1.415], [0, 1.425],
];

/** Stepped round plinth the bell jar stands on. */
const PLINTH_PROFILE: readonly Vec2[] = [
  [0, 0], [0.56, 0], [0.6, 0.025], [0.605, 0.075], [0.575, 0.115], [0.54, 0.155], [0.455, 0.175], [0.44, 0.19], [0, 0.19],
];

/** Height slices of the glass, each a separate frost shell band that materializes as the front climbs past it. */
const BANDS: readonly { h0: number; h1: number; steps: number; seg: number }[] = [
  { h0: 0.19, h1: 0.52, steps: 3, seg: 14 },
  { h0: 0.52, h1: 0.9, steps: 4, seg: 14 },
  { h0: 0.9, h1: 1.17, steps: 4, seg: 14 },
  { h0: 1.17, h1: 1.315, steps: 3, seg: 12 },
  { h0: 1.315, h1: 1.425, steps: 5, seg: 12 },
];

function glassRadius(h: number): number {
  const p = GLASS_PROFILE;
  const first = p[1] as Vec2;
  if (h <= first[1]) return first[0];
  for (let i = 2; i < p.length; i += 1) {
    const a = p[i - 1] as Vec2;
    const b = p[i] as Vec2;
    if (h <= b[1]) return b[1] === a[1] ? b[0] : a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]);
  }
  return 0;
}

/** Frost shell profile just outside the glass between heights h0 and h1. */
function frostProfile(h0: number, h1: number, steps: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const h = h0 + ((h1 - h0) * i) / steps;
    const r = h >= TOP - 0.002 ? 0 : Math.max(0.012, glassRadius(h) + 0.016);
    out.push([r, h]);
  }
  return out;
}

function frostScene(fx: Fx<Params>, calm: boolean): void {
  const { size, creep, floorReach, crystals, crystalSize, mist, glints, branches } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const flat = fx.look.solid > 0;
  const push = calm ? 0.45 : 1;
  const crystalPhase = fx.rand.angle();

  // Creep completes sooner at higher creep values and never past the thaw.
  const creepEnd = Math.min(MELT_FROM - 0.3, CREEP_FROM + (CREEP_TO - CREEP_FROM) / creep);
  const spreadAt = (u: number): number => {
    const x = clamp01((u * D - CREEP_FROM) / (creepEnd - CREEP_FROM));
    return 0.35 * x + 0.65 * ease.inOut(x);
  };
  const meltAt = (u: number): number => ease.inOut(clamp01((u * D - MELT_FROM) / (MELT_TO - MELT_FROM)));
  const effAt = (u: number): number => spreadAt(u) * (1 - meltAt(u));
  // Drop the quads to zero size and alpha once the thaw has finished so no theme keeps a stray quad.
  const alive = (u: number): number => (u >= 0.985 ? 0 : 1);

  // ---- 1. Rime creeping across the floor around the plinth: ground contact under the jar.
  const groundHalf = GROUND_HALF * S * floorReach;
  fx.shape(groundFrost, {
    name: 'frost', space: 'ground', pos: [0, 0], facing: 'floor',
    size: (u) => groundHalf * alive(u), alpha: alive,
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: flat ? 0.08 : 0.26,
    p: {
      spread: spreadAt, melt: meltAt, branches: branches + 2, twigs: 1.1, weight: 1, front: 1, phase: 0,
      solid: flat ? 1 : 0, inner: FOOT_RADIUS / (GROUND_HALF * floorReach),
    },
  });

  // ---- 2. Solid prop: stepped plinth and the glass bell jar (dome, neck and knob) standing on the floor.
  fx.mesh({
    name: 'plinth', geometry: { kind: 'lathe', profile: PLINTH_PROFILE, segments: 14 },
    size: S, color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1, emissive: 0.03, rim: 0.5, fallback: 'none',
  });
  fx.mesh({
    name: 'bellJar', geometry: { kind: 'lathe', profile: GLASS_PROFILE, segments: 16 },
    size: S, color: 'primary', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : 0.22, emissive: flat ? 0.05 : 0.12, rim: flat ? 0.5 : 1.0,
    fallback: 'none',
  });

  // ---- 3. Solid frost shell bands on the glass, climbing from the bottom rim to the knob.
  for (const b of BANDS) {
    const profile = frostProfile(b.h0, b.h1, b.steps);
    const f0 = (b.h0 - FOOT) / (TOP - FOOT);
    const span = Math.max(0.03, (b.h1 - b.h0) / (TOP - FOOT));
    fx.mesh({
      name: 'frost', geometry: { kind: 'lathe', profile, segments: b.seg }, size: S,
      color: 'core', color2: 'primary', color3: 'core',
      alpha: flat ? 1 : 0.72, emissive: flat ? 0.14 : 0.08, rim: 0.35,
      erode: flat
        ? (u: number): number => (effAt(u) >= f0 + span - 0.01 ? 0 : 1)
        : (u: number): number => 1 - ease.smooth(clamp01((effAt(u) - f0) / span)),
      fallback: 'none',
    });
  }

  // ---- 4. The creeping frost front on the glass: jagged rime body, bright icy rim and climbing fern veins.
  fx.shape(bellJarFrost, {
    name: 'frost',
    pos: [0, JAR_CY * S, 0],
    size: (u) => JAR_HALF * S * alive(u), alpha: alive,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.1 : 0.24,
    p: {
      spread: spreadAt, melt: meltAt, branches, twigs: 1.15, weight: 1, front: 1, phase: 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4b. Three frost vein ribbons spiralling up the glass in space, growing with the advancing front.
  const ribbonPhase = fx.rand.angle();
  const ribbonChunk = Math.sqrt(fx.look.chunk);
  for (let i = 0; i < 3; i += 1) {
    const a0 = ribbonPhase + (i * TAU) / 3 + fx.rand.range(-0.25, 0.25);
    const twist = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.42, 0.8);
    const hTop = i === 0 ? 1.0 : i === 1 ? 0.84 : 0.93;
    fx.ribbon({
      name: 'frost',
      head: (u: number): number => clamp01(effAt(u) * 1.02),
      tail: 0,
      path: (s: number): [number, number, number] => {
        const h = FOOT + (hTop - FOOT) * s;
        const r = glassRadius(h) + 0.024;
        const a = a0 + twist * s * 1.9;
        return [Math.cos(a) * r * S, h * S, Math.sin(a) * r * S];
      },
      width: (u: number): number => {
        const e = effAt(u);
        return e > 0.0005 && u < 0.985 ? 0.032 * S * ribbonChunk * (0.6 + 0.4 * e) : 0;
      },
      taper: (s: number): number => (s > 0.8 ? Math.max(0.18, (1 - s) / 0.2) : 0.7 + 0.3 * s),
      color: ['primary', 'core', 'accent'], alpha: 1, glow: 0.42, segments: 22,
    });
  }

  // ---- 5. Angular ice crystals sprouting around the foot of the jar as the frost takes hold.
  const crystalCount = Math.round(crystals * k);
  const growC = (u: number): number => {
    const e = effAt(u);
    if (e <= 0.001) return 0;
    return ease.outCubic(clamp01(e / 0.28));
  };
  if (crystalCount > 0) {
    const hMax = 0.18 * crystalSize * S;
    fx.mesh({
      name: 'crystals', geometry: 'spikes', count: crystalCount, variation: 0.42,
      pos: [0, 0, 0.15 * S], radius: 0.49 * S,
      size: (u: number): number => hMax * growC(u),
      rot: crystalPhase,
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: 1, emissive: flat ? 0.1 : 0.28, rim: 0.6,
      fallback: 'none',
    });
  }

  // ---- 6. Cold vapour spilling off the foot of the jar and curling up past the frosted glass, in 3D.
  const mistCount = Math.round(mist * fx.intensity);
  if (mistCount > 0) {
    fx.field({
      name: 'mist', sprite: 'puff', count: mistCount, at: 0.12, dur: flat ? 2.75 : 3.25, emit: flat ? 1.85 : 2.05, loop: false,
      from: { shape: 'box', at: [0, (flat ? 0.24 : 0.3) * S], w: 1.05 * S, h: (flat ? 0.22 : 0.34) * S },
      from3d: {
        shape: 'box', at: [0, (flat ? 0.24 : 0.3) * S, 0],
        w: 1.05 * S, h: (flat ? 0.22 : 0.34) * S, d: 1.05 * S,
      },
      dir: Math.PI / 2, spread: 1.35, tilt: 0.55,
      speed: [0.05 * S, (flat ? 0.14 : 0.36) * S * (calm ? 0.5 : 1)],
      gravity: (flat ? -0.1 : -0.32) * S, drag: 1.15, dragZ: 1.15,
      flow: { strength: 0.05 * push * S, scale: 0.55 * S, scroll: 1.5 * (calm ? 0.4 : 1), z: 0.06 * push * S },
      life: flat ? [0.6, 0.9] : [0.78, 1.08],
      size: flat ? [0.045 * S, 0.095 * S] : [0.09 * S, 0.18 * S],
      sizeOver: keys([0, 0.4], [0.22, 1], [0.78, 1.35], [1, 1.5]),
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.92], [1, 0]),
      color: ['secondary', 'primary', 'core'],
      glow: 0.14,
      rot: [0, TAU], spin: calm ? [0, 0.15] : [-0.9, 0.9],
    });
  }

  // ---- 7. Sparkling ice glints twinkling over the frosted glass, fanned in depth.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glintCount, at: 0.26, dur: 2.55, emit: 1.85, loop: false,
      from: { shape: 'box', at: [0, 0.66 * S], w: 0.56 * S, h: 0.86 * S },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * S,
      speed: [0, 0], gravity: 0, drag: 0,
      life: [0.3, 0.58],
      size: [0.05 * S, 0.095 * S],
      sizeOver: keys([0, 0.2], [0.3, 1], [0.55, 0.5], [0.8, 1], [1, 0.1]),
      alphaOver: keys([0, 0], [0.14, 1], [0.5, 0.5], [0.76, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      rot: [0, TAU], spin: calm ? [0, 0] : [-1.4, 1.4],
    });
  }

  fx.sound('wind', { at: 0.05, volume: 0.22, pitch: 0.85 });
  fx.sound('hiss', { at: 0.24, volume: 0.3, pitch: 0.95 });
  fx.sound('sparkle', { at: 1.12, volume: 0.26, pitch: 1.3 });
  fx.sound('shimmer', { at: 1.95, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'ice.bell-jar-frost',
  title: 'Frost creeping on a bell jar',
  category: 'ice',
  use: 'Place on a glass bell jar standing on its plinth when cold creeps up the glass and rime spreads over it before thawing.',
  find: {
    en: ['frost creeping on bell jar', 'bell jar frost', 'frost climbing glass cloche', 'rime spreading on bell jar', 'frost on glass dome', 'chilled bell jar'],
    zh: ['钟罩结霜', '玻璃钟罩上爬霜', '霜在钟罩上蔓延', '玻璃罩结冰', '钟罩起霜'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: D,
  center: [0, 0.62],
  extent: 1.5,
  extentMax: 2.1,
  elemental: true,
  kind: 'creep',
  objects: ['bellJar', 'plinth'],
  params: {
    size: { default: 1, min: 0.8, max: 1.24, about: 'Overall height and width of the bell jar and the frost on it.' },
    creep: { default: 1, min: 0.55, max: 1.6, about: 'How fast the frost climbs the glass; higher finishes the creep sooner.' },
    floorReach: { default: 1, min: 0.85, max: 1.35, about: 'How far the rime spreads across the floor around the plinth.' },
    crystals: { default: 12, min: 0, max: 22, about: 'How many ice crystals sprout around the foot of the jar; 0 for none.' },
    crystalSize: { default: 1, min: 0.55, max: 1.6, about: 'Height of the ice crystals around the foot of the jar.' },
    mist: { default: 24, min: 0, max: 50, about: 'Cold vapour puffs spilling off the base of the jar; 0 for none.' },
    glints: { default: 14, min: 0, max: 30, about: 'Ice glints twinkling on the frosted glass; 0 for none.' },
    branches: { default: 6, min: 3, max: 10, about: 'How many main frost crystal stems climb the glass.' },
  },
  variants: {
    deepFreeze: {
      about: 'A heavy slow freeze that ices the whole jar with tall crystals, thick vapour and broad rime across the floor.',
      colors: ['#dff4ff', '#3c6ea8', '#8be6ff', '#ffffff'],
      params: { creep: 0.65, floorReach: 1.35, crystals: 20, crystalSize: 1.45, mist: 44, glints: 24, branches: 9, size: 1.1 },
    },
    quickRime: {
      about: 'A thin quick rime that races up the glass with small crystals and only a light dusting on the floor.',
      colors: ['#f4fbff', '#6ec7e8', '#b8f0ff', '#ffffff'],
      params: { creep: 1.5, floorReach: 0.87, crystals: 6, crystalSize: 0.7, mist: 12, glints: 9, branches: 4, size: 0.94 },
    },
    mini: {
      about: 'A small tabletop bell jar with a handful of crystals and a narrow ring of rime for an icon or a shelf.',
      scale: 0.7,
      params: { size: 0.84, creep: 1.15, floorReach: 0.87, crystals: 7, crystalSize: 0.72, mist: 12, glints: 9, branches: 5 },
    },
    hoarFrost: {
      about: 'A pale feathery hoar frost that creeps briskly over the glass with extra sparkle and no vapour around the base.',
      colors: ['#f0fbff', '#5d9cc9', '#a9f2ff', '#ffffff'],
      parts: { mist: { off: true } },
      params: { creep: 1.3, glints: 26, crystals: 5, crystalSize: 0.9, branches: 8, floorReach: 1.1, size: 1.03 },
    },
  },
  build(fx) { frostScene(fx, false); },
  reduced(fx) { frostScene(fx, true); },
});

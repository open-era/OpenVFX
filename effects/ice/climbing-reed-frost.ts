import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { frostPatch } from '../../shapes/reed-frost-patch.ts';

type Params =
  | 'height' | 'lean' | 'climb' | 'rime' | 'needles' | 'glints' | 'chips' | 'mist' | 'groundFrost';

const DURATION = 2.7;
const THAW = 0.62;
const THAW_END = DURATION - 0.24;
const THAW_START = THAW_END - THAW;
const TURNS = 3.25;
const PIXEL_W = 1.26;

// The dry stalk in local units: radius against height fraction (z 0..1 becomes the stalk height in units).
const STALK_PROFILE: readonly Vec2[] = [[0.062, 0], [0.046, 0.26], [0.038, 0.6], [0.027, 0.88], [0.021, 1]];
const STALK_SOLID = { kind: 'lathe' as const, profile: STALK_PROFILE, segments: 10 };

// A dry, feathery seed head: a spindle that swells and tapers to a point, sitting on the stalk tip.
const PLUME_PROFILE: readonly Vec2[] = [[0.02, 0], [0.1, 0.12], [0.18, 0.36], [0.2, 0.55], [0.15, 0.76], [0.07, 0.92], [0, 1]];
const PLUME_SOLID = { kind: 'lathe' as const, profile: PLUME_PROFILE, segments: 8 };

// One dry blade of the dead reed, in local [outward, up] outline: it arches out then droops at its tip.
const BLADE_OUTLINE: readonly Vec2[] = [
  [0, 0.02], [0.08, 0.086], [0.18, 0.096], [0.28, 0.048], [0.36, -0.046], [0.42, -0.14],
  [0.36, -0.068], [0.28, 0.012], [0.18, 0.05], [0.08, 0.046], [0.004, -0.006],
];
const BLADE_SOLID = { kind: 'extrude' as const, outline: BLADE_OUTLINE, depth: 0.016 };

/** Radius of the dry stalk at height fraction z, in the same local units as the lathe profile. */
function stalkR(z: number): number {
  const q = clamp01(z);
  for (let i = 1; i < STALK_PROFILE.length; i += 1) {
    const a = STALK_PROFILE[i - 1]!;
    const b = STALK_PROFILE[i]!;
    if (q <= b[1]) return a[0] + (b[0] - a[0]) * ((q - a[1]) / (b[1] - a[1]));
  }
  return STALK_PROFILE[STALK_PROFILE.length - 1]![0];
}

/** A lumpy rime collar around the stalk between height fractions z0 and z1. */
function collarProfile(z0: number, z1: number, thick: number): Vec2[] {
  const span = z1 - z0;
  const steps: readonly (readonly [number, number])[] = [
    [0, 0.28], [0.2, 1.12], [0.42, 0.72], [0.62, 1.24], [0.82, 0.82], [1, 0.26],
  ];
  const pts: Vec2[] = [];
  for (const [f, bulge] of steps) {
    const z = z0 + span * f;
    pts.push([stalkR(z) + thick * bulge, z]);
  }
  return pts;
}

/** Shared builder for normal and reduced-motion plays; `calm` slows the drifting chips and vapour. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, lean, climb, rime, needles, glints, chips, mist, groundFrost } = fx.p;
  const H = height;
  const k = fx.intensity;
  const weight = Math.sqrt(k) * (fx.look.theme.pixel > 0 ? PIXEL_W : 1);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const drift = calm ? 0.45 : 1;
  // The dead reed is dry straw unless the game recolours this object.
  const reedMain: Role = fx.recoloured('reed') ? 'primary' : 'gold';
  const reedShade: Role = fx.recoloured('reed') ? 'secondary' : 'gold';
  const reedEdge: Role = fx.recoloured('reed') ? 'accent' : 'core';
  const topR = H * Math.sin(lean);
  const topH = H * Math.cos(lean);
  const top: Vec2 = [topR, topH];
  const along = (f: number): [number, number, number] => [topR * f, 0, topH * f];
  const rope = { shape: 'line' as const, from: [0, 0.06] as Vec2, to: top };

  // The frost front: climbs from the root to the tip, settles at the tip, then thaws from the root upward.
  const frontAt = (t: number): number => {
    const x = clamp01(t / climb);
    return x * x * (3 - 2 * x);
  };
  const reachTime = (z: number): number => {
    let lo = 0;
    let hi = climb;
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) * 0.5;
      if (frontAt(mid) < z) lo = mid;
      else hi = mid;
    }
    return hi;
  };
  const thawAt = (t: number): number => ease.inOut(clamp01((t - THAW_START) / THAW));
  const dissolve = (u: number): number => thawAt(u * DURATION);

  // ---- 1. The hoarfrost patch pooling on the ground around the foot of the reed.
  const patchQuad = groundFrost / 0.86;
  const patchKeep = (u: number): number => 1 - thawAt(u * THAW_END);
  fx.shape(frostPatch, {
    name: 'frostPatch', space: 'ground', dur: THAW_END,
    size: [(u: number) => patchQuad * 1.16 * patchKeep(u), (u: number) => patchQuad * 0.82 * patchKeep(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: flat ? 0.06 : 0.3,
    p: {
      grow: (u: number) => {
        const t = u * THAW_END;
        const g = clamp01(t / climb);
        const growIn = 0.55 * g + 0.45 * ease.outCubic(g);
        return growIn * (1 - thawAt(t));
      },
      arms: 6 + Math.round((phase / TAU) * 3),
      rough: 0.7,
      phase,
    },
  });

  // ---- 2. The dead reed itself: a tapered solid stalk, a whorl of dry drooping blades and a nodding seed plume.
  // Its frost coating below is built on the same local profile, so the two stay together at every height and lean.
  fx.mesh({
    name: 'reed', geometry: STALK_SOLID, size: H, pos: [0, 0, 0], tilt: lean, variation: 0,
    color: reedMain, color2: reedShade, color3: reedEdge, rim: 0.42, emissive: 0.04, alpha: 1,
    erode: dissolve, fallback: 'none',
  });
  fx.mesh({
    name: 'reed', geometry: BLADE_SOLID, count: 3, size: H * 0.92, pos: along(0.5), rot: phase, tilt: 0.28,
    variation: 0.45, color: reedMain, color2: reedShade, color3: reedEdge, rim: 0.4, emissive: 0.03, alpha: 1,
    erode: dissolve, fallback: 'none',
  });
  fx.mesh({
    name: 'reed', geometry: PLUME_SOLID, size: 0.25 * H, pos: along(1), tilt: lean + 0.42, rot: 0,
    variation: 0, color: reedMain, color2: reedShade, color3: reedEdge, rim: 0.5, emissive: 0.05, alpha: 1,
    erode: dissolve, fallback: 'none',
  });

  // ---- 3. Rime collars: three bands of crust that crystallize onto the stalk as the front reaches each one.
  const bands: readonly (readonly [number, number])[] = [[0, 0.37], [0.33, 0.7], [0.66, 1]];
  const thick = 0.026 * rime;
  for (let i = 0; i < bands.length; i += 1) {
    const [z0, z1] = bands[i]!;
    const t0 = reachTime(z0 + (z1 - z0) * 0.12);
    const solid = { kind: 'lathe' as const, profile: collarProfile(z0, z1, thick), segments: 9 };
    fx.mesh({
      name: 'rime', at: t0, geometry: solid, size: H, pos: [0, 0, 0], tilt: lean, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.78, emissive: flat ? 0.16 : 0.5, alpha: 1,
      erode: (u: number) => {
        const t = t0 + u * (DURATION - t0);
        return Math.max(thawAt(t), 1 - clamp01((t - t0) / 0.32));
      },
      fallback: 'none',
    });
  }

  // ---- 4. Two frost veins winding up around the stalk as spiral bands in space, their bright heads climbing.
  const helixR = (z: number): number => (stalkR(z) + 0.038 * rime) * H + 0.028;
  const veinWidth = 0.12 * rime * weight;
  for (let j = 0; j < 2; j += 1) {
    const tw = phase + j * Math.PI;
    fx.ribbon({
      name: 'rime', dur: DURATION, segments: 34,
      path: (s: number): [number, number, number] => {
        const th = tw + s * TURNS * TAU;
        const rad = helixR(s);
        const ox = Math.cos(th) * rad;
        const oz = Math.sin(th) * rad;
        return [topR * s + ox * Math.cos(lean), topH * s - ox * Math.sin(lean), oz];
      },
      head: (u: number) => frontAt(u * DURATION) * (1 - thawAt(u * DURATION)),
      width: veinWidth,
      taper: (q: number) => Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.35),
      color: ['primary', 'accent', 'accent', 'core'],
      glow: flat ? 0.14 : 0.6,
    });
  }

  // ---- 5. Ice needles: rings of crystal spikes sprouting radially from the stalk as the front passes each height.
  const rings: readonly (readonly [number, number])[] = [[0.2, 0.9], [0.54, 1], [0.86, 0.82]];
  const total = Math.round(needles);
  for (let i = 0; i < rings.length; i += 1) {
    const [f, sf] = rings[i]!;
    const n = Math.floor(total / rings.length) + (i < total % rings.length ? 1 : 0);
    if (n > 0) {
      const t0 = reachTime(f * 0.88);
      const len = (0.22 + 0.13 * rime) * (H / 2.4) * sf;
      fx.mesh({
        name: 'needles', at: t0, geometry: 'spikes', count: Math.max(1, Math.round(n * k)),
        size: (u: number) => {
          const t = t0 + u * (DURATION - t0);
          const growT = ease.outCubic(clamp01((t - t0) / 0.28));
          return len * growT * (1 - 0.35 * thawAt(t));
        },
        pos: along(f), radius: stalkR(f) * H + 0.015, rot: phase + i * 1.3, tilt: 1.36,
        variation: 0.45, spin: 0, color: 'core', color2: 'accent', color3: 'primary', rim: 0.72,
        emissive: flat ? 0.22 : 0.58, alpha: 1,
        erode: (u: number) => thawAt(t0 + u * (DURATION - t0)), fallback: 'none',
      });
    }
  }

  // ---- 6. Glints: sparkles twinkling along the fresh frost as the front climbs and after it settles.
  fx.sprites({
    name: 'glints', at: 0.04, sprite: 'flare',
    count: Math.max(2, Math.round(glints * k)),
    emit: Math.min(climb + 0.3, DURATION - 0.85),
    life: [0.2, 0.36], from: rope,
    speed: [0, 0.06], drag: 2,
    size: [0.07 * rime * weight, 0.125 * rime * weight],
    sizeOver: fade(0.35, 0.4), alphaOver: fade(0.12, 0.5),
    color: ['core', 'accent', 'primary'], glow: flat ? 0.35 : 1,
    depthOffset: (p) => (p.r[3] - 0.5) * (0.18 + 0.1 * rime),
  });

  // ---- 7. Frozen chips shaken loose from the rime, falling past the stalk.
  fx.sprites({
    name: 'chips', at: 0.06, sprite: 'shard',
    count: chips * k,
    emit: Math.min(climb + 0.2, DURATION - 1),
    life: [0.38, 0.66], from: rope,
    speed: [0.18 * drift, 0.7 * drift], gravity: 2.5, drag: 0.5,
    size: [0.028 * weight, 0.058 * weight],
    sizeOver: fade(0.25, 0.5), alphaOver: fade(0.1, 0.4),
    rot: [0, TAU], spin: calm ? [-0.9, 0.9] : [-3.2, 3.2],
    color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.65,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.7,
  });

  // ---- 8. Cold vapour puffs rising around the frost in three dimensions.
  const puffAt: [number, number, number] = [topR * 0.46, topH * 0.46, 0];
  fx.sprites({
    name: 'mist', at: 0.08, sprite: 'puff',
    count: mist * k,
    emit: Math.min(climb + 0.12, DURATION - 1.15),
    life: [0.48, 0.8],
    from: { shape: 'box', w: 0.42, h: H * 0.8, at: [topR * 0.47, topH * 0.47] },
    flight: { from3d: { shape: 'sphere', at: puffAt, r: 0.3 }, tilt: 0.12, dragZ: 1.1, flowZ: 0.24 * drift },
    speed: [0.06 * drift, 0.22 * drift], gravity: -0.32, drag: 1.1,
    size: [0.1 * weight, 0.17 * weight],
    sizeOver: keys([0, 0.25], [0.35, 1], [0.82, 0.72], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.22, 0.26], [1, 0]),
    rot: [0, TAU], spin: [-0.25 * drift, 0.25 * drift],
    color: ['core', 'primary', 'secondary'], glow: flat ? 0.1 : 0.25,
  });

  // ---- 9. Cold sounds: the creeping advance, chimes at the tip, and a dissolving hiss as it crumbles.
  fx.sound('sweep', { at: 0.04, volume: 0.3, pitch: 1.25 });
  fx.sound('sparkle', { at: Math.max(0.08, climb * 0.5), volume: 0.34, pitch: 1.6 });
  fx.sound('chime', { at: Math.min(DURATION - 0.85, Math.max(0.3, climb)), volume: 0.4, pitch: 1.65 });
  fx.sound('hiss', { at: THAW_START, volume: 0.24, pitch: 1.25 });
}

export default defineEffect({
  id: 'ice.climbing-reed-frost',
  title: 'Frost creeping up a dead reed',
  category: 'ice',
  use: 'Place at the foot of a standing dry reed or stalk in a ground view when frost climbs it from the root to the tip, coats it in rime and needles, then crumbles it to ice dust.',
  find: {
    en: ['frost creeps up dead reed', 'frost climbing a dry stalk', 'dead reed freezing', 'rime climbing a reed', 'frost crawling up a reed stalk', 'frozen dry reed shattering', 'hoarfrost on a reed'],
    zh: ['霜爬上枯芦苇', '枯苇结霜', '霜沿枯茎上爬', '芦苇挂霜', '冻结的枯草', '霜冻爬满芦苇'],
  },
  events: ['spell.cast', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.7,
  center: [0, 1.05],
  elemental: true,
  kind: 'creep',
  objects: ['reed'],
  params: {
    height: { default: 2.4, min: 1.5, max: 3.2, about: 'Height of the dry reed stalk in units.' },
    lean: { default: 0.16, min: 0, max: 0.32, about: 'How far the stalk leans off vertical, in radians; 0 for a straight reed.' },
    climb: { default: 1.25, min: 0.6, max: 1.6, about: 'Seconds the frost takes to climb from the root to the tip.' },
    rime: { default: 1, min: 0.4, max: 1.6, about: 'Thickness of the rime crust and the length of the ice needles.' },
    needles: { default: 10, min: 4, max: 18, about: 'Number of ice needles that sprout from the stalk; rounded to a whole number.' },
    glints: { default: 8, min: 2, max: 16, about: 'Sparkles twinkling along the frost; rounded to a whole number.' },
    chips: { default: 8, min: 0, max: 18, about: 'Frozen chips shaken loose as the frost climbs; 0 for none.' },
    mist: { default: 5, min: 0, max: 12, about: 'Puffs of cold vapour rising around the stalk; 0 for none.' },
    groundFrost: { default: 0.85, min: 0.35, max: 1.4, about: 'Radius of the hoarfrost patch spreading on the ground at the foot.' },
  },
  variants: {
    deepFreeze: {
      about: 'A heavy blue-white rime with long ice needles, a slow climb and a broad frosted patch at the foot.',
      colors: ['#c8f3ff', '#0b3a7a', '#4dc3ff', '#ffffff'],
      params: { climb: 1.55, rime: 1.5, needles: 16, glints: 14, chips: 12, mist: 8, groundFrost: 1.35 },
    },
    quickFrost: {
      about: 'A short thin reed iced over in a heartbeat with a light crust and only a few drifting chips.',
      params: { height: 1.7, climb: 0.62, rime: 0.6, needles: 5, glints: 4, chips: 3, mist: 2, groundFrost: 0.55 },
    },
    windShatter: {
      about: 'A tall leaning reed that frosts fast and breaks apart in a flurry of ice chips and cold vapour.',
      params: { height: 2.9, lean: 0.24, climb: 0.85, rime: 1.1, needles: 13, glints: 11, chips: 18, mist: 10, groundFrost: 0.85 },
    },
    tallMarsh: {
      about: 'A tall dry reed leaning over a wide ground frost with a long frozen plume and thick still rime.',
      params: { height: 3.15, lean: 0.3, climb: 1.45, rime: 1.05, needles: 10, glints: 9, chips: 6, mist: 4, groundFrost: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

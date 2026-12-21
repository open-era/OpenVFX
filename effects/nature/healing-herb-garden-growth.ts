import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { thymeSeedCoat, thymeSoilBed, thymeSunShaft } from '../../shapes/nature-healing-herb-garden-growth.ts';

type Params =
  | 'swellSize'
  | 'crackSpeed'
  | 'soilSheen'
  | 'rootLength'
  | 'beamWarmth'
  | 'moundWidth'
  | 'crumbCount'
  | 'moteCount';

const DURATION = 2.0;

// 3D build: the garden patch stands in space. The soil mound tilts back toward the ground, the seed plate stands
// upright in front of it, the sun shaft slants behind, the pale root bows forward over the soil face, and crumbs,
// dew and motes fan through depth. Flat hosts ignore z, facing, flight and depthOffset, so the 2D drawing stays
// exactly as it was.
const SOIL_Z = -0.14; // soil plate depth (times S), behind the seed
const SEED_Z = 0.16; // seed plate depth (times S), in front of the mound
const BEAM_Z = -0.42; // sun shaft plane depth (times S), behind the mound
const ROOT_Z = 0.16; // root start depth (times S), just in front of the seed face
const CRUMB_Z = 0.14; // crumbs and dew shed (times S), in front of the seed coat
const MOTE_Z = 0.16; // motes and glints (times S), lifting off the fresh split edge
const SOIL_FACING: Vec3 = [0.06, 0.62, 0.95]; // mound face leaning up and back toward the overhead light
const SEED_FACING: Vec3 = [0.12, 0.06, 1]; // upright seed plate, turned a touch toward the light
const BEAM_FACING: Vec3 = [-0.12, 0.46, 1]; // slanted shaft plane, top leaning back toward its source

/** Shared builder for full and reduced-motion versions (`calm` softens tremor and skips camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.swellSize;
  const crackSpd = fx.p.crackSpeed;
  const sheen = fx.p.soilSheen;
  const rootLen = fx.p.rootLength;
  const warmth = fx.p.beamWarmth;
  const moundW = fx.p.moundWidth;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Timing beats (seconds within the 2.0 s one-shot):
  // Higher crackSpeed splits the coat earlier and faster; every layer finishes cleanly by 1.84 s (no pop at 2.0 s).
  const splitAt = 0.24 + 0.22 / crackSpd; // ~0.36 s..0.64 s
  const splitDur = Math.max(0.16, 0.34 / crackSpd);
  const rootAt = splitAt + 0.06;

  // Spatial layout: organic damp crumb mound below, angled thyme seed nestled into its upper hollow,
  // warm diagonal sunbeam slanting from upper-left across the fresh split edge.
  const seedPos: Vec2 = [0, 0.02 * S];
  const soilPos: Vec2 = [0, -0.38 * S];
  const soilSize: readonly [number, number] = [1.14 * moundW * (0.65 + 0.35 * S), 0.62 * S];
  const seedHalf = 0.66 * S;

  // Warm overhead sunbeam slanting diagonally from upper-left down-right onto the fresh split edge.
  const beamPos: Vec2 = [-0.34 * S, 0.60 * S];
  const beamAt: Vec3 = [beamPos[0], beamPos[1], BEAM_Z * S];
  const soilAt: Vec3 = [soilPos[0], soilPos[1], SOIL_Z * S];
  const beamScale = 0.64 + 0.36 * warmth;
  const beamSize: readonly [number, number] = [0.92 * beamScale * Math.sqrt(S), 0.92 * S];

  // Clean shrink-out envelopes ending at 1.76 s (u = 0.88 of 2.0 s) so 1.81 s and 1.99 s exit completely spotless.
  const soilOpen = keys([0, 0.08], [0.10, 1], [0.76, 1], [0.88, 0]);
  const seedOpen = keys([0, 0.12], [0.10, 1], [0.76, 1], [0.88, 0]);
  const beamOpen = keys([0, 0], [0.06, 0], [0.18, 1], [0.74, 1], [0.87, 0]);
  const shapeSizeEnv = keys([0, 1], [0.86, 1], [0.91, 0]);
  const shapeAlphaEnv = keys([0, 1], [0.87, 1], [0.91, 0]);

  // Swell ramps smoothly up to the crack; split opens swiftly along the single seam at splitAt.
  const swellCurve = (u: number): number => {
    const t = u * DURATION;
    const p = Math.min(1, t / Math.max(splitAt + 0.12, 0.1));
    return ease.outCubic(p);
  };
  const splitCurve = (u: number): number => {
    const t = u * DURATION;
    if (t <= splitAt) return 0;
    const p = Math.min(1, (t - splitAt) / splitDur);
    return ease.outBack(p) > 1 ? 1 : Math.max(0, ease.outCubic(p));
  };

  // ---- 1. Warm overhead sunbeam slanting down onto the seed & damp soil (`sunBeam`)
  fx.shape(thymeSunShaft, {
    name: 'sunBeam',
    dur: DURATION,
    pos: beamAt,
    facing: BEAM_FACING,
    size: [
      (u) => beamSize[0] * shapeSizeEnv(u),
      (u) => beamSize[1] * shapeSizeEnv(u),
    ],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: shapeAlphaEnv,
    glow: flat ? 0.15 : 0.85,
    p: {
      width: Math.min(0.82, 0.32 + 0.24 * warmth),
      open: beamOpen,
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'sunBeam',
    at: 0.1,
    dur: 1.72,
    pos: [seedPos[0], seedPos[1] + 0.25 * S],
    color: 'accent',
    intensity: (u) => (0.55 + 0.35 * warmth) * bump(0.35)(u) * fx.intensity,
    radius: 2.3 * S,
  });

  // ---- 2. Damp dark soil crumb mound with wet surface sheen (`soilBed`)
  fx.shape(thymeSoilBed, {
    name: 'soilBed',
    dur: DURATION,
    pos: soilAt,
    facing: SOIL_FACING,
    size: [
      (u) => soilSize[0] * shapeSizeEnv(u),
      (u) => soilSize[1] * shapeSizeEnv(u),
    ],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlphaEnv,
    glow: flat ? 0.1 : 0.45,
    p: {
      sheen,
      open: soilOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Swelling and splitting thyme seed (`thymeSeed`)
  // Stays nestled into the soil furrow as it grows/settles; gentle shiver right as the coat cracks (omitted in calm).
  const seedPosAt = (u: number): Vec3 => {
    const t = u * DURATION;
    const settle = -0.16 * S * (1 - seedOpen(u));
    const swellLift = 0.04 * S * swellCurve(u) + settle;
    if (calm) return [seedPos[0], seedPos[1] + swellLift, SEED_Z * S];
    const crackPulse = t > splitAt && t < splitAt + 0.16 ? Math.sin(((t - splitAt) / 0.16) * Math.PI * 3) * 0.025 * S : 0;
    return [seedPos[0] + crackPulse, seedPos[1] + swellLift, SEED_Z * S];
  };
  fx.shape(thymeSeedCoat, {
    name: 'thymeSeed',
    dur: DURATION,
    pos: seedPosAt,
    facing: SEED_FACING,
    size: (u) => seedHalf * shapeSizeEnv(u),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: shapeAlphaEnv,
    glow: flat ? 0.15 : 0.72,
    p: {
      swell: swellCurve,
      split: splitCurve,
      warmth,
      open: seedOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Thin pale root nosing downward from the open crack into the damp soil (`paleRoot`)
  const rootDur = Math.max(0.4, 1.78 - rootAt);
  const rootStartY = seedPos[1] - 0.14 * S;
  const rootDrop = (0.38 + 0.66 * rootLen) * S;
  const rootCurveSide = (fx.rand.next() > 0.5 ? 1 : -1) * 0.18 * S;

  const rootPath = (s: number, u: number): Vec3 => {
    // Subtle living tip wiggle as the pale radicle feels its way downward (held steady in calm mode).
    const wiggle = calm ? 0 : Math.sin(u * 9 + s * 4) * 0.022 * S * s;
    const x = 0.05 * S + rootCurveSide * Math.sin(s * Math.PI * 0.85) + wiggle;
    const y = rootStartY - rootDrop * s;
    // The radicle bows out toward the viewer over the soil face, sinking back as its tip settles.
    const z = (ROOT_Z + 0.2 * Math.sin(Math.PI * Math.min(1, s * 1.1)) + 0.08 * s) * S;
    return [x, y, z];
  };
  const rootHead = keys([0, 0], [0.42, 1], [0.84, 1], [1, 1]);
  const rootWidthEnv = keys([0, 0.25], [0.14, 1], [0.76, 1], [0.92, 0], [1, 0]);
  const rootAlphaEnv = keys([0, 1], [0.90, 1], [0.97, 0]);
  const mainRootW = (flat ? 0.16 : 0.20) * Math.sqrt(S);

  // Main pale root body (accent sheath -> core pale tip)
  fx.ribbon({
    name: 'paleRoot',
    at: rootAt,
    dur: rootDur,
    path: rootPath,
    head: rootHead,
    tail: 0,
    width: (u) => mainRootW * rootWidthEnv(u),
    taper: (s) => Math.max(0.20, 1 - 0.74 * s),
    color: ['accent', 'core'],
    alpha: rootAlphaEnv,
    glow: flat ? 0.15 : 0.85,
    segments: 16,
  });
  // Crisp pale white-hot inner root core
  fx.ribbon({
    name: 'paleRoot',
    at: rootAt,
    dur: rootDur,
    path: rootPath,
    head: rootHead,
    tail: 0,
    width: (u) => mainRootW * 0.52 * rootWidthEnv(u),
    taper: (s) => Math.max(0.16, 1 - 0.78 * s),
    color: ['core', 'primary'],
    alpha: rootAlphaEnv,
    glow: flat ? 0.15 : 0.95,
    segments: 14,
  });

  // Delicate secondary fine rootlet branching off mid-way down
  const branchAt = rootAt + 0.18;
  const branchDur = Math.max(0.3, 1.78 - branchAt);
  const branchPath = (s: number): Vec3 => {
    const startX = 0.05 * S + rootCurveSide * Math.sin(0.45 * Math.PI * 0.85);
    const startY = rootStartY - rootDrop * 0.45;
    const dirSign = rootCurveSide > 0 ? -1 : 1;
    return [
      startX + dirSign * 0.30 * rootLen * S * s,
      startY - 0.30 * rootLen * S * s * s,
      (ROOT_Z + 0.1 + 0.14 * Math.sin(Math.PI * s) + 0.05 * s) * S,
    ];
  };
  fx.ribbon({
    name: 'paleRoot',
    at: branchAt,
    dur: branchDur,
    path: branchPath,
    head: keys([0, 0], [0.45, 1], [1, 1]),
    tail: 0,
    width: (u) => mainRootW * 0.48 * rootWidthEnv(u),
    taper: (s) => Math.max(0.14, 1 - 0.80 * s),
    color: ['core', 'accent'],
    alpha: rootAlphaEnv,
    glow: flat ? 0.15 : 0.8,
    segments: 10,
  });

  // ---- 5. Jostled damp soil crumbs & glistening moisture droplets (`crumbSpecks`)
  if (fx.p.crumbCount > 0) {
    const crumbSizeOver = pix
      ? keys([0, 0.5], [0.15, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.4], [0.15, 1], [0.75, 0.8], [1, 0]);

    // Soil crumb flecks pushed outward and tumbling downward with real gravity as the coat splits.
    fx.sprites({
      name: 'crumbSpecks',
      at: splitAt,
      sprite: 'shard',
      flight: { from3d: { shape: 'sphere', at: [0, 0.06 * S, CRUMB_Z * S], r: 0.22 * S }, tilt: 0.55, dragZ: 2.0 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.42 * S * (0.35 + 0.65 * p.u),
      count: Math.max(2, Math.round(fx.p.crumbCount * 0.65 * k)),
      emit: 0.12,
      life: [0.35, 0.72],
      from: { shape: 'line', from: [-0.28 * S, seedPos[1] - 0.22 * S], to: [0.28 * S, seedPos[1] - 0.22 * S] },
      dir: Math.PI * 0.5,
      spread: 2.2,
      speed: [0.65 * S, 1.55 * S],
      gravity: 3.4 * S,
      drag: 2.0,
      size: [0.055 * S, 0.105 * S],
      aspect: pix ? [1.0, 1.3] : [1.1, 1.7],
      rot: pix ? 0 : [0, 6.28],
      spin: calm || pix ? 0 : [-6, 6],
      sizeOver: crumbSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: ['secondary', 'primary'],
      glow: flat ? 0.1 : 0.45,
    });

    // Beads of garden dew glistening off the swollen coat and falling gently into the crumb.
    fx.sprites({
      name: 'crumbSpecks',
      at: Math.max(0.08, splitAt - 0.10),
      sprite: 'drop',
      flight: { from3d: { shape: 'sphere', at: [0, 0.06 * S, CRUMB_Z * S], r: 0.28 * S }, tilt: 0.5, dragZ: 1.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.38 * S * (0.35 + 0.65 * p.u),
      count: Math.max(2, Math.round(fx.p.crumbCount * 0.35 * k)),
      emit: 0.22,
      life: [0.32, 0.62],
      from: { shape: 'arc', r: 0.44 * S, a0: 0.3, a1: 2.8, at: seedPos },
      dir: -Math.PI * 0.5,
      spread: 1.2,
      speed: [0.2 * S, 0.65 * S],
      gravity: 2.4 * S,
      drag: 1.2,
      size: [0.055 * S, 0.095 * S],
      sizeOver: crumbSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: ['core', 'primary'],
      glow: flat ? 0.15 : 0.85,
    });
  }

  // ---- 6. Warm sunlit motes rising from the fresh split edge (`edgeGlints`)
  if (fx.p.moteCount > 0) {
    const moteSizeOver = keys([0, 0.25], [0.22, 1], [0.76, 0.85], [1, 0]);
    const moteAlphaOver = pix ? undefined : fade(0.15, 0.32);

    // Buoyant warm motes lifting upward from the upper split edge into the sunbeam (real negative gravity!).
    fx.sprites({
      name: 'edgeGlints',
      at: splitAt + 0.02,
      sprite: 'mote',
      flight: { from3d: { shape: 'sphere', at: [-0.04 * S, 0.24 * S, MOTE_Z * S], r: 0.3 * S }, tilt: 0.42, dragZ: 1.1, flowZ: 0.06 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.36 * S * (0.35 + 0.65 * p.u),
      count: Math.max(2, Math.round(fx.p.moteCount * 0.65 * k)),
      emit: 0.36,
      life: [0.55, 0.88],
      from: { shape: 'disc', r: 0.32 * S, at: [seedPos[0] - 0.04 * S, seedPos[1] + 0.22 * S] },
      dir: Math.PI * 0.5 + 0.22,
      spread: 0.85,
      speed: [0.24 * S, 0.62 * S],
      gravity: -1.05 * S,
      drag: 1.1,
      wobble: calm ? undefined : { amp: 0.06, freq: 1.6 },
      size: [0.042 * S, 0.072 * S],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 0.95,
    });

    // Crisp warm catchlight flares twinkling along the freshly cracked edge.
    fx.sprites({
      name: 'edgeGlints',
      at: splitAt + 0.03,
      sprite: 'flare',
      flight: { from3d: { shape: 'sphere', at: [0.03 * S, 0.08 * S, MOTE_Z * S], r: 0.18 * S }, tilt: 0.4, dragZ: 2.0 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.3 * S * (0.35 + 0.65 * p.u),
      count: Math.max(2, Math.round(fx.p.moteCount * 0.35 * k)),
      emit: 0.24,
      life: [0.42, 0.72],
      from: { shape: 'line', from: [0.02 * S, seedPos[1] + 0.26 * S], to: [0.04 * S, seedPos[1] - 0.18 * S] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.08 * S, 0.22 * S],
      gravity: -0.45 * S,
      drag: 2.0,
      size: [0.095 * S, 0.16 * S],
      sizeOver: bump(0.32),
      alphaOver: pix ? undefined : bump(0.32),
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 1,
    });
  }

  // ---- Audio & subtle tactile camera feel timed to the seed swell and coat split
  fx.sound('rise', { at: 0.04, pitch: 0.95, volume: 0.35 });
  fx.sound('pop', { at: splitAt, pitch: 1.35, volume: 0.55 });
  fx.sound('sparkle', { at: splitAt + 0.08, pitch: 1.25, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: splitAt, shake: 0.035, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'nature.healing-herb-garden-growth',
  title: 'Healing Herb Garden Growth',
  category: 'nature',
  kind: 'growth',
  objects: ['soilBed', 'thymeSeed'],
  source: 'healing-herb-garden-growth/thyme-seed-coat-split',
  use: 'A herb seed in damp soil swells with water, splits along its seam, and sends down a pale root under warm overhead light; play when planting, germinating, or restoring life.',
  find: {
    en: [
      'healing herb',
      'thyme seed',
      'seed split',
      'germination',
      'sprout',
      'pale root',
      'garden growth',
      'damp soil',
      'seedling',
    ],
    zh: ['草药生长', '百里香种子', '种皮裂开', '发芽', '幼根', '湿润土壤', '治愈花园'],
  },
  events: ['spawn', 'pickup.health'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.65,
  elemental: true,
  params: {
    swellSize: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'How large the damp thyme seed swells before its coat splits.',
    },
    crackSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How quickly the seed coat splits open along its seam and reveals the fresh edge.',
    },
    soilSheen: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Brightness and breadth of the wet moisture sheen across the damp soil crumb mound.',
    },
    rootLength: {
      default: 1.0,
      min: 0.5,
      max: 1.55,
      about: 'How far the thin pale root noses downward from the split seam into the damp soil.',
    },
    beamWarmth: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Width and strength of the warm overhead light shaft picking out the fresh split edge.',
    },
    moundWidth: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Width of the damp dark soil crumb mound beneath the germinating seed.',
    },
    crumbCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Damp soil crumbs and moisture droplets jostled loose as the coat splits; 0 for none.',
    },
    moteCount: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm sunlit motes and glints lifting from the fresh split edge; 0 for none.',
    },
  },
  variants: {
    morningDew: {
      about: 'Fresh spring germination in rich emerald and pale gold with glossy wet soil and plentiful rising motes.',
      colors: ['#6ee07a', '#3a7d5c', '#ffe27a'],
      params: { soilSheen: 1.8, beamWarmth: 1.35, moteCount: 20, crumbCount: 18 },
      glow: 1.15,
    },
    sunbakedLoam: {
      about: 'A large, fast-splitting seed in warm ochre-terracotta earth under a broad golden light shaft.',
      colors: ['#e6a15c', '#9c5633', '#fff08a'],
      params: { swellSize: 1.35, crackSpeed: 1.65, beamWarmth: 1.6, moundWidth: 1.25, rootLength: 1.3 },
      pitch: 0.9,
    },
    moonlitHerb: {
      about: 'Slow, cool nocturnal germination in silver-sage and twilight blue with a long descending root.',
      colors: ['#8fe3cf', '#4968b8', '#c6a8ff'],
      speed: 0.72,
      params: { rootLength: 1.45, beamWarmth: 0.75, soilSheen: 1.4, crackSpeed: 0.7, moteCount: 14 },
      pitch: 1.15,
    },
    quietSprout: {
      about: 'A small, gentle germination with a narrow light ray and no scattered crumbs, for subtle garden ambience.',
      colors: ['#94e678', '#52804a', '#e8f5a8'],
      params: { swellSize: 0.72, moundWidth: 0.75, beamWarmth: 0.6, crumbCount: 0, moteCount: 5 },
      parts: { crumbSpecks: { off: true } },
      volume: 0.55,
      shake: 0,
    },
    deepRoot: {
      about: 'A vigorous crimson-berry herb seed bursting open rapidly and driving a bold root deep into wide soil.',
      colors: ['#ff6b8b', '#7a3b69', '#8cffb0'],
      params: { crackSpeed: 1.75, rootLength: 1.5, swellSize: 1.25, moundWidth: 1.3, crumbCount: 28 },
      volume: 1.15,
      shake: 1.4,
    },
    looseRootSoil: {
      about: 'Damp crumbs of earth tumble away as pale branching roots emerge from a wet clod.',
      colors: ['#9a5e37', '#68412a', '#d1b588'],
      params: { crackSpeed: 1.55, soilSheen: 1.1, moundWidth: 0.7, rootLength: 1.24, crumbCount: 32, moteCount: 0 },
      parts: {
        sunBeam: { off: true },
        thymeSeed: { off: true },
        soilBed: { size: 0.65 },
        crumbSpecks: { size: 2, colors: ['#865634', '#b67b51', '#70472b', '#573621'] },
      },
      glow: 0.16,
      volume: 0.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

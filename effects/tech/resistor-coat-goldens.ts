import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'bodySize'
  | 'heatTime'
  | 'bandWidth'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'sparkSize'
  | 'steamRate'
  | 'steamRise'
  | 'glowRadius';

/** Whole play: the cold resistor heats, its dull coat turns golden, sparks and steam boil off, then it folds away. */
const D = 3;
const UP = Math.PI / 2;

/** Standing axial resistor proportions in bodySize units: two wire leads, a coated body, three colour bands. */
const LEAD = 0.42;
const BODY = 1.2;
const BODY_Y = LEAD + BODY / 2;
const TOP_Y = LEAD + BODY;
const BAND_OFF = [0.3, 0.06, -0.3] as const;
const BAND_R = 0.3276;
const LEAD_BEND = 0.24;

/** Lathe profiles in local units (radius, height); `size` multiplies them. Ends stay off the axis for flat caps. */
const BODY_PROFILE = [[0.19, -0.5], [0.25, -0.43], [0.25, 0.43], [0.19, 0.5]] as const;
const COAT_PROFILE = [[0.196, -0.495], [0.257, -0.425], [0.257, 0.425], [0.196, 0.495]] as const;
const LEAD_PROFILE = [[0.085, -0.5], [0.085, 0.5]] as const;
/** A flat rating strip stuck down the front of the body (extrude outline in right/up, depth along away). */
const LABEL_OUTLINE = [[-0.05, -0.31], [0.05, -0.31], [0.05, 0.31], [-0.05, 0.31]] as const;

/** Shared builder for normal and reduced-motion plays. `calm` keeps the gold turn, glow and sounds while steadying sparks and steam. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bodySize, heatTime, bandWidth, sparkCount, sparkSpeed, sparkSize, steamRate, steamRise, glowRadius } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const s = bodySize * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();

  // Beats in seconds across the whole play.
  const tHeat = 0.36; // heat catches on the cold body
  const heatSpan = 0.72; // seconds for the glow to climb to full
  const tTurn = 0.62; // the coating starts to turn golden
  const tCool = D - 0.75; // the prop folds away at the end
  const T = (u: number): number => u * D;
  const heat = (u: number): number => ease.outCubic(clamp01((T(u) - tHeat) / heatSpan));
  const turn = (u: number): number => ease.inOut(clamp01((T(u) - tTurn) / heatTime));
  // Soft themes fade the close; flat themes have no see-through paint, so they shrink away instead.
  const close = (u: number): number => 1 - ease.inOut(clamp01((T(u) - tCool) / (D - tCool)));
  const flicker = (u: number): number => 0.88 + 0.12 * Math.sin(T(u) * 14 + phase * TAU);

  // ---- 1. Ground contact marks: the warm pool under the foot and a contact ring expanding outward, then thinning away.
  const POOL = 0.74;
  const poolSize = (u: number): number => POOL * s * glowRadius * (0.45 + 0.55 * heat(u)) * close(u);
  if (flat) {
    fx.shape(disc, {
      name: 'groundGlow',
      space: 'ground',
      dur: D,
      pos: [0, 0],
      size: poolSize,
      color: 'gold',
      color2: 'accent',
      glow: 0,
      p: { radius: 0.85, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'groundGlow',
      space: 'ground',
      dur: D,
      pos: [0, 0],
      size: poolSize,
      color: 'gold',
      color2: 'accent',
      glow: 0.7,
      alpha: (u: number) => heat(u) * close(u),
      p: { radius: 1, power: 2 },
    });
  }
  const RING = 1.42;
  const ringGrow = (u: number): number => ease.outCubic(clamp01((T(u) - 0.45) / 1.15));
  const ringWide = (u: number): number =>
    ease.outCubic(clamp01((T(u) - 0.45) / 0.25)) * (1 - ease.in(clamp01((T(u) - 1.2) / 0.8)));
  if (flat) {
    fx.shape(solidRing, {
      name: 'groundGlow',
      space: 'ground',
      dur: D,
      pos: [0, 0],
      size: (u: number) => RING * s * glowRadius,
      color: 'primary',
      color2: 'accent',
      glow: 0,
      p: { radius: (u: number) => 0.62 * ringGrow(u), width: (u: number) => 0.075 * ringWide(u) },
    });
  } else {
    fx.shape(ring, {
      name: 'groundGlow',
      space: 'ground',
      dur: D,
      pos: [0, 0],
      size: (u: number) => RING * s * glowRadius,
      color: 'primary',
      color2: 'accent',
      glow: 0.65,
      alpha: (u: number) => 0.88 * ringWide(u),
      p: { radius: (u: number) => 0.62 * ringGrow(u), width: (u: number) => 0.075 * ringWide(u), bloom: 1 },
    });
  }

  // ---- 2. Heat glow: a soft golden halo swelling around the warming body (a solid disc in flat themes).
  const HALO = 1.0;
  const haloSize = (u: number): number =>
    HALO * s * glowRadius * (flat ? (0.2 + 0.8 * heat(u)) * close(u) : 0.45 + 0.55 * heat(u));
  if (flat) {
    fx.shape(disc, {
      name: 'heatGlow',
      dur: D,
      pos: [0, BODY_Y * s],
      size: (u: number) => { const h = haloSize(u); return h > 0.02 ? h : 0; },
      color: 'secondary',
      color2: 'gold',
      glow: 0,
      p: { radius: 0.85, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'heatGlow',
      dur: D,
      pos: [0, BODY_Y * s],
      size: haloSize,
      color: 'gold',
      color2: 'primary',
      glow: 0.9,
      alpha: (u: number) => (0.06 + 0.78 * heat(u)) * close(u) * flicker(u),
      p: { radius: 1, power: 1.8 },
    });
  }

  // ---- 3. The resistor prop: dull coated body, the golden shell, three colour bands, rating strip and metal leads.
  const propAlpha = flat ? 1 : (u: number) => close(u);
  const propSize = (base: number) => (u: number): number => base * s * close(u);
  fx.mesh({
    name: 'resistor',
    dur: D,
    geometry: { kind: 'lathe', profile: BODY_PROFILE, segments: 16 },
    pos: [0, 0, BODY_Y * s],
    size: propSize(BODY),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.05,
    alpha: propAlpha,
    fallback: 'none',
  });
  // The golden coating: a hot shell over the body that dissolves in (soft) or grows out from the middle (flat).
  fx.mesh({
    name: 'goldCoat',
    dur: D,
    geometry: { kind: 'lathe', profile: COAT_PROFILE, segments: 16 },
    pos: [0, 0, BODY_Y * s],
    size: flat ? (u: number) => BODY * s * turn(u) * close(u) : BODY * s,
    color: 'gold',
    color2: 'gold',
    color3: 'core',
    rim: 0.6,
    emissive: 0.2,
    alpha: flat ? 1 : (u: number) => turn(u) * close(u),
    erode: flat ? 0 : (u: number) => 1 - 0.985 * turn(u),
    fallback: 'none',
  });
  // Three colour bands around the body: radius fixed, thickness from bandWidth (local radius compensates the size).
  const bandR = BAND_R / (bandWidth * BODY);
  const bandProfile = [[bandR, -0.5], [bandR, 0.5]] as const;
  const bandColors = [
    ['secondary', 'primary', 'core'],
    ['accent', 'secondary', 'core'],
    ['core', 'secondary', 'accent'],
  ] as const;
  for (let i = 0; i < 3; i += 1) {
    const [c0, c1, c2] = bandColors[i]!;
    fx.mesh({
      name: 'resistor',
      dur: D,
      geometry: { kind: 'lathe', profile: bandProfile, segments: 16 },
      pos: [0, 0, (BODY_Y + BAND_OFF[i]! * BODY) * s],
      size: propSize(bandWidth * BODY),
      color: c0,
      color2: c1,
      color3: c2,
      rim: 0.6,
      emissive: 0.08,
      alpha: propAlpha,
      fallback: 'none',
    });
  }
  // The rating strip lying on the front of the body, just proud of the bands so it turns with the camera.
  fx.mesh({
    name: 'resistor',
    dur: D,
    geometry: { kind: 'extrude', outline: LABEL_OUTLINE, depth: 0.024, bevel: 0.005 },
    pos: [0, -0.342 * s, BODY_Y * s],
    size: propSize(BODY),
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.4,
    emissive: 0.04,
    alpha: propAlpha,
    fallback: 'none',
  });
  // Bottom lead, straight down into the floor.
  fx.mesh({
    name: 'resistor',
    dur: D,
    geometry: { kind: 'lathe', profile: LEAD_PROFILE, segments: 8 },
    pos: [0, 0, (LEAD / 2) * s],
    size: propSize(LEAD),
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.1,
    alpha: propAlpha,
    fallback: 'none',
  });
  // Top lead, bent sideways out of the body so the prop turns clearly with the camera.
  fx.mesh({
    name: 'resistor',
    dur: D,
    geometry: { kind: 'lathe', profile: LEAD_PROFILE, segments: 8 },
    pos: [0.5 * LEAD * Math.sin(LEAD_BEND) * s, 0, (TOP_Y + 0.5 * LEAD * Math.cos(LEAD_BEND)) * s],
    size: propSize(LEAD),
    tilt: LEAD_BEND,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.1,
    alpha: propAlpha,
    fallback: 'none',
  });

  // ---- 4. Sparks: hot flecks thrown radially off the body, fanning through depth with flight.from3d.
  const sp = sparkSpeed * s;
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: tHeat,
    emit: 1.5,
    count: Math.max(0, Math.round(sparkCount * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.3, 0.8],
    from: { shape: 'box', w: 0.6 * s, h: 1.1 * s, at: [0, BODY_Y * s] },
    flight: { from3d: { shape: 'sphere', at: [0, BODY_Y * s, 0], r: 0.52 * s }, tilt: 0.55, dragZ: 1.4 },
    speed: [0.8 * sp, 1.9 * sp],
    drag: 1.6,
    gravity: 2.2,
    size: [0.6 * sparkSize * s, sparkSize * s],
    aspect: [2.6, 5.2],
    rot: 'velocity',
    sizeOver: fade(0, 0.6),
    alphaOver: flat ? 1 : fade(0.06, 0.5),
    color: ['core', 'gold', 'primary'],
    glow: soft ? 0.95 : 0.4,
  });

  // ---- 5. Steam: a soft upright volume boiling over the top, plus 3D puffs rising off it.
  const steamAt = 0.5;
  const steamDur = D - steamAt - 0.04;
  const volGrow = (u: number): number =>
    flat ? ease.outCubic(clamp01(u / 0.14)) * (1 - ease.in(clamp01((u - 0.72) / 0.28))) : 1;
  fx.volume({
    name: 'steam',
    material: 'steam',
    fallback: billow,
    at: steamAt,
    dur: steamDur,
    pos: (u: number) => [0, (TOP_Y + 0.05 + (0.14 + 0.22 * steamRise) * u) * s] as const,
    size: [(u: number) => (0.26 + 0.16 * u) * s * volGrow(u), (u: number) => (0.28 + 0.18 * u) * s * volGrow(u)] as const,
    thickness: 0.85,
    density: (u: number) => (0.7 + 0.7 * heat(steamAt + u * steamDur)) * (0.8 + 0.2 * Math.sin(u * TAU * 1.5 + phase * TAU)),
    turbulence: calm ? 0.25 : 0.65,
    flow: calm ? 0.2 : 0.5,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: 0.1,
    alpha: flat ? 1 : (u: number) => keys([0, 0], [0.16, 0.95], [0.58, 0.72], [1, 0])(u),
    p: { age: (u: number) => clamp01(u * 1.1), light: 2.0, relief: 1 },
  });
  fx.field({
    name: 'steam',
    sprite: 'puff',
    at: steamAt + 0.04,
    dur: 1.4,
    rate: steamRate * fx.intensity * (calm ? 0.7 : 1),
    life: [0.65, 1.0],
    from3d: { shape: 'box', w: 0.28 * s, h: 0.16 * s, d: 0.28 * s, at: [0, (TOP_Y - 0.02) * s, 0] },
    dir: UP,
    spread: 0.55,
    speed: [0.25 * steamRise * s, 0.68 * steamRise * s],
    gravity: -0.45 * steamRise * s,
    drag: 1.3,
    size: [0.11 * s, 0.2 * s],
    sizeOver: flat ? keys([0, 0.2], [0.35, 1.15], [0.8, 1.4], [1, 0]) : keys([0, 0.65], [0.5, 1.35], [1, 1.85]),
    alphaOver: flat ? 1 : fade(0.15, 0.5),
    color: ['core', 'primary', 'secondary'],
    glow: 0.16,
  });

  // ---- 6. Warm light thrown on the bench as the coat glows, and the sounds of the heating.
  fx.light({
    name: 'heatGlow',
    dur: D,
    color: 'gold',
    radius: 1.7 * s,
    intensity: (u: number) => 0.85 * heat(u) * close(u),
  });
  fx.sound('fire', { at: 0.36, pitch: 0.82, volume: 0.2 });
  fx.sound('hiss', { at: 0.52, pitch: 0.92, volume: 0.32 });
  fx.sound('sparkle', { at: tTurn + heatTime * 0.72, pitch: 1.08, volume: 0.26 });
  if (!calm) fx.feel({ at: tTurn, shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'tech.resistor-coat-goldens',
  title: 'Resistor coat turns golden',
  category: 'tech',
  use: 'Play on a standing axial resistor set on the floor when it is heated until its dull coat turns golden, shedding sparks and steam; place it at the resistor foot.',
  find: {
    en: ['heated resistor', 'resistor coating turns golden', 'resistor turns gold', 'resistor heating up', 'baking resistor', 'golden resistor', 'resistor sparks steam'],
    zh: ['电阻加热', '电阻涂层变金', '电阻发金光', '电阻烤金', '电阻发热冒烟'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: D,
  center: [0, 0.85],
  extent: 1.9,
  extentMax: 3.1,
  kind: 'glow',
  objects: ['resistor'],
  params: {
    bodySize: { default: 1, min: 0.75, max: 1.35, about: 'Overall scale of the standing resistor in units; grows the body, leads, bands, glow and spray together.' },
    heatTime: { default: 0.9, min: 0.45, max: 1.4, about: 'Seconds the coating takes to turn from dull grey to golden once the heat catches.' },
    bandWidth: { default: 0.1, min: 0.05, max: 0.16, about: 'Thickness of the three painted colour bands around the body, in body heights.' },
    sparkCount: { default: 46, min: 0, max: 90, about: 'Sparks thrown off the hot body; 0 for none.' },
    sparkSpeed: { default: 1, min: 0.6, max: 1.6, about: 'How fast sparks fly off the resistor; scales their launch speed.' },
    sparkSize: { default: 0.07, min: 0.04, max: 0.11, about: 'Size of the largest spark in units.' },
    steamRate: { default: 30, min: 0, max: 60, about: 'Steam puffs boiling off the top of the resistor per second; 0 for none.' },
    steamRise: { default: 1, min: 0.55, max: 1.7, about: 'How fast and far the steam column rises and billows.' },
    glowRadius: { default: 1, min: 0.6, max: 1.4, about: 'Reach of the golden heat halo and the pool and ring it casts on the floor.' },
  },
  variants: {
    quickTurn: {
      about: 'A fast hot pulse: the coat snaps golden in under a second with a brisk spray of sparks.',
      speed: 1.25,
      params: { heatTime: 0.45, sparkCount: 30, sparkSpeed: 1.35, steamRate: 18, glowRadius: 0.9 },
    },
    heavyBench: {
      about: 'A big bench resistor boiling with thick steam and a dense shower of slow sparks.',
      speed: 0.85,
      params: { bodySize: 1.25, bandWidth: 0.14, sparkCount: 86, sparkSpeed: 0.85, sparkSize: 0.09, steamRate: 56, steamRise: 1.45, glowRadius: 1.25 },
    },
    goldOnly: {
      about: 'The gilded coat and its wide golden halo alone: no steam, just a few sparks and a thick band.',
      params: { bandWidth: 0.14, sparkCount: 10, steamRate: 0, glowRadius: 1.35, heatTime: 0.7 },
      parts: { steam: { off: true } },
    },
    slowCool: {
      about: 'A slow, cool build: the tint drifts to pale gold over a long minute of gentle steam.',
      colors: ['#d8ecff', '#31517a', '#f7e6b0', '#ffffff'],
      speed: 0.7,
      params: { heatTime: 1.4, sparkCount: 24, sparkSpeed: 0.7, sparkSize: 0.055, steamRate: 38, steamRise: 0.8, glowRadius: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

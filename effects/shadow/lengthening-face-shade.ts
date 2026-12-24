import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { faceRelief, faceShade, floorCast, rakingLight, stoneFace } from '../../shapes/lengthening-face-shade.ts';

type Key = 'span' | 'reach' | 'width' | 'slant' | 'soft' | 'depth' | 'pace' | 'dust';

/** Whole play, in seconds. */
const DURATION = 3.5;
/** Half-span the solid geometry and shape shaders are laid out for; `span` scales it. */
const BASE = 2.0;

// Solid pieces of the carved monument in effect units (right, away, height).
const PLINTH = {
  kind: 'extrude',
  outline: [[-0.88, 0], [0.88, 0], [0.88, 0.22], [-0.88, 0.22]],
  depth: 0.72,
  bevel: 0.035,
} as const;
const STELE = {
  kind: 'extrude',
  outline: [
    [-0.72, 0], [0.72, 0], [0.72, 1.34], [0.70, 1.52], [0.62, 1.68], [0.48, 1.80],
    [0.28, 1.88], [0, 1.90], [-0.28, 1.88], [-0.48, 1.80], [-0.62, 1.68], [-0.70, 1.52], [-0.72, 1.34],
  ],
  depth: 0.36,
  bevel: 0.035,
} as const;
const POST = {
  kind: 'lathe',
  segments: 16,
  profile: [
    [0.21, 0], [0.21, 0.08], [0.16, 0.11], [0.115, 0.16], [0.10, 0.55], [0.115, 0.78],
    [0.095, 1.02], [0.105, 1.16], [0.16, 1.24], [0.185, 1.32], [0.17, 1.40], [0.11, 1.46], [0, 1.50],
  ],
} as const;

// Upright face card and its raised features sit just in front of the stele's front plane.
const FACE_W = 0.56;
const FACE_H = 0.72;
const FACE_Y = 1.30;
const FACE_Z = 0.070;
const RELIEF_Z = 0.095;
const SHADE_Z = 0.120;

// Floor layer quads in effect units (right, away); the half-sizes match the shape shaders' constants.
const LIGHT_POS = [0.20, 0.02] as const;
const LIGHT_HALF = [1.85, 0.80] as const;
const CAST_POS = [0.40, 0.02] as const;
const CAST_HALF = [1.90, 0.75] as const;

function draw(fx: Fx<Key>, calm: boolean) {
  const { span, reach, width, slant, soft, depth, pace, dust } = fx.p as Record<Key, number>;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const softLook = fx.look.edge > 0.2;
  const seed = fx.rand.range(0.1, 5.9);
  const swing = fx.rand.range(-0.03, 0.03);
  const k = (span / BASE) * Math.sqrt(fx.intensity);

  // The scene draws up from the floor quickly, holds through the crossing, and closes to nothing by the end.
  const appear = (u: number) => (calm ? ease.smooth(clamp01(u / 0.16)) : ease.out(clamp01(u / 0.07)));
  const close = (u: number) => ease.smooth(clamp01((0.99 - u) / 0.13));
  const env = (u: number) => appear(u) * close(u);
  const g = (u: number) => k * env(u);

  // How far the shade's rounded tip has advanced across the face, in face half-height units.
  const tipStart = -0.85;
  const tipEnd = -0.85 + (1.62 + swing) * reach;
  const start = calm ? 0 : 0.06;
  const run = calm ? 0.84 : pace;
  const creep = (u: number) => ease.smooth(clamp01((u - start) / Math.max(run, 0.05)));
  const cross = (u: number) => clamp01((u - start) / Math.max(run, 0.05));
  const tipFrom = calm ? tipStart + 0.40 * (tipEnd - tipStart) : tipStart;
  const tip = (u: number) => tipFrom + (tipEnd - tipFrom) * creep(u);

  // ---- 1. The low light raking across the floor ----
  fx.shape(rakingLight, {
    name: 'floorLight',
    space: 'ground',
    dur: DURATION,
    glow: softLook ? 0.28 : 0,
    pos: (u) => [LIGHT_POS[0] * g(u), LIGHT_POS[1] * g(u)] as const,
    size: [(u: number) => LIGHT_HALF[0] * g(u), (u: number) => LIGHT_HALF[1] * g(u)] as const,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    p: { grow: cross, seed: seed * 0.13 + 0.4, flat },
  });

  // ---- 2. The stele's cast shadow lengthening on the floor, with contact shade under plinth and post ----
  const reCast = fx.recoloured('cast');
  fx.shape(floorCast, {
    name: 'cast',
    space: 'ground',
    dur: DURATION,
    glow: 0,
    pos: (u) => [CAST_POS[0] * g(u), CAST_POS[1] * g(u)] as const,
    size: [(u: number) => CAST_HALF[0] * g(u), (u: number) => CAST_HALF[1] * g(u)] as const,
    color: reCast ? 'secondary' : 'dark',
    color2: reCast ? 'primary' : 'secondary',
    color3: reCast ? 'accent' : 'secondary',
    p: { grow: cross, reach, soft, depth, flat, seed: seed * 0.1 + 0.3 },
  });

  // ---- 3. The carved plinth, stele and the post that throws the shade, solid in space ----
  const stone = { color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08 } as const;
  fx.mesh({
    name: 'stele', geometry: PLINTH, dur: DURATION, size: g, ...stone, fallback: 'none',
    pos: (u) => [0, 0.15 * g(u), 0] as const,
  });
  fx.mesh({
    name: 'stele', geometry: STELE, dur: DURATION, size: g, ...stone, fallback: 'none',
    pos: (u) => [0, 0.15 * g(u), 0.22 * g(u)] as const,
  });
  fx.mesh({
    name: 'post', geometry: POST, dur: DURATION, size: g, ...stone, fallback: 'none',
    pos: (u) => [-1.05 * g(u), -0.35 * g(u), 0] as const,
  });

  // ---- 4. The carved face on the stele front, upright in the scene, with a raised relief layer in front ----
  fx.shape(stoneFace, {
    name: 'face',
    facing: 'upright',
    dur: DURATION,
    glow: 0,
    pos: (u) => [0, FACE_Y * g(u), FACE_Z * g(u)] as const,
    size: [(u: number) => FACE_W * g(u), (u: number) => FACE_H * g(u)] as const,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { seed },
  });
  fx.shape(faceRelief, {
    name: 'face',
    facing: 'upright',
    dur: DURATION,
    glow: 0,
    pos: (u) => [0, FACE_Y * g(u), RELIEF_Z * g(u)] as const,
    size: [(u: number) => FACE_W * g(u), (u: number) => FACE_H * g(u)] as const,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { seed },
  });

  // ---- 5. The dark shade band lengthening across the face, in front of the relief ----
  const reShade = fx.recoloured('shade');
  fx.shape(faceShade, {
    name: 'shade',
    facing: 'upright',
    dur: DURATION,
    glow: 0,
    pos: (u) => [0, FACE_Y * g(u), SHADE_Z * g(u)] as const,
    size: [(u: number) => FACE_W * g(u), (u: number) => FACE_H * g(u)] as const,
    color: reShade ? 'secondary' : 'dark',
    color2: reShade ? 'primary' : 'secondary',
    color3: reShade ? 'accent' : 'secondary',
    p: { tip, width, slant, soft, depth, flat, seed: seed * 0.07 + 0.2 },
  });

  // ---- 6. Warm low light from the left, dimming as the shade grows ----
  fx.light({
    name: 'floorLight',
    dur: DURATION,
    color: 'primary',
    radius: 2.8 * k,
    pos: [-0.85 * k, 1.05 * k],
    intensity: (u) => 0.55 * env(u) * (1 - 0.30 * cross(u)),
  });

  // ---- 7. Dust motes drifting in the low light, spread through the depth of the scene ----
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: dust * fx.intensity,
    emit: 1.5,
    life: [0.7, 1.3],
    from3d: { shape: 'box', at: [0, 1.05 * k, 0.10 * k], w: 2.6 * k, h: 1.9 * k, d: 1.5 * k },
    dir: Math.PI / 2,
    spread: 2.4,
    speed: [0.04, 0.20],
    gravity: -0.16,
    drag: 0.6,
    flow: { strength: calm ? 0.07 : 0.16, scale: 0.65, scroll: 0.4, z: 0.16 },
    size: [0.028 * k, 0.062 * k],
    sizeOver: (u) => 1 - 0.35 * u,
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.16, 0.36),
    glow: 0.75,
  });

  fx.sound('whoosh', { at: (start + 0.10) * DURATION, volume: 0.13, pitch: 0.58 });
  fx.sound('wind', { volume: 0.05, pitch: 0.72 });
}

export default defineEffect({
  id: 'shadow.lengthening-face-shade',
  category: 'shadow',
  title: 'Lengthening dark shade across a face',
  use: 'Place on a carved stone face or monument at dusk to cast a dark shade that creeps and lengthens across the face as the low sun sinks.',
  find: {
    en: [
      'dark shade lengthening across face',
      'lengthening shadow across a face',
      'creeping dark shade on a carved face',
      'shade advancing across a face',
      'long sunset shadow crossing a stone face',
    ],
    zh: ['阴影拉长掠过脸庞', '暗影在脸上延伸', '黑影伸过石雕人脸', '低阳拉长的面部阴影', '阴影爬上人脸'],
  },
  events: ['level.start', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 2.6,
  center: [0.35, 0.68],
  kind: 'shadow',
  objects: ['face', 'stele', 'post'],
  params: {
    span: { default: 2.0, min: 1.55, max: 2.55, about: 'Half-span of the carved scene in world units.' },
    reach: { default: 0.96, min: 0.45, max: 1.0, about: 'How far the shade reaches across the face; 1 covers all of it.' },
    width: { default: 0.17, min: 0.09, max: 0.28, about: 'Half-height of the shade band across the face.' },
    slant: { default: -0.14, min: -0.60, max: 0.45, about: 'Slant of the shadow band in radians.' },
    soft: { default: 0.55, min: 0.08, max: 1.0, about: 'Width of the penumbra at the shade edge.' },
    depth: { default: 0.86, min: 0.50, max: 1.0, about: 'How dark the shade falls, from thin to nearly black.' },
    pace: { default: 0.68, min: 0.36, max: 0.80, about: 'Share of the play the shade spends lengthening across the face.' },
    dust: { default: 64, min: 14, max: 120, about: 'Dust motes drifting per second in the low light.' },
  },
  variants: {
    dusk: {
      about: 'A slow, deep amber sunset throws a broad soft shade across the face through thick dust.',
      colors: ['#e9a45c', '#6b3c5e', '#ffd27a', '#fff3d6'],
      speed: 0.82,
      params: { span: 2.15, reach: 1.0, width: 0.25, slant: -0.24, soft: 0.82, depth: 0.96, pace: 0.78, dust: 104 },
    },
    blade: {
      about: 'A quick, hard-edged narrow blade of shade flicks across the face in clear air.',
      speed: 1.32,
      params: { span: 1.9, reach: 0.86, width: 0.09, slant: 0.36, soft: 0.10, depth: 0.92, pace: 0.42, dust: 26 },
    },
    moonCrawl: {
      about: 'A cool blue moonlight shade creeps slowly on a slant over a large face with a wide penumbra.',
      colors: ['#bdd9ff', '#3c4f86', '#8fb6ff', '#eef6ff'],
      speed: 0.86,
      scale: 1.06,
      params: { span: 2.3, reach: 1.0, width: 0.22, slant: -0.4, soft: 0.95, depth: 0.80, pace: 0.72, dust: 88 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

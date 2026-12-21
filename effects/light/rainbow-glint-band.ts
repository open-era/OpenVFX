// A rainbow glint slides along a floating iridescent band: the band arches across the frame, a hot prismatic
// star glint travels from one end to the other with a rainbow trail behind it, sparkles stream in a 3D volume
// around the band (from3d box with depth and curl), and a rainbow pool of light slides across the floor below.
import { clamp01, defineEffect, ease, keys, type Fx, type Role } from '../../core/index.ts';
import { rainbowGlintFlare, rainbowGlintPool, rainbowGlintStrip } from '../../shapes/rainbow-glint-band.ts';

type Params = 'length' | 'thickness' | 'bow' | 'glintSize' | 'spread' | 'trail' | 'sparkles' | 'bands' | 'reflection' | 'sheen';

const DURATION = 1.2;
/** Padding of the band's quad past its half-length, room for the soft glow at its tips. */
const PAD = 1.05;
/** Part of the layer time the glint spends sliding from one end to the other. */
const SLIDE_START = 0.05;
const SLIDE_END = 0.84;
/** How far along the band the glint runs, as a share of the band's half-length. */
const SLIDE_REACH = 0.87;
/** Half-length of the reflection layer's quad, in band half-lengths. */
const POOL_PAD = 1.3;

/** Centreline height of the band at x, in effect units: arches up by bow/2 in the middle, drops by bow/2 at the ends. */
function bandY(x: number, bow: number, length: number): number {
  const n = x / Math.max(length, 1e-4);
  return bow * (0.5 - n * n);
}

/**
 * Shared builder for the full and reduced-motion versions. `calm` holds the glint near the middle of the band with
 * a soft shimmer and slows the sparkles instead of sliding the whole way along.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, thickness, bow, glintSize, spread, trail, sparkles, bands, reflection, sheen } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, 1);
  const shine = Math.min(1, sheen * (0.85 + 0.25 * fx.rand.range(0, 1)));
  const L = length;
  const W = thickness;
  const B = bow;
  const QX = L * PAD;
  const QY = 0.5 * B + 1.9 * W + 0.03;
  const span = 1 / PAD;
  const bandOpen = keys([0, 0], [0.03, 0.3], [0.075, 0.82], [0.12, 1], [0.76, 1], [0.84, 0.55], [0.9, 0]);

  // Slide along the band: 0 at the left end, 1 at the right end.
  const slide = (u: number): number => {
    if (calm) return 0.5 + 0.05 * Math.sin(Math.PI * clamp01(u));
    const t = clamp01((u - SLIDE_START) / (SLIDE_END - SLIDE_START));
    return ease.inOut(t);
  };
  const along = (sv: number): number => (-1 + 2 * sv) * L * SLIDE_REACH;
  const glintEnv = keys([0, 0], [0.035, 0.72], [0.09, 1], [0.74, 1], [0.82, 0.62], [0.9, 0]);
  const glintFade = keys([0, 0], [0.04, 1], [0.8, 1], [0.9, 0]);
  const trailEnv = keys([0, 0], [0.07, 1], [0.74, 1], [0.88, 0]);
  const poolOpen = keys([0, 0], [0.08, 1], [0.72, 1], [0.87, 0]);
  const shapeAlpha = keys([0, 0], [0.06, 1], [0.74, 1], [0.88, 0]);

  // ---- 1. The floating iridescent band: a warm upper slice and a cool lower slice make a six-colour rainbow
  // ribbon, with a bright gloss stripe along it; all three layers are part `band`.
  const geometry = { span, halfW: W / QY, bend: B / QY, bands, shine, solid: flat ? 1 : 0, open: bandOpen };
  fx.shape(rainbowGlintStrip, {
    name: 'band', pos: [0, 0], size: [QX, QY], dur: DURATION,
    color: 'bad', color2: 'gold', color3: 'good',
    glow: soft ? 0.18 : 0.03, alpha: shapeAlpha,
    p: { ...geometry, gloss: 0, sliceA: 0, sliceB: 0.5, inkSide: 1 },
  });
  fx.shape(rainbowGlintStrip, {
    name: 'band', pos: [0, 0], size: [QX, QY], dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.18 : 0.03, alpha: shapeAlpha,
    p: { ...geometry, gloss: 0, sliceA: 0.5, sliceB: 1, inkSide: 2 },
  });
  fx.shape(rainbowGlintStrip, {
    name: 'band', pos: [0, 0], size: [QX, QY], dur: DURATION,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.3 : 0.05, alpha: shapeAlpha,
    p: { ...geometry, gloss: 1, inkSide: 0 },
  });

  // ---- 2. Floor pool: a rainbow reflection lying flat on the ground, gliding under the glint (space ground, 3D).
  const reflY = -(0.30 + 0.62 * W + 0.26 * B);
  fx.shape(rainbowGlintPool, {
    name: 'reflection', space: 'ground', pos: [0, reflY], size: [QX * POOL_PAD, 0.26], dur: DURATION,
    color: 'gold', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.6 : 0.08, alpha: shapeAlpha,
    p: {
      span: span / POOL_PAD, glide: (u) => Math.max(-0.72, Math.min(0.72, along(slide(u)) / L)),
      open: poolOpen, pool: reflection, phase: phase, solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Rainbow trail ribbon along the band behind the glint, its head riding the glint's place.
  const trailPaint: readonly Role[] = ['bad', 'gold', 'good', 'primary', 'secondary', 'accent', 'core'];
  const trailShare = trail * (calm ? 0.75 : 1);
  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 48,
    path: (s) => { const x = (-1 + 2 * s) * L; return [x, bandY(x, B, L)]; },
    head: (u) => slide(u),
    tail: (u) => Math.max(0, slide(u) - trailShare * trailEnv(u)),
    width: (u) => 2 * W * 0.58 * trailEnv(u) * (calm ? 0.9 : 1),
    taper: (s) => Math.pow(Math.max(1 - (2 * s - 1) * (2 * s - 1), 0), 0.34),
    color: trailPaint,
    alpha: 1,
    glow: soft ? 0.85 : 0.08,
  });

  // ---- 4. The sliding prismatic glint: a hot star with a horizontal spectral fan, riding the band's centreline.
  fx.shape(rainbowGlintFlare, {
    name: 'glint', dur: DURATION,
    pos: (u) => { const x = along(slide(u)); return [x, bandY(x, B, L)]; },
    size: (u) => glintSize * k * glintEnv(u) * (calm ? 0.9 : 1),
    color: 'core', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.55 : 0.1,
    alpha: glintFade,
    p: { spread, spike: 1, shine, solid: flat ? 1 : 0 },
  });
  fx.light({
    name: 'glint', pos: [0, 0], color: 'primary', radius: L * 1.1 + 0.8,
    intensity: keys([0, 0], [0.2, 0.25], [0.42, calm ? 0.7 : 1.35], [0.58, 0.75], [0.82, 0.18], [0.9, 0]),
  });

  // ---- 5. Sparkles: a 3D field of motes streaming along and around the band (from3d box with depth and curl).
  const sparkCount = Math.max(1, Math.round(150 * sparkles * fx.intensity * (calm ? 0.6 : 1)));
  fx.field({
    name: 'sparkles', sprite: 'spark', rot: 'velocity', aspect: [1.2, 2.4], at: 0.03, count: sparkCount,
    emit: calm ? 0.62 : 0.74, dur: DURATION - 0.03,
    life: calm ? [0.22, 0.42] : [0.16, 0.36],
    from: { shape: 'box', w: L * 1.62, h: W * 1.4, at: [0, 0] },
    from3d: { shape: 'box', w: L * 1.7, h: W * 1.5, d: 0.9 + 0.3 * k },
    dir: 0, spread: calm ? 0.18 : 0.36, speed: calm ? [0.1, 0.35] : [0.32, 1.05],
    gravity: calm ? -0.35 : -0.8, gravityZ: -0.18, drag: 0.7, dragZ: 0.9,
    flow: { strength: calm ? 0.07 : 0.22, scale: 0.7, scroll: calm ? 0.4 : 1.1, z: calm ? 0.05 : 0.28 },
    size: [0.06, 0.13],
    sizeOver: keys([0, 0.22], [0.2, 1], [0.7, 0.84], [1, 0]),
    alphaOver: keys([0, 0.5], [0.25, 1], [0.72, 0.82], [1, 0.15]),
    color: ['core', 'gold', 'secondary', 'accent', 'primary'], glow: soft ? 1 : 0.05,
  });

  fx.sound('sweep', { at: 0.03, pitch: 1.12, volume: 0.42 });
  fx.sound('shimmer', { at: 0.46, pitch: 1.15, volume: 0.34 });
  fx.sound('sparkle', { at: 0.82, pitch: 1.3, volume: 0.3 });
}

export default defineEffect({
  id: 'light.rainbow-glint-band',
  title: 'Rainbow glint along a band',
  category: 'light',
  use: 'Play it along a polished rail, ribbon or light strip when a prismatic highlight should sweep from one end to the other, centered on the band.',
  find: {
    en: ['rainbow glint sliding along band', 'iridescent sheen across a band', 'prismatic highlight sweep', 'rainbow glint band', 'spectrum sheen slide', 'rainbow strip highlight'],
    zh: ['彩虹闪光滑过光带', '光带上的彩色高光', '彩虹掠光带', '棱彩高光滑过', '带状彩虹反光'],
  },
  events: ['item.drop', 'reward.big', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.4,
  kind: 'pathpulse',
  objects: [],
  params: {
    length: { default: 2, min: 1.4, max: 2.7, about: 'Half the length of the band and of the glint travel, in units.' },
    thickness: { default: 0.28, min: 0.14, max: 0.42, about: 'Half the thickness of the band at its middle, in units.' },
    bow: { default: 0.36, min: 0, max: 0.72, about: 'How high the band arches at its middle, in units; 0 for a straight band.' },
    glintSize: { default: 0.85, min: 0.4, max: 1.05, about: 'Half-size of the sliding star glint and its prismatic fan.' },
    spread: { default: 0.55, min: 0.25, max: 0.95, about: 'Width and reach of the spectral fan around the glint.' },
    trail: { default: 0.42, min: 0.18, max: 0.72, about: 'Share of the band covered by the rainbow trail behind the glint.' },
    sparkles: { default: 1, min: 0.3, max: 2, about: 'Density of the sparkling motes streaming along and around the band.' },
    bands: { default: 1, min: 1, max: 3, about: 'How many times the rainbow colours repeat across the band thickness.' },
    reflection: { default: 0.6, min: 0.2, max: 1, about: 'Size and strength of the rainbow pool the glint casts on the ground.' },
    sheen: { default: 0.6, min: 0.15, max: 1, about: 'Width and brightness of the bright highlight stripe along the band.' },
  },
  variants: {
    prism: {
      about: 'A broad prismatic fan of long spectral streaks sliding slowly along a thick arched band.',
      colors: ['#ff5a8a', '#9a5bff', '#59e0ff', '#fff7e6'],
      speed: 0.85,
      params: { glintSize: 0.72, spread: 0.95, trail: 0.66, bands: 2, thickness: 0.34, sheen: 0.8 },
    },
    goldRibbon: {
      about: 'A warm gold ribbon where a small hot glint throws long amber sparkles along a straight band.',
      colors: ['#ffb02e', '#ff6a2e', '#ffe27a', '#fff8e0'],
      speed: 1.25,
      params: { glintSize: 0.46, spread: 0.4, bands: 1, bow: 0.1, sparkles: 1.6, thickness: 0.2, sheen: 0.9 },
    },
    midnight: {
      about: 'A deep blue-violet arch with a cool white glint sliding the other way and a wide faint pool on the ground.',
      colors: ['#6f8bff', '#3b2fd0', '#59f0ff', '#f2fbff'],
      reverse: true,
      params: { bow: 0.62, length: 2.4, trail: 0.6, bands: 2, reflection: 1, sheen: 0.45 },
    },
    mini: {
      about: 'A short thin quick streak with sparse sparkles for small UI accents.',
      speed: 1.3,
      params: { length: 1.4, thickness: 0.15, glintSize: 0.42, sparkles: 0.35, trail: 0.28, bow: 0.2 },
    },
    inkSweep: {
      about: 'A wide prismatic sheen sweeps along a thin straight rainbow ink stroke, like a shine passing over drawn doodles.',
      colors: { bad: '#ff3b6b', gold: '#ffb400', good: '#4fe07a', primary: '#3f7dff', secondary: '#a94dff', accent: '#2fe0ff', core: '#fff7e8' },
      speed: 1.1,
      params: { length: 2.7, thickness: 0.22, bow: 0, bands: 1, sheen: 1, glintSize: 0.85, spread: 0.95, trail: 0.72, sparkles: 0.4, reflection: 0.35 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

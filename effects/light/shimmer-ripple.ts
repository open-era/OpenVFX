import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shimmerRipple, shimmerVeil } from '../../shapes/shimmer-ripple.ts';

type Controls = 'radius' | 'count' | 'width' | 'spacing' | 'shimmer' | 'tilt' | 'motes';

function buildShimmer(fx: Fx<Controls>, calm: boolean) {
  const { radius, count, width, spacing, shimmer, tilt, motes } = fx.p;
  const reach = radius * Math.sqrt(fx.intensity);
  const waves = calm ? 2 : Math.round(count);
  const phase = fx.rand.next() * 14;
  const flat = fx.look.solid > 0;
  const span = spacing * (waves - 1);

  // Expanding dappled shimmer wash sweeping just behind the lead crest.
  const leadDur = Math.max(0.92, 1.3 - span * 0.14);
  fx.shape(shimmerVeil, {
    name: 'sheen',
    at: 0.02,
    dur: leadDur,
    space: 'ground',
    size: [reach, reach * tilt],
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: 0.52,
    alpha: flat
      ? keys([0, 1], [0.72, 1], [0.9, 0])
      : keys([0, 0], [0.14, 0.72], [0.58, 0.62], [0.91, 0]),
    p: {
      phase,
      shimmer,
      radius: (u) => (calm ? 0.5 + 0.2 * u : 0.1 + 0.78 * ease.outCubic(u)),
      trail: keys([0, 0.12], [0.38, 0.26], [0.9, 0.1]),
      erosion: keys([0, 0.12], [0.22, 0.04], [0.64, 0.2], [0.91, 1.05]),
    },
  });

  // Concentric expanding shimmering ripples + bright crest glints.
  for (let i = 0; i < waves; i++) {
    const at = i * spacing;
    const dur = Math.max(0.54, 1.32 - at * 0.74);
    const size = reach * (1 - i * (calm ? 0.28 : 0.13));
    const common = {
      at,
      dur,
      space: 'ground' as const,
      size: [size, size * tilt] as const,
      alpha: flat
        ? keys([0, 1], [0.74, 1], [0.91, 0])
        : keys([0, 0.18], [0.12, 0.76], [0.58, 0.64], [0.91, 0]),
    };
    const p = {
      phase: phase + i * 2.7,
      shimmer,
      radius: (u: number) => (calm ? 0.54 + 0.18 * u : 0.06 + 0.84 * ease.outCubic(u)),
      width: keys(
        [0, 0.012],
        [0.14, width * (flat ? 1.18 : 1) * (1 - i * 0.1)],
        [0.6, width * (flat ? 0.96 : 0.78) * (1 - i * 0.1)],
        [0.93, 0],
      ),
      erosion: keys([0, 0], [0.52, 0.08], [0.91, 1.15]),
    };

    fx.shape(shimmerRipple, {
      ...common,
      name: i === 0 ? 'ripple' : 'echoes',
      glow: i === 0 ? 0.56 : 0.42,
      color: i === 0 ? 'primary' : 'secondary',
      color2: i === 0 ? 'secondary' : 'accent',
      color3: i === 0 ? 'accent' : 'primary',
      p,
    });

    fx.shape(shimmerRipple, {
      ...common,
      name: 'glints',
      glow: 0.9,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      p: { ...p, glints: 1 },
    });
  }

  // Fine buoyant shimmer motes rising gently off the expanding tilted wave plane.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    space: 'ground',
    at: 0.04,
    emit: Math.min(0.5, 0.2 + span * 0.45),
    count: Math.round((calm ? motes * 0.55 : motes) * fx.intensity),
    from: { shape: 'box', w: reach * 1.15, h: reach * 1.15 * tilt },
    speed: calm ? [0.12, 0.3] : [0.32, 0.88],
    drag: 2.4,
    gravity: -0.45,
    wobble: { amp: 0.06, freq: 5.5 },
    life: [0.36, 0.7],
    size: [0.052, 0.088],
    sizeOver: keys([0, 0.2], [0.22, 1], [0.78, 0.7], [1, 0]),
    alpha: flat ? 1 : 0.78,
    alphaOver: fade(0.18, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  // Soft host light expanding with the primary ripple.
  fx.light({
    name: 'ripple',
    dur: 0.88,
    radius: reach * 0.95,
    intensity: keys([0, 0.2], [0.18, 0.62], [0.85, 0]),
    color: 'primary',
  });

  fx.sound('whoosh', { at: 0, volume: 0.14, pitch: 1.48 });
  fx.sound('sparkle', { at: 0.05, volume: 0.22, pitch: 1.28 });
  if (waves > 2) {
    fx.sound('sparkle', { at: spacing * 1.4, volume: 0.12, pitch: 1.52 });
  }
}

export default defineEffect({
  id: 'light.shimmer-ripple',
  title: 'Faint shimmering ripple',
  category: 'light',
  use: 'Place at a pulse, subtle breeze or soft spell to send faint shimmering light ripples expanding outward.',
  find: {
    en: [
      'faint shimmering ripple expanding',
      'shimmering light ripple',
      'soft expanding shimmer wave',
      'delicate luminous rings',
    ],
    zh: ['微弱闪烁扩散波纹', '闪烁光波', '柔和光晕涟漪', '微光波纹扩散'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once',
  duration: 1.35,
  extent: 2.15,
  extentMax: 3.25,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.2, min: 1.4, max: 3.2, about: 'Maximum reach of the expanding shimmering ripple.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of concentric shimmering ripples in the wave train.' },
    width: { default: 0.052, min: 0.032, max: 0.095, about: 'Thickness of each shimmering wave crest.' },
    spacing: { default: 0.16, min: 0.08, max: 0.24, about: 'Seconds between consecutive expanding ripples.' },
    shimmer: { default: 0.62, min: 0.15, max: 1, about: 'Strength of the twinkling light breakup and dappled sheen.' },
    tilt: { default: 0.86, min: 0.44, max: 1, about: 'Vertical foreshortening of the ripple plane, from 0.44 ground angle to 1 circular.' },
    motes: { default: 16, min: 6, max: 36, about: 'Number of fine shimmering motes drifting off the expanding wave.' },
  },
  variants: {
    grass: {
      about: 'Sunlit green and golden light ripples shimmer across a patch of grass.',
      colors: ['#9bf060', '#2e8b40', '#ffe97a', '#f7ffe6'],
      params: { tilt: 0.48, shimmer: 0.96, count: 4, width: 0.072, motes: 32, spacing: 0.15 },
    },
    mirage: {
      about: 'Wide, slow amber shimmer rings drift outward like heat waves in bright air.',
      colors: ['#ffcf68', '#c96b20', '#fff0a8', '#fffce6'],
      speed: 0.72,
      params: { radius: 2.8, count: 2, width: 0.086, shimmer: 0.84, tilt: 0.64, motes: 10 },
    },
    frostEcho: {
      about: 'Crisp cyan and white ripples expand swiftly with fine crystalline glints.',
      colors: ['#74ebff', '#2872d8', '#d6f7ff', '#ffffff'],
      speed: 1.38,
      params: { count: 5, width: 0.036, spacing: 0.1, shimmer: 0.42, tilt: 1, motes: 26 },
    },
    whisper: {
      about: 'A quiet, delicate violet ripple expands cleanly with its drifting motes turned off.',
      colors: ['#c69aff', '#6b42c4', '#f2b8ff', '#faf0ff'],
      scale: 0.78,
      opacity: 0.78,
      parts: { motes: { off: true } },
      params: { count: 2, width: 0.04, shimmer: 0.26, tilt: 1 },
    },
    fingertipRing: {
      about: 'A small, soft circular light ring expands gently as touch feedback under a fingertip.',
      colors: ['#e8f4ff', '#9ec8ff', '#ffffff', '#ffffff'],
      scale: 0.58,
      speed: 1.25,
      opacity: 0.76,
      parts: { echoes: { off: true }, glints: { off: true }, motes: { off: true } },
      params: { radius: 1.45, count: 2, width: 0.082, shimmer: 0.18, tilt: 1 },
    },
    boltGlint: {
      about: 'A faint, crisp metallic glint ring shimmers briefly around a bolt.',
      colors: ['#6b95c4', '#2a4a70', '#dceeff', '#ffffff'],
      scale: 0.85,
      speed: 1.3,
      opacity: 0.88,
      parts: { echoes: { off: true }, sheen: { off: true }, motes: { off: true } },
      params: { radius: 1.85, count: 2, width: 0.048, shimmer: 0.92, tilt: 1 },
    },
    breathPuff: {
      about: 'Pale airy ripples and soft breath puffs stream forward from a flute mouth with no sparkle glints.',
      colors: ['#e8f8ff', '#a5d9ec', '#ffffff', '#ffffff'],
      speed: 1.05,
      opacity: 0.78,
      glow: 0.62,
      gravity: 0,
      wind: 12,
      lift: 0.12,
      particleSize: 2.8,
      density: 1,
      shapes: { mote: 'smoke' },
      parts: {
        glints: { off: true },
        sheen: { opacity: 0.78, glow: 0.5 },
        motes: { offset: [0.9, 0], glow: 0.5, opacity: 0.95 },
      },
      params: { radius: 1.6, count: 3, width: 0.068, spacing: 0.13, shimmer: 0.32, tilt: 1, motes: 32 },
    },
  },
  build(fx) { buildShimmer(fx, false); },
  reduced(fx) { buildShimmer(fx, true); },
});

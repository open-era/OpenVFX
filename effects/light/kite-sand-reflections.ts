import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { kiteGlint, kiteSand } from '../../shapes/kite-sand-glints.ts';

const DURATION = 3;
const FRONT_START = -1.45;
const FRONT_END = 1.45;
const SHEEN_AT = 0.05;
const SHEEN_DUR = 2.42;
const FRONT_SLOPE = (FRONT_END - FRONT_START) / SHEEN_DUR;

type Controls =
  | 'span' | 'sand' | 'depth' | 'count' | 'size' | 'flash'
  | 'scatter' | 'glitter' | 'ripples' | 'grain' | 'tilt';

function sweep(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, sand, depth, count, size, flash, scatter, glitter, ripples, grain, tilt } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const R = sand * k;
    const depthU = R * depth;
    const sweepHalf = Math.min(span * 0.72, Math.max(0.35, sand - size * 1.15) * 0.82) * k;
    const n = Math.max(1, Math.round(count));
    const seed = fx.rand.next() * 5;
    const bandUv = Math.min(0.72, Math.max(0.2, (size * 2) / R));
    const pulse = keys([0, 0], [0.085, 1], [0.34, 0.95], [0.62, 0.86], [1, 0]);

    // 1. The lit sandy bed: a low oval patch of wind ripples, coarse grit and bright flecks.
    const sandAlpha = keys([0, 0], [0.085, 1], [0.9, 1], [1, 0]);
    fx.shape(kiteSand, {
      name: 'sand', space: 'ground', dur: DURATION,
      size: [R, depthU] as const,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
      alpha: sandAlpha,
      p: { pass: 0, front: 0, band: bandUv, ripples: Math.round(ripples), grain, seed },
    });

    // 2. A travelling sheen that lights the ripple crests as the reflection passes.
    const front = (u: number) => calm
      ? -0.18 + 0.36 * u
      : FRONT_START + (FRONT_END - FRONT_START) * clamp01(u);
    fx.shape(kiteSand, {
      name: 'sheen', space: 'ground', at: SHEEN_AT, dur: SHEEN_DUR,
      size: [R, depthU] as const,
      color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.52 : 0.1,
      p: { pass: 1, front, band: bandUv, ripples: Math.round(ripples), grain, seed },
    });

    // 3. Small flecks of grit catching the light all across the sand as the front passes.
    fx.sprites({
      name: 'glitter', sprite: 'spark', space: 'ground',
      at: calm ? 0.22 : 0.16, emit: calm ? 2.0 : 1.95,
      count: Math.max(1, Math.round(glitter * fx.intensity)), life: [0.28, 0.55], speed: 0,
      from: { shape: 'box', w: sweepHalf * 2.2, h: depthU * 1.05 },
      size: [0.05 * k, 0.095 * k], aspect: [1.6, 2.7], rot: [0, Math.PI],
      alpha: flat ? 1 : 0.85,
      alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.78 : 0.12,
    });

    // 4. The kite-shaped reflections themselves, flashing in turn across the sand.
    for (let i = 0; i < n; i++) {
      const tPos = n === 1 ? 0.5 : i / (n - 1);
      const r1 = fx.rand.next();
      const r2 = fx.rand.next();
      const r3 = fx.rand.next();
      const r4 = fx.rand.next();
      const xBase = sweepHalf * (2 * tPos - 1) * (calm ? 0.55 : 1) + (r1 - 0.5) * 0.55 * size * k;
      const yBase = depthU * (scatter * (calm ? 0.5 : 1) * (0.5 - tPos) + (r2 - 0.5) * (calm ? 0.18 : 0.3));
      const uvX = xBase / R;
      const latest = Math.max(0.24, DURATION - flash - 0.3);
      const start = calm
        ? Math.min(latest, 0.18 + (Math.max(0.24, latest) - 0.18) * tPos)
        : Math.min(latest, Math.max(0.24, SHEEN_AT + (uvX - FRONT_START) / FRONT_SLOPE - 0.04));
      const angle = tilt * (r3 - 0.5) * 2 + (calm ? 0 : (r1 - 0.5) * 0.16);
      const turn = (r4 - 0.5) * 0.22 * (calm ? 0.3 : 1);
      const glide = calm ? 0 : 0.34 * size * k;
      const point = (u: number): Vec2 => [xBase + glide * (u - 0.5), yBase + glide * 0.18 * (u - 0.5)];
      const gsize = size * k;

      if (soft) {
        fx.shape(glow, {
          name: 'glints', space: 'ground', at: start, dur: flash, pos: point,
          size: u => gsize * 2.2 * (0.5 + 0.5 * pulse(u)),
          color: 'primary', color2: 'accent',
          alpha: u => 0.32 * pulse(u), glow: 0.68,
        });
      }
      fx.shape(kiteGlint, {
        name: 'glints', space: 'ground', at: start, dur: flash, pos: point,
        size: u => gsize * (0.72 + 0.28 * pulse(u)),
        rot: u => angle + turn * (u - 0.5),
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.58,
        alpha: pulse,
        p: { tail: 0.85 + 0.3 * r2 },
      });
    }

    fx.sound('shimmer', { at: 0.04, pitch: 1.08, volume: 0.12 });
    fx.sound('sparkle', { at: calm ? 0.28 : 0.22, pitch: 1.24, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'light.kite-sand-reflections',
  title: 'Kite reflections flashing across sand',
  category: 'light',
  use: 'Place on open sand where sunlight glancing off a kite overhead throws a sweep of kite-shaped glints across the ground.',
  find: {
    en: ['kite reflections flashing across sand', 'kite shaped glints on sand', 'sunlight glittering across beach', 'flashing diamond reflections on the ground'],
    zh: ['沙地上闪过的风筝倒影', '沙滩上的风筝形闪光', '阳光在沙面反射闪烁', '菱形反光扫过沙地'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: DURATION, elemental: true,
  extent: 2.9, extentMax: 3.7,
  kind: 'lightcast', objects: ['sand'],
  params: {
    span: { default: 2.1, min: 1.3, max: 2.7, about: 'Half the distance the reflections sweep across the sand.' },
    sand: { default: 3, min: 2, max: 3.8, about: 'Half-width of the lit patch of sand.' },
    depth: { default: 0.62, min: 0.42, max: 0.85, about: 'Front-to-back depth of the sand patch relative to its width.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of kite-shaped reflections that flash in turn.' },
    size: { default: 0.72, min: 0.46, max: 0.95, about: 'Half-size of each kite reflection.' },
    flash: { default: 0.62, min: 0.36, max: 0.95, about: 'How long each reflection stays lit in seconds.' },
    scatter: { default: 0.36, min: 0.08, max: 0.55, about: 'How far the reflections scatter across the depth of the sand.' },
    glitter: { default: 26, min: 8, max: 58, about: 'Number of small glints that sparkle across the sand.' },
    ripples: { default: 6, min: 3, max: 10, about: 'Number of wind ripples across the sand.' },
    grain: { default: 40, min: 16, max: 68, about: 'Sand grains across the patch, from coarse to fine.' },
    tilt: { default: 0.2, min: 0, max: 0.5, about: 'How much each kite reflection leans from upright.' },
  },
  variants: {
    dusk: {
      about: 'Low amber sunlight sets three broad kite glints sliding slowly over warm dusk sand.',
      colors: ['#e7b66e', '#7a4f3a', '#ffd98a', '#fff7e0'],
      params: { count: 3, size: 0.88, flash: 0.86, scatter: 0.24, ripples: 5 }, speed: 0.82,
    },
    gust: {
      about: 'A quick gust throws eight small cool kite glints across a wide scatter of pale sand.',
      colors: ['#9fd8ff', '#2e4a6b', '#dff5ff', '#ffffff'],
      params: { count: 8, size: 0.5, flash: 0.42, span: 2.6, scatter: 0.52, glitter: 48, grain: 58 }, speed: 1.28,
    },
    noon: {
      about: 'Bright white noon glare blazes across the ripples with broad overlapping kites and dense glitter.',
      colors: ['#f5e6c8', '#a07c52', '#fff3c4', '#ffffff'],
      params: { count: 7, size: 0.92, flash: 0.74, glitter: 54, ripples: 8, tilt: 0.08 },
    },
    saltFlat: {
      about: 'A compact pale salt pan flashes with a few small crisp kites and little sparkle.',
      colors: ['#e9e2d6', '#6f7686', '#f6f1e6', '#ffffff'],
      params: { sand: 2.2, span: 1.5, depth: 0.48, size: 0.54, count: 4, flash: 0.5, ripples: 3, glitter: 12, grain: 24 }, speed: 1.1,
    },
    skySand: {
      about: 'A broad cool sheet of sky blue and white slides slowly across wide pale sand with four large soft kites.',
      colors: ['#edf0f3', '#6f86a0', '#9fcdf5', '#ffffff'],
      params: { sand: 3.8, span: 2.7, depth: 0.85, size: 0.95, count: 4, flash: 0.9, scatter: 0.18, ripples: 5, glitter: 14, grain: 34, tilt: 0.1 },
      speed: 0.78, glow: 1.05,
    },
  },
  build: sweep(false),
  reduced: sweep(true),
});

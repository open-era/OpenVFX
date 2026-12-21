import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { mirageGlints, mirageRipples, mirageShimmer, mirageWarp } from '../../shapes/mirage-sweep.ts';

type Params = 'width' | 'strength' | 'folds' | 'lift' | 'wakes' | 'glints' | 'twinkle' | 'slant' | 'thickness';

const DURATION = 2;
const EXTENT = 2.8;

/** Shared builder for full and reduced-motion (`calm`) versions: one sweep of dry mirage air across the view. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, strength, folds, lift, wakes, glints, twinkle, slant, thickness } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const power = Math.min(1.25, Math.sqrt(fx.intensity));
  const tilt = (slant * Math.PI) / 180;
  const solid = flat ? 1 : 0;
  const seed = fx.rand.next();
  const drift = calm ? 0.32 : 1;
  const adv = (u: number): number => (calm ? 0.5 + 0.045 * Math.sin(Math.PI * u) : u);
  const env = calm
    ? keys([0, 0], [0.08, 1], [0.9, 1], [1, 0])
    : keys([0, 0], [0.04, 1], [0.96, 1], [1, 0]);
  const th = thickness * (0.78 + 0.22 * power);
  const wakeCount = Math.max(1, Math.round(wakes * (0.75 + 0.25 * power)));

  // 1. The mirage band: scene warp when the host has the picture, drawn ripples where it does not and in reduced motion.
  const rippleSpec: ShapeSpec = {
    name: 'mirage',
    pos: [0, 0],
    size: [EXTENT * 0.99, EXTENT * 0.99],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: env,
    glow: soft ? 0.55 : 0.12,
    p: { band: width, folds, thick: th, tilt, adv, drift, seed, solid, swirl: strength, lift },
  };
  if (calm) {
    fx.shape(mirageRipples, rippleSpec);
  } else {
    fx.post(mirageWarp, {
      name: 'mirage',
      alpha: env,
      p: { band: width, bend: strength, folds, lift, tilt, adv, drift, seed },
      fallback: { shape: mirageRipples, spec: rippleSpec },
    });
  }

  // 2. The bright leading crest and its trailing shimmer filaments, drawn over the picture in every host.
  fx.post(mirageShimmer, {
    name: 'shimmer',
    flash: !calm,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: env,
    p: { band: width, ridges: wakeCount, tilt, adv, drift: drift * 1.05, seed: seed + 0.37, solid, thick: th * (soft ? 1.2 : 1.45), lift },
  });

  // 3. Sun glints caught and twinkling inside the passing band.
  fx.post(mirageGlints, {
    name: 'glints',
    flash: !calm,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: env,
    p: {
      band: width, count: glints * power, twinkle: calm ? twinkle * 0.45 : twinkle,
      tilt, adv, drift, seed: seed + 0.71, solid, size: 0.062 * (0.78 + 0.22 * power) * (soft ? 1 : 1.15),
    },
  });

  fx.sound('sweep', { volume: 0.32, pitch: 1.08 });
  fx.sound('shimmer', { at: 0.12, volume: 0.18, pitch: 1.24 });
}

export default defineEffect({
  id: 'screen.mirage-sweep',
  title: 'Mirage sweep',
  category: 'screen',
  kind: 'shimmer',
  objects: [],
  elemental: true,
  needs: ['scene-image'],
  use: 'Play over the view when a wall of dry mirage air sweeps across the whole screen and bends the picture behind it.',
  find: {
    en: ['mirage sweeping across screen', 'heat distortion wave across view', 'desert heat wave passes', 'screen-wide shimmer sweep', 'wavy mirage wall crossing'],
    zh: ['热浪扫过屏幕', '蜃景扭曲横扫画面', '屏幕热畸变波', '海市蜃楼波纹', '热空气扭曲扫屏'],
  },
  events: ['spell.cast', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  params: {
    width: { default: 0.46, min: 0.28, max: 0.7, about: 'Half-width of the sweeping band of hot air in screen half-heights.' },
    strength: { default: 1, min: 0.35, max: 1.7, about: 'How strongly the band bends the picture and writhes its strips.' },
    folds: { default: 9, min: 5, max: 15, about: 'Number of wavy refraction strips across the height of the band.' },
    lift: { default: 1, min: 0.3, max: 1.5, about: 'How far the shimmer lifts and drops the picture and its lines.' },
    wakes: { default: 6, min: 2, max: 9, about: 'Number of trailing shimmer filaments curling behind the crest.' },
    glints: { default: 16, min: 0, max: 28, about: 'Sun glints twinkling inside the band, 0 for none.' },
    twinkle: { default: 1.5, min: 0.6, max: 3, about: 'How many times a glint flashes per second.' },
    slant: { default: 0, min: -28, max: 28, about: 'Lean of the band front in degrees.' },
    thickness: { default: 0.021, min: 0.01, max: 0.036, about: 'Half-width of the refraction strips and the crest line.' },
  },
  variants: {
    desertGlare: {
      about: 'A broad, slow amber band with dense golden glints and wide heat folds.',
      colors: ['#ffb347', '#c2410c', '#ffe8a3', '#fff8e7'],
      params: { width: 0.62, folds: 7, strength: 1.35, glints: 24, wakes: 7, thickness: 0.024 },
      speed: 0.85,
    },
    quickWhip: {
      about: 'A narrow fast mirage whip with fine lines and only a few glints.',
      params: { width: 0.3, folds: 13, strength: 0.85, glints: 8, wakes: 3, thickness: 0.012, twinkle: 2.6 },
      speed: 1.5,
    },
    greatWall: {
      about: 'A tall, strongly bending wall of heat with thick glowing lines and a dense shimmer.',
      params: { width: 0.68, folds: 6, strength: 1.65, lift: 1.45, wakes: 9, glints: 26, thickness: 0.03, slant: 14 },
      speed: 0.8,
    },
    dryGust: {
      about: 'A plain amber mirage sweep with no sparkles, just wavering strips and a hot line sweeping past.',
      colors: ['#f2b25c', '#b45309', '#ffd98a', '#fff3d6'],
      params: { glints: 0, wakes: 4, strength: 0.9, width: 0.52 },
      speed: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { stakeCast, stakeGround, stakeSun } from '../../shapes/stake-sunset.ts';

// The ground patch in effect units (centre and half-size), and the cast-shadow quad's half-size and foot inset.
const GROUND = { cx: 0.86, cy: -0.2, wx: 2.15, wy: 1.25 };
const CAST = { ax: 1.78, ay: 0.34, x0: 0.46 };
const STAKE_H = 1.16;
const SHADOW_LEN = 1.95;
const SUN_X = -1.42;
const SUN_Z = -1.1;
const SUN_LOW = 0.5;
const SUN_RISE = 0.8;
// A faceted timber stake, unit height bottom to top: a flared foot, a slight taper and a sharpened crown.
const POST: readonly Vec2[] = [
  [0.132, 0], [0.126, 0.03], [0.108, 0.09], [0.098, 0.3], [0.095, 0.52],
  [0.097, 0.57], [0.091, 0.62], [0.087, 0.8], [0.075, 0.89], [0.046, 0.955], [0, 1],
];
// A cord binding band round the post, unit height, radii relative to the band height.
const BAND: readonly Vec2[] = [
  [1.42, 0], [1.48, 0.22], [1.5, 0.55], [1.45, 0.84], [1.38, 1],
];
const BAND_AT = 0.56;
const BAND_TALL = 0.085;

type Controls = 'reach' | 'sunset' | 'height' | 'girth' | 'lean' | 'shade' | 'sunSize' | 'motes' | 'pebbles';

const scaled = (points: readonly Vec2[], k: number): Vec2[] => points.map(([r, h]): Vec2 => [r * k, h]);

function stakeSunset(fx: Fx<Controls>, calm: boolean): void {
  const { reach, sunset, height, girth, lean, shade, sunSize, motes, pebbles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const seed = fx.rand.next();
  const seedB = fx.rand.next();
  const solid = fx.look.solid > 0;
  const smooth = (v: number): number => ease.smooth(clamp01(v));
  const out = (v: number): number => ease.out(clamp01(v));
  const growth = (u: number): number => out(u / 0.075) * (solid ? smooth((0.985 - u) / 0.17) : 1);
  const fadeOut = (u: number): number => (solid ? 1 : smooth((0.985 - u) / 0.18));
  const groundEnv = (u: number): number => (solid ? growth(u) : out(u / 0.085));
  const progress = (u: number): number => smooth((u - 0.05) / sunset);
  const sunEnv = (u: number): number => out(u / 0.11) * (solid ? smooth((0.985 - u) / 0.2) : 1);
  const sunFade = (u: number): number => (solid ? 1 : smooth((0.985 - u) / 0.18));
  const sink = (u: number): number => progress(u);
  const sunY = (u: number): number => (SUN_LOW + SUN_RISE * (1 - (calm ? 0.55 : 1) * progress(u))) * k;
  const stretch = (u: number): number => (calm ? 0.66 + 0.34 * progress(u) : 0.42 + 0.58 * progress(u)) * reach;
  const H = (u: number): number => STAKE_H * height * k * growth(u);
  const bearing = -lean + (seed - 0.5) * 0.05;
  const castTone = fx.recoloured('shadow') ? 'secondary' : 'dark';
  const castTone2 = fx.recoloured('shadow') ? 'accent' : 'secondary';

  // Low sun behind the ground patch; it sinks as the shadow stretches.
  fx.shape(stakeSun, {
    name: 'sun', dur: D,
    pos: (u) => [(SUN_X + (seed - 0.5) * 0.07) * k, sunY(u), SUN_Z * k],
    size: (u) => sunSize * k * sunEnv(u) * (0.92 + 0.08 * (1 - progress(u))),
    alpha: sunFade,
    color: 'gold', color2: 'accent', color3: 'core', glow: 0.55, p: { sink },
  });

  // The patch of packed earth receiving the shadow.
  fx.shape(stakeGround, {
    name: 'ground', space: 'ground', dur: D,
    pos: [GROUND.cx * k, GROUND.cy * k, 0.002 * k],
    size: [(u) => GROUND.wx * k * groundEnv(u), (u) => GROUND.wy * k * groundEnv(u)],
    alpha: fadeOut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { dusk: progress, pebbles, seed: seedB, wx: GROUND.wx, wy: GROUND.wy, cx: GROUND.cx, cy: GROUND.cy },
  });

  // The cast shadow, anchored at the foot of the stake and stretching as the sun drops.
  fx.shape(stakeCast, {
    name: 'shadow', space: 'ground', dur: D,
    pos: () => [(CAST.ax - CAST.x0) * k * Math.cos(bearing), (CAST.ax - CAST.x0) * k * Math.sin(bearing), 0.012 * k],
    rot: bearing,
    size: [CAST.ax * k, CAST.ay * k],
    color: castTone, color2: castTone2, color3: 'primary', glow: 0,
    alpha: (u) => clamp01((0.975 - u) / 0.2),
    p: {
      width: (u) => 0.1 * girth * H(u),
      foot: (u) => 0.17 * girth * H(u),
      reach: (u) => SHADOW_LEN * height * stretch(u) * growth(u) * k,
      shade, soft: 0.55, x0: CAST.x0 * k, ax: CAST.ax * k, ay: CAST.ay * k,
    },
  });

  // The stake itself: a faceted timber post driven upright into the earth, bound with a cord.
  fx.mesh({
    name: 'stake', geometry: { kind: 'lathe', profile: scaled(POST, girth), segments: 8 },
    size: (u) => H(u), pos: [0, 0, 0], variation: 0,
    alpha: fadeOut,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.54, emissive: 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'stake', geometry: { kind: 'lathe', profile: scaled(BAND, girth), segments: 8 },
    size: (u) => BAND_TALL * H(u), pos: (u) => [0, 0, BAND_AT * H(u)], variation: 0,
    alpha: fadeOut,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.4, emissive: 0,
    fallback: 'none',
  });

  // Dust motes drifting through the low light in front of the stake.
  const dust = Math.round(motes * fx.intensity);
  if (dust >= 1) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.12, dur: 3.3, emit: 1.7, count: dust, life: [0.85, 1.55],
      from3d: { shape: 'box', at: [0.8 * k, 1.0 * k, 0], w: 3.0 * k, h: 1.45 * k, d: 1.3 * k },
      speed: [0.02, 0.11], gravity: -0.16, drag: 0.9, size: [0.04, 0.078],
      sizeOver: keys([0, 0.5], [0.16, 1], [1, 0.2]),
      color: ['primary', 'accent', 'secondary'],
      alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
      flow: { strength: 0.05, scale: 0.45, scroll: 0.35, z: 0.04 }, glow: 0.8,
    });
  }
  fx.sound('whoosh', { at: D * Math.max(0.2, sunset) * 0.42, pitch: 0.5, volume: 0.15 });
}

export default defineEffect({
  id: 'shadow.sunset-stake',
  title: 'Stake shadow stretching at sunset',
  category: 'shadow',
  use: 'Place at the foot of a stake or post to cast its silhouette long across the ground as the sun sets.',
  find: {
    en: ['stake shadow stretching at sunset', 'long post shadow at sunset', 'stretching shadow of a wooden stake', 'sunset stake silhouette on the ground'],
    zh: ['夕阳下木桩拉长的影子', '黄昏木桩长影', '日落时分渐长的桩影', '地上拉长的木桩影子'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 4,
  center: [0.59, 0.16],
  extent: 2.55,
  extentMax: 2.8,
  kind: 'shadow',
  objects: ['stake'],
  params: {
    reach: { default: 1, min: 0.55, max: 1.24, about: 'Final length of the cast shadow relative to the stake height.' },
    sunset: { default: 0.72, min: 0.36, max: 0.9, about: 'Fraction of the play over which the sun sinks and the shadow stretches.' },
    height: { default: 1, min: 0.74, max: 1.18, about: 'Height of the stake and the scale of its shadow.' },
    girth: { default: 1, min: 0.72, max: 1.28, about: 'Thickness of the stake post, its binding band and the width of the shadow.' },
    lean: { default: 0.2, min: -0.32, max: 0.38, about: 'Ground bearing of the cast shadow in radians, positive toward the viewer.' },
    shade: { default: 0.92, min: 0.45, max: 1, about: 'Depth of the cast shadow, from faint to nearly opaque.' },
    sunSize: { default: 0.46, min: 0.3, max: 0.66, about: 'Radius of the setting sun above the sunset side.' },
    motes: { default: 22, min: 0, max: 48, about: 'Dust motes drifting in the low light; 0 for none.' },
    pebbles: { default: 16, min: 6, max: 32, about: 'Pebbles and dry tufts scattered over the ground patch.' },
  },
  variants: {
    amberDusk: {
      about: 'Deep amber sunset with a long soft shadow and dust glowing in the low light.',
      colors: ['#ffad5c', '#7c3b2c', '#fff0c2'],
      params: { reach: 1.18, sunset: 0.84, motes: 34, lean: 0.27, height: 1.08, sunSize: 0.54, pebbles: 18 },
    },
    highNoon: {
      about: 'A short, crisp shadow under a high sun with clean, dust-free air.',
      colors: ['#f2e3ba', '#6b604c', '#fff4d8'],
      params: { reach: 0.62, sunset: 0.4, motes: 0, lean: 0.07, sunSize: 0.38, height: 0.92, girth: 0.9, shade: 0.88, pebbles: 10 },
    },
    moonlit: {
      about: 'Cold moonlight gives a tall stake a long, slender blue shadow and a few pale motes.',
      colors: ['#a6c8ff', '#33487a', '#eef5ff'],
      params: { reach: 1.2, sunset: 0.78, motes: 16, lean: -0.14, sunSize: 0.42, girth: 0.84, shade: 0.85, height: 1.12, pebbles: 14 },
    },
    crimsonDusk: {
      about: 'A fiery red sunset with a broad, swinging shadow across rough ground.',
      colors: ['#ff7a48', '#581d3a', '#ffd27a'],
      params: { reach: 1.24, sunset: 0.6, height: 1.16, girth: 1.16, lean: 0.36, sunSize: 0.62, motes: 30, pebbles: 26 },
    },
  },
  build(fx) { stakeSunset(fx, false); },
  reduced(fx) { stakeSunset(fx, true); },
});

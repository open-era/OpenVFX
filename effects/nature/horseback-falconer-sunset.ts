import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { falconWings, lowHaze, mountedFalconer, settingSun, sunsetRidge, sunHalo } from '../../shapes/falconer-sunset.ts';

type Controls =
  | 'sunSize' | 'sunHeight' | 'riderSize' | 'breeze' | 'arm'
  | 'falconSize' | 'orbit' | 'clouds' | 'haze' | 'dust';

/** One slow circuit of the falcon and the wind; whole number of stepped-theme drawings. */
const PERIOD = 6;

/** The near ridge: quad and profile shared by the shader and by the rider's footing. */
const NEAR_W = 3.0;
const NEAR_H = 1.5;
const NEAR_Y = -1.26;
const NEAR_BASE = 0.42;
const NEAR_AMP = 0.6667;
const NEAR_SEED = 0.6;

function ridgeHill(x: number, seed: number): number {
  return 0.12 * Math.sin(x * 1.7 + seed) + 0.07 * Math.sin(x * 3.9 + 1.3 + 1.7 * seed) + 0.04 * Math.sin(x * 7.1 + 2.1 + seed * 0.5);
}

function groundY(x: number): number {
  return NEAR_Y + (NEAR_BASE + NEAR_AMP * ridgeHill(x, NEAR_SEED)) * NEAR_H;
}

/** Both the full and the reduced-motion versions share this builder; `calm` stills the breeze and softens the wingbeat. */
function scene(fx: Fx<Controls>, calm: boolean): void {
  const { sunSize, sunHeight, riderSize, breeze, arm, falconSize, orbit, clouds, haze, dust } =
    fx.p as Record<Controls, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const riderX = 0.36 + 0.12 * fx.rand.next();
  const sway = breeze * (calm ? 0.4 : 1);
  const closeSize = (e: number): number => (e >= 0.86 ? 0 : 1 - ease.inCubic(e / 0.86));
  const close = { size: closeSize };

  // 1. The low sun: a warm halo behind it, then the disc with drifting cloud bars.
  const sunX = -0.32;
  fx.shape(sunHalo, {
    name: 'sun', pos: [sunX, sunHeight], size: 1.36 * sunSize,
    color: 'accent', color2: 'primary', glow: soft ? 0.5 : 0,
    p: { core: 0.32 + 0.04 * Math.sin(TAU * (phase + 0.3)) },
    close,
  });
  fx.shape(settingSun, {
    name: 'sun', pos: [sunX, sunHeight], size: 1.12 * sunSize,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.4 : 0.1,
    p: {
      drift: (u) => 0.2 * Math.sin(TAU * (u + phase)),
      phase: (u) => phase * TAU + TAU * u,
      bands: Math.round(Math.min(5, Math.max(1, clouds))),
    },
    close,
  });

  // 2. The far ridge line: a dusky hill range behind the valley mist.
  fx.shape(sunsetRidge, {
    name: 'ridge', size: [NEAR_W, 1.4], pos: [0, -1.12],
    color: 'secondary', color2: 'accent', glow: soft ? 0.05 : 0,
    p: { base: 0.585, amp: 0.8, seed: 2.1 + phase * 0.6, freq: 1.0 },
    close,
  });

  // 3. Low evening mist lying over the valley, between the far hills and the near ridge.
  if (haze > 0) {
    fx.volume({
      name: 'haze', material: 'steam', fallback: lowHaze, dur: PERIOD,
      pos: [0, -0.52], size: [2.25, 0.32],
      thickness: 0.62,
      density: (u) => haze * (0.85 + 0.15 * Math.sin(TAU * u + phase * TAU)),
      turbulence: 0.75,
      flow: (u) => 0.42 * Math.sin(TAU * u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { phase: (u) => phase * TAU + TAU * u },
      close,
    });
  }

  // 4. The near ridge the rider stands on.
  fx.shape(sunsetRidge, {
    name: 'ridge', size: [NEAR_W, NEAR_H], pos: [0, NEAR_Y],
    color: fx.recoloured('ridge') ? 'primary' : 'dark', color2: 'accent', glow: 0,
    p: { base: NEAR_BASE, amp: NEAR_AMP, seed: NEAR_SEED, freq: NEAR_H },
    close,
  });

  // 5. The mounted falconer silhouetted against the sun, facing it with gauntlet raised.
  const S = 1.1 * riderSize;
  fx.shape(mountedFalconer, {
    name: 'rider', pos: [riderX, groundY(riderX) + 0.5 * S], size: S,
    color: fx.recoloured('rider') ? 'primary' : 'dark', color2: 'accent', glow: 0,
    p: {
      phase: (u) => phase * TAU + TAU * u * (calm ? 0.4 : 1),
      breeze: sway,
      arm,
      step: calm ? 0.15 : 0.55,
      face: -1,
    },
    close,
  });

  // 7. The falcon: one slow ellipse around the sun, banking along its path.
  const fcx = -0.3;
  const fcy = sunHeight + 0.18;
  const frx = 1.04 * orbit;
  const fry = 0.76 * orbit;
  const fSize = 0.78 * falconSize;
  const theta = (u: number): number => phase * TAU + TAU * u;
  const vx = (u: number): number => -frx * Math.sin(theta(u));
  const vy = (u: number): number => fry * Math.cos(theta(u));
  const facing = (u: number): number => (vx(u) >= 0 ? 1 : -1);
  const heading = (u: number): number => Math.atan2(vy(u), vx(u)) - (facing(u) < 0 ? Math.PI : 0);
  fx.shape(falconWings, {
    name: 'falcon', size: fSize,
    pos: (u) => [fcx + frx * Math.cos(theta(u)), fcy + fry * Math.sin(theta(u))],
    rot: heading,
    color: fx.recoloured('falcon') ? 'primary' : 'dark', color2: 'accent', glow: 0,
    p: {
      flap: (u) => (calm ? 0.5 + 0.16 * Math.sin(TAU * u * 6 + phase) : 0.52 + 0.4 * Math.sin(TAU * u * 12 + phase)),
      face: facing,
      rake: 0,
    },
    close,
  });

  // 7. Dust: warm motes drifting in the air in depth, and pale puffs kicked from the hooves.
  if (dust > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', dur: PERIOD,
      rate: (flat ? 8 : 10) * dust * fx.intensity,
      life: [1.5, 3],
      from3d: { shape: 'box', w: 2.7, h: 1.6, d: 1.3, at: [0.05, 0.1, 0] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.05, 0.3],
      gravity: -0.1, gravityZ: 0.015, drag: 0.6, dragZ: 0.6,
      size: flat ? [0.02, 0.042] : [0.025, 0.055], sizeOver: (u) => 0.7 + 0.5 * Math.sin(Math.PI * u),
      alpha: soft ? 0.85 : 1,
      alphaOver: (u) => Math.sin(Math.PI * u),
      flow: { strength: 0.16 * sway, scale: 0.55, scroll: 0.5, z: 0.06 * sway },
      color: ['core', 'primary', 'accent'], glow: 0.85,
      close,
    });
    fx.field({
      name: 'dust', sprite: 'puff', dur: PERIOD,
      rate: 2.8 * dust * fx.intensity,
      life: [1.5, 3],
      from3d: { shape: 'cone', r: 0.3, h: 0.34, at: [riderX - 0.08, groundY(riderX) + 0.03, 0.3] },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.15, speed: [0.25, 0.75],
      gravity: 0.3, gravityZ: 0.02, drag: 0.9, dragZ: 0.9,
      size: [0.05, 0.12], sizeOver: (u) => 0.6 + 0.9 * u,
      alphaOver: keys([0, 0], [0.18, 1], [0.65, 0.75], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: soft ? 0.2 : 0,
      close,
    });
  }

  fx.sound('wind', { loop: true, volume: 0.34, pitch: 0.82 });
}

export default defineEffect({
  id: 'nature.horseback-falconer-sunset',
  title: 'Horseback falconer at sunset',
  category: 'nature',
  kind: 'figure',
  objects: ['sun', 'ridge', 'rider', 'falcon'],
  use: 'Play for a sunset vista or a quiet camp: a mounted falconer and a circling falcon stand silhouetted on a ridge against a low setting sun.',
  find: {
    en: [
      'horseback falconer silhouetted at sunset', 'mounted falconer at sunset', 'rider with falcon on the ridge',
      'silhouette horse rider sunset', 'sunset falcon hunt', 'equestrian sunset vista', 'rider and falcon at dusk',
    ],
    zh: ['夕阳下的骑马训鹰人', '日落骑马剪影', '黄昏骑士与猎鹰', '落日山脊骑手', '骑马猎鹰剪影', '夕阳骑手与隼'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.7,
  extent: 2.55,
  extentMax: 2.82,
  params: {
    sunSize: { default: 0.95, min: 0.62, max: 1.28, about: 'Radius of the setting sun.' },
    sunHeight: { default: 0.46, min: 0.14, max: 0.72, about: 'Height of the sun above the ridge crest.' },
    riderSize: { default: 1, min: 0.72, max: 1.34, about: 'Height of the mounted falconer silhouette.' },
    breeze: { default: 1, min: 0.2, max: 1.8, about: 'Strength of the wind in cloak, mane, tail and drifting dust.' },
    arm: { default: 0.85, min: 0, max: 1, about: 'Raise of the falconer\'s gauntlet arm: 0 lowered forward toward the reins, 1 raised high.' },
    falconSize: { default: 1, min: 0.65, max: 1.28, about: 'Size of the falcon in flight.' },
    orbit: { default: 1, min: 0.6, max: 1.22, about: 'Half-width of the falcon\'s circuit around the sun.' },
    clouds: { default: 4, min: 1, max: 5, about: 'Cloud bars crossing the sun disc.' },
    haze: { default: 0.6, min: 0, max: 1, about: 'Density of the low valley mist: 0 for none.' },
    dust: { default: 0.8, min: 0, max: 1.5, about: 'Airborne motes and hoof dust: 0 for none.' },
  },
  variants: {
    crimsonSky: {
      about: 'A crimson sky with a broad low sun and thicker valley mist.',
      colors: ['#ff8a5c', '#5a1b3a', '#ff4e6b', '#fff0b3'],
      params: { sunSize: 1.12, clouds: 3, haze: 0.78 },
    },
    mistyDusk: {
      about: 'A pale blue and gold evening where the sun sits right on the ridge in heavy mist.',
      colors: ['#ffe0a3', '#27406e', '#a9c9ff', '#fff7e0'],
      params: { sunHeight: 0.18, haze: 1, breeze: 0.55, clouds: 2 },
    },
    closeFalcon: {
      about: 'A close view with a large falcon circling tight above a nearer rider and a smaller sun.',
      params: { falconSize: 1.26, orbit: 0.68, riderSize: 1.28, sunSize: 0.72, arm: 1 },
    },
    windyTwilight: {
      about: 'A windy deep-violet twilight with a streaming cloak, heavy dust and cloud bars.',
      colors: ['#c9a6ff', '#2a1b4d', '#ff8f6b', '#fff2d6'],
      params: { breeze: 1.8, clouds: 5, dust: 1.5, haze: 0.2, sunHeight: 0.3 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});

import { clamp01, defineEffect, ease, keys, lerp, TAU, type Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { duskBird, duskSun, splashCrown, sunPath, sunsetWater, touchdownRipples } from '../../shapes/bird-touchdown-sunset.ts';

type Controls = 'sun' | 'reach' | 'distort' | 'crests' | 'tilt' | 'swoop' | 'span' | 'drops';

const E = 2.6;
const DURATION = 3;
const HIT_U = 0.24;
const HIT_T = HIT_U * DURATION;
const HORIZON = 0.24 * E;
/**
 * The scene stands in space. The water sheet, the reflected sun path, the mirrored bird and the ripple crests all
 * lie flat on the water plane at the floor, stacked a hair apart in height so they never fight for depth. The sun
 * is an upright card standing behind the far horizon, the bird glides in from the viewer's side and lands upright
 * above the touch-down point, and the splash crown rises upright there. In 2D all of these keep their exact planar
 * place: the flat hosts use the x/y of each pos and ignore z, facing and the ground axes (which are the view's
 * axes in the top-down 2D view).
 */
const WATER_LIFT = { reflection: 0.012, mirror: 0.02, ripples: 0.028 };
/** Depth of the sun card behind the far horizon of the water sheet. */
const SUN_DEPTH = 0.72;
/** Depth the bird starts its glide from in front of the touch-down point. */
const BIRD_DEPTH = 1.05;
/** Depth of the splash crown just in front of the bird's plane. */
const SPLASH_DEPTH = 0.06;

function scene(fx: Fx<Controls>, calm: boolean) {
  const { sun, reach, distort, crests, tilt, swoop: swoopIn, span, drops } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const nCrests = Math.round(crests);
  const reachN = reach / E;
  const bendN = distort / E;
  const sunRN = sun / E;
  const ratioN = span / E;
  const foot = 0.52;
  const footY = foot * span;
  const swoop = calm ? swoopIn * 0.45 : swoopIn;
  const startX = -fx.rand.range(0.86, 1.04);
  const liftJit = fx.rand.range(-0.06, 0.08);

  // The closing scale pulls the whole sunset into the touch-down point at the end.
  const close = (u: number) => ease.smooth(clamp01((0.995 - u) / 0.17));
  const zoom = (u: number) => k * close(u);
  const front = (u: number) => clamp01((u - HIT_U) / (0.90 - HIT_U));

  const flight = (u: number) => clamp01(u / HIT_U);
  const bx = (u: number) => startX * (1 - ease.smooth(flight(u)));
  const by = (u: number) => {
    const f = flight(u);
    if (u <= HIT_U) return footY + (swoop + liftJit) * (1 - ease.in(f));
    const t = (u - HIT_U) * DURATION;
    const bob = calm ? 0 : 0.028 * Math.sin(t * 4.2 + TAU / 5) * Math.min(1, t / 0.3);
    return footY + bob * (span / 0.86);
  };
  const spread = (u: number) => {
    const f = flight(u);
    if (u <= HIT_U) return calm ? 0.86 : 0.86 + 0.13 * Math.sin(f * TAU * 2);
    return lerp(0.86, 0.3, ease.outCubic(clamp01((u - HIT_U) / 0.16)));
  };

  const water = { front, reach: reachN, crests: nCrests, tilt };
  fx.shape(duskSun, {
    name: 'sun', glow: 0,
    pos: (u: number): Vec3 => [0, (HORIZON + 0.22 * sun) * zoom(u), -SUN_DEPTH * zoom(u)],
    facing: 'upright',
    size: (u: number) => 1.92 * sun * zoom(u),
    color: 'core', color2: 'primary', color3: 'accent',
    p: { halo: 0.55 },
  });
  fx.shape(sunsetWater, {
    name: 'water', glow: 0, space: 'ground', pos: [0, 0, 0], size: (u: number) => E * zoom(u),
    color: 'primary', color2: 'secondary', color3: 'accent', p: water,
  });
  fx.shape(sunPath, {
    name: 'reflection', glow: 0, space: 'ground', pos: [0, 0, WATER_LIFT.reflection], size: (u: number) => E * zoom(u),
    color: 'core', color2: 'accent', color3: 'primary',
    p: { ...water, bend: bendN, sunR: sunRN, rows: 9 },
  });
  const show = keys([0, 0], [HIT_U, 0], [HIT_U + 0.05, 1], [1, 1]);
  fx.shape(duskBird, {
    name: 'bird', glow: 0, alpha: show,
    space: 'ground', pos: [0, 0, WATER_LIFT.mirror],
    size: (u: number) => E * zoom(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { spread, mirror: 1, foot, tilt, ratio: ratioN, front, reach: reachN, crests: nCrests, bend: bendN },
  });
  fx.shape(touchdownRipples, {
    name: 'ripples', glow: 0, space: 'ground', pos: [0, 0, WATER_LIFT.ripples], size: (u: number) => E * zoom(u),
    color: 'accent', color2: 'core', color3: 'primary',
    p: { ...water, width: 0.022 },
  });
  fx.shape(duskBird, {
    name: 'bird', glow: 0,
    pos: (u: number): Vec3 => [
      bx(u) * zoom(u), by(u) * zoom(u), BIRD_DEPTH * (1 - ease.smooth(flight(u))) * zoom(u),
    ],
    facing: 'upright',
    size: (u: number) => span * zoom(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { spread, mirror: 0, foot, tilt, ratio: ratioN, front, reach: reachN, crests: nCrests, bend: bendN },
  });
  const crown = 0.95 * k;
  fx.shape(splashCrown, {
    name: 'splash', glow: 0, at: HIT_T, dur: 0.62,
    pos: [0, 0.52 * crown, SPLASH_DEPTH * k], facing: 'upright', size: crown,
    color: 'core', color2: 'accent', color3: 'primary',
    p: { age: (u: number) => u, spread: 1 },
  });
  fx.sprites({
    name: 'splash', sprite: 'drop', at: HIT_T + 0.02, count: Math.round(drops * fx.intensity),
    life: [0.36, 0.58], from: { shape: 'box', at: [0, 0.06 * k], w: 0.46 * k, h: 0.08 * k },
    dir: Math.PI / 2, spread: 1.5, speed: [2.6 * k, 4.8 * k], gravity: 12 * k, drag: 0.5,
    // The spray fans through the water's depth: a random slot across the touch-down point, widening as it flies.
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * k * (0.4 + 0.6 * p.u),
    size: [0.05 * k, 0.095 * k], sizeOver: (u: number) => (u <= 0.35 ? 1 : 1 - ease.out((u - 0.35) / 0.65)),
    rot: 'velocity', aspect: [1.1, 1.7], color: ['core', 'accent', 'primary'], glow: 0.25,
  });
  fx.feel({ at: HIT_T, shake: 0.08 });
  fx.sound('whoosh', { at: 0.04, volume: calm ? 0.16 : 0.24, pitch: 1.2 });
  fx.sound('splash', { at: HIT_T, volume: 0.5, pitch: 0.95 });
}

export default defineEffect({
  id: 'water.bird-touchdown-sunset',
  title: 'Bird touchdown at sunset',
  category: 'water',
  use: 'Play on a still pond or lake at dusk when a waterbird glides down to touch the surface and its touch-down rings break the sun’s reflection.',
  find: {
    en: ['bird touchdown distorts sunset reflection', 'bird lands on water ripples sunset', 'touchdown rings break sun reflection', 'waterbird alights at dusk', 'sunset lake bird splash ripple'],
    zh: ['鸟落水面打乱夕阳倒影', '水鸟触水涟漪', '夕阳倒影被波纹打散', '黄昏水鸟降落', '湖面落日鸟影'],
  },
  events: ['water.splash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: E,
  extentMax: 2.95,
  kind: 'rings',
  objects: ['bird', 'sun'],
  elemental: true,
  params: {
    sun: { default: 0.62, min: 0.4, max: 0.88, about: 'Radius of the setting sun and breadth of its reflection.' },
    reach: { default: 1.95, min: 1.2, max: 2.45, about: 'Farthest the ripple rings travel from the touch-down point.' },
    distort: { default: 0.5, min: 0.12, max: 0.68, about: 'How far ripple crests bend and break the reflected sunlight.' },
    crests: { default: 4, min: 2, max: 6, about: 'Number of concentric ripple crests across the water.' },
    tilt: { default: 0.45, min: 0.26, max: 0.72, about: 'Foreshortening of the ripple ellipses on the water plane.' },
    swoop: { default: 1.15, min: 0.55, max: 1.44, about: 'Height the bird glides down from before it touches down.' },
    span: { default: 0.86, min: 0.62, max: 1, about: 'Half-width of the bird wingspan in units.' },
    drops: { default: 14, min: 4, max: 22, about: 'Number of spray droplets thrown up at touch-down.' },
  },
  variants: {
    plunge: {
      about: 'The bird drops from high with a heavy splash and broad rings that break the reflection hard.',
      speed: 1.12,
      params: { swoop: 1.42, distort: 0.66, crests: 6, span: 0.98, drops: 20, reach: 2.36, tilt: 0.5 },
    },
    copperDusk: {
      about: 'A huge copper sun and wide slow ripples flood the water with red and gold.',
      speed: 0.9,
      colors: ['#ff6a3d', '#6e1f4d', '#ffd27a'],
      params: { sun: 0.86, reach: 2.34, distort: 0.6, crests: 5, tilt: 0.62, swoop: 1.02, span: 0.92, drops: 16 },
    },
    moonlit: {
      about: 'A small pale sun and tight quiet rings sit under a cool blue moonlit palette.',
      speed: 0.82,
      colors: ['#6cc2ff', '#2e4f9e', '#d9f1ff'],
      params: { sun: 0.46, reach: 1.4, distort: 0.18, crests: 3, tilt: 0.34, swoop: 0.64, span: 0.68, drops: 6 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});

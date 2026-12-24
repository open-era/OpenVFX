import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mistTier } from '../../shapes/layered-mist-tiers.ts';

type Params = 'reach' | 'spacing' | 'breathe' | 'breaths' | 'lag' | 'billow' | 'drift' | 'density' | 'wisps' | 'lift';

const PERIOD = 4;
const RELEASE = 0.8;
const UP = Math.PI / 2;

// Three stacked shelves of mist: broad and low, then narrower and higher, offset a
// little in depth so the stack reads as volume from any camera angle.
const TIERS = [
  { width: 1, height: 0.44, thickness: 0.68, z: 0.24 },
  { width: 0.84, height: 0.4, thickness: 0.62, z: -0.22 },
  { width: 0.68, height: 0.36, thickness: 0.56, z: 0.1 },
] as const;

const NAMES = ['lowTier', 'midTier', 'highTier'] as const;
const BASE_Y = 0.46;

/** Shared builder for the breathing play and its calm reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { reach, spacing, breathe, breaths, lag, billow, drift, density, wisps, lift } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const lean = (fx.rand.next() - 0.5) * 0.5;
  const depthSeed = [0.5, fx.rand.next(), fx.rand.next()] as const;
  const amp = calm ? 0.45 : 1;
  const driftNow = drift * (calm ? 0.3 : 1);
  const liftNow = lift * (calm ? 0.6 : 1);
  // Every standing part shrinks away over the release so flat themes end with nothing left.
  const close = { size: keys([0, 1], [1, 0]) };
  const crestOf = (i: number, u: number): number => {
    const wave = 0.5 - 0.5 * Math.cos(TAU * breaths * (u - i * lag));
    return 0.5 + (wave - 0.5) * amp;
  };

  TIERS.forEach((tier, i) => {
    const crest = (u: number): number => crestOf(i, u);
    const swell = (u: number): number => 1 + 1.15 * breathe * (crest(u) - 0.5);
    const x = (u: number): number => lean * i * 0.5 + 0.06 * driftNow * Math.sin(TAU * (u - i * lag));
    const y = (u: number): number => BASE_Y + i * spacing + 0.6 * breathe * (crest(u) - 0.5);
    const z = (tier.z + (i === 0 ? 0 : (depthSeed[i]! - 0.5) * 0.24)) * k;
    fx.volume({
      name: NAMES[i]!, material: 'steam', fallback: mistTier, dur: PERIOD,
      pos: (u) => [x(u), y(u), z],
      size: [(u) => reach * tier.width * k * swell(u), (u) => tier.height * k * swell(u)],
      thickness: tier.thickness,
      // Keep the flat-theme fallback opaque: its alpha is multiplied by min(1, density).
      density: soft ? (u: number) => (0.62 + 0.55 * crest(u)) * density : 1,
      turbulence: (u) => 0.45 + 0.4 * billow + 0.2 * (1 - crest(u)),
      flow: 0.3 + 0.1 * driftNow,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.12 : 0,
      p: { billow, crest, drift: driftNow, phase: phase + i * 0.37, thick: density },
      close,
    });
  });

  // A low skirt of mist pooling on the floor under the lowest tier.
  const lowCrest = (u: number): number => crestOf(0, u);
  const lowSwell = (u: number): number => 1 + 1.15 * breathe * (lowCrest(u) - 0.5);
  fx.shape(mistTier, {
    name: 'lowTier', material: 'steam', space: 'ground', facing: 'floor', dur: PERIOD, pos: [0, 0, 0.02],
    size: [(u) => reach * 0.98 * k * lowSwell(u), (u) => reach * 0.38 * k * lowSwell(u)],
    color: 'accent', color2: 'primary', color3: 'secondary', alpha: soft ? 0.42 : 1, glow: soft ? 0.06 : 0,
    p: { billow, crest: lowCrest, drift: driftNow, phase: phase + 0.2, thick: density },
    close,
  });

  // Loose wisps torn off the tiers and lifted through them in three dimensions.
  fx.field({
    name: 'wisps', sprite: 'puff', material: 'steam',
    rate: wisps * fx.intensity * (calm ? 0.55 : 1),
    life: [1, 2],
    from3d: { shape: 'box', w: reach * 1.6 * k, h: spacing * 1.4, d: 1.1 * k, at: [0, BASE_Y + spacing * 0.9, 0] },
    dir: UP, spread: 0.55,
    speed: [0.03 * liftNow, 0.16 * liftNow],
    gravity: -0.14 * liftNow, drag: 0.5,
    size: soft ? [0.26, 0.44] : [0.11, 0.19],
    sizeOver: keys([0, 0.18], [0.35, 0.85], [0.72, 1], [1, 0.25]),
    alpha: soft ? 0.42 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.74, 0.85], [1, 0]),
    flow: { strength: 0.12 * driftNow, scale: 0.6, scroll: 0.7, z: 0.1 },
    color: ['primary', 'accent', 'core'],
    glow: soft ? 0.16 : 0,
    close,
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.62 });
}

export default defineEffect({
  id: 'weather.layered-mist-tiers',
  title: 'Layered mist tiers',
  category: 'weather',
  use: 'Place over a damp field or terraced slope when slow stacked tiers of mist should swell and settle in a rising breath.',
  find: {
    en: ['layered mist tiers breathe', 'layered tiers of breathing mist', 'stacked breathing mist bands', 'tiered fog shelves breathing in'],
    zh: ['层叠呼吸的雾气', '分层薄雾呼吸', '层层雾气起伏', '层状呼吸雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.6,
  center: [0, 1.05],
  kind: 'fog',
  objects: [],
  params: {
    reach: { default: 2, min: 1.3, max: 2.7, about: 'Half-width of the lowest mist tier in world units.' },
    spacing: { default: 0.58, min: 0.36, max: 0.78, about: 'Vertical spacing between the stacked mist tiers.' },
    breathe: { default: 0.26, min: 0.08, max: 0.46, about: 'How much each tier swells and lifts over a breath.' },
    breaths: { default: 1, min: 1, max: 3, about: 'Whole breaths in each four second cycle.' },
    lag: { default: 0.18, min: 0, max: 0.4, about: 'Share of a breath the wave takes to climb the tiers, 0 for all at once.' },
    billow: { default: 1, min: 0.35, max: 1.7, about: 'Raggedness of the billowing tier edges.' },
    drift: { default: 1, min: 0, max: 2, about: 'Sideways drift of the mist and loose wisps, 0 for still air.' },
    density: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and opacity of the mist.' },
    wisps: { default: 10, min: 4, max: 24, about: 'Loose mist wisps lifting through the tiers each second.' },
    lift: { default: 1, min: 0.4, max: 1.8, about: 'Buoyancy of the loose wisps.' },
  },
  variants: {
    morning: {
      about: 'Thin pale morning tiers breathe slowly with only a few stray wisps rising.',
      colors: ['#b9cfe0', '#8a9bb5', '#e8f2f8', '#ffffff'],
      params: { reach: 2.2, spacing: 0.62, breathe: 0.2, breaths: 1, lag: 0.12, billow: 0.8, drift: 0.7, density: 0.8, wisps: 7, lift: 0.8 },
    },
    gale: {
      about: 'Fast wind stretches the tiers wide and tears many wisps loose in quick breaths.',
      params: { reach: 2.5, spacing: 0.62, breathe: 0.34, breaths: 2, lag: 0.28, billow: 1.5, drift: 1.8, density: 1.1, wisps: 22, lift: 1.65 },
    },
    toxic: {
      about: 'A thick acid-green haze sinks through tight low tiers that breathe quickly.',
      colors: ['#9dff5a', '#2f6b2a', '#e4ff9e', '#f6ffe0'],
      params: { reach: 1.8, spacing: 0.44, breathe: 0.3, breaths: 3, lag: 0.34, billow: 1.2, drift: 0.45, density: 1.35, wisps: 12, lift: 0.55 },
    },
    terraced: {
      about: 'Narrow mist terraces hug one another with a deep lag and no loose wisps.',
      params: { reach: 1.55, spacing: 0.36, breathe: 0.24, breaths: 1, lag: 0.4, billow: 0.6, drift: 0.5, density: 1.2 },
      parts: { wisps: { off: true } },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});

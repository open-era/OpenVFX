import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { moonlitClearing, nightMoon, owlShadow, perchedOwl } from '../../shapes/owl-moon-shadow.ts';

type Params = 'stretch' | 'width' | 'sweep' | 'softness' | 'travel' | 'moonSize' | 'pool' | 'tuft' | 'wing' | 'motes' | 'feathers';

const D = 5.2;
/** Half-size of the ground quad in effect units at default scale. */
const S = 2.7;
/** Ground uv where the owl's talons meet its shadow. */
const FOOT_U = -0.42;
const FOOT_V = 0.06;

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const seedLean = fx.rand.range(-0.035, 0.035);
  const seedMoon = fx.rand.range(-0.03, 0.03);
  const seedTilt = fx.rand.range(-0.03, 0.03);

  // Share of the night spent stretching the shadow: 0 at arrival, 1 once the moon rests.
  const progress = (u: number) => ease.smooth(clamp01((u - 0.055) / Math.max(0.2, p.travel)));
  // The whole clearing opens from the centre and closes back into it, so every layer ends empty in every theme.
  const grow = (u: number) => ease.smooth(clamp01(u / 0.10)) * ease.smooth(clamp01((0.975 - u) / 0.16));
  const endFade = (u: number) => ease.smooth(clamp01((0.93 - u) / 0.10));
  const scale = (u: number) => k * grow(u);
  const reachUv = (u: number) => 0.96 * p.stretch * (calm ? 0.70 + 0.18 * progress(u) : 0.17 + 0.83 * progress(u));
  const lean = (u: number) => seedLean + p.sweep * (0.25 + 0.75 * progress(u)) * (calm ? 0.55 : 1);

  // 1. Moonlit clearing on the floor: the pale pool the owl stands in and the shadow crosses.
  fx.shape(moonlitClearing, {
    name: 'clearing', space: 'ground', dur: D, size: (u) => S * scale(u), glow: 0,
    alpha: endFade,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { radius: p.pool, grain: 9 },
  });

  // 2. The cast shadow on the floor, stretching away from the talons as the moon sinks.
  fx.shape(owlShadow, {
    name: 'shadow', space: 'ground', dur: D, size: (u) => S * scale(u), glow: 0,
    alpha: endFade,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { reach: reachUv, width: p.width, lean, softness: p.softness, tuft: p.tuft, wing: p.wing },
  });

  // 3. The perched owl, standing upright at the foot of its shadow at a little depth behind the floor edge.
  fx.shape(perchedOwl, {
    name: 'owl', facing: 'upright', dur: D,
    pos: (u) => [FOOT_U * S * scale(u), 0.883 * scale(u), -0.12],
    size: [(u) => 0.80 * scale(u), (u) => 0.96 * scale(u)],
    alpha: endFade,
    glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { tuft: p.tuft },
  });

  // 4. The moon behind the owl, drifting lower as the shadow lengthens.
  const moonR = 0.64 * k * p.moonSize;
  fx.shape(nightMoon, {
    name: 'moon', dur: D, glow: 0.5, color: 'core', color2: 'primary', color3: 'accent',
    pos: (u) => [-1.78 + seedMoon - 0.08 * progress(u), 1.94 + seedTilt - 0.14 * progress(u) * (calm ? 0.25 : 1), -0.55],
    size: (u) => moonR * grow(u),
    alpha: endFade,
    p: { halo: 0.62 },
  });

  // 5. Moonlit motes drifting up through the clearing in depth.
  fx.sprites({
    name: 'motes', sprite: 'mote', dur: D, count: Math.round(p.motes * fx.intensity), emit: 3.0,
    life: [1.0, 1.7], from: { shape: 'disc', r: 1.55 }, speed: [0.06, 0.26], drag: 0.5,
    gravity: -0.07, size: [0.045, 0.085], sizeOver: keys([0, 0.4], [0.25, 1], [0.8, 0.85], [1, 0]),
    alphaOver: fade(0.22, 0.40), color: ['core', 'accent', 'primary'], glow: 0.9,
    depthOffset: (q) => (q.r[3] - 0.5) * 1.7,
  });

  // 6. Down feathers shaken loose as the shadow stretches and the owl stirs.
  fx.sprites({
    name: 'feathers', sprite: 'shard', at: 0.6, dur: D - 0.6,
    count: Math.max(1, Math.round(p.feathers * fx.intensity)), emit: 2.0,
    life: [1.3, 1.9], from: { shape: 'disc', r: 0.34, at: [FOOT_U * S + 0.06, 0.44] },
    speed: [0.10, 0.34], drag: 2.1, gravity: 0.36, wobble: { amp: 0.10, freq: 5.5 },
    rot: [0, TAU], spin: [-2.6, 2.6], size: [0.06, 0.10], aspect: [1.9, 3.0],
    sizeOver: keys([0, 0.25], [0.2, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.12, 0.42), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.5,
    depthOffset: (q) => (q.r[3] - 0.5) * 1.2,
  });

  fx.sound('sweep', { at: 0.25, volume: 0.22, pitch: 0.58 });
  fx.sound('shimmer', { at: 0.9, volume: 0.14, pitch: 0.85 });
}

export default defineEffect({
  id: 'shadow.owl-moon-shadow',
  title: 'Owl shadow stretching in moonlight',
  category: 'shadow',
  kind: 'shadow',
  objects: ['clearing', 'owl', 'moon'],
  use: 'Place under a perched owl on a moonlit night to cast its shadow stretching long across the clearing as the moon sinks.',
  find: {
    en: ['owl shadow stretching in moonlight', 'lengthening owl shadow', 'moonlit owl silhouette', 'stretching owl cast shadow', 'night moon owl shadow'],
    zh: ['月光下猫头鹰拉长的影子', '猫头鹰长影', '月夜猫头鹰剪影', '月光下影子拉长', '猫头鹰投影'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 2.8,
  params: {
    stretch: { default: 1, min: 0.6, max: 1.15, about: 'How far the shadow stretches across the clearing by the end of the night.' },
    width: { default: 0.12, min: 0.085, max: 0.19, about: 'Half-width of the owl shadow across the clearing.' },
    sweep: { default: 0.22, min: 0.04, max: 0.34, about: 'Sideways lean of the stretching shadow in radians.' },
    softness: { default: 0.04, min: 0.01, max: 0.10, about: 'Width of the soft penumbra toward the far end of the shadow.' },
    travel: { default: 0.80, min: 0.45, max: 0.94, about: 'Share of the night spent stretching the shadow before the moon rests.' },
    moonSize: { default: 0.9, min: 0.55, max: 1.12, about: 'Size of the moon above the clearing.' },
    pool: { default: 0.98, min: 0.62, max: 1, about: 'Spread of the moonlit clearing on the ground.' },
    tuft: { default: 0.65, min: 0.25, max: 1, about: 'Length of the owl ear tufts on its head and its shadow.' },
    wing: { default: 0.55, min: 0.2, max: 1, about: 'How far the wings sweep out in the owl shadow.' },
    motes: { default: 16, min: 0, max: 34, about: 'Moonlit motes drifting through the clearing; 0 for none.' },
    feathers: { default: 6, min: 1, max: 14, about: 'Down feathers loosed from the owl as its shadow stretches.' },
  },
  variants: {
    midnight: {
      about: 'A small cold blue moon throws a long crisp shadow across a frosty clearing.',
      colors: ['#8fb7e8', '#232a55', '#d8e8ff'],
      params: { stretch: 1.15, moonSize: 0.68, softness: 0.016, pool: 0.98, sweep: 0.12, tuft: 0.85 },
      speed: 0.9,
    },
    harvest: {
      about: 'A huge amber harvest moon casts a short broad soft shadow over warm grass.',
      colors: ['#ffcf70', '#7a3a1c', '#fff0b8'],
      params: { moonSize: 1.12, stretch: 0.7, width: 0.17, softness: 0.095, sweep: 0.34, travel: 0.72, tuft: 0.45, wing: 0.35 },
      speed: 0.82,
    },
    swiftWings: {
      about: 'A wide-winged owl sweeps its long shadow quickly across the clearing as it takes off.',
      params: { wing: 1, width: 0.16, stretch: 1.12, sweep: 0.32, tuft: 0.95, motes: 6, feathers: 12 },
      speed: 1.5,
    },
    silentNight: {
      about: 'A still clear night with no drifting motes and a slow soft-held shadow.',
      params: { motes: 0, feathers: 2, travel: 0.92, stretch: 1.08, softness: 0.03, wing: 0.8 },
      speed: 0.75,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

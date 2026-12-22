import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { snowBody, snowDrift } from '../../shapes/breathing-snow-body.ts';

type Params = 'length' | 'height' | 'swell' | 'inhale' | 'lag' | 'spread' | 'wrinkle' | 'powder' | 'puffs';
const period = 4;

function breathe(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { length, height, swell, inhale, lag, spread, wrinkle, powder, puffs } = fx.p;
    const D = fx.duration;
    const L = length;
    const H = height;
    const phase = fx.rand.next() * 0.6;
    const lean = fx.rand.range(-0.12, 0.12);
    const calmK = calm ? 0.6 : 1;
    const slowK = calm ? 0.72 : 1;
    const swellK = swell * calmK;
    const closeAlpha = keys([0, 1], [0.7, 1], [1, 0]);
    const closeSink = keys([0, 1], [0.45, 0.92], [0.9, 0.05], [0.98, 0]);

    // The low snow bank thrown up around the body, layered across depth around the mound.
    for (const slice of [-3, -2, -1, 0, 1, 2, 3] as const) {
      const t = slice / 3;
      const sy = Math.sqrt(1 - 0.42 * t * t);
      const sx = 1 - 0.1 * t * t;
      fx.shape(snowDrift, {
        name: 'drift', facing: 'upright', dur: D,
        pos: [0, 0.3 * H * sy, slice * 0.095 * H],
        size: [L * spread * sx, 0.4 * H * sy],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { heave: swellK * 1.5, inhale, lag, phase: phase + slice * 0.05, shrink: 1 },
        close: { alpha: closeAlpha, p: { shrink: closeSink } },
      });
    }

    // The body-shaped mound under the snow: sculpted across upright depth slices so the chest lifts as a 3D form.
    for (const slice of [-3, -2, -1, 0, 1, 2, 3] as const) {
      const t = slice / 3;
      const sy = Math.sqrt(1 - 0.48 * t * t);
      const sx = 1 - 0.07 * t * t;
      fx.shape(snowBody, {
        name: 'mound', facing: 'upright', dur: D,
        pos: [0, 0.675 * H * sy, slice * 0.1 * H],
        size: [L * sx, 0.825 * H * sy],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { swell: swellK, inhale, lag, wrinkle, phase: phase + slice * 0.05, shrink: 1 },
        close: { alpha: closeAlpha, p: { shrink: closeSink } },
      });
    }

    // Loose grains that slip off the settling flanks as the mound lets its breath go.
    const grains = Math.max(1, Math.round(powder * fx.intensity));
    fx.sprites({
      name: 'powder', sprite: 'shard', count: grains,
      at: 2.0, emit: 1.05, life: [0.32, 0.56],
      from: { shape: 'line', from: [-0.52 * L, 0.48 * H], to: [0.55 * L, 0.52 * H] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * H,
      dir: -Math.PI / 2, spread: 1.55, speed: [0.12 * slowK, 0.72 * slowK],
      gravity: 4.2, drag: 1.1,
      size: [0.052, 0.095], aspect: [1.05, 1.35],
      rot: [0, TAU], spin: [-3.2 * slowK, 3.2 * slowK],
      sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.55]),
      alphaOver: keys([0, 0], [0.14, 1], [0.78, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.04,
    });

    // A small cold breath haze that drifts from the head end on each exhale.
    const haze = Math.max(1, Math.round(puffs * fx.intensity));
    fx.sprites({
      name: 'breath', sprite: 'puff', count: haze,
      at: 1.8, emit: 1.1, life: [0.6, 0.94],
      from: { shape: 'disc', at: [0.8 * L, 0.34 * H + lean], r: 0.09 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.28 * H,
      dir: 0.24, spread: 0.5, speed: [0.45 * slowK, 1.0 * slowK],
      gravity: -0.5, drag: 1.2,
      size: [0.12, 0.2],
      sizeOver: keys([0, 0.5], [0.3, 1], [1, 1.6]),
      alphaOver: keys([0, 0], [0.18, 0.9], [0.6, 0.55], [1, 0]),
      alpha: 0.85,
      color: ['core', 'primary', 'secondary'], glow: 0.08,
    });

    // Steady low cold air that follows the slow breathing.
    fx.sound('wind', { loop: true, volume: 0.13, pitch: 0.6 });
  };
}

export default defineEffect({
  id: 'ambient.breathing-snow-body',
  title: 'Body breathing under snow',
  category: 'ambient',
  use: 'Place on a sleeping body or mound buried under settled snow for a slow breath that lifts the chest and lets the snow settle again.',
  find: {
    en: ['body breathing under snow', 'snow covered body breathing', 'sleeping body under snow mound', 'snow mound lifting with each breath', 'buried body breathing snow'],
    zh: ['雪下的人体呼吸', '雪堆随呼吸起伏', '被雪覆盖的身体呼吸', '雪地里呼吸的雪堆', '雪下呼吸'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: period,
  release: 0.55,
  attack: 0.25,
  extent: 2.4,
  extentMax: 3.75,
  center: [0, 0.55],
  kind: 'deform',
  objects: ['mound'],
  params: {
    length: { default: 1.55, min: 1.2, max: 2, about: 'Half-length of the buried body from feet to head, in units.' },
    height: { default: 1, min: 0.78, max: 1.3, about: 'Height of the snow mound over the chest, in units.' },
    swell: { default: 0.2, min: 0.08, max: 0.34, about: 'How far the chest lifts on each inhale, as a share of the mound height.' },
    inhale: { default: 0.22, min: -0.35, max: 0.45, about: 'Quickness of the inhale against the slower settling exhale; negative makes the inhale slow.' },
    lag: { default: 1, min: 0.2, max: 2, about: 'Phase lag in radians as the breath wave reaches the head and feet away from the chest.' },
    spread: { default: 1.28, min: 1.05, max: 1.6, about: 'Half-width of the snow bank at the foot as a multiple of the body half-length.' },
    wrinkle: { default: 2.6, min: 1, max: 4.2, about: 'Number of soft ripples across the settled snow on the mound.' },
    powder: { default: 20, min: 5, max: 42, about: 'Loose snow grains that slip off the mound as it settles each breath.' },
    puffs: { default: 7, min: 2, max: 14, about: 'Cold breath puffs that drift from the head on each exhale.' },
  },
  variants: {
    deepSleep: {
      about: 'A deep sleeper swells the chest high and slow under cool blue snow, with a heavy still breath haze.',
      colors: ['#a9cdf0', '#3c5f86', '#f2fbff'],
      speed: 0.78,
      params: { swell: 0.31, inhale: 0.08, lag: 1.35, powder: 8, puffs: 10, wrinkle: 2 },
    },
    shallowQuick: {
      about: 'Fast shallow breaths ripple the snow and shed a steady trickle of loose grains.',
      colors: ['#d8e6f4', '#64809b', '#fff6d8'],
      speed: 1.35,
      params: { swell: 0.11, inhale: 0.4, lag: 0.5, powder: 40, puffs: 4, wrinkle: 4 },
    },
    still: {
      about: 'A barely stirring mound on a windless night with a few fallen grains and no breath haze.',
      params: { swell: 0.08, powder: 6, puffs: 2, spread: 1.42, wrinkle: 1.4 },
      parts: { breath: { off: true } },
    },
  },
  build: breathe(false),
  reduced: breathe(true),
});

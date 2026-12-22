import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';

type Controls = 'length' | 'width' | 'drift' | 'bend' | 'waves' | 'shiver' | 'spread' | 'rays';
const turn = 2 * Math.PI;

function project(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const phase = turn * fx.rand.next();
  const breadth = p.width * Math.sqrt(fx.intensity);
  const close = {
    size: keys([0, 1], [0.16, 1.06], [0.56, 0.27], [0.82, 0]),
    alpha: keys([0, 1], [0.42, 1], [0.8, 0]),
  };
  const drift = p.drift * (calm ? 0.16 : 1);
  const bend = p.bend * (calm ? 0.24 : 1);
  const ripples = Math.round(p.shiver);

  // A slow transverse sweep carries the whole shaft in both Y and Z. A travelling helical ripple moves
  // its focal line, with a smaller counter-wave breaking up the crests, while outer rays fan in a 3D cone.
  function ray(s: number, u: number, lane: number, zLane = 0): Vec3 {
    const t = turn * u;
    const sweep = drift * ((0.52 + 0.48 * s) * Math.sin(t + phase - 0.9 * s)
      + 0.2 * s * Math.sin(2 * t + phase));
    const a = turn * p.waves * s - (calm ? 1 : ripples) * t + phase;
    const wave = bend * (0.1 + 0.9 * s) * (Math.sin(a + lane * 0.45)
      + (calm ? 0 : 0.16 * Math.sin(1.81 * turn * p.waves * s + (ripples + 2) * t)));
    const fan = lane * p.spread * (0.08 + s) * (1 + 0.16 * Math.cos(a));
    const zSweep = drift * 0.72 * s * (Math.cos(t + phase - 0.9 * s) + 0.18 * Math.cos(2 * t + phase));
    const zWave = bend * (0.1 + 0.9 * s) * (Math.cos(a + lane * 0.45)
      + (calm ? 0 : 0.14 * Math.cos(1.81 * turn * p.waves * s + (ripples + 2) * t)));
    const zFan = zLane * p.spread * (0.08 + s) * (1 + 0.14 * Math.sin(a));
    return [s * p.length, sweep + wave + fan, zSweep + zWave + zFan];
  }

  const axis = (s: number, u: number) => ray(s, u, 0, 0);
  const taper = (s: number) => Math.min(1, 0.22 + s * 12, (1 - s) * 5) * (0.65 + 0.55 * s);
  const pulse = (u: number) => breadth * (1 + (calm ? 0.025 : 0.1) * Math.sin(turn * 2 * u + phase));
  fx.ribbon({
    name: 'haze', path: axis, segments: 52, taper,
    width: u => pulse(u) * (flat ? 1.65 : 3.3), color: ['primary', 'secondary', 'secondary'],
    alpha: flat ? 1 : 0.26, glow: 0.66, close,
  });
  fx.ribbon({
    name: 'shaft', path: axis, segments: 52, taper, width: pulse,
    color: ['accent', 'primary', 'primary', 'secondary'], glow: 0.38, close,
  });
  fx.ribbon({
    name: 'filament', path: axis, segments: 52, taper: s => taper(s) * (1 - 0.54 * s),
    width: u => pulse(u) * 0.43, color: ['core', 'core', 'accent'], glow: 0.86, close,
  });

  fx.ribbon({
    name: 'source', segments: 12, path: (s, u) => ray(s * 0.22, u, 0),
    taper: s => Math.sin(Math.PI * Math.sqrt(s)) * (1 - s),
    width: u => pulse(u) * (flat ? 0.89 : 1.8), color: ['core', 'accent', 'primary'],
    alpha: flat ? 1 : 0.65, glow: 0.9, close,
  });
  const count = Math.round(p.rays);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const zSide = i % 4 < 2 ? 1 : -1;
    const lane = side * (1 - 0.57 * Math.floor(i / 2) / Math.max(1, Math.ceil(count / 2) - 1));
    const zLane = zSide * (0.72 + 0.28 * Math.abs(lane));
    const reach = i < 2 ? 0.94 : 0.75 + 0.15 * fx.rand.next();
    fx.ribbon({
      name: 'rays', path: (s, u) => ray(s * reach, u, lane, zLane), segments: 40,
      width: u => pulse(u) * (flat ? 0.36 : 0.29),
      taper: s => Math.min(1, 2.4 * s) * Math.sin(Math.PI * s) ** 0.65,
      color: side > 0 ? ['primary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'],
      glow: 0.62, close,
    });
  }

  // Short highlights follow the bent rays, narrowing to a point before wrapping.
  for (let i = 0; i < 3; i++) {
    const lane = i === 0 ? 0 : i === 1 ? 1 : -1;
    const zLane = i === 0 ? 0 : i === 1 ? 1 : 1;
    const start = fx.rand.next();
    const progress = (u: number) => (start + u * (calm ? 1 : 2)) % 1;
    fx.ribbon({
      name: 'glints', segments: 10, color: ['accent', 'core', 'accent'], glow: 0.95,
      path: (s, u) => ray(0.72 * progress(u) + 0.18 * s, u, lane, zLane),
      taper: s => Math.sin(Math.PI * s), width: u => breadth * 0.42 * Math.sin(Math.PI * progress(u)) ** 2,
      close,
    });
  }
  fx.sound('portal', { loop: true, volume: 0.22, pitch: 1.32 });
  fx.sound('whoosh', { when: 'stop', volume: 0.24, pitch: 1.4 });
}

export default defineEffect({
  id: 'beam.shivering-drift',
  title: 'Shivering light beam',
  category: 'beam',
  kind: 'lightcast',
  objects: [],
  use: 'Place at the middle of a drifting light source to cast a trembling shaft along the positive x axis until stopped.',
  find: {
    en: ['shivering glowing beam drifting', 'wavering shaft of light', 'drifting luminous ray', 'rippling searchlight'],
    zh: ['颤动的漂移光束', '摇曳光柱', '波动的探照灯光', '折射光线'],
  },
  events: ['spawn.portal'],
  timing: 'sustained', duration: 3, release: 0.45,
  elemental: true, center: [2.35, 0], extent: 2.55, extentMax: 3.55,
  params: {
    length: { default: 4.7, min: 3.5, max: 5.7, about: 'Distance from the source to the fading tip.' },
    width: { default: 0.32, min: 0.18, max: 0.48, about: 'Thickness of the luminous shaft.' },
    drift: { default: 0.85, min: 0.04, max: 1.25, about: 'Sideways travel of the slow sweep.' },
    bend: { default: 0.15, min: 0.04, max: 0.31, about: 'Depth of the travelling bends in the light.' },
    waves: { default: 2.4, min: 1.1, max: 3.6, about: 'Number of wave crests along the shaft.' },
    shiver: { default: 6, min: 2, max: 9, about: 'Whole ripples passing the tip every three seconds.' },
    spread: { default: 0.5, min: 0.23, max: 0.96, about: 'Separation of the outer rays from the focal line at the tip.' },
    rays: { default: 4, min: 2, max: 6, about: 'Number of fine rays splitting from the shaft.' },
  },
  variants: {
    lampWaves: {
      about: 'Warm lamp rays spread from a nearly stationary source and bend in passing waves.',
      colors: ['#ffbf54', '#bd531c', '#fff3a4'], params: { drift: 0.04, bend: 0.29, waves: 2, spread: 0.94, rays: 6, shiver: 4 },
    },
    needle: {
      about: 'A tight blue scanning beam sweeps quickly with just two stray rays.',
      colors: ['#2cdcff', '#2949bd', '#aaffff'], speed: 1.4, params: { width: 0.18, rays: 2, spread: 0.23, bend: 0.05, drift: 1.2 },
    },
    veil: {
      about: 'A broad violet veil rolls slowly like light passing through mist.',
      colors: ['#ab79ff', '#502dba', '#ffaced'], speed: 0.65, params: { width: 0.48, waves: 1.1, shiver: 2, bend: 0.26, spread: 0.72 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});

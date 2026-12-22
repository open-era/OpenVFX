import { defineEffect, keys } from '../../core/index.ts';
import { mistBank, mistSeam } from '../../shapes/pulsing-mist-ring.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function breathe(fx: Builder, calm: boolean) {
  const { radius, width, pulse, count, curl, thread, beats } = fx.p as Record<
    'radius' | 'width' | 'pulse' | 'count' | 'curl' | 'thread' | 'beats', number
  >;
  const rate = calm ? 1 : Math.round(beats);
  const drift = calm ? 0.09 : 1;
  const phase = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * (rate * u + 0.09));
  const crest = (u: number) => calm ? 0.58 + 0.09 * phase(u) : phase(u);
  const size = (u: number) => radius * Math.sqrt(fx.intensity) * (1 + pulse * (crest(u) - 0.5)) / 0.64;
  const breadth = (u: number) => width * (0.69 + 0.31 * crest(u));
  const close = { size: keys([0, 1], [0.12, 1.02], [0.39, 0.66], [0.62, 0.16], [0.71, 0]) };
  const soft = fx.look.edge > 0.2;
  const ground = { space: 'ground' as const, facing: 'floor' as const, dur: 4 };

  // Lay the mist bank flat across the receiving floor and lift vapour layers off it for 3D volume.
  fx.shape(mistBank, {
    ...ground, close, name: 'wisps', pos: [0, 0, 0.02], size: u => size(u - 0.045 / rate),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
    p: { width: breadth, curl, count, drift, crest, fringe: 1 },
  });
  for (const [mz, alpha, glow] of [[0.06, 1, 0.14], [0.15, soft ? 0.52 : 1, soft ? 0.08 : 0], [0.24, soft ? 0.32 : 1, soft ? 0.05 : 0]] as const) {
    fx.shape(mistBank, {
      ...ground, close, name: 'mist', pos: [0, 0, mz], size, alpha,
      color: 'primary', color2: 'secondary', color3: 'core', glow,
      p: { width: breadth, curl, count, drift, crest },
    });
  }
  fx.shape(mistSeam, {
    ...ground, close, name: 'seam', pos: [0, 0, 0.17], size: u => size(u) * (1 - 0.28 * breadth(u)),
    color: 'primary', color2: 'core', glow: 0.31,
    p: { width: u => thread * (0.62 + 0.72 * crest(u)), crest, drift },
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.15 });
}

export default defineEffect({
  id: 'smoke.pulsing-mist-ring',
  title: 'Pulsing pale mist ring',
  category: 'smoke',
  use: 'Centre the breathing ring on a dormant portal or a marked target and stop it when the mark clears.',
  find: {
    en: ['pulsing pale mist ring', 'breathing fog circle', 'pale vapor halo', 'throbbing smoke wreath'],
    zh: ['脉动的淡色雾环', '呼吸雾圈', '薄雾光环', '烟雾圆环'],
  },
  events: ['spawn.portal'],
  timing: 'loop', duration: 4, release: 0.64, elemental: true,
  extent: 1.85, extentMax: 2.85,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.13, min: 0.65, max: 1.55, about: 'Resting radius of the cloud bank in world units.' },
    width: { default: 0.105, min: 0.035, max: 0.135, about: 'Thickness of the mist relative to the circle.' },
    pulse: { default: 0.26, min: 0.05, max: 0.42, about: 'Fractional change of radius from trough to crest.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole breaths in each four second cycle.' },
    count: { default: 9, min: 4, max: 16, about: 'Number of large rolls shaping the cloud edge.' },
    curl: { default: 0.87, min: 0.12, max: 1.3, about: 'Depth of folds curling away from the seam.' },
    thread: { default: 0.018, min: 0.009, max: 0.055, about: 'Width of the bright seam through the vapour.' },
  },
  variants: {
    paleSeam: {
      about: 'A fine pulsing pale seam ring marks a boundary without obscuring its centre.',
      parts: { wisps: { off: true } }, params: { width: 0.035, curl: 0.12, pulse: 0.16, thread: 0.032 },
      colors: ['#c5d9e5', '#8997ba', '#f9f6e9', '#fffdf4'],
    },
    marsh: {
      about: 'Slow green billows gather into a broad wreath over a haunted pool.',
      colors: ['#9de9a2', '#326674', '#ccff8a', '#e2ffc9'],
      params: { width: 0.135, count: 5, curl: 1.28, beats: 1 }, parts: { seam: { off: true } },
    },
    ember: {
      about: 'A tight copper ring beats rapidly around a hot vent.',
      colors: ['#ff913b', '#a13049', '#ffe597', '#fff7d3'],
      params: { radius: 0.84, thread: 0.05, count: 15, pulse: 0.39, beats: 4 },
    },
    silt: {
      about: 'A broad slow ring of stirred silt breathes open and closed around a clear circle of water.',
      colors: ['#b3a184', '#6b614f', '#d2c6ad', '#e6dcc6'],
      glow: 0.16,
      params: { radius: 1.05, width: 0.135, curl: 0.14, pulse: 0.42, beats: 1, count: 12 },
      parts: { seam: { off: true } },
    },
    redBelt: {
      about: 'A wide slow belt of rust-red dust mist wraps around a globe like a planetary haze band.',
      colors: ['#c24a36', '#5e2226', '#ee855f', '#ffd0b3'],
      glow: 0.18,
      params: { radius: 1.42, width: 0.135, curl: 0.72, pulse: 0.22, beats: 1, count: 6, thread: 0.02 },
      parts: { seam: { off: true } },
    },
  },
  build(fx) { breathe(fx, false); },
  reduced(fx) { breathe(fx, true); },
});

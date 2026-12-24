import { defineEffect, keys } from '../../core/index.ts';
import { stellarHaze, stellarHeart, stellarVeil } from '../../shapes/star-core-shell.ts';

function shine(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius = 1.45, depth = 0.13, folds = 7, beats = 2, strength = 0.86,
    reach = 0.64, waist = 0.23, tail = 0 } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const cycle = 2 * Math.PI * (calm ? 1 : Math.round(beats));
  const wave = (u: number, lag: number) => {
    const rise = 0.5 - 0.5 * Math.cos(cycle * u - lag);
    return (calm ? 0.25 : 1) * strength * rise * rise;
  };
  const core = (u: number) => wave(u, 0);
  const shell = (u: number) => wave(u, 0.84);
  const close = { size: keys([0, 1], [0.26, 0.84], [0.78, 0], [1, 0]) };
  fx.shape(stellarHaze, {
    name: 'aura', size: u => size * (0.76 + 0.26 * core(u)),
    color: 'secondary', color2: 'primary', alpha: u => flat ? 1 : 0.34 + 0.32 * core(u),
    glow: 0.45, close, p: { flat, beat: core },
  });
  fx.shape(stellarVeil, {
    name: 'shell', size: u => size * (0.94 + 0.09 * shell(u)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22, close,
    p: { flat, beat: shell, folds: Math.round(folds), depth,
      drift: u => calm ? 0 : 0.82 * Math.sin(2 * Math.PI * u) },
  });
  fx.shape(stellarHeart, {
    name: 'star', size: u => size * reach * (0.75 + 0.39 * core(u)),
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.52,
    alpha: u => flat ? 1 : 0.64 + 0.36 * core(u),
    close: { size: keys([0, 1], [0.28, 0.86], [0.81, 0], [1, 0]) },
    p: { beat: core, waist, flat, tail },
  });
  fx.sound('rise', { volume: 0.12 });
}

export default defineEffect({
  id: 'cosmic.star-core-shell',
  title: 'Dim pulsing star core',
  category: 'cosmic',
  use: 'Place at the heart of a fading star to let a faint pulse travel from its core into a thin shell of gas.',
  find: {
    en: ['dim pulsing star core shell', 'faint stellar heartbeat', 'breathing star envelope', 'fading sun in a gas shell'],
    zh: ['暗淡脉动的恒星核心与外壳', '微光星核', '恒星气壳', '垂死恒星的脉搏'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 1.55, extentMax: 2.2,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1.45, min: 0.88, max: 2, about: 'Outer size of the envelope and its light.' },
    depth: { default: 0.13, min: 0.075, max: 0.2, about: 'Thickness of the gas caught in the pulse.' },
    folds: { default: 7, min: 4, max: 14, about: 'Number of ripples around the shell.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of pulses per cycle.' },
    strength: { default: 0.86, min: 0.28, max: 1, about: 'How much brighter and larger each pulse grows.' },
    reach: { default: 0.64, min: 0.46, max: 0.83, about: 'Length of the rays relative to the envelope.' },
    waist: { default: 0.23, min: 0.14, max: 0.31, about: 'Breadth of the dense centre between rays.' },
    tail: { default: 0, min: 0, max: 1, about: 'Pull the core into a pointed ember, or use 0 for no tail.' },
  },
  variants: {
    dimTip: { about: 'A faint red point pulses in the dark at the tip of a tool or fuse.',
      colors: ['#ec6037', '#922540', '#f89150', '#ffd487'], scale: 0.82,
      params: { tail: 1, reach: 0.82, waist: 0.24, beats: 3 }, parts: { shell: { off: true }, aura: { size: 1.15 } } },
    redGiant: { about: 'Slow broad orange pulses fill the thick mantle of a swollen star.',
      colors: ['#ff7c36', '#9f283b', '#ffc753'], params: { depth: 0.2, beats: 1, waist: 0.31, reach: 0.8, folds: 4 } },
    blueDwarf: { about: 'A tiny icy star beats rapidly within a fine corrugated shell.',
      colors: ['#65dafe', '#4543af', '#b2ffef'], scale: 0.75, params: { folds: 13, depth: 0.08, beats: 4, reach: 0.49, waist: 0.15 } },
    starBelts: { about: 'Broad golden belts of gas pulse in slow rings around a bright core.',
      colors: ['#ffe066', '#4a1f6b', '#ff7ac8', '#fffbe8'], params: { radius: 1.8, folds: 4, depth: 0.2, beats: 3, strength: 1, reach: 0.58, waist: 0.26 },
      parts: { aura: { off: true }, shell: { size: 1.1 } } },
  },
  build(fx) { shine(fx, false); },
  reduced(fx) { shine(fx, true); },
});

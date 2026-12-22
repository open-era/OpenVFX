import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pourCanvas, pourSpatter, pourStain, pourThread } from '../../shapes/canvas-pour.ts';

type Params = 'span' | 'radius' | 'width' | 'twist' | 'pourTime' | 'lobes' | 'spots';
const duration = 2.4;
const smooth = (u: number) => ease.smooth(clamp01(u));

function pour(fx: Fx<Params>, calm: boolean) {
  const { span, radius, width, twist, pourTime, lobes, spots } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const land = 0.36;
  const end = land + pourTime;
  const turn = twist * (calm ? 0.22 : 1);
  const cloth = (u: number) => span * smooth(u / 0.12) * (1 - smooth((u - 0.73) / 0.23));
  const canvasColor = fx.recoloured('canvas') ? 'primary' : 'core';
  for (const h of [0, 0.018, 0.036, 0.054] as const) {
    fx.shape(pourCanvas, {
      name: 'canvas', space: 'ground', pos: [0, 0, h], dur: duration, size: [cloth, u => 0.54 * cloth(u)],
      color: canvasColor, color2: 'accent', color3: 'secondary', glow: 0,
    });
  }

  // All stains follow the plane of the cloth. The coils open as the stream runs out.
  const spread = span * radius * (0.9 + 0.1 * k);
  const soak = (u: number) => ease.out(clamp01(u / 0.61)) * (1 - smooth((u - 0.66) / 0.31));
  fx.shape(pourStain, {
    name: 'pool', space: 'ground', pos: [0, 0, 0.072], at: land, dur: 1.76, size: [u => spread * soak(u), u => 0.44 * spread * soak(u)],
    color: fx.recoloured('pool') ? 'primary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0,
    p: { lobes: Math.round(lobes), turns: u => turn * (1 - smooth((u - 0.2) / 0.48)),
      phase: u => phase + turn * 1.4 * smooth(u / 0.68) },
  });
  const fan = Math.min(1.13 * spread, 0.91 * span);
  fx.shape(pourSpatter, {
    name: 'spatter', space: 'ground', pos: [0, 0, 0.084], at: land + 0.04, dur: 1.58, size: [fan, 0.45 * fan],
    color: fx.recoloured('spatter') ? 'primary' : 'dark', color2: 'secondary', glow: 0,
    p: { phase, count: Math.max(3, Math.round(spots * k)),
      reach: u => calm ? 1 : 0.22 + 0.78 * ease.outCubic(clamp01(u / 0.43)),
      size: u => smooth(u / 0.22) * (1 - smooth((u - 0.63) / 0.32)) },
  });
  const start = 0.07;
  const streamLife = end - start;
  const length = (u: number) => smooth(u / 0.1) * (1 - smooth((u - 0.88) / 0.12));
  const streamColor = fx.recoloured('stream') ? 'primary' : 'dark';
  for (const z of [-0.06, -0.02, 0.02, 0.06] as const) {
    fx.shape(pourThread, {
      name: 'stream', at: start, dur: streamLife, facing: 'upright',
      pos: u => [0, 0.79 * 1.1 * (u < 0.1 ? 2 - length(u) : length(u)), z],
      size: [u => 0.8 * length(u), u => 1.1 * length(u)], glow: 0,
      color: streamColor, color2: 'secondary', color3: 'accent',
      p: { width: width * (0.86 + 0.14 * k), head: u => ease.in(clamp01(u * streamLife / (land - start))),
        tail: u => smooth((u - 0.68) / 0.31), twist: u => turn * (1 - smooth((u - 0.26) / 0.58)),
        phase, slip: u => u * (calm ? 0.22 : 4.8) },
    });
  }
  fx.sound('whoosh', { at: start, pitch: 0.67, volume: 0.39 });
  fx.sound('hit', { at: land, pitch: 0.58, volume: 0.23 });
}

export default defineEffect({
  id: 'shadow.canvas-pour', title: 'Shadow pour on canvas', category: 'shadow',
  use: 'Place at the centre of a canvas when a spell pours liquid shadow across the cloth.',
  find: {
    en: ['pouring shadow on canvas', 'liquid darkness', 'pour ink on cloth', 'shadow paint spill', 'spreading black stain'],
    zh: ['暗影倾泻在画布上', '流动的黑暗', '画布泼墨', '墨渍晕开'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.04, extentMax: 2.42, center: [0, 0.46],
  kind: 'liquid', objects: ['canvas'],
  params: {
    span: { default: 2, min: 1.48, max: 2.4, about: 'Half span of the canvas and its painted area.' },
    radius: { default: 0.71, min: 0.42, max: 0.8, about: 'Reach of the shadow relative to the cloth.' },
    width: { default: 0.2, min: 0.105, max: 0.29, about: 'Thickness of the pouring ribbon.' },
    twist: { default: 0.31, min: 0.04, max: 1.18, about: 'How tightly the stream and its wet footprint coil before unwinding.' },
    pourTime: { default: 1.04, min: 0.64, max: 1.38, about: 'Seconds until the last drop reaches the cloth after first contact.' },
    lobes: { default: 6, min: 3, max: 9, about: 'Number of fingers spreading from the stain.' },
    spots: { default: 11, min: 4, max: 18, about: 'Number of satellite ink spots on the fabric.' },
  },
  variants: {
    untwist: { about: 'A tightly twisted shadow loosens into a broad spiral on the canvas.', params: { twist: 1.18, width: 0.15, pourTime: 1.36, lobes: 3, spots: 5, radius: 0.8 } },
    blot: { about: 'A short heavy pour scatters a dense fringe of ink flecks.', params: { width: 0.29, pourTime: 0.65, lobes: 9, spots: 18, radius: 0.57 }, speed: 1.23 },
    wine: { about: 'A narrow red stain blooms slowly on a pale rose canvas.', colors: ['#541331', '#a82353', '#ff775e', '#ffe9d2'], params: { width: 0.11, radius: 0.49, spots: 6 }, speed: 0.8 },
  },
  build(fx) { pour(fx, false); },
  reduced(fx) { pour(fx, true); },
});

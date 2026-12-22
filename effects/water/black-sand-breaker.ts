import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { basaltBeach, shoreCurl } from '../../shapes/black-sand-breaker.ts';

export default defineEffect({
  id: 'water.black-sand-breaker',
  title: 'Wave spray on dark sand',
  category: 'water',
  use: 'Place at the waterline where a curling ocean wave breaks onto a bank of black sand.',
  find: {
    en: ['wave spray and dark sand', 'black sand beach', 'breaking wave', 'ocean spray', 'surf on volcanic shore', 'foamy shore break'],
    zh: ['海浪拍打黑沙滩', '浪花飞溅', '黑沙海岸', '海浪卷起', '海滩白沫'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.55,
  extent: 2.5,
  extentMax: 3.1,
  kind: 'liquid',
  objects: ['sand'],
  elemental: true,
  params: {
    width: { default: 2.45, min: 1.95, max: 2.95, about: 'Half span of the beach and the advancing wash.' },
    height: { default: 1, min: 0.63, max: 1.38, about: 'Height of the curling wave above the waterline.' },
    depth: { default: 1, min: 0.72, max: 1.42, about: 'Depth of the visible bank of sand.' },
    count: { default: 40, min: 15, max: 76, about: 'Number of airborne drops thrown off the crest.' },
    speed: { default: 5, min: 3.4, max: 6.1, about: 'Launch speed of the sea spray in units per second.' },
    spread: { default: 0.93, min: 0.45, max: 1.32, about: 'Opening angle of the fan of spray in radians.' },
    grain: { default: 1, min: 0.65, max: 1.7, about: 'Coarseness of the mineral grains and lifted grit.' },
    chop: { default: 1, min: 0.35, max: 1.85, about: 'Roughness of the foaming lip and wash.' },
  },
  variants: {
    storm: { about: 'A tall, fast blue breaker throws dense spray high up a steep bank.', colors: ['#338edb', '#122748', '#7edbff', '#efffff'], params: { height: 1.34, count: 72, speed: 6, depth: 1.25, chop: 1.7 }, speed: 1.18 },
    shallows: { about: 'A low turquoise ripple spills a few drops across a broad beach.', colors: ['#11beac', '#125469', '#8addc8', '#fffde6'], params: { height: 0.64, count: 16, speed: 3.45, spread: 0.55, width: 2.8 }, speed: 0.83 },
    offshore: { about: 'An isolated whitecap with no beach or grit for open ocean scenes.', parts: { sand: { off: true }, grit: { off: true } }, params: { width: 2.1, spread: 1.3, height: 1.22 }, scale: 0.87 },
    spindrift: {
      about: 'A gale lifts a dense grey-green sea spray high and wide over a steep dark basalt bank.',
      colors: ['#54737f', '#1d2327', '#b6cfd6', '#f4fbff'],
      params: { width: 2.85, height: 1.38, depth: 1.42, count: 76, speed: 6.1, spread: 1.32, chop: 1.85 },
      wind: 7, gravity: 0.28, speed: 1.12, intensity: 1.35, particleSize: 1.75,
    },
    shellShore: {
      about: 'Pale turquoise foam spills over a bright shell-littered beach scattered with glistening cream and amber chips.',
      colors: ['#56c6d4', '#b89b73', '#e5a25a', '#fffdf4'],
      params: { grain: 1.55, count: 58, speed: 4.6, spread: 1.05, height: 0.86, chop: 0.95 },
      intensity: 1.15, particleSize: 1.35, speed: 0.94,
      parts: {
        sand: { colors: ['#b89b73', '#d99a56', '#fffaee'] },
        grit: { colors: ['#fffef2', '#ffe2a6', '#fff7dc'], size: 1.55, density: 1.7, brightness: 2.35 },
      },
    },
  },
  build(fx) {
    const { width, height, depth, count, speed, spread, grain, chop } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const water = flat ? 'accent' : 'primary';
    const reflection = flat ? 'primary' : 'accent';
    const span = width * k;
    const shore = keys([0, 0.45], [0.12, 1], [0.7, 1], [0.86, 0.73], [1, 0]);
    const wash = keys([0, 0.48], [0.15, 1], [0.74, 1], [0.9, 0.56], [1, 0]);
    fx.shape(basaltBeach, {
      name: 'sand', dur: 1.5, size: u => span * shore(u), color: 'secondary', color2: reflection, color3: 'core', glow: 0,
      p: { grain, depth, tone: fx.recoloured('sand') ? 0.86 : 0.29, wet: keys([0, -0.65], [0.26, -0.36], [0.56, 0.35], [1, -0.34]) },
    });
    fx.shape(shoreCurl, {
      name: 'breaker', dur: 1.32, size: u => span * wash(u), color: water, color2: fx.recoloured('breaker') ? reflection : 'secondary', color3: 'core', glow: 0,
      p: {
        height, chop, run: keys([0, 0], [0.31, 0.43], [0.6, 1], [0.72, 1], [1, 0.28]),
        fold: keys([0, 0.46], [0.23, 0], [0.31, 0.06], [0.52, 0.94], [0.72, 1], [1, 1]),
      },
    });
    for (let i = 0; i < 3; i++) {
      const phase = i * 2.4;
      fx.ribbon({
        name: 'foam', at: 0.39 + i * 0.065, dur: 0.82 - i * 0.04,
        path: (s, u) => [span * (-0.37 + 1.18 * s - i * 0.058), span * (-0.074 - i * 0.051 + 0.042 * s + 0.011 * chop * Math.sin(13 * s + phase * 0.17 + 3 * u) + 0.018 * Math.sin(5 * s + phase * 0.23))],
        head: ramp(0.38, 1, ease.outCubic), tail: keys([0, 0], [0.48, 0.1], [1, 1]),
        width: u => k * (0.095 - 0.015 * i) * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s) * (1 + 0.38 * Math.sin(31 * s + phase)),
        color: ['primary', 'core', 'accent'], glow: 0.12,
      });
    }
    fx.sprites({
      name: 'spray', at: 0.32, emit: 0.23, count: count * fx.intensity, sprite: 'spark', life: [0.36, 0.61],
      dir: 1.18, spread: spread * 1.62, speed: [speed * 0.72 * k, speed * 1.23 * k], gravity: 14 * k, drag: 1.05,
      size: [0.037 * k, 0.074 * k], aspect: [1.25, 2.45], sizeOver: keys([0, 0.46], [0.2, 1], [0.64, 0.81], [1, 0]),
      color: ['core', water, 'core'], glow: 0.28,
    });
    fx.sprites({
      name: 'grit', at: 0.47, emit: 0.18, count: 0.62 * count * fx.intensity, sprite: 'shard', life: [0.23, 0.43],
      dir: 0.55, spread: spread * 0.52, speed: [2.4 * k, 4.8 * k], gravity: 12 * k, drag: 1.4,
      size: [0.025 * grain * k, 0.056 * grain * k], sizeOver: ramp(1, 0, ease.in), color: ['secondary', 'accent', 'secondary'], glow: 0,
      each(p) { p.rgb = [p.rgb[0] * 0.36, p.rgb[1] * 0.36, p.rgb[2] * 0.36]; },
    });
    fx.feel({ at: 0.44, shake: 0.09 });
    fx.sound('splash' as Parameters<typeof fx.sound>[0], { at: 0.38 });
  },
});

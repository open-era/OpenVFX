import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

function dunes(fx: Fx, quiet: boolean) {
  const { height, shade, drift, grains, length, grainSize, curl } = fx.p as Record<'height' | 'shade' | 'drift' | 'grains' | 'length' | 'grainSize' | 'curl', number>;
  const k = Math.sqrt(fx.intensity);
  const shut = keys([0, 1], [0.5, 0]);
  const close = { size: shut, alpha: shut };
  const flat = fx.look.solid > 0;

  for (let i = 0; i < 3; i++) {
    const cx = [-0.54, 0.29, -0.16][i]!;
    const y = 1.32 - i * 1.36;
    const span = [2.38, 2.68, 2.84][i]!;
    const peak = [0.42, 0.61, 0.34][i]! + fx.rand.range(-0.04, 0.04);
    const phase = fx.rand.angle();
    const swell = (s: number) => Math.sin(Math.PI * s);
    // The crest runs up a long shallow face and drops sharply into the lee.
    const crest = (s: number) => y + height * (0.7 * Math.exp(-24 * (s - peak) ** 2)
      + 0.12 * Math.sin(s * 9 + phase) - 0.3);
    const x = (s: number) => cx + (2 * s - 1) * span;
    const ripple = (s: number, u: number) => crest(s)
      + (quiet ? 0.02 : 0.075) * swell(s) * Math.sin(12 * s + phase - TAU * u);
    const depth = (s: number) => swell(s) * (0.39 + 0.63 * Math.exp(-19 * (s - peak - 0.12) ** 2));

    fx.ribbon({
      name: 'shadows', segments: 30, color: 'secondary', glow: 0,
      path: (s, u) => [x(s) + 0.05 * shade * swell(s), ripple(s, u) - 0.56 * shade * depth(s)],
      taper: depth, width: shade, close,
    });
    fx.ribbon({
      name: 'slopes', segments: 30, color: ['secondary', 'primary', 'primary'], glow: 0,
      path: (s, u) => [x(s), ripple(s, u) - 0.13 * swell(s)],
      width: 0.43, taper: swell, close,
    });
    fx.ribbon({
      name: 'crests', segments: 30, color: ['core', 'accent', 'accent'], glow: 0,
      path: (s, u) => [x(s), ripple(s, u) + 0.04 * swell(s)],
      width: 0.16, taper: swell, close,
    });
    const source = x(peak);
    const top = crest(peak);
    for (let j = 0; j < 3; j++) {
      const offset = fx.rand.next();
      const lift = (0.16 + 0.17 * j) * curl;
      const reach = length * (1.84 - 0.21 * j);
      fx.ribbon({
        name: 'streamers', color: j === 0 ? 'primary' : 'accent', glow: 0, segments: 13,
        path: (s, u) => {
          const t = TAU * (u + offset);
          const q = s + 0.07 * Math.sin(t);
          return [source + reach * q, top + lift * Math.sin(q * 2.65)
            + (quiet ? 0 : 0.06) * s * Math.sin(7 * q - t)];
        },
        width: u => (0.118 + 0.047 * Math.cos(TAU * (u + offset))) * k,
        taper: swell, alpha: flat ? 1 : 0.69, close,
      });
    }
    fx.sprites({
      name: 'sand', rate: grains * k, sprite: 'mote', life: [0.46, 1],
      from: { shape: 'box', w: 0.62, h: 0.15, at: [source, top] },
      dir: 0.28, spread: 0.27, speed: [1.5 * drift, 2.7 * drift],
      gravity: 1.2, wobble: { amp: 0.09 * curl, freq: 2 },
      size: [grainSize * 0.52, grainSize], aspect: [1.3, 3.2],
      color: ['core', 'accent', 'primary'], alpha: flat ? 1 : 0.85, glow: 0,
      sizeOver: keys([0, 0], [0.14, 1], [0.66, 0.8], [1, 0]), close,
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 0.72, volume: 0.26 * drift });
}

export default defineEffect({
  id: 'weather.sand-ridges',
  title: 'Blowing sand and dune shadows',
  category: 'weather',
  use: 'Place over a desert crossing to blow sand off three sunlit ridges toward the right.',
  find: {
    en: ['blowing sand ridge shadows', 'windswept dunes', 'desert sand blowing over crests', 'drifting sand'],
    zh: ['风吹沙丘', '沙脊阴影', '沙漠飞沙'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.48,
  extent: 4,
  extentMax: 5,
  kind: 'grains',
  objects: ['shadows', 'slopes', 'crests'],
  params: {
    height: { default: 1, min: 0.5, max: 1.45, about: 'How high the crests rise above the dunes.' },
    shade: { default: 1, min: 0.55, max: 1.45, about: 'Depth of the shadow below each crest.' },
    drift: { default: 1, min: 0.52, max: 1.3, about: 'Speed of the wind carrying the grains.' },
    grains: { default: 36, min: 14, max: 72, about: 'Grains shed each second by each crest.' },
    grainSize: { default: 0.065, min: 0.045, max: 0.09, about: 'Half width of the largest sand grains.' },
    length: { default: 1, min: 0.58, max: 1.65, about: 'Length of the trailing sheets of sand.' },
    curl: { default: 1, min: 0.45, max: 1.55, about: 'How high the wind curls the streamers.' },
  },
  variants: {
    breeze: { about: 'A thin veil of sand slides over low dunes in a breeze.', params: { height: 0.58, grains: 17, drift: 0.6, length: 0.65, curl: 0.55 } },
    gale: { about: 'A strong gust tears long plumes from the crests.', params: { grains: 68, drift: 1.25, curl: 1.4, length: 1.55, grainSize: 0.06 } },
    sunset: { about: 'Low evening light throws long shadows below steep dune faces.', hue: -28, params: { shade: 1.42, height: 1.4, curl: 0.65 } },
    snowdrift: { about: 'Cold wind blows powdery snow and white spindrift plumes off frosty ridges.', colors: ['#eef6ff', '#8ea8c7', '#ffffff'], params: { height: 0.85, shade: 0.9, drift: 1.24, grains: 66, grainSize: 0.08, length: 1.5, curl: 0.85 } },
    snowShadow: { about: 'Deep blue shadows carve steep wind-sculpted snow drifts under light spindrift.', colors: ['#f2f7ff', '#4b6f9e', '#ffffff'], parts: { shadows: { colors: '#395a88' } }, params: { height: 1.38, shade: 1.42, drift: 0.68, grains: 24, grainSize: 0.055, length: 0.78, curl: 0.58 } },
    ironSift: {
      about: 'Fine sand sifts over the silver edges of dark iron ridges.',
      colors: ['#64717c', '#202833', '#ecf5ff'], speed: 0.72, density: 2, scale: 1.2,
      parts: {
        streamers: { off: true }, sand: { colors: ['#f2b555', '#b06a2f', '#ffda91'] },
        crests: { size: 0.58 }, slopes: { size: 1.8 }, shadows: { size: 1.32 },
      },
      params: { height: 0.5, shade: 1.22, drift: 1, grains: 72, grainSize: 0.055, curl: 0.45 },
    },
    wetSand: {
      about: 'Low ridges of wet sand shift slowly as a silvery sheen ripples along their crests.',
      colors: ['#987453', '#443d38', '#cbdcde'], speed: 0.72,
      parts: { streamers: { off: true }, sand: { off: true }, crests: { size: 0.86 }, slopes: { size: 1.16 } },
      params: { height: 0.55, shade: 0.72, drift: 0.52 },
    },
    ridgeShadow: {
      about: 'Low evening sun draws a long dark shadow along each dune crest as sand still blows over them.',
      colors: ['#f2b56b', '#9a4f35', '#ffe6b0'], speed: 0.85,
      parts: { shadows: { colors: '#3e2a4a', size: 1.55, stretch: [1.25, 1.05] }, crests: { size: 0.92 } },
      params: { height: 1.2, shade: 1.45, drift: 0.86, grains: 46, grainSize: 0.065, length: 0.95, curl: 0.78 },
    },
    starlitPowder: {
      about: 'Fine silver-blue powder lifts off dark night ridges in a sparkling plume under starlight.',
      colors: { primary: '#4f6ea8', secondary: '#0a1326', accent: '#bfd8ff', core: '#f6fbff' },
      speed: 0.85, density: 2, particleSize: 1.25,
      parts: {
        shadows: { size: 1.25 }, slopes: { size: 1 }, crests: { size: 0.85 },
        streamers: { size: 1, colors: { primary: '#e3efff', accent: '#b9d4ff' } },
        sand: { colors: { core: '#ffffff', accent: '#d4e6ff', primary: '#9cbbec' } },
      },
      params: { height: 0.95, shade: 1.25, drift: 1.05, grains: 72, grainSize: 0.048, length: 1.1, curl: 1.5 },
    },
    frostRime: {
      about: 'Windswept frost builds thick white rime along each ridge crest while pale icy plumes stream across the slopes.',
      colors: { primary: '#cfeaff', secondary: '#5f8fb8', accent: '#f0fbff', core: '#ffffff' },
      parts: {
        shadows: { colors: '#7ca8cd', size: 1.05, opacity: 0.65 },
        slopes: { colors: { primary: '#d8efff', secondary: '#7fa9cd' }, size: 1.55 },
        crests: { colors: { core: '#ffffff', accent: '#e3f4ff' }, size: 2.05 },
        streamers: { colors: { primary: '#eaf7ff', accent: '#ffffff' }, size: 1.65 },
        sand: { colors: { core: '#ffffff', accent: '#d6eeff', primary: '#b6d8f2' }, size: 1.45, density: 0.9 },
      },
      params: { height: 1.08, shade: 0.86, drift: 0.95, grains: 38, grainSize: 0.052, length: 1.3, curl: 1.3 },
    },
  },
  build(fx) { dunes(fx, false); },
  reduced(fx) { dunes(fx, true); },
});

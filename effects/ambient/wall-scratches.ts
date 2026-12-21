import { defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.wall-scratches',
  title: 'Faint glowing wall scratches',
  category: 'ambient',
  use: 'Centre on a wall or door to reveal a trail of faintly luminous claw marks.',
  find: {
    en: ['faint glowing wall scratch marks', 'claw gouges', 'luminous scratches', 'scraped plaster'],
    zh: ['墙上微光抓痕', '发光划痕', '爪印'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 2.6,
  extent: 1.55,
  extentMax: 2.35,
  kind: 'trace',
  objects: [],
  params: {
    cuts: { default: 3, min: 2, max: 5, about: 'Number of separate scratches.' },
    length: { default: 2.55, min: 1.6, max: 3.2, about: 'Length of the longest groove in units.' },
    spacing: { default: 0.39, min: 0.28, max: 0.53, about: 'Distance between neighbouring cuts.' },
    width: { default: 0.095, min: 0.06, max: 0.14, about: 'Width of the chipped edges.' },
    tilt: { default: 0.58, min: 0.12, max: 1.12, about: 'Slant from vertical in radians.' },
    split: { default: 0.14, min: 0.07, max: 0.44, about: 'Reach of the fine fractures along the surface grain.' },
    reveal: { default: 0.53, min: 0.22, max: 1.05, about: 'Seconds for light to trace each cut.' },
  },
  variants: {
    wood: {
      about: 'Long amber splinters follow the grain of a scratched wooden door.',
      colors: ['#ffae42', '#70351e', '#ff723a', '#fff3b9'],
      params: { split: 0.42, tilt: 0.93, width: 0.115, spacing: 0.47 },
    },
    frost: {
      about: 'Five close silver cuts glimmer slowly across a frozen surface.',
      colors: ['#80dfff', '#4949ad', '#b1ffe9', '#edfaff'],
      params: { cuts: 5, width: 0.065, spacing: 0.3, reveal: 1 },
    },
    talons: {
      about: 'A pair of deep red furrows lights up suddenly as a warning.',
      colors: ['#ec4039', '#86123a', '#ff9533', '#ffd5ae'],
      params: { cuts: 2, length: 3, tilt: 0.31, width: 0.14, reveal: 0.25 },
    },
    glaze: {
      about: 'Two long straight aqua scrapes cool slowly across a glazed tile.',
      colors: ['#7ff5e0', '#1c6a78', '#d6fffb', '#ffffff'],
      params: { cuts: 2, length: 3.15, spacing: 0.34, width: 0.14, tilt: 0.18, split: 0.07, reveal: 0.95 },
      parts: { splinters: { off: true } },
      speed: 0.72,
      glow: 1.35,
    },
  },
  build(fx) {
    const { cuts, length, spacing, width, tilt, split, reveal } = fx.p;
    const n = Math.round(cuts);
    const dx = Math.sin(tilt), dy = Math.cos(tilt);
    const weight = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    for (let i = 0; i < n; i++) {
      const offset = i - (n - 1) / 2;
      const at = i * 0.045;
      const dur = 2.6 - at;
      const run = length * (1 - 0.115 * Math.abs(offset)) * fx.rand.range(0.91, 1.04);
      const shift = fx.rand.range(-0.12, 0.12);
      const phase = fx.rand.angle();
      const w = width * weight * fx.rand.range(0.87, 1.13) * (flat ? 1.24 : 1);
      const wallZ = fx.rand.range(-0.02, 0.02) * weight;
      const depth = w * 1.1;
      // Follow the same chipped lip on both sides of the cut, recessed along wall depth so the gouges hold real relief.
      const point = (s: number, lip = 0, zOff = 0): [number, number, number] => {
        const along = (0.5 - s) * run + shift;
        const across = offset * spacing * (1.1 - 0.23 * s) + 0.11 * Math.sin(Math.PI * s)
          + w * (lip + 0.09 * Math.sin(44 * s + phase) + 0.045 * Math.sin(93 * s));
        return [dx * along + dy * across, dy * along - dx * across, wallZ + zOff];
      };
      const head = (u: number) => ease.out(Math.min(1, u * dur / reveal));
      const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.65)
        * (1.06 - 0.34 * s + 0.18 * Math.sin(55 * s + phase));
      const hold = keys([0, 0.8], [0.23, 1], [0.59, 0.79], [0.7, 0.92], [0.96, 0], [1, 0]);
      const fade = keys([0, 1], [0.71, 1], [0.96, 0], [1, 0]);
      const band = { at, dur, head, taper, segments: 23, alpha: fade };
      if (!flat) {
        for (const s of [0.32, 0.68]) {
          const start = at + reveal * (1 - Math.sqrt(1 - s));
          fx.shape(glow, {
            name: 'haze', at: start, dur: 2.6 - start, pos: point(s, 0, 0.015), facing: 'upright',
            size: Math.min(0.64, run * 0.28) * weight,
            color: 'secondary', color2: 'primary', glow: 1,
            alpha: keys([0, 0], [0.08, 0.37], [0.52, 0.17], [1, 0]),
          });
        }
      }
      fx.ribbon({
        ...band, name: 'groove', path: s => point(s, 0, -depth * Math.sin(Math.PI * s)), width: u => 1.65 * w * hold(u),
        color: ['accent', 'secondary', 'secondary', 'primary'], alpha: u => fade(u) * (flat ? 1 : 0.8), glow: 0,
      });
      fx.ribbon({
        ...band, name: 'edge', path: s => point(s, 0.36 * taper(s), 0.55 * w * Math.sin(Math.PI * s)), width: u => w * hold(u) * 0.77,
        color: ['secondary', 'primary', 'accent', 'primary'], glow: 0.55,
      });
      fx.ribbon({
        ...band, name: 'filament', path: s => point(s, 0.13 * taper(s), -0.35 * depth * Math.sin(Math.PI * s)),
        width: u => w * hold(u) * (0.43 + 0.25 * Math.exp(-9 * u)),
        color: ['primary', 'core', 'accent', 'core', 'secondary'], glow: 0.9,
      });
      for (let j = 0; j < 5; j++) {
        const s = 0.18 + 0.15 * j + fx.rand.range(-0.04, 0.04);
        const [x, y, z] = point(s, 0, -0.3 * depth * Math.sin(Math.PI * s));
        const reach = split * fx.rand.range(0.37, 1.04) * fx.rand.sign();
        const bend = fx.rand.range(-0.13, 0.2);
        const zTip = wallZ + fx.rand.range(0, 0.045) * weight;
        const start = at + reveal * (1 - Math.sqrt(1 - s));
        fx.ribbon({
          name: 'splinters', at: start, dur: 2.6 - start, segments: 3, alpha: fade,
          path: t => [x + bend * reach * t * t, y + reach * t, z + (zTip - z) * t], head: u => Math.min(1, 12 * u),
          taper: t => 1 - t, width: u => w * 0.57 * hold(u),
          color: ['accent', 'secondary'], glow: 0.15,
        });
      }
    }
    fx.sound('sweep', { volume: 0.23, pitch: 1.35 });
  },
});

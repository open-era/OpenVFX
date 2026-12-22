import { defineEffect, ease, keys } from '../../core/index.ts';
import { counterBand, counterDigit, counterStick } from '../../shapes/numbered-stick-bands.ts';

export default defineEffect({
  id: 'light.numbered-stick-bands',
  title: 'Glowing numbered bands around a stick',
  category: 'light',
  use: 'Play at the middle of an upright stick to light up its numbered charge levels from bottom to top.',
  find: {
    en: ['glowing numbered bands around stick', 'numbered rings on a staff', 'graduated rod charge levels', 'luminous count bands around a pole'],
    zh: ['棍子上的发光数字环', '法杖充能刻度', '环绕杆身的数字光带'],
  },
  events: ['pickup.powerup'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.36, extentMax: 2.88,
  kind: 'rings', objects: ['stick'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of separate illuminated bands.' },
    length: { default: 2.24, min: 1.85, max: 2.72, about: 'Half length of the stick, including its end caps.' },
    gauge: { default: 0.26, min: 0.16, max: 0.42, about: 'Width of the central shaft before the bevel.' },
    radius: { default: 1.02, min: 0.68, max: 1.42, about: 'Outer radius of each wrapped light band.' },
    thickness: { default: 0.42, min: 0.27, max: 0.54, about: 'Height of the ribbon face as a fraction of the pitch.' },
    bend: { default: 0.19, min: 0.10, max: 0.26, about: 'Depth of the bow from the sides to the front of each ring.' },
    cascade: { default: 0.54, min: 0.18, max: 0.88, about: 'Seconds between lighting the lowest and highest bands.' },
    numeral: { default: 0.68, min: 0.52, max: 0.78, about: 'Height of each numeral plate relative to the band spacing.' },
  },
  variants: {
    double: { about: 'Two broad amber bands for a two-stage power-up.', colors: ['#ffad23','#a03912','#fff193'], params: { count: 2, radius: 1.32, thickness: 0.53, numeral: 0.77 } },
    frostGauge: { about: 'Four close ice-blue rings count out a full charge.', colors: ['#4ad9ff','#293fc5','#a7ffef'], params: { count: 4, radius: 0.78, length: 2.65, cascade: 0.85 } },
    quickCount: { about: 'Short violet wraps light almost together on a slender wand.', colors: ['#d35aff','#6721ac','#ff91ce'], speed: 1.35, params: { cascade: 0.19, gauge: 0.17, length: 1.88, radius: 0.74, bend: 0.11 } },
  },
  build(fx) {
    const { count, length, gauge, radius, thickness, bend, cascade, numeral } = fx.p as Record<
      'count' | 'length' | 'gauge' | 'radius' | 'thickness' | 'bend' | 'cascade' | 'numeral', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const pitch = length * k * 1.44 / n;
    const calm = fx.reduced;
    const shaft = keys([0, 0], [0.09, 1], [0.79, 1], [0.97, 0], [1, 0]);
    const rings = Array.from({ length: n }, (_, i) => {
      const at = 0.12 + i * cascade / (n - 1);
      const dur = 2.14 - at - 0.08 * i;
      const phase = fx.rand.next() * 2 * Math.PI;
      const y = (i - (n - 1) * 0.5 + bend * 0.38) * pitch;
      const grow = (u: number) => (calm ? ease.out : ease.outBack)(Math.min(1, u*dur/0.31))
        * ease.smooth(Math.min(1, (1-u)*dur/0.4));
      const width = (u: number) => radius*k/0.78 * grow(u);
      const height = (u: number) => pitch * 0.75 * grow(u);
      const level = (u: number) => y * (1 - 0.06 * (1 - grow(u)));
      const p = {
        bend: bend/0.75, half: thickness/1.5,
        sweep: (u: number) => 0.85 * Math.sin(phase + (calm ? 0 : 5.8*u)),
        shine: (u: number) => 1 + (calm ? 0 : 0.38 * Math.exp(-75*(u-0.18)**2)),
      };
      return { at, dur, grow, width, height, level, p };
    });
    for (const { at, dur, grow, width, height, level, p } of rings) {
      fx.shape(counterBand, { name: 'bands', at, dur, facing: 'upright',
        pos: u => [0, level(u), -0.08 * grow(u)], size: [width, height],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.23, p: { ...p, back: 1 } });
    }
    fx.shape(counterStick, { name: 'stick', dur: 2.4, facing: 'upright', pos: [0, 0, 0],
      size: [u => gauge * k * shaft(u), u => length * k * shaft(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { gleam: u => calm ? 0.7 : -1.4 + 2.8 * Math.min(1, u*2.4) } });
    for (const [i, { at, dur, grow, width, height, level, p }] of rings.entries()) {
      fx.shape(counterBand, { name: 'bands', at, dur, facing: 'upright',
        pos: u => [0, level(u), 0.08 * grow(u)], size: [width, height],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32, p });
      fx.shape(counterDigit, { name: 'numbers', at, dur, facing: 'upright',
        size: u => pitch * numeral * 0.54 * grow(u),
        pos: u => [0, level(u) - bend * pitch * grow(u), 0.13 * grow(u)], p: { digit: i + 1 },
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0 });
      fx.sound('sparkle', { at: at + 0.14, pitch: 0.82 + 0.16*i, volume: 0.32 });
    }
    fx.sound('charge', { volume: 0.32, pitch: 1.1 });
  },
});

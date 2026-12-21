import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dialBeads, dialCase, dialHand, dialMist, dialScale } from '../../shapes/ambient-pressure-dial-fog.ts';

function phase(u: number, start: number, end: number): number {
  const t = clamp01((u - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.pressure-dial-fog',
  title: 'Pressure dial fogs and clears',
  category: 'ambient',
  use: 'Centre on a pressure gauge during a steam surge to cloud its glass and reveal the new reading as it dries.',
  find: {
    en: ['pressure dial fogs and clears', 'pressure gauge condensation', 'steamed up manometer', 'mist clearing from gauge glass', 'boiler needle behind water beads'],
    zh: ['压力表起雾又消散', '压力表玻璃凝露', '仪表盘除雾', '锅炉压力表水珠'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 3.2, extent: 2.05, extentMax: 2.75,
  kind: 'fog', objects: ['housing', 'scaleMarks', 'pointer'], elemental: true,
  params: {
    radius: { default: 2, min: 1.25, max: 2.7, about: 'Half size of the gauge including its pressure inlet.' },
    rim: { default: 0.14, min: 0.095, max: 0.21, about: 'Width of the metal bezel as a fraction of the half size.' },
    divisions: { default: 8, min: 5, max: 12, about: 'Major divisions between the end stops.' },
    reading: { default: 0.94, min: -0.65, max: 2.19, about: 'Final needle angle clockwise from vertical in radians.' },
    handWidth: { default: 0.075, min: 0.041, max: 0.12, about: 'Pointer base half width relative to the glass radius.' },
    density: { default: 0.91, min: 0.57, max: 1, about: 'Opacity of the steam or coverage of flat fog banks.' },
    grain: { default: 3.2, min: 1.5, max: 6, about: 'Scale of the mottling in the condensation front.' },
    clearing: { default: 0.46, min: 0.36, max: 0.56, about: 'Fraction of the play before the glass starts to dry.' },
    beads: { default: 3.35, min: 2.6, max: 6, about: 'Number of droplet cells per glass radius.' },
    beadSize: { default: 0.2, min: 0.1, max: 0.21, about: 'Maximum fraction of a cell occupied by a droplet radius.' },
  },
  variants: {
    redline: { about: 'A fast boiler surge pushes the pointer into the warning sector.',
      colors: ['#ff9f37', '#59283b', '#ff4236', '#fff3cd'], speed: 1.24, params: { reading: 2.12, handWidth: 0.11, clearing: 0.36, divisions: 6 } },
    coldSoak: { about: 'A chilled instrument stays misted longer under a film of fine dew.',
      colors: ['#83d9ee', '#324875', '#cbbaff', '#efffff'], speed: 0.81, params: { density: 1, grain: 5.4, beads: 6, clearing: 0.56, rim: 0.1 } },
    pocket: { about: 'A small thick-rimmed test gauge carries a few large beads at low pressure.',
      scale: 0.73, params: { rim: 0.2, divisions: 5, beads: 2.7, grain: 1.7, reading: -0.54, beadSize: 0.21 } },
  },
  build(fx) {
    const { radius, rim, divisions, reading, handWidth, density, grain, clearing, beads, beadSize } = fx.p as Record<
      'radius' | 'rim' | 'divisions' | 'reading' | 'handWidth' | 'density' | 'grain' | 'clearing' | 'beads' | 'beadSize', number>;
    const seed = fx.rand.next();
    const start = -1.66 + 0.43 * seed;
    const glass = 0.825 - rim;
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * ease.outCubic(clamp01(u / 0.105)) * (1 - phase(u, 0.815, 0.984));
    const wet = (u: number) => phase(u, 0.105, 0.39);
    const dry = (u: number) => phase(u, clearing, 0.785);
    const angle = (u: number) => {
      const t = phase(u, 0.17, 0.55);
      return reading + (start - reading) * (1 - t) * (fx.reduced ? 0.12 : 1);
    };
    const base = { dur: fx.duration, size, glow: 0 };
    fx.shape(dialCase, { ...base, name: 'housing', color: 'secondary', color2: 'accent', color3: 'primary', p: { rim } });
    fx.shape(dialScale, { ...base, name: 'scaleMarks', color: 'core', color2: 'accent', color3: 'primary',
      p: { radius: glass, count: Math.round(divisions), limit: 1.2 } });
    fx.shape(dialHand, { ...base, name: 'pointer', color: 'accent', color2: 'core', color3: 'secondary',
      p: { angle, radius: glass, width: handWidth } });
    fx.shape(dialMist, { ...base, name: 'fog', color: 'primary', color2: 'core', color3: 'accent',
      p: { radius: glass, wet, dry, phase: seed, density, grain } });
    fx.shape(dialBeads, { ...base, name: 'droplets', color: 'secondary', color2: 'primary', color3: 'core',
      p: { radius: glass, wet, dry, phase: seed, count: beads, size: beadSize } });
    fx.sound('whoosh', { at: 0.13 * fx.duration, pitch: 0.76, volume: 0.33 });
    fx.sound('sweep', { at: (clearing + 0.07) * fx.duration, pitch: 1.18, volume: 0.19 });
  },
});

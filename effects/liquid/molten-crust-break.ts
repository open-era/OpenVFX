import { defineEffect, keys } from '../../core/index.ts';
import { metalWake, moltenBath, oxideRafts } from '../../shapes/molten-crust-break.ts';

export default defineEffect({
  id: 'liquid.molten-crust-break',
  title: 'Crust breaking over liquid metal',
  category: 'liquid',
  use: 'Play at the centre of a molten pool when its brittle oxide skin splits and rafts of slag part.',
  find: {
    en: ['crust breaking over liquid metal', 'molten metal skin splitting', 'slag cracking apart', 'oxide plates drifting on a melt', 'foundry pool fracture'],
    zh: ['液态金属表面硬壳破裂', '钢水表面裂开', '熔融金属氧化皮碎裂', '熔渣分开'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, extent: 1.9, extentMax: 2.5,
  kind: 'debris', objects: [], elemental: true,
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.45, about: 'Half-width of the pool before its rim rolls under.' },
    depth: { default: 0.72, min: 0.5, max: 1, about: 'Depth of the pool in the ground plane relative to its width.' },
    cells: { default: 2.8, min: 1.7, max: 4.3, about: 'Typical number of oxide plates across one radius.' },
    gap: { default: 0.31, min: 0.13, max: 0.48, about: 'Distance each bank slides in pool radii.' },
    rupture: { default: 0.34, min: 0.21, max: 0.51, about: 'Fraction of the play needed to tear the skin fully open.' },
    flow: { default: 1, min: 0.35, max: 1.7, about: 'Speed of the rolling reflections in the melt.' },
    shine: { default: 0.72, min: 0.28, max: 1, about: 'Strength of the mirrored bands in the metal.' },
    gauge: { default: 0.043, min: 0.024, max: 0.075, about: 'Thickness of the travelling wave crests.' },
  },
  variants: {
    furnace: { about: 'Thick black scale opens wide over a bright iron melt.', colors: ['#ff882c', '#48232d', '#ffe161', '#fffad5'], params: { gap: 0.46, cells: 2, flow: 1.4 } },
    quicksilver: { about: 'Small bright flakes race apart on a shallow silver puddle.', colors: ['#9ac6e5', '#243756', '#c4efff', '#ffffff'], speed: 1.35, params: { depth: 0.53, cells: 4, shine: 1, rupture: 0.23 } },
    hairline: { about: 'A slow narrow fracture reveals a thin line of metal between broad plates.', speed: 0.82, params: { cells: 1.8, gap: 0.14, rupture: 0.49, flow: 0.5, depth: 0.92 } },
    mercurySeal: { about: 'Bright mercury shines in the narrow gap between two dark plates as they slide shut and seal it.', reverse: true, colors: ['#92b0cc', '#111a24', '#d8ecfa', '#ffffff'], speed: 0.9, glow: 1.05, params: { gap: 0.14, cells: 1.8, rupture: 0.5, flow: 0.6, shine: 1, gauge: 0.055, depth: 0.8 } },
  },
  build(fx) {
    const { radius, depth, cells, gap, rupture, flow, shine, gauge } = fx.p as Record<
      'radius' | 'depth' | 'cells' | 'gap' | 'rupture' | 'flow' | 'shine' | 'gauge', number>;
    const phase = fx.rand.range(0.1, 6.2);
    const tilt = fx.rand.range(-0.5, 0.5);
    const reach = radius * Math.sqrt(fx.intensity);
    const scale = keys([0, 0.34], [0.07, 0.92], [0.13, 1], [0.65, 1], [0.77, 0.91], [0.89, 0.44], [0.97, 0]);
    const width = (u: number) => reach * scale(u);
    const base = { space: 'ground' as const, dur: 1.65, size: [width, (u: number) => width(u) * depth] as const };
    const split = keys([0, 0], [0.09, 0.02], [rupture * 0.65, 0.67], [rupture, 1], [0.72, 0.89], [1, 0.8]);
    const drift = keys([0, 0], [0.12, 0], [rupture, 0.94], [rupture + 0.12, 1], [0.83, 0.88], [1, 0.84]);
    const calm = fx.reduced === true;
    fx.shape(moltenBath, {
      ...base, name: 'melt', color: 'primary', color2: 'accent', color3: 'core', glow: 0.12,
      p: { phase, flow: u => u * flow * (calm ? 1.6 : 8), shine },
    });
    fx.shape(metalWake, {
      ...base, name: 'ripples', color: 'accent', color2: 'core', glow: 0.24,
      p: { phase, gauge, travel: keys([0, -0.22], [0.12, -0.13], [rupture, 0.4], [0.8, 1.28]) },
    });
    fx.shape(oxideRafts, {
      ...base, name: 'crust', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { phase, cells, tilt, split, front: keys([0, -0.12], [0.08, 0.05], [rupture, 1.21]),
        gap: u => gap * drift(u) * (calm ? 0.73 : 1) },
    });
    fx.sound('hit', { at: 0.18, pitch: 1.42, volume: 0.48 });
    fx.sound('hit', { at: 1.65 * rupture, pitch: 0.72, volume: 0.28 });
    fx.feel({ at: 0.18, shake: 0.065 });
  },
});

import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lakeWisp, mistSurface } from '../../shapes/ambient-water-mist.ts';

type Params = 'span' | 'rise' | 'drift' | 'curl' | 'depth' | 'thickness' | 'town';

function draw(fx: Fx<Params>, calm: boolean) {
  const { span, rise, drift, curl, depth, thickness, town } = fx.p;
  const motion = calm ? 0 : 1;
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.45, 0.5], [0.8, 0]) };
  const weight = Math.pow(fx.intensity, 0.24);
  const base = town > 0.5 ? 0.1 * depth : 0;
  fx.shape(mistSurface, {
    name: 'surface', size: [span, depth], pos: [0, -depth * 0.32],
    color: 'secondary', color2: 'primary', color3: 'core', p: { town, motion }, close,
  });

  // A shallow seam stays on the water while banks peel away on alternating sides.
  fx.shape(lakeWisp, {
    name: 'haze', size: [span * 1.15, 0.9 * weight], pos: [0, base + 0.19],
    color: 'primary', color2: 'core', color3: 'accent',
    p: { phase: fx.rand.next(), drift, thickness, curl, motion }, close,
  });

  const offset = fx.rand.next();
  for (let i = 0; i < 6; i++) {
    const phase = (offset + i / 6) % 1;
    const x = ((i % 3) - 1) * 0.35 + (fx.rand.next() - 0.5) * 0.16;
    const height = rise * (0.72 + 0.28 * fx.rand.next());
    const age = (u: number) => (motion * u + phase) % 1;
    const swell = (u: number) => Math.sin(Math.PI * age(u));
    const high = i % 2 === 0;
    fx.shape(lakeWisp, {
      name: high ? 'wisps' : 'bank',
      pos: u => [span * (x + 0.13 * drift * (age(u) - 0.5)), base + 0.12 + age(u) * height],
      size: [
        u => span * (high ? 0.58 : 0.69) * Math.sqrt(swell(u)),
        u => (high ? 0.78 : 1.05) * weight * swell(u),
      ],
      alpha: flat ? 1 : u => Math.sqrt(swell(u)),
      color: high ? 'primary' : 'accent', color2: 'core', color3: high ? 'accent' : 'primary',
      p: { phase: fx.rand.next(), curl, drift, thickness, motion }, close,
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.11 });
}

export default defineEffect({
  id: 'ambient.water-mist',
  title: 'Mist lifting off water',
  category: 'ambient',
  kind: 'fog',
  objects: ['surface'],
  use: 'Place at the waterline of a quiet lake or river for low banks of mist that lift and disperse.',
  find: {
    en: ['low mist lifting off water', 'lake mist', 'morning fog on a river', 'mist rising from a pond'],
    zh: ['水面薄雾升起', '湖面晨雾', '江上雾气', '河面低雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 1,
  extent: 4.1,
  center: [0, 0.35],
  extentMax: 5.7,
  params: {
    span: { default: 3.45, min: 2.3, max: 4.8, about: 'Half the width of the misty scene in units.' },
    rise: { default: 1.8, min: 0.8, max: 2.8, about: 'Height the highest wisp reaches before it disperses.' },
    drift: { default: 1, min: -1.4, max: 1.4, about: 'Sideways drift, with negative values blowing left.' },
    curl: { default: 1, min: 0.2, max: 1.6, about: 'How deeply the banks undulate.' },
    depth: { default: 1.15, min: 0.65, max: 1.65, about: 'Apparent depth of the surface below the mist.' },
    thickness: { default: 0.9, min: 0.48, max: 1.22, about: 'Thickness of each ribbon of mist.' },
    town: { default: 0, min: 0, max: 1, about: 'Use 0 for open water or 1 for the rooftops of a town.' },
  },
  variants: {
    rooftops: {
      about: 'Low dawn fog lifts off the roofs of a sleeping town.',
      colors: ['#849eb7', '#28344a', '#c0cbdc', '#ffdfaf'],
      params: { town: 1, rise: 2.1, depth: 1.48, drift: -0.8 },
    },
    marsh: {
      about: 'Dense green haze stays close to the surface of a swamp.',
      colors: ['#6dbe97', '#1e5161', '#96c384', '#ecffd4'],
      params: { thickness: 1.16, rise: 0.97, curl: 0.55 }, speed: 0.68,
    },
    alpine: {
      about: 'Fine curls of silvery vapour climb high above an icy lake.',
      colors: ['#76bce2', '#20447c', '#a0cdf1', '#edfaff'],
      params: { thickness: 0.6, rise: 2.68, span: 2.74, curl: 1.32 },
    },
    bathroomVapour: {
      about: 'Warm white bathroom vapour lifts gently upward without a water surface.',
      colors: ['#e2ebf0', '#9fb3c2', '#f2ece4', '#ffffff'],
      params: { span: 2.4, rise: 2.6, drift: 0.2, curl: 1.15, thickness: 0.82 },
      parts: { surface: { off: true } },
      speed: 0.85,
    },
    moonlitMist: {
      about: 'Cold night mist rises and slides sideways across a pond, veiling a moonlit reflection.',
      colors: ['#6a8fd8', '#0d1a30', '#b4c4dd', '#f8fbff'],
      params: { span: 4.3, rise: 2, drift: 1.4, curl: 0.85, depth: 1.4, thickness: 1.2 },
      speed: 0.58,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

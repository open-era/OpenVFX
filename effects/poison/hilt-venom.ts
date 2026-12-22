import { defineEffect, keys } from '../../core/index.ts';
import { wrappedHilt, hiltSap } from '../../shapes/hilt-venom.ts';

export default defineEffect({
  id: 'poison.hilt-venom',
  title: 'Black venom on a sword hilt',
  category: 'poison',
  use: 'Center on the grip with the blade facing right as an enchantment spreads from the pommel to the guard.',
  find: {
    en: ['black venom branching across hilt', 'poison seeping over sword grip', 'wet black tendrils', 'weapon poison enchantment', 'forking oily veins'],
    zh: ['黑色毒液沿剑柄分叉蔓延', '武器淬毒', '毒液侵蚀握柄', '黑色毒脉'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.8,
  extent: 2.1, extentMax: 2.75,
  kind: 'creep', objects: ['hilt'], elemental: true,
  params: {
    length: { default: 2, min: 1.45, max: 2.65, about: 'Half length of the hilt and venom in world units.' },
    girth: { default: 0.187, min: 0.145, max: 0.23, about: 'Thickness of the wrapped handle relative to its length.' },
    guard: { default: 0.54, min: 0.39, max: 0.72, about: 'Reach of the two swept guard tips.' },
    forks: { default: 6, min: 3, max: 8, about: 'Number of smaller veins fed by the main channel.' },
    thickness: { default: 0.051, min: 0.032, max: 0.071, about: 'Width of the liquid channel down the grip.' },
    spread: { default: 1.03, min: 0.66, max: 1.32, about: 'Distance each fork creeps across the binding in grip radii.' },
    bead: { default: 1.12, min: 0.75, max: 1.52, about: 'Swelling of the glossy drops at the growing tips.' },
    crawl: { default: 0.56, min: 0.32, max: 0.69, about: 'Fraction of the animation spent creeping to the guard.' },
  },
  variants: {
    nightshade: { about: 'A dense branching stain with violet highlights for a cursed weapon.', colors: ['#130c23', '#9b60af', '#ddadff', '#fff5fc'], params: { forks: 8, spread: 1.24, thickness: 0.038 } },
    caustic: { about: 'Large acid green beads race over a short dagger grip.', colors: ['#193829', '#66c543', '#cdeb50', '#fcffd2'], params: { length: 1.52, bead: 1.49, crawl: 0.34, forks: 4 } },
    tar: { about: 'Thick slow rivulets pool along a heavy two-handed grip.', params: { length: 2.52, thickness: 0.069, girth: 0.228, crawl: 0.68, forks: 5, guard: 0.65 } },
  },
  build(fx) {
    const { length, girth, guard, forks, thickness, spread, bead, crawl } = fx.p as Record<
      'length' | 'girth' | 'guard' | 'forks' | 'thickness' | 'spread' | 'bead' | 'crawl', number>;
    const phase = fx.rand.range(0, 6.28);
    const body = keys([0, 0.78], [0.075, 1], [0.76, 1], [0.83, 0.87], [0.92, 0.29], [0.97, 0]);
    const size = (u: number) => length * body(u) * Math.sqrt(fx.intensity);
    const front = keys([0, 0], [0.06, 0.028], [0.06 + crawl * 0.24, 0.36], [0.06 + crawl * 0.56, 0.58],
      [0.06 + crawl, 1.12], [0.79, 1.12], [0.93, 0.1], [0.98, 0]);
    const wet = keys([0, 0.08], [0.11, 1], [0.72, 1], [0.9, 0.65], [0.97, 0]);
    const common = {
      front, phase, thickness: (u: number) => thickness * wet(u), spread: girth * spread,
      forks: Math.round(forks), bead, flow: (u: number) => u * (fx.reduced ? 1.7 : 10),
    };
    // Tightly stacked upright slices give the wrapped grip, pommel and guard solid thickness in 3D.
    for (const hz of [-0.072, -0.036, 0, 0.036, 0.072] as const) {
      fx.shape(wrappedHilt, { name: 'hilt', facing: 'upright', pos: u => [0, 0, hz * size(u)], size,
        color: 'secondary', color2: 'primary', color3: 'accent', p: { girth, guard }, glow: 0 });
    }
    // Venom veins and glossy beads cling proud to both faces of the grip.
    for (const vz of [-0.088, 0.088] as const) {
      fx.shape(hiltSap, { name: 'veins', facing: 'upright', pos: u => [0, 0, vz * size(u)], size,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...common, tint: fx.recoloured('veins') ? 1 : 0.036 }, glow: 0 });
    }
    // A winding 3D venom tendril spiralling around the outside of the wrapped grip from pommel to advancing tip.
    const gripSpan = (u: number) => Math.min(0.59, -0.76 + 1.35 * front(u));
    fx.ribbon({
      name: 'veins',
      path: (s, u) => {
        const sc = size(u);
        const lead = gripSpan(u);
        const x = -0.76 + (lead + 0.76) * s;
        const ang = phase + s * Math.round(forks) * 0.95;
        const r = girth * (0.94 + 0.08 * Math.cos(5 * x + 1.4));
        return [x * sc, Math.sin(ang) * r * sc, Math.cos(ang) * r * sc];
      },
      width: (u) => thickness * 1.35 * wet(u) * size(u) * (front(u) > 0.03 ? 1 : 0),
      taper: (s) => 0.7 + 0.3 * Math.sin(Math.PI * s) ** 0.4,
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => (front(u) > 0.03 && size(u) > 0.05 ? 1 : 0),
      glow: 0,
      segments: 24,
    });
    for (const bz of [-0.105, 0.105] as const) {
      fx.shape(hiltSap, { name: 'beads', facing: 'upright', pos: u => [0, 0, bz * size(u)], size,
        color: 'primary', color2: 'accent', color3: 'core',
        p: { ...common, tint: fx.recoloured('beads') ? 1 : 0.058, pearls: 1 }, glow: 0 });
    }
    fx.sound('charge', { at: 0.05, volume: 0.32, pitch: 0.64 });
    fx.sound('hit', { at: (crawl + 0.04) * fx.duration, volume: 0.14, pitch: 0.7 });
  },
});

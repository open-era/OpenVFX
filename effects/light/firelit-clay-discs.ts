import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { clayWick, firelitTablet } from '../../shapes/firelit-clay-discs.ts';

function build(fx: Fx, calm: boolean) {
  const { count, radius, depth, stamp, height, width, flicker, spill } = fx.p as Record<'count' | 'radius' | 'depth' | 'stamp' | 'height' | 'width' | 'flicker' | 'spill', number>;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0, TAU);
  const flutter = calm ? 0.06 : flicker;
  const heat = (u: number) => 1 + flutter * (0.36 * Math.sin(3 * TAU * u + seed)
    + 0.18 * Math.sin(7 * TAU * u - seed) + 0.09 * Math.cos(11 * TAU * u + seed));
  const lean = (u: number) => flutter * (0.39 * Math.sin(2 * TAU * u - seed) + 0.15 * Math.cos(5 * TAU * u + seed));
  const shut = keys([0, 1], [0.28, 0.68], [0.64, 0], [1, 0]);
  const close = { size: keys([0, 1], [0.28, 1], [0.76, 0], [1, 0]) };
  const n = Math.round(count);
  const w = radius * k;
  const h = height * k;
  if (fx.look.solid > 0) {
    fx.shape(disc, {
      name: 'firelight', pos: [0, 0, 0], facing: 'floor', size: [0.72 * spill * k, 0.17 * spill * k],
      color: 'primary', color2: 'secondary', close: { size: shut },
      p: { hole: -0.1, radius: u => 0.72 + 0.35 * (heat(u) - 1) },
    });
  } else {
    fx.shape(glow, {
      name: 'firelight', pos: [0, 0.33 * h, 0], facing: 'floor', size: [1.38 * spill * k, 1.12 * spill * k],
      color: 'primary', alpha: u => 0.32 * heat(u), glow: 0.85, close: { size: shut },
    });
  }
  fx.light({
    name: 'firelight', pos: [0, 0.26 * h], radius: 1.6 * spill * k, color: 'primary',
    intensity: u => 0.69 * heat(u), close: { alpha: shut },
  });
  // Place each tablet outward from the same source, then rock its grazing
  // light across the stamped face as the flame bends to either side.
  for (let i = 0; i < n; i++) {
    const lane = i - (n - 1) / 2;
    const side = 2 * lane / (n - 1);
    const x = lane * 1.94 * w;
    const y = (0.75 * side * side - 1.25) * w;
    const z = (0.55 - 0.92 * side * side) * w;
    const turn = fx.rand.range(-1.1, 1.1);
    fx.shape(firelitTablet, {
      name: 'discs', pos: [x, y, z], facing: 'floor', size: [w, 0.74 * w], close: { ...close, p: { beam: shut } },
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        depth, stamp: Math.round(stamp), turn,
        side: u => -1.55 * side + lean(u) * 0.79,
        beam: u => spill * (heat(u) * (1.24 - 0.32 * side * side) + 0.38 * lean(u) * side),
      },
    });
  }
  fx.shape(clayWick, {
    name: 'flame', pos: [0, 0.91 * h, 0], facing: 'upright', size: [width * k, h],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.28,
    p: { heat, lean, curl: u => 0.2 * flutter * Math.sin(4 * TAU * u + seed), open: 1 },
    close: { p: { open: shut }, size: keys([0, 1], [0.64, 1], [0.73, 0], [1, 0]) },
  });
  fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.62 });
}

export default defineEffect({
  id: 'light.firelit-clay-discs',
  title: 'Firelit clay discs',
  category: 'light',
  use: 'Place at the foot of a small altar flame to rake flickering light across stamped clay discs.',
  find: {
    en: ['flickering flame lights clay discs', 'firelit terracotta disks', 'candlelight on stamped pottery', 'clay tokens around a flame'],
    zh: ['火苗摇曳照亮陶片', '火光下的陶制圆盘', '烛光映照陶片', '陶土圆牌'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, attack: 0, release: 0.55,
  elemental: true, needs: ['light'], kind: 'flame', objects: ['discs'],
  extent: 1.48, extentMax: 2.55, center: [0, 0.28],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of clay discs in the arc.' },
    radius: { default: 0.46, min: 0.34, max: 0.52, about: 'Radius of each tablet and the spacing along the arc.' },
    depth: { default: 0.28, min: 0.12, max: 0.42, about: 'Thickness of the fired clay edge.' },
    stamp: { default: 6, min: 3, max: 9, about: 'Number of petals in the pressed sun mark.' },
    height: { default: 0.78, min: 0.5, max: 0.98, about: 'Height of the flickering flame above the tablets.' },
    width: { default: 0.56, min: 0.33, max: 0.72, about: 'Breadth of the flame at its belly.' },
    flicker: { default: 0.72, min: 0.23, max: 1, about: 'How far the tip sways and the light surges.' },
    spill: { default: 1, min: 0.62, max: 1.34, about: 'Reach of the firelight and strength of reflections on clay.' },
  },
  variants: {
    votive: {
      about: 'A slender amber wick lights two small offerings at a shrine.',
      colors: ['#ffa342', '#993c27', '#ffda71', '#fff4cd'],
      params: { count: 2, width: 0.34, height: 0.59, flicker: 0.29, stamp: 4 },
    },
    kiln: {
      about: 'A broad, turbulent kiln flame bathes five thick terracotta rounds in red light.',
      colors: ['#ff7830', '#a03821', '#ffc35b', '#fff3ad'],
      params: { count: 5, depth: 0.41, width: 0.7, height: 0.93, flicker: 1, spill: 1.28 },
    },
    spiritFire: {
      about: 'A tall blue spirit flame glances off violet clay seals with three-lobed stamps.',
      colors: ['#50cfff', '#7137a5', '#69ffe4', '#e7ffff'],
      params: { height: 0.97, radius: 0.35, stamp: 3, count: 4, width: 0.39 },
    },
    pearlShades: {
      about: 'Five lustrous pearl discs sit close in a curved row, graded from pale rose light to cool grey shade under a soft low glow.',
      colors: ['#fff2e6', '#5e6483', '#ffd3ea', '#ffffff'],
      params: { count: 5, radius: 0.4, depth: 0.38, stamp: 6, height: 0.55, width: 0.48, flicker: 0.23, spill: 1.16 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});

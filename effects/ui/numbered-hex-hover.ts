import { defineEffect, keys, TAU } from '../../core/index.ts';
import { hexSelector } from '../../shapes/numbered-hex-hover.ts';

const h = Math.sqrt(3) / 2;
const centers = [[-h, 1.5], [h, 1.5], [-2 * h, 0], [0, 0], [2 * h, 0], [-h, -1.5], [h, -1.5]] as const;
const route = [4, 2, 5, 7, 4, 6, 3, 1] as const;

function pointedKey(x: number, y: number, gap: number): number {
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy] = centers[i]!;
    const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
    if (Math.max(dx, dx * 0.5 + h * dy) <= h - gap) return i + 1;
  }
  return 0;
}

export default defineEffect({
  id: 'ui.numbered-hex-hover', title: 'Numbered hex grid hover highlight', category: 'ui',
  use: 'Place at the centre of a seven-cell selector and aim at a hex or set the live cell input to its number (0 clears the highlight).',
  find: {
    en: ['numbered hex grid hover highlight', 'hover over hexagonal tiles', 'honeycomb keypad focus', 'hex tile selection cursor', 'highlight numbered hexagon'],
    zh: ['编号六边形网格悬停高亮', '蜂窝数字键盘', '六角格选中提示', '鼠标悬停亮框'],
  },
  events: ['ui.target'], timing: 'reactive', duration: 4, release: 0.42, attack: 0.09,
  extent: 2.7, extentMax: 3.78, kind: 'hud', objects: ['tiles', 'numbers'],
  params: {
    radius: { default: 1, min: 0.7, max: 1.4, about: 'Circumradius of a hex before cutting the seams.' },
    gap: { default: 0.09, min: 0.05, max: 0.18, about: 'Inset on each side of the seam, in hex radii.' },
    weight: { default: 0.063, min: 0.035, max: 0.115, about: 'Thickness of the bevel around each key.' },
    glyph: { default: 1, min: 0.79, max: 1.18, about: 'Size of the numbers relative to their faces.' },
    reach: { default: 0.42, min: 0.21, max: 0.85, about: 'Fraction of the selected perimeter covered by corner marks.' },
    beats: { default: 4, min: 2, max: 7, about: 'Number of highlight pulses in one four-second cycle.' },
  },
  variants: {
    arcade: { about: 'Large amber keys with wide bevels and quick pink corner lights.', colors: ['#ffbf39', '#772c56', '#ff7090'], params: { radius: 1.18, weight: 0.11, beats: 7, reach: 0.67 } },
    compact: { about: 'A small close-packed selector with fine edges and bold digits.', params: { radius: 0.72, gap: 0.05, glyph: 1.17, weight: 0.04 } },
    frost: { about: 'Slow pale blue highlights move across widely separated ice-blue keys.', colors: ['#65deff', '#3143a4', '#cafffc'], params: { gap: 0.17, beats: 2, reach: 0.8, glyph: 0.89 } },
  },
  build(fx) {
    const { radius, gap, weight, glyph, reach, beats } = fx.p as Record<'radius' | 'gap' | 'weight' | 'glyph' | 'reach' | 'beats', number>;
    const phase = fx.rand.range(0, 1);
    const active = (u: number) => {
      const target = fx.target;
      const demo = fx.reduced ? 4 : route[Math.floor(u * route.length) % route.length]!;
      const key = target ? pointedKey(target[0] / radius, target[1] / radius, gap) : demo;
      return Math.round(fx.input('cell', key));
    };
    const cycle = (u: number) => TAU * (phase + (fx.reduced ? 0 : u * Math.round(beats)));
    const pulse = (u: number) => 0.5 - 0.5 * Math.cos(cycle(u));
    const shine = (u: number) => 0.92 * Math.sin(cycle(u));
    const close = { size: keys([0, 1], [0.12, 0.96], [0.47, 0.18], [0.58, 0]) };
    const common = { size: radius * 2.7, close };
    const p = { active, gap, weight, glyph, reach, pulse, shine };
    fx.shape(hexSelector, { ...common, name: 'tiles', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(hexSelector, { ...common, name: 'focus', color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(hexSelector, { ...common, name: 'numbers', color: 'core', color2: 'secondary', p: { ...p, layer: 2 } });
    fx.shape(hexSelector, { ...common, name: 'corners', color: 'accent', color2: 'core', glow: fx.look.edge * 0.55, p: { ...p, layer: 3 } });
    fx.sound('pop', { volume: 0.23 });
  },
});

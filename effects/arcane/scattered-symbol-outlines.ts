import { defineEffect, ease, keys } from '../../core/index.ts';
import { scatterSeal } from '../../shapes/scatter-seal.ts';

export default defineEffect({
  id: 'arcane.scattered-symbol-outlines',
  title: 'Scattered symbols fading to outlines',
  category: 'arcane',
  use: 'Play at the centre of a spent spell to scatter coloured signs across the floor and drain the paint from each one.',
  find: {
    en: ['scattered symbols fading to outlines', 'solid glyphs turning hollow', 'scattered rune contours', 'vanishing sigil fills', 'fading floor symbols'],
    zh: ['散落的符号渐变为轮廓', '符文逐渐镂空', '消散的魔法印记', '地面符号描边'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.2, elemental: true,
  extent: 2.45, extentMax: 3.2, kind: 'glyph', objects: [],
  params: {
    count: { default: 6, min: 4, max: 7, about: 'Number of signs scattered over the ground.' },
    radius: { default: 1.82, min: 1.48, max: 2.38, about: 'Reach of the outermost signs from the spell centre.' },
    size: { default: 0.62, min: 0.46, max: 0.77, about: 'Half size of the signs before perspective.' },
    stroke: { default: 0.14, min: 0.095, max: 0.21, about: 'Width of the surviving edge relative to sign size.' },
    hold: { default: 0.53, min: 0.3, max: 0.81, about: 'Seconds before the first solid face begins to fade.' },
    sweep: { default: 0.53, min: 0.28, max: 0.72, about: 'Seconds for the erasing edge to cross one sign.' },
    twist: { default: 0.6, min: 0.12, max: 1.32, about: 'Maximum turn in radians as the signs spread out.' },
    flecks: { default: 5, min: 2, max: 10, about: 'Flecks of colour per sign in the rising cloud.' },
  },
  variants: {
    moonInk: {
      about: 'A few large blue signs slowly lose their ink and leave fine silver edges.',
      params: { count: 5, size: 0.76, stroke: 0.11, hold: 0.76, twist: 0.18 },
      colors: ['#679eff', '#6742bc', '#b7fcff'], speed: 0.82,
    },
    cinders: {
      about: 'Small red and gold seals scatter far and shed a shower of flecks.',
      params: { count: 7, size: 0.54, radius: 2.3, flecks: 10, hold: 0.36, sweep: 0.32 },
      colors: ['#ff6436', '#d63862', '#ffcf53'], speed: 1.18,
    },
    stencil: {
      about: 'A compact stamp of thick outlines with a quick wipe and no loose paint.',
      params: { radius: 1.5, size: 0.56, stroke: 0.21, twist: 0.13, sweep: 0.29 }, parts: { flecks: { off: true } },
    },
  },
  build(fx) {
    const { count, radius, size, stroke, hold, sweep, twist, flecks } = fx.p as Record<
      'count' | 'radius' | 'size' | 'stroke' | 'hold' | 'sweep' | 'twist' | 'flecks', number>;
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.12 : 1;
    // Vary the radius and angles of the surrounding signs without losing separation.
    const spacing = Math.min(1, radius / 1.78);
    for (let i = 0; i < n; i++) {
      const a = phase + (i - 1) * Math.PI * 2 / (n - 1) + fx.rand.range(-0.16, 0.16);
      const ring = i === 0 ? 0.09 : i % 2 ? 0.8 : 1;
      const r = radius * k * ring * fx.rand.range(0.935, 1.02);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      const at = 0.09 * i / n + fx.rand.range(0, 0.04);
      const dur = 2.13 - at - fx.rand.range(0, 0.16);
      const start = hold + 0.22 * i / n + fx.rand.range(0, 0.085);
      const clear = keys([0, 0], [(start-at)/dur, 0], [(start+sweep-at)/dur, 1]);
      const weight = i === 0 ? 1.22 : 1;
      const half = 1.29 * k * size * spacing * fx.rand.range(0.94, 1.08) * weight;
      const turn = twist * motion * fx.rand.range(-1, 1);
      const angle = fx.rand.range(-0.46, 0.46);
      const scatter = (u: number) => motion * (1 - ease.outCubic(Math.min(1,u/0.24)));
      const place = {
        at, dur, space: 'ground' as const,
        pos: (u: number) => [x * (1 - 0.59 * scatter(u)), y * (1 - 0.59 * scatter(u))] as const,
        rot: (u: number) => angle + turn * scatter(u),
        size: (u: number) => half * ease.outCubic(Math.min(1,u/0.14)) * (1 - ease.smooth(Math.max(0,(u-0.77)/0.23))),
      };
      const p = { sign: i % 6, line: stroke, clear };
      const tone = (['primary', 'accent', 'secondary'] as const)[i % 3]!;
      const shade = (['secondary', 'primary', 'accent'] as const)[i % 3]!;
      fx.shape(scatterSeal, {
        ...place, name: 'faces', color: shade, color2: tone, color3: 'core', p, glow: 0.25,
        alpha: u => clear(u) >= 1 ? 0 : 1,
      });
      fx.shape(scatterSeal, {
        ...place, name: 'outlines', color: tone, color2: 'core', color3: 'accent', glow: 0.53,
        p: { ...p, rim: 1 }, alpha: u => 1 - ease.smooth(Math.max(0,(u-0.74)/0.26)),
      });
    }
    fx.field({
      name: 'flecks', at: hold + 0.12*sweep, emit: sweep*0.72 + 0.16, count: n * flecks * fx.intensity,
      sprite: 'mote', space: 'ground', from3d: { shape: 'box', at: [0,0,0.09], w: 1.55*radius*k, h: 1.55*radius*k, d: 0.15 },
      tilt: 1.12, life: [0.25,0.49], speed: [0.45*motion,1.28*motion], drag: 1.8, dragZ: 1.8,
      size: [0.045*k,0.087*k], sizeOver: keys([0,0.15],[0.19,1],[1,0]),
      color: ['core','accent','primary'], glow: 0.76,
    });
    fx.sound('hit', { volume: 0.18, pitch: 1.65 });
  },
});

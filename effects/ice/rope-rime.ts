import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { rimeCord, rimeFan } from '../../shapes/rope-rime.ts';

type Controls = 'span' | 'sag' | 'width' | 'turns' | 'count' | 'length' | 'girth' | 'travel' | 'cover' | 'cast';

export default defineEffect({
  id: 'ice.rope-rime', title: 'Ice crystals growing on ropes', category: 'ice',
  use: 'Center on a hanging line as the cold catches one end and freezes the rope twist by twist.',
  find: {
    en: ['ice crystals growing on ropes', 'rime on braided cord', 'rope freezing over', 'frost creeping along a cable', 'icicles on rigging'],
    zh: ['绳索上长出冰晶', '绳子结冰', '缆绳挂霜', '冰霜沿绳蔓延', '索具冰凌'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.2,
  extent: 3.12, extentMax: 4.8, elemental: true, kind: 'wave', objects: ['rope'],
  params: {
    span: { default: 2.35, min: 1.7, max: 3.1, about: 'Horizontal distance from the midpoint to either end.' },
    sag: { default: 0.38, min: 0, max: 0.67, about: 'Drop in half spans, with 0 for a taut line.' },
    width: { default: 0.067, min: 0.041, max: 0.095, about: 'Cord radius relative to its half span.' },
    turns: { default: 14, min: 8, max: 22, about: 'Number of exposed twists in the rope.' },
    count: { default: 9, min: 5, max: 13, about: 'Number of crystal fans rooted in the braid.' },
    length: { default: 0.34, min: 0.18, max: 0.47, about: 'Length of a mature crystal in half spans.' },
    girth: { default: 0.19, min: 0.115, max: 0.27, about: 'Width of each prism relative to its length.' },
    travel: { default: 0.92, min: 0.46, max: 1.16, about: 'Seconds for frost to cross the braid.' },
    cover: { default: 0.12, min: 0, max: 1, about: 'How far the frozen rims close over the braid, from 0 for open rims to a solid shelf.' },
    cast: { default: 0.045, min: 0.015, max: 0.17, about: 'Distance the growing lip casts its shadow down and right in half spans.' },
  },
  variants: {
    edgeShadow: {
      about: 'A straight ice shelf throws a long, serrated shadow as it grows across a bright surface.',
      parts: { rope: { off: true } }, params: { sag: 0, cover: 1, cast: 0.16, length: 0.25, count: 13, width: 0.085, travel: 1.12 },
      colors: ['#7dbff4', '#244883', '#aaedff', '#efffff'],
    },
    rigging: {
      about: 'A heavy slack hawser bears a few long, thick spears of sea ice.',
      params: { count: 5, width: 0.094, sag: 0.63, girth: 0.25, turns: 9, length: 0.46 }, speed: 0.83,
    },
    silverThread: {
      about: 'A tight silver cord freezes quickly under a fine comb of violet needles.',
      params: { sag: 0.09, width: 0.042, turns: 20, count: 13, length: 0.28, girth: 0.12, travel: 0.48 },
      colors: ['#a197ff', '#5143a6', '#e5bcff', '#f6fcff'], speed: 1.24,
    },
  },
  build(fx) {
    const { span, sag, width, turns, count, length, girth, travel, cover, cast } = fx.p as Record<Controls, number>;
    const r = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const n = Math.round(count);
    const cord = { sag: sag * 0.92, turns, phase };
    const shift = cast * r;
    const shade = fx.recoloured('shadow', true) ? 'secondary' : 'dark';
    const life = 2.08;
    const body = (u: number) => width * 0.92 * ease.out(clamp01(u * 15)) * ease.inOut(clamp01((1 - u) * 5));
    const front = (u: number) => -1 + 2 * Math.min(clamp01((life * u - 0.08) / travel), clamp01((1.96 - life * u) / 0.49));
    // Bound the root coordinates and add the longest possible seeded tip on each side.
    const fanSize = [r * (0.9 + 1.16 * length), r * (0.45 * sag + 0.69 * width + 1.16 * length)] as const;
    const fans = {
      count: n, phase, sag, width, girth, travel, length, age: (u: number) => 1.96 * u,
    };

    // The cast repeats each growing silhouette on a recessed upright plane behind the rope.
    fx.shape(rimeCord, { name: 'shadow', pos: [shift * 0.57, -shift, -0.045], facing: 'upright', dur: life, size: r / 0.92,
      color: shade, color2: shade, color3: shade, p: { ...cord, width: body, front, crust: 1, cover } });
    fx.shape(rimeFan, { name: 'shadow', pos: [shift * 0.57, -shift, -0.045], facing: 'upright', dur: 1.96, size: fanSize, p: fans,
      color: shade, color2: shade, color3: shade });
    fx.shape(rimeCord, { name: 'rope', pos: [0, 0, 0], facing: 'upright', dur: life, size: r / 0.92,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...cord, width: body } });
    fx.shape(rimeCord, { name: 'rime', pos: [0, 0, 0.02], facing: 'upright', dur: life, size: r / 0.92,
      color: 'secondary', color2: 'primary', color3: 'core', p: { ...cord, width: body, front, cover, crust: 1 } });
    fx.shape(rimeFan, { name: 'crystals', pos: [0, 0, 0.045], facing: 'upright', dur: 1.96, size: fanSize, p: fans,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.15 });
    fx.sound('hit', { at: 0.1, volume: 0.34, pitch: 1.5 });
    fx.sound('hit', { at: 0.08 + travel, volume: 0.18, pitch: 1.82 });
  },
});

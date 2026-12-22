import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

export default defineEffect({
  id: 'light.glass-stalk-rings',
  title: 'Glinting rings on a glass stalk',
  category: 'light',
  use: 'Place at the midpoint of a transparent stem to show its jewelled bands catching the light while enchanted.',
  find: {
    en: ['glinting rings on transparent stalk', 'clear stem with sparkling bands', 'glass stalk ring highlights', 'gleaming hoops around a crystal stem'],
    zh: ['透明茎秆上的闪光圆环', '玻璃花茎光环', '水晶茎上的闪亮环带'],
  },
  events: ['buff.defense'],
  kind: 'glints', objects: ['stalk'], elemental: true,
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.2, extentMax: 2.8,
  params: {
    height: { default: 3.8, min: 3.2, max: 5, about: 'Length of the clear stalk between its cut ends.' },
    bend: { default: 0.32, min: -0.55, max: 0.55, about: 'Sideways bow of the stem, from left to right.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of bands set into the glass.' },
    radius: { default: 0.69, min: 0.46, max: 0.92, about: 'Radius of the hoops and the glass inside them.' },
    depth: { default: 0.31, min: 0.19, max: 0.4, about: 'Apparent depth of the rings seen from above.' },
    width: { default: 0.13, min: 0.095, max: 0.16, about: 'Thickness of each polished band.' },
    flare: { default: 0.4, min: 0.3, max: 0.51, about: 'Length of the rays on each glint.' },
    linger: { default: 0.45, min: 0.2, max: 0.85, about: 'Fraction of each sweep spent near peak brilliance.' },
  },
  variants: {
    dew: { about: 'Two broad blue hoops catch slow drops of light on a short shoot.', colors: ['#49cdff', '#2066ba', '#93ffe9'], speed: 0.65, params: { count: 2, height: 3.2, radius: 0.85, width: 0.15 } },
    filigree: { about: 'Six fine gilt bands follow a tall stem bending to the left.', colors: ['#ffce61', '#b95b32', '#fff5ab'], params: { count: 6, height: 4.8, bend: -0.49, width: 0.095, radius: 0.52 } },
    beacon: { about: 'Large violet stars race over three wide level collars.', colors: ['#bf83ff', '#693bbb', '#ff97da'], speed: 1.45, params: { count: 3, radius: 0.92, bend: 0, depth: 0.22, flare: 0.44, linger: 0.65 } },
  },
  build(fx) {
    const { height, bend, count, radius, depth, width, flare, linger } = fx.p as Record<
      'height' | 'bend' | 'count' | 'radius' | 'depth' | 'width' | 'flare' | 'linger', number>;
    const n = Math.round(count);
    const phase = fx.rand.next();
    const bright = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.24, 0.84], [0.72, 0]), alpha: keys([0, 1], [0.32, 1], [0.7, 0]) };
    const line = { head: 1, tail: 0, taper: () => 1, close };
    const axis = (t: number) => bend * Math.sin(Math.PI * (t - 0.5));
    const glass = (t: number) => radius * (0.51 - 0.14 * t + 0.17 * Math.pow(2 * t - 1, 4));
    const stem = (s: number, x: number, zScale = 0): Vec3 => [axis(s) + x * glass(s), (s - 0.5) * height, zScale * glass(s)];
    const bands = Array.from({ length: n }, (_, i) => {
      const t = 0.14 + 0.72 * i / (n - 1);
      const r = radius * (1.1 - 0.26 * t);
      const d = Math.min(depth * r, 0.26 * height / (n - 1));
      const ellipse = (a: number, lift = 0): Vec3 => [
        axis(t) + (r + lift) * Math.cos(a),
        (t - 0.5) * height - d * Math.sin(a),
        (r + lift) * Math.sin(a),
      ];
      const offset = phase - i / n + 0.06 * fx.rand.next();
      const wave = (u: number) => TAU * (offset + (fx.reduced ? 0 : u));
      const angle = (u: number) => Math.PI * 0.5 + 1.12 * Math.sin(wave(u));
      const flash = (u: number) => Math.pow(0.5 + 0.5 * Math.cos(wave(u) - 0.64), 3 / linger);
      return { ellipse, angle, flash };
    });

    // The far rims remain visible through the unpainted centre of the glass.
    for (const { ellipse } of bands) {
      fx.ribbon({ ...line, name: 'rings', segments: 14, path: s => ellipse(-Math.PI * s),
        width: width * 0.77, color: ['primary', 'secondary', 'secondary', 'primary'] });
    }
    if (!flat) {
      fx.ribbon({ ...line, name: 'stalk', segments: 16, path: s => stem(s, 0),
        width: radius * 2, taper: s => glass(s) / radius,
        color: ['secondary', 'primary', 'accent', 'primary'], alpha: 0.2 });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ ...line, name: 'stalk', segments: 16, path: s => stem(s, side),
        color: side < 0 ? ['accent', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
        width: radius * (flat ? 0.17 : 0.12), glow: 0.18 });
    }
    for (const t of [0, 1]) {
      fx.ribbon({ ...line, name: 'stalk', segments: 16, width: radius * (flat ? 0.14 : 0.095),
        path: s => [axis(t) + glass(t) * Math.cos(TAU * s), (t - 0.5) * height + glass(t) * depth * Math.sin(TAU * s), -glass(t) * Math.sin(TAU * s)],
        color: ['primary', 'secondary', 'primary', 'core', 'primary'] });
    }
    for (const t of [0.03, 0.55]) {
      fx.ribbon({ ...line, name: 'stalk', segments: 10, width: radius * 0.12,
        path: (s, u) => {
          const x = -0.56 + (fx.reduced ? 0 : 0.17 * Math.sin(TAU * (u + phase + t)));
          return stem(t + s * 0.42, x, Math.sqrt(Math.max(0, 1 - x * x)));
        },
        taper: s => Math.sin(Math.PI * s),
        color: ['primary', 'core', 'accent'], glow: 0.3 });
    }
    for (const { ellipse, angle, flash } of bands) {
      fx.ribbon({ ...line, name: 'rings', segments: 16, path: s => ellipse(Math.PI * s),
        width: u => width * (1 + 0.31 * flash(u)), color: ['primary', 'accent', 'primary', 'accent', 'primary'], glow: 0.23 });
      fx.ribbon({ ...line, name: 'polish', segments: 6, path: (s, u) => ellipse(angle(u) + (s - 0.5) * 0.9, 0.02),
        taper: s => Math.sin(Math.PI * s), width: u => width * (0.72 + 0.55 * flash(u)),
        color: ['accent', 'core', 'core', 'primary'], glow: 0.62 });
      for (const vertical of [false, true]) {
        const ray = (u: number) => flare * bright * (0.26 + 0.74 * flash(u));
        fx.ribbon({ ...line, name: 'glints', segments: 6, path: (s, u) => {
          const [x, y, z] = ellipse(angle(u), 0.04);
          const l = (2 * s - 1) * ray(u);
          return vertical ? [x - 0.17 * l, y + l, z] : [x + 0.81 * l, y + 0.14 * l, z];
        }, taper: s => (1 - Math.abs(2 * s - 1)) ** (flat ? 1.2 : 1.55), width: u => ray(u) * (flat ? 0.86 : 0.75),
        color: flat ? ['secondary', 'primary', 'core', 'primary', 'secondary'] : ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.62 });
      }
    }
    fx.sound('shield', { volume: 0.25 });
  },
});

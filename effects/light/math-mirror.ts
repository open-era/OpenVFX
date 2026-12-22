import { defineEffect, keys, TAU } from '../../core/index.ts';
import { mathMirror, mathWaterline } from '../../shapes/math-mirror.ts';

export default defineEffect({
  id: 'light.math-mirror',
  title: 'Glowing math symbols reflecting on water',
  category: 'light',
  use: 'Place the origin on the waterline of a number puzzle when its symbols light up.',
  find: {
    en: ['glowing math symbols reflecting', 'math glyphs mirrored in water', 'floating pi and square root', 'luminous summation sign', 'rippling mathematical reflection'],
    zh: ['发光数学符号倒影', '水面上的数学符号', '发光求和符号', '圆周率和根号倒影'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 3, release: 0.55,
  extent: 2.65, extentMax: 3.35,
  kind: 'reflect', objects: [], elemental: true,
  params: {
    radius: { default: 1.12, min: 0.89, max: 1.33, about: 'Size of the three signs and their reflections.' },
    spacing: { default: 1.45, min: 1.28, max: 1.73, about: 'Distance between signs in symbol radii.' },
    height: { default: 0.99, min: 0.89, max: 1.36, about: 'Height above the water in symbol radii.' },
    stroke: { default: 0.18, min: 0.13, max: 0.23, about: 'Thickness of the luminous strokes.' },
    depth: { default: 0.77, min: 0.52, max: 1, about: 'Vertical reach of the upside-down image.' },
    ripple: { default: 0.06, min: 0.008, max: 0.105, about: 'Sideways displacement by waves in the mirrored strokes.' },
    bob: { default: 0.1, min: 0.025, max: 0.15, about: 'Travel of the hovering symbols in one cycle.' },
    glints: { default: 8, min: 3, max: 12, about: 'Number of glints marking the waterline.' },
  },
  variants: {
    polished: { about: 'A low, quiet row mirrored in polished glass.', params: { depth: 1, ripple: 0.008, bob: 0.025, height: 0.9, glints: 3 }, speed: 0.65 },
    tide: { about: 'Heavy strokes above a choppy, foreshortened tide.', params: { ripple: 0.105, depth: 0.56, stroke: 0.22, bob: 0.15, glints: 12 }, speed: 1.35 },
    sunset: { about: 'Warm, widely spaced gold and rose signs hover high over the surface.', colors: ['#ffb036', '#eb416d', '#ffe695'], params: { height: 1.33, spacing: 1.72, radius: 0.96 } },
  },
  build(fx) {
    const { radius, spacing, height, stroke, depth, ripple, bob, glints } = fx.p as Record<
      'radius' | 'spacing' | 'height' | 'stroke' | 'depth' | 'ripple' | 'bob' | 'glints', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const motion = fx.reduced ? 0.15 : 1;
    const close = { size: keys([0, 1], [0.15, 0.91], [0.72, 0], [1, 0]) };
    const outerClose = { size: close.size, alpha: keys([0, 1], [0.22, 0]) };
    const phase = fx.rand.angle();
    const colors = ['accent', 'primary', 'secondary'] as const;
    for (let i = 0; i < 3; i++) {
      const middle = i === 1;
      const x = (i - 1) * spacing * r;
      const symZ = (i - 1) * 0.24 * r;
      const size = r * (middle ? 1 : 0.79);
      const offset = phase + i * 1.86 + fx.rand.next() * 0.4;
      const y = (u: number) => r * (height + (middle ? 0.15 : -0.08) + bob * motion * Math.sin(u * TAU + offset));
      const shine = (u: number) => 0.82 + 0.18 * motion * Math.cos(u * TAU - offset);
      const color = colors[i]!;
      fx.shape(mathMirror, {
        name: 'reflection', size: [size, size * depth], pos: u => [x, -depth * y(u), symZ], facing: 'upright', close,
        color, color2: 'secondary', color3: 'primary', glow: 0.36,
        p: { symbol: i, width: stroke, mirror: 1, ripple: ripple * motion, phase: u => TAU * u + offset, shine },
      });
      for (const [dz, a, g] of [[-0.065, 0.36, 0.32], [0, 0.85, 0.62], [0.065, 0.36, 0.32]] as const) {
        fx.shape(mathMirror, {
          name: 'symbols', size, pos: u => [x, y(u), symZ + dz * r], facing: 'upright',
          close: dz === 0 ? close : outerClose, alpha: soft ? a : 1,
          color, color2: middle ? 'accent' : 'primary', color3: 'core', glow: g,
          p: { symbol: i, width: stroke, shine },
        });
      }
    }
    fx.shape(mathWaterline, {
      name: 'waterline', pos: [0, 0, 0], facing: 'floor', close, size: [r * (spacing + 0.65), 0.21 * r],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.68,
      p: { count: Math.round(glints), phase: u => TAU * u + phase, motion },
    });
    fx.sound('sparkle', { volume: 0.3 });
  },
});

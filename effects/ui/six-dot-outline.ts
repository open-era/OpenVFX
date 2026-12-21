import { defineEffect, keys } from '../../core/index.ts';
import { dotOutline } from '../../shapes/six-dot-outline.ts';

export default defineEffect({
  id: 'ui.six-dot-outline',
  title: 'Six-dot outline',
  category: 'ui',
  use: 'Center this quiet outline on a focused control or idle target to mark its edges without covering it.',
  find: {
    en: ['dim blue six dot outline', 'six dots in a circle', 'dotted focus ring', 'hexagonal pip marker', 'subtle selection outline'],
    zh: ['暗蓝色六点轮廓', '六点圆环', '点状焦点框', '六角选中标记'],
  },
  // The host owns focus lifetime: play on focus and stop on blur.
  events: [],
  kind: 'rings',
  objects: [],
  timing: 'loop',
  duration: 2,
  release: 0.32,
  extent: 1.45,
  extentMax: 2.05,
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Number of dots spaced around the empty center.' },
    radius: { default: 1, min: 0.72, max: 1.48, about: 'Distance from the center to each dot.' },
    dot: { default: 0.16, min: 0.11, max: 0.21, about: 'Radius of each dot including its rim.' },
    turn: { default: 0, min: -0.43, max: 0.43, about: 'Turn the outline in radians to align it with a control.' },
    pulse: { default: 0.32, min: 0.05, max: 0.64, about: 'How strongly each dot swells as the pulse passes.' },
    rim: { default: 0.24, min: 0.12, max: 0.39, about: 'Share of the dot radius taken by the outer rim.' },
    gleam: { default: 0.53, min: 0.34, max: 0.73, about: 'Size of the round reflection relative to the face.' },
  },
  variants: {
    dimBlue: {
      about: 'Six dim blue dots trace the edge of an idle selection with barely a ripple.',
      colors: ['#397bc9', '#23477f', '#71acdf'], params: { dot: 0.135, pulse: 0.12, gleam: 0.44 },
    },
    compass: {
      about: 'Four broad amber dots mark the cardinal directions around a navigation target.',
      colors: ['#e9902d', '#995131', '#ffdc80'], params: { count: 4, dot: 0.21, rim: 0.35 },
    },
    waiting: {
      about: 'A quick pulse travels through a close row of nine mint dots while a control is busy.',
      colors: ['#32b490', '#18606f', '#a3ffda'], speed: 1.55, params: { count: 9, radius: 0.87, pulse: 0.62 },
    },
  },
  build(fx) {
    const { count, radius, dot, turn, pulse, rim, gleam } = fx.p;
    const n = Math.round(count);
    const box = radius + 2.55 * dot;
    const face = 1 - rim;
    const soft = fx.look.solid === 0;
    const p = {
      count: n, radius: radius / box, turn, pulse,
      dot: Math.min(dot, 0.67 * radius * Math.sin(Math.PI / n)) / box,
    };
    const size = box * Math.sqrt(fx.intensity);
    const close = {
      size: keys([0, 1], [0.27, 0.96], [0.8, 0], [1, 0]),
      p: { dot: keys([0, 1], [0.27, 0.84], [0.8, 0], [1, 0]) },
    };
    fx.shape(dotOutline, {
      name: 'rims', space: 'ground', dur: 2, size, color: 'secondary', alpha: soft ? 0.64 : 1, glow: 0.1,
      p: { ...p, weight: 1, softness: soft ? 0.55 : 0 }, close,
    });
    fx.shape(dotOutline, {
      name: 'dots', space: 'ground', dur: 2, size, color: 'primary', alpha: soft ? 0.76 : 1, glow: 0.12,
      p: { ...p, weight: face }, close,
    });
    fx.shape(dotOutline, {
      name: 'gleams', space: 'ground', dur: 2, size, color: 'accent', alpha: soft ? 0.83 : 1, glow: 0.16,
      p: { ...p, weight: face * gleam, offset: face * (1 - gleam) * 0.67 }, close,
    });
    fx.sound('tick' as Parameters<typeof fx.sound>[0]);
  },
});

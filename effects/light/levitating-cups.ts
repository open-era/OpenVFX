import { defineEffect, keys, TAU } from '../../core/index.ts';
import { teaAura, teaCup, teaGleam, teaPool } from '../../shapes/levitating-cups.ts';

type Controls = 'count' | 'radius' | 'spacing' | 'depth' | 'hover' | 'bob' | 'beats' | 'glint' | 'reflection';

export default defineEffect({
  id: 'light.levitating-cups', category: 'light', title: 'Levitating cups of light',
  use: 'Place at the centre of an enchanted tea service to make the cups float and pulse as a spell gathers.',
  find: {
    en: ['levitating glowing cups pulse', 'floating teacups', 'enchanted tea set', 'pulsing magic mugs', 'hovering cups of light'],
    zh: ['悬浮茶杯脉冲发光', '漂浮的发光杯子', '魔法茶具', '茶杯闪光', '悬空茶杯'],
  },
  events: ['charge.gather'], elemental: true,
  timing: 'loop', duration: 3, release: 0.6, extent: 2.65, extentMax: 3.65,
  kind: 'glow', objects: ['cups'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of cups in the floating service.' },
    radius: { default: 0.88, min: 0.68, max: 1.04, about: 'Size of each cup and its reflection in units.' },
    spacing: { default: 1.93, min: 1.81, max: 2.26, about: 'Space between neighbours in cup radii.' },
    depth: { default: 1, min: 0.78, max: 1.22, about: 'Depth of the bowl from shallow china to a tall mug.' },
    hover: { default: 1.26, min: 1.16, max: 1.55, about: 'Mean height over each pool of light in cup radii.' },
    bob: { default: 0.23, min: 0.07, max: 0.34, about: 'Distance each cup moves above and below its resting height.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses of light in each three-second cycle.' },
    glint: { default: 0.145, min: 0.085, max: 0.19, about: 'Reach of the bright points suspended above the tea.' },
    reflection: { default: 0.78, min: 0.47, max: 1, about: 'Width of the rippling light underneath each cup.' },
  },
  variants: {
    nightcap: { about: 'A single deep indigo cup drifts slowly over a narrow pool of moonlight.',
      colors: ['#6779ef', '#31236f', '#4debeb', '#f3fcff'], params: { count: 1, depth: 1.22, radius: 1.04, beats: 1, reflection: 0.55 } },
    duet: { about: 'Two shallow rose cups rise high and sparkle together for a magical toast.',
      colors: ['#ff76aa', '#983066', '#ffcf6d', '#fff4c9'], params: { count: 2, depth: 0.8, hover: 1.5, bob: 0.32, glint: 0.18 } },
    teaParty: { about: 'Four little mint cups light up in quick succession along a banquet table.',
      colors: ['#46e7bc', '#14748b', '#d1fa69', '#fff7e6'], params: { count: 4, radius: 0.73, beats: 4, reflection: 0.95, bob: 0.16 } },
  },
  build(fx) {
    const { count, radius, spacing, depth, hover, bob, beats, glint, reflection } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const k = radius * Math.sqrt(fx.intensity) * Math.min(1.4, 3 / n);
    const seed = fx.rand.angle();
    const close = { size: keys([0, 1], [0.1, 1.025], [0.55, 0.32], [0.82, 0]) };
    for (let i = 0; i < n; ++i) {
      const slot = i - (n - 1) / 2;
      const side = slot < 0 ? -1 : 1;
      const x = slot * spacing * k;
      const y = -0.85 * k;
      const phase = seed - slot * 1.48 + fx.rand.range(-0.2, 0.2);
      const angle = (u: number) => TAU * u + phase;
      const heat = (u: number) => calm ? 0.5 + 0.14 * Math.sin(angle(u))
        : (0.5 + 0.5 * Math.sin(TAU * Math.round(beats) * u + phase)) ** 2;
      const height = (u: number) => hover + (calm ? 0.15 : 1) * bob * Math.sin(angle(u))
        + 0.25 * (depth - 1) + (n > 1 ? 0.28 * (1 - Math.abs(slot) * 2 / (n - 1)) : 0);
      const pos = (u: number): [number, number] => [x, y + k * height(u)];
      const rot = (u: number) => (calm ? 0 : 0.08) * Math.cos(angle(u));
      const size = (u: number) => k * (0.96 + 0.08 * heat(u));
      const pool = (u: number) => k * reflection * (0.82 + 0.24 * heat(u) - 0.16 * (height(u) - hover));
      fx.shape(teaPool, {
        name: 'reflections', pos: [x, y], size: [pool, u => (0.26 + 0.07 * fx.look.solid) * pool(u)], close,
        color: 'secondary', color2: 'accent', glow: 0.5,
        p: { heat, turn: calm ? phase : angle },
      });
      fx.shape(teaAura, {
        name: 'aura', pos, size: u => k * (0.8 + 0.36 * heat(u)), close,
        color: 'primary', color2: 'accent', glow: 0.86,
        p: { heat, turn: u => 1.21 + (calm ? 0 : 0.38 * Math.sin(angle(u))) },
      });
      fx.shape(teaCup, {
        name: 'cups', pos, size, rot, close, color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.13, p: { side, heat, depth },
      });
      fx.shape(teaGleam, {
        name: 'gleam', pos, size, rot, close, color: 'accent', color2: 'core', glow: 0.86,
        p: { side, heat, depth, glint, drift: u => (calm ? 0 : 0.094) * Math.cos(angle(u)) },
      });
    }
    fx.sound('chime', { volume: 0.36 });
  },
});

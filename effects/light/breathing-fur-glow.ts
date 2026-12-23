import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { furGlow } from '../../shapes/breathing-fur-glow.ts';

export default defineEffect({
  id: 'light.breathing-fur-glow', title: 'Breathing glow beneath fur', category: 'light',
  use: 'Place over a resting creature’s chest to let light well up through its coat with each breath.',
  find: {
    en: ['breathing glow beneath fur', 'pulsing undercoat', 'light through fur', 'glowing animal chest', 'luminous pelt'],
    zh: ['毛皮下的呼吸光', '绒毛透光', '发光兽毛', '胸口起伏微光'],
  },
  events: ['buff.regen'], timing: 'loop', duration: 4, release: 0.65, elemental: true,
  extent: 1.55, extentMax: 2.25, kind: 'glow', objects: ['coat'],
  params: {
    radius: { default: 1.4, min: 0.86, max: 1.94, about: 'Half-width of the patch including its outer wisps.' },
    count: { default: 12, min: 6, max: 19, about: 'Number of broad locks per radius of the coat.' },
    curl: { default: 0.14, min: -0.26, max: 0.26, about: 'Bend of the nap to the left or right.' },
    fringe: { default: 0.16, min: 0.07, max: 0.21, about: 'Amount of shaggy fur breaking the silhouette.' },
    spread: { default: 0.67, min: 0.42, max: 0.89, about: 'How far the light spreads between the roots.' },
    depth: { default: 0.91, min: 0.34, max: 1, about: 'Contrast between the resting glow and a full breath.' },
    inhale: { default: 0.42, min: 0.27, max: 0.64, about: 'Fraction of a breath spent drawing air in.' },
  },
  variants: {
    winterRuff: {
      about: 'A dense silver ruff catches a slow wash of blue light.',
      colors: ['#86cbff', '#384983', '#cff4ff'], params: { count: 18, spread: 0.84, curl: -0.12 }, speed: 0.72,
    },
    emberHeart: {
      about: 'A tight ember smoulders beneath coarse russet hair in quick breaths.',
      colors: ['#ff7b31', '#632443', '#ffbb51'], params: { count: 7, spread: 0.47, inhale: 0.28 }, speed: 1.48,
    },
    sleepingCub: {
      about: 'A small, short coat rises gently with a sleeping cub’s breath.',
      params: { radius: 0.94, fringe: 0.08, depth: 0.53, curl: 0.04 }, stretch: [1.15, 0.8], speed: 0.83,
    },
    warmUnderwing: {
      about: 'A broad, downy white-gold glow wells up from beneath soft wing feathers in slow breaths.',
      colors: ['#ffb85c', '#d8c4a4', '#fff2d4'],
      params: { radius: 1.72, count: 17, curl: 0.03, fringe: 0.07, spread: 0.88, depth: 0.52, inhale: 0.56 },
      stretch: [1.2, 0.82], speed: 0.78,
    },
    frostShimmer: {
      about: 'Icy white glints shimmer across a thick winter reindeer coat in quick, cold breaths.',
      colors: ['#8fe6ff', '#4f6584', '#e8fbff', '#ffffff'],
      params: { radius: 1.48, count: 19, curl: 0.07, fringe: 0.2, spread: 0.59, depth: 0.82, inhale: 0.33 },
      parts: {
        coat: { brightness: 0.96, saturation: 0.78 },
        underlight: { colors: { primary: '#74dfff', accent: '#bdf3ff', core: '#f2feff' }, glow: 1.15, brightness: 1.05, opacity: 0.8 },
        litTips: { colors: { accent: '#ffffff', primary: '#cdf8ff' }, glow: 1.8, brightness: 1.5, size: 1.03, speed: 1.35, delay: -0.06 },
      },
      speed: 1.12,
    },
  },
  build(fx) {
    const { radius, count, curl, fringe, spread, depth, inhale } = fx.p as Record<
      'radius' | 'count' | 'curl' | 'fringe' | 'spread' | 'depth' | 'inhale', number>;
    const grain = fx.rand.range(0, 6.28);
    const breath = (u: number) => {
      const t = u < inhale ? u / inhale : (1 - u) / (1 - inhale);
      const wave = t * t * (3 - 2 * t);
      return 1 - depth * (fx.reduced ? 0.5 + (0.5 - wave) * 0.16 : 1 - wave);
    };
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * (0.96 + 0.11 * breath(u));
    const close = { size: keys([0, 1], [0.18, 0.88], [0.51, 0.23], [0.69, 0], [1, 0]) };
    const nap = { grain, count, curl, fringe, spread, pulse: breath };
    // The pelt stands upright in space: the glow sits deepest and turns to one side, the coat faces forward and
    // the lit guard hairs lean out the other way, so the three passes wrap the chest at different depths. A full
    // breath swells the coat forward in depth, the resting glow sinks back.
    const peltDepth = (rest: number, swell: number) => (u: number): Vec3 => [0, 0, rest + swell * breath(u)];
    fx.shape(furGlow, {
      name: 'coat', size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: peltDepth(0.02, 0.08), facing: 'upright',
      p: { ...nap, pass: 0 },
    });
    fx.shape(furGlow, {
      name: 'underlight', size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.58,
      pos: peltDepth(-0.22, -0.05), facing: [-0.22, 0, 1],
      p: { ...nap, pass: 1 },
    });
    fx.shape(furGlow, {
      name: 'litTips', size, close, color: 'accent', color2: 'primary', glow: 0.18,
      pos: peltDepth(0.15, 0.13), facing: [0.22, 0, 1],
      p: { ...nap, pass: 2, afterglow: u => breath((u + 0.93) % 1) },
    });
    fx.sound('hum', { loop: true, volume: 0.12 });
  },
});

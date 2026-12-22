import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskField, duskPine } from '../../shapes/lengthening-field-shadows.ts';

type Param = 'length' | 'slant' | 'breadth' | 'height' | 'density' | 'depth' | 'sunset';

function sunset(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const scale = 2.5 * Math.pow(fx.intensity, 0.24);
  const envelope = (u: number) => ease.out(clamp01(u / 0.12)) * ease.smooth(clamp01((0.99 - u) / 0.21));
  const size = (u: number) => scale * envelope(u);
  const progress = (u: number) => ease.smooth(clamp01((u - 0.06) / p.sunset));
  const stretch = (u: number) => calm ? 0.77 : 0.15 + 0.85 * progress(u);
  const base = { dur: fx.duration, space: 'ground', size, glow: 0 } as const;
  fx.shape(duskField, {
    ...base, name: 'field', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { density: p.density, dusk: progress },
  });

  // Each pine and its projection share the same root, branch profile and seed.
  const trees = [
    { x: -0.66, y: 0.25, height: 0.74 },
    { x: -0.59, y: -0.04, height: 0.89 },
    { x: -0.39, y: -0.37, height: 0.69 },
  ].map(t => ({ ...t, seed: fx.rand.next(), height: t.height * (0.96 + 0.08 * fx.rand.next()) }));
  for (const tree of trees) {
    fx.shape(duskPine, {
      ...base, name: 'shadows', color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        x: tree.x, y: tree.y, seed: tree.seed, width: p.breadth * tree.height,
        reach: u => tree.height * p.length * stretch(u), slant: p.slant, shade: p.depth,
      },
    });
  }
  for (const tree of trees) {
    fx.shape(duskPine, {
      ...base, name: 'pines', color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        x: tree.x, y: tree.y, seed: tree.seed, width: p.breadth * tree.height,
        reach: p.height * tree.height, slant: 0, shade: 0,
      },
    });
  }
  fx.sound('whoosh', { pitch: 0.62, volume: 0.16, at: fx.duration * p.sunset * 0.42 });
}

export default defineEffect({
  id: 'nature.lengthening-field-shadows',
  title: 'Lengthening field shadows',
  category: 'nature',
  use: 'Play at the centre of a field to show the last sunlight stretching pine shadows towards the right.',
  find: {
    en: ['lengthening shadow across field', 'long tree shadows at sunset', 'evening shade creeping across grass'],
    zh: ['田野上逐渐拉长的影子', '夕阳下的树影', '黄昏草地'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 3.6,
  extent: 2.5,
  kind: 'shadow',
  objects: ['field', 'pines'],
  params: {
    length: { default: 1.48, min: 0.88, max: 1.6, about: 'Final reach of the shadows relative to the field radius.' },
    slant: { default: 0.17, min: 0.04, max: 0.25, about: 'Downward slope of the shadows across the ground.' },
    breadth: { default: 0.145, min: 0.085, max: 0.18, about: 'Half width of the lowest boughs and their shadows.' },
    height: { default: 0.53, min: 0.34, max: 0.73, about: 'Height of the standing pines relative to the field radius.' },
    density: { default: 12, min: 7, max: 34, about: 'Number of grass clumps per field radius.' },
    depth: { default: 0.79, min: 0.45, max: 0.94, about: 'How much light the shadows cut off.' },
    sunset: { default: 0.7, min: 0.39, max: 0.83, about: 'Fraction of the play spent lowering the sun.' },
  },
  variants: {
    grassShade: {
      about: 'A soft gradient of shade darkens a patch of sunlit grass.',
      colors: ['#8ac442', '#103d34', '#dbea77'],
      params: { density: 16, sunset: 0.66 },
      parts: { pines: { off: true }, shadows: { off: true } },
    },
    darkAsh: {
      about: 'Long black shadows stretch over rippled charcoal ash and scattered embers.',
      colors: ['#746c70', '#403c50', '#ff8852'],
      params: { density: 34, depth: 0.94, slant: 0.09, length: 1.6, breadth: 0.16 },
    },
    harvest: {
      about: 'Narrow shadows cross golden stubble early in the afternoon.',
      colors: ['#f8be47', '#ad5322', '#fff7ae'],
      params: { length: 1.08, breadth: 0.1, density: 16, sunset: 0.48 },
    },
    snow: {
      about: 'Tall firs cast steep blue shadows on a pale winter clearing.',
      colors: ['#e1fbff', '#427ac2', '#ffffff'],
      params: { height: 0.7, slant: 0.245, depth: 0.55, density: 11 },
    },
    cloudTops: {
      about: 'Tall pines cast long blue shadows across sunlit cloud tops at dusk.',
      colors: ['#fff3e6', '#8fa2dd', '#ffe2bd'],
      params: { density: 12, length: 1.6, slant: 0.045, breadth: 0.17, height: 0.58, depth: 0.55, sunset: 0.83 },
      parts: { pines: { colors: ['#3d5170', '#1d2a45', '#ffbf85'] } },
    },
  },
  build(fx) { sunset(fx, false); },
  reduced(fx) { sunset(fx, true); },
});

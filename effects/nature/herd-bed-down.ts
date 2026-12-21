import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foldingCow } from '../../shapes/herd-bed-down.ts';

const duration = 4.6;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

function pasture(calm: boolean) {
  return function build(fx: Fx) {
    const { count, spacing, depth, size, stagger, fold, stature, horns, dust } = fx.p as
      Record<'count' | 'spacing' | 'depth' | 'size' | 'stagger' | 'fold' | 'stature' | 'horns' | 'dust', number>;
    const n = Math.round(count);
    const back = Math.ceil(n / 2);
    const show = (u: number) => 1 - smooth((u - 0.846) / 0.135);
    for (let i = 0; i < n; i++) {
      const distant = i < back;
      const column = distant ? i : n - 1 - i;
      const rowCount = distant ? back : n - back;
      const r = size * Math.min(1, spacing / 2.03, depth / 1.52)
        * (distant ? 0.86 : 1) * fx.rand.range(0.94, 1.025);
      const x = spacing * (column - (rowCount - 1) / 2) * (distant ? 0.96 : 1);
      const y = (distant ? depth : 0) + fx.rand.range(-0.055, 0.055);
      const side = x > 0 ? -1 : 1;
      const phase = fx.rand.angle();
      const start = 0.32 + stagger * i / (n - 1);
      const step = (u: number) => (duration * u - start) / fold;
      const pose = (t: number) => calm ? 0.36 + 0.64 * smooth(t) : smooth(t);
      const fore = (u: number) => pose((step(u) - 0.08) / (calm ? 0.78 : 0.54));
      const hind = (u: number) => pose((step(u) - (calm ? 0.18 : 0.37)) / 0.59);
      const contact = start + fold * 0.87;
      fx.shape(disc, {
        name: 'shadows', dur: duration, pos: [x, y], glow: 0,
        size: [u => r * show(u) * (0.78 + 0.22 * hind(u)), u => r * show(u) * 0.117],
        color: 'secondary', color2: 'dark', p: { radius: 0.93, hole: -0.2, bloom: 0 },
      });
      fx.shape(foldingCow, {
        name: distant ? 'backHerd' : 'frontHerd', dur: duration,
        pos: u => [x, y + 0.76 * r * show(u)], size: u => r * show(u),
        color: i % 3 === 1 ? 'accent' : 'primary', color2: 'secondary', color3: i % 3 === 1 ? 'primary' : 'accent',
        glow: 0,
        p: {
          side, fore, hind, height: stature, horn: horns, patch: fx.rand.range(-0.12, 0.13),
          nod: u => calm ? 0.35 + 0.6 * hind(u) : 0.58 * smooth(step(u) / 0.32) + 0.38 * smooth((step(u) - 0.72) / 0.34),
          flick: u => (calm ? 0.12 : 1) * Math.sin(phase + u * 18) * (1 - hind(u)),
        },
      });
      fx.sprites({
        name: 'dust', sprite: 'puff', at: contact, emit: 0.085, life: [0.24, 0.47],
        from: { shape: 'line', from: [x - 0.62 * r, y + 0.05], to: [x + 0.46 * r, y + 0.05] },
        count: dust * fx.intensity, dir: Math.PI / 2, spread: 2.6, speed: calm ? 0.29 : [0.42, 1.06],
        gravity: 2.6, drag: 1.3, size: [0.052 * r, 0.115 * r], sizeOver: keys([0, 0.25], [0.26, 1], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
      fx.sound('hit', { at: contact, pitch: fx.rand.range(0.57, 0.73), volume: 0.105 });
    }
  };
}

export default defineEffect({
  id: 'nature.herd-bed-down', title: 'Herd lying down in sequence', category: 'nature',
  use: 'Place at the front row’s feet when cattle settle for the night, one cow after another.',
  find: {
    en: ['herd lying down in sequence', 'cows kneeling one by one', 'cattle bedding down', 'animals settling to rest in a wave'],
    zh: ['牛群依次卧倒', '奶牛一头接一头趴下', '牛群屈膝休息', '兽群陆续躺下'],
  },
  kind: 'figure', objects: ['backHerd', 'frontHerd', 'shadows'], events: ['hit.light'],
  timing: 'once', duration, extent: 3.12, extentMax: 3.68, center: [0, 1.48],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of cows in the two ranks.' },
    spacing: { default: 2.03, min: 1.92, max: 2.37, about: 'Distance between neighbours in a row.' },
    depth: { default: 1.52, min: 1.31, max: 1.92, about: 'Separation between the near and far ranks.' },
    size: { default: 1, min: 0.77, max: 1.08, about: 'Scale of each animal and its contact shadow.' },
    stagger: { default: 2.18, min: 1.1, max: 2.47, about: 'Seconds from the first cow starting to the last.' },
    fold: { default: 0.81, min: 0.53, max: 1.04, about: 'Seconds each animal takes to tuck its legs.' },
    stature: { default: 1, min: 0.67, max: 1.12, about: 'Standing leg length relative to the trunk.' },
    horns: { default: 1, min: 0.53, max: 1.33, about: 'Size of the upturned horns above the ears.' },
    dust: { default: 7, min: 3, max: 14, about: 'Puffs stirred up under each cow as it lands.' },
  },
  variants: {
    calves: { about: 'Three short-legged calves tuck in quickly with little dust.', params: { count: 3, stature: 0.7, horns: 0.56, size: 0.85, dust: 3 }, speed: 1.22 },
    longhorns: { about: 'Six russet cattle with long horns settle across a broad paddock.', colors: ['#edaa68', '#72372a', '#fff0ca'], params: { count: 6, spacing: 2.29, horns: 1.32, depth: 1.79, stagger: 2.45 } },
    sleepy: { about: 'A quiet blue herd sinks down together in the evening mist.', colors: ['#96cddd', '#3f457c', '#ffe8bc'], params: { fold: 1.04, stagger: 1.15 }, speed: 0.85, parts: { dust: { off: true } } },
  },
  build: pasture(false), reduced: pasture(true),
});

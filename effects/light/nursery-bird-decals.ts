import { defineEffect, ease } from '../../core/index.ts';
import { nurseryBird, nurseryLight, nurseryStar } from '../../shapes/nursery-bird-decals.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));
const shine = (u: number) => smooth(u / 0.32) * smooth((1 - u) / 0.59);

export default defineEffect({
  id: 'light.nursery-bird-decals',
  category: 'light',
  title: 'Nursery bird decal lights',
  use: 'Place at the centre of a nursery wall to light up the bird stickers one by one for a bedtime cue.',
  find: {
    en: ['nursery bird decals glow sequentially', 'bird wall stickers light up one by one', 'songbird night lights', 'bedtime glow sequence'],
    zh: ['婴儿房小鸟墙贴依次发光', '小鸟贴纸逐个点亮', '睡前小夜灯'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once', duration: 2.6, extent: 3.1, extentMax: 5.9,
  kind: 'glow', objects: ['stickers'],
  params: {
    count: { default: 3, min: 3, max: 5, about: 'Number of separate stickers along the wall.' },
    radius: { default: 0.86, min: 0.64, max: 1, about: 'Half-size of the paper cutouts in wall units.' },
    spacing: { default: 1.86, min: 1.7, max: 2.08, about: 'Distance between adjacent bird centres.' },
    arch: { default: 0.78, min: 0, max: 1.34, about: 'Rise of the middle birds; 0 for a straight row.' },
    linger: { default: 0.86, min: 0.58, max: 1.18, about: 'Seconds each bird stays lit, including the gentle fade.' },
    halo: { default: 1.62, min: 1.32, max: 1.92, about: 'Reach of each pool of light in sticker radii.' },
    stars: { default: 0.28, min: 0.16, max: 0.4, about: 'Size of the twinkles above each lit bird.' },
  },
  variants: {
    lullaby: { about: 'A slower, low arch with broad overlapping pools of lavender light.',
      speed: 0.72, colors: ['#bd9cff', '#485698', '#fff2ae'], params: { arch: 0.32, linger: 1.18, halo: 1.9 } },
    parade: { about: 'Five small birds in a straight line take quick turns lighting up.',
      params: { count: 5, radius: 0.69, spacing: 1.7, arch: 0, linger: 0.58 }, speed: 1.2 },
    moonrise: { about: 'A high arch of mint birds lights from right to left with large gold stars.',
      reverse: true, colors: ['#6debd9', '#3870aa', '#fff7aa'], params: { arch: 1.34, stars: 0.33, radius: 0.97 } },
  },
  build(fx) {
    const { count, radius, spacing, arch, linger, halo, stars } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'arch' | 'linger' | 'halo' | 'stars', number>;
    const n = Math.round(count);
    const scale = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const life = fx.duration - 0.08;
    const paper = (t: number) => smooth(t / 0.23) * smooth((life - t) / 0.43);
    const flock = Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing * scale;
      const y = (arch * (4 * f * (1 - f) - 0.5) + fx.rand.range(-0.05, 0.05)) * scale;
      const r = radius * scale * fx.rand.range(0.94, 1.02);
      const tilt = fx.rand.range(-0.13, 0.13) + (0.5 - f) * 0.24;
      const at = 0.15 + (2.2 - linger) * f;
      return { x, y, r, tilt, at, facing: f > 0.5 ? -1 : 1 };
    });

    // Lay all the pools behind the paper, even when neighbouring glows overlap.
    for (const { x, y, r, at } of flock) {
      fx.shape(nurseryLight, {
        name: 'halos', pos: [x, y], at, dur: linger, color: 'primary', color2: 'accent',
        size: u => r * halo * (calm ? 0.87 : 0.88 + 0.12 * shine(u)),
        p: { light: u => shine(u) * (calm ? 0.83 : 1) }, glow: 0.82,
      });
    }
    for (const { x, y, r, at, facing, tilt } of flock) {
      fx.shape(nurseryBird, {
        name: 'stickers', pos: [x, y], dur: life, rot: tilt,
        size: u => r * paper(u * life), color: 'primary', color2: 'secondary', color3: 'accent',
        p: { facing, lit: u => shine((u * life - at) / linger) }, glow: 0,
      });
      for (const side of calm ? [facing] : [-1, 1]) {
        const high = side === facing;
        const span = stars * scale * (high ? 1 : 0.68);
        const reach = r * halo;
        fx.shape(nurseryStar, {
          name: 'stars', pos: [x + side * reach * (high ? 0.27 : 0.67), y + reach * (high ? 0.9 : 0.56)],
          at: at + linger * (high ? 0.08 : 0.2), dur: linger * 0.73,
          size: u => span * shine(u), color: 'primary', color2: 'core', glow: 0.58,
        });
      }
      fx.sound('sparkle', { at: at + linger * 0.21, pitch: 0.85 + (at - 0.15) * 0.33, volume: 0.17 });
    }
  },
});

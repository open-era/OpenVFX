import { defineEffect, ease } from '../../core/index.ts';
import { spectator, cheer } from '../../shapes/crowd-grey-fade.ts';

type Param = 'count' | 'size' | 'rise' | 'reach' | 'stripe' | 'travel' | 'direction' | 'cheers';
const step = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'ambient.crowd-grey-fade',
  title: 'Crowd fading to grey',
  category: 'ambient',
  use: 'Centre on the stands at defeat to let the spectators fall silent and lose their colours without touching the field.',
  find: {
    en: ['crowd colour fades to grey', 'crowd color fades to gray', 'desaturate spectators', 'fans stop cheering', 'audience loses colour', 'disappointed crowd'],
    zh: ['人群褪成灰色', '观众席失去色彩', '球迷停止欢呼', '失落的人群', '观众变灰'],
  },
  events: ['game.over', 'player.death'],
  timing: 'once', duration: 3, extent: 3.5, extentMax: 5.5,
  kind: 'wave', objects: ['backRow', 'middleRow', 'frontRow'],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Spectators in the back row, with one fewer on each nearer tier.' },
    size: { default: 1, min: 0.72, max: 1.2, about: 'Size of the whole cheering section in units per seat.' },
    rise: { default: 0.91, min: 0.67, max: 1.17, about: 'Vertical distance between tiers in seat widths.' },
    reach: { default: 0.88, min: 0.44, max: 1, about: 'How high the fans hold their hands before the news arrives.' },
    stripe: { default: 0.085, min: 0.032, max: 0.155, about: 'Width of the contrasting chevron on each shirt.' },
    travel: { default: 0.39, min: 0.18, max: 0.46, about: 'Share of the play between the first reaction and the last.' },
    direction: { default: 0.84, min: -1, max: 1, about: 'Sweep from the right at minus one, from the back at zero or from the left at one.' },
    cheers: { default: 0.36, min: 0.19, max: 0.55, about: 'Size of the cheer strokes above the back row.' },
  },
  variants: {
    grandstand: { about: 'A packed red and gold stand goes quiet from right to left at the final whistle.',
      colors: ['#ee4539', '#772335', '#ffce63'], params: { count: 8, size: 0.83, rise: 0.74, direction: -1, stripe: 0.14 } },
    stunned: { about: 'A small courtside group in blue falls silent almost together after a sudden upset.',
      colors: ['#3289e7', '#4446b6', '#92f3f4'], params: { count: 4, reach: 0.52, travel: 0.18, cheers: 0.21 }, speed: 1.25 },
    balcony: { about: 'Widely spaced tiers of purple supporters lose colour from the balcony down.',
      colors: ['#a266e9', '#523c99', '#fda1c7'], params: { rise: 1.16, direction: 0, cheers: 0.52, stripe: 0.045 }, speed: 0.84 },
  },
  build(fx) {
    const { count, size, rise, reach, stripe, travel, direction, cheers } = fx.p as Record<Param, number>;
    const unit = size * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const rows = ['backRow', 'middleRow', 'frontRow'] as const;
    const shirts = ['primary', 'secondary', 'accent'] as const;
    const leave = (u: number) => 1 - step((u - 0.77) / 0.18);
    const offset = fx.rand.int(3);
    for (const [row, name] of rows.entries()) {
      const seats = Math.round(count) - row;
      const pitch = unit * (1 + row * 0.105);
      for (let i = 0; i < seats; i += 2) {
        const half = i + 1 < seats ? 0.5 : 0;
        const across = i / (seats - 1);
        const sweep = direction < 0 ? 1 - across : across;
        const order = Math.abs(direction) * sweep + (1 - Math.abs(direction)) * row / 2;
        const start = 0.12 + travel * order + fx.rand.range(-0.025, 0.025);
        const x = pitch * (i - (seats - 1) * 0.5 + fx.rand.range(-0.05, 0.05));
        const y = unit * ((1 - row) * rise + fx.rand.range(-0.09, 0.09));
        const r = pitch * fx.rand.range(0.85, 0.96);
        const phase = fx.rand.angle();
        const next = start + travel * direction / (seats - 1);
        const gap = half * pitch / r;
        const settle = (u: number) => step((u - start - 0.025) / 0.17);
        const settleNext = (u: number) => step((u - next - 0.025) / 0.17);
        const height = (u: number) => r * leave(u) * (0.84 + 0.16 * step(u / 0.075));
        const hue = (offset + i + row * 2) % 3;
        const rowZ = (row - 1) * 0.92 * unit + ((i / 2) % 2 ? 0.05 : -0.05) * unit;
        fx.shape(spectator, {
          name, dur: fx.duration, facing: 'upright', glow: 0,
          pos: u => [(x + half * pitch) * leave(u), y * leave(u), rowZ * leave(u)],
          size: [u => (1 + gap) * height(u), height],
          color: shirts[hue]!, color2: 'secondary', color3: shirts[(hue + 2) % 3]!,
          p: {
            shade: 0.71 + row * 0.14, reach: reach * fx.rand.range(0.8, 1), band: stripe,
            hair: fx.rand.next(), pose: fx.rand.sign() * fx.rand.range(0.09, 0.48),
            grey: u => step((u - start) / 0.17), slump: calm ? 0.68 : settle,
            gap, nextGrey: u => step((u - next) / 0.17), nextSlump: calm ? 0.68 : settleNext,
            swing: calm ? 0 : u => (1 - settleNext(u)) * 0.064 * Math.cos(17 * u + phase),
            bob: calm ? 0 : u => (1 - settle(u)) * 0.069 * Math.sin(19 * u + phase),
          },
        });
        if (row === 0) {
          fx.shape(cheer, {
            name: 'cheers', dur: fx.duration, facing: 'upright',
            pos: [x, y + r * 0.92, rowZ + 0.08 * unit], rot: fx.rand.range(-0.25, 0.25),
            size: u => unit * cheers * (1 - step((u - start + 0.03) / 0.13)) * (calm ? 0.72 : 0.9 + 0.1 * Math.sin(21 * u + phase)),
            color: 'accent', color2: 'primary', glow: 0.12,
          });
        }
      }
    }
    fx.sound('whoosh', { at: fx.duration * (0.12 + travel * 0.36), volume: 0.38, pitch: 0.68 });
  },
});

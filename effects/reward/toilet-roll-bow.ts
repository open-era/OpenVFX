import { clamp01, defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { tissueRoll } from '../../shapes/reward-toilet-roll-bow.ts';

const duration = 2.4;

function smooth(t: number) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'reward.toilet-roll-bow',
  title: 'Toilet rolls bow under confetti',
  category: 'reward',
  use: 'Place the middle roll at stage level for a comic reward or a curtain call.',
  find: {
    en: ['toilet rolls bow under confetti', 'toilet paper curtain call', 'bowing tissue rolls', 'bathroom roll celebration'],
    zh: ['卫生纸卷在彩纸下鞠躬', '厕纸卷谢幕', '纸屑纷飞', '卷纸庆祝'],
  },
  events: ['reward.big'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.55, center: [0, 0.88],
  kind: 'spray', objects: ['rolls', 'shadows'],
  params: {
    size: { default: 1, min: 0.72, max: 1.16, about: 'Size of the trio including the spaces between rolls.' },
    bow: { default: 0.85, min: 0.42, max: 1.04, about: 'Angle in radians through which each roll tips towards the audience.' },
    hold: { default: 0.32, min: 0.08, max: 0.55, about: 'Seconds spent at the bottom of the bow.' },
    bore: { default: 0.38, min: 0.26, max: 0.56, about: 'Cardboard opening as a fraction of the roll radius.' },
    flap: { default: 0.17, min: 0.07, max: 0.25, about: 'Length of loose paper below each roll.' },
    count: { default: 83, min: 28, max: 158, about: 'Total pieces of confetti released overhead.' },
    spread: { default: 3.25, min: 1.7, max: 3.95, about: 'Full width of the shower in stage units.' },
    chip: { default: 0.045, min: 0.032, max: 0.069, about: 'Half-width of the tumbling paper flecks.' },
  },
  variants: {
    shy: { about: 'A small bashful nod with just a few scraps of paper.', params: { size: 0.78, bow: 0.45, count: 34, spread: 2.2 }, speed: 1.2 },
    encore: { about: 'The cast takes a deep lingering bow in a bright carnival shower.', params: { hold: 0.54, bow: 1, count: 148, chip: 0.054 }, colors: ['#ef4678', '#50398c', '#ffca42', '#fff4df'] },
    jumbo: { about: 'Big rolls with wide tubes and trailing sheets take a brisk bow.', params: { size: 1.16, bore: 0.53, flap: 0.24, hold: 0.1, spread: 3.9 }, speed: 1.35 },
  },
  build(fx) {
    const { size, bow, hold, bore, flap, count, spread, chip } = fx.p as Record<
      'size' | 'bow' | 'hold' | 'bore' | 'flap' | 'count' | 'spread' | 'chip', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.035, 0.035);
    const spin = calm ? 1.4 : 5.8;
    const shower = (front: boolean) => {
      const width = chip * (front ? 1 : 0.84);
      for (let n = 0; n < 7; n++) {
        const x = (n - 3) * spread / 7 + phase;
        const y = fx.rand.range(1.89, 2.42);
        const radius = spread / 12;
        fx.sprites({
          name: front ? 'streamers' : 'confetti', sprite: 'square',
          count: Math.max(1, Math.round(count * fx.intensity * (front ? 0.32 : 0.68) / 7)),
          at: (front ? 0.2 : 0.04) + fx.rand.range(0, 0.09), emit: 0.95, life: [0.89, 1.09],
          from: { shape: 'disc', at: [x, y], r: radius },
          flight: { from3d: { shape: 'sphere', at: [x, y, front ? 0.52 : -0.52], r: radius }, flowZ: 0.17 },
          speed: [0.02, 0.18], gravity: calm ? 2.9 : 4.55, drag: 0.18,
          wobble: { amp: calm ? 0.02 : 0.09, freq: 1.7 },
          size: [width * 0.7, width * 1.25], aspect: front ? [1.8, 3] : [1, 1.85],
          sizeOver: u => smooth(u / 0.12) * smooth((1 - u) / 0.24),
          rot: [-3, 3], spin: [-spin, spin], glow: 0,
          color: n % 3 === 0 ? 'accent' : n % 3 === 1 ? 'primary' : 'secondary',
        });
      }
    };
    shower(false);
    for (const i of [-1, 1, 0]) {
      const x = i * size * 1.2;
      const height = (i === 0 ? 1.15 : 0.98) * size;
      const start = 0.47 + (i === 0 ? 0 : i < 0 ? 0.1 : 0.19) + phase;
      const nod = (t: number) => smooth((t - start) / 0.42) * smooth((start + 0.92 + hold - t) / 0.5);
      const grow = (u: number) => height * smooth((u * duration - (i === 0 ? 0 : 0.06)) / 0.3)
        * smooth((2.36 - u * duration - Math.abs(i) * 0.07) / 0.37);
      const pitch = (u: number) => 0.3 + bow * nod(u * duration) * (calm ? 0.53 : 1);
      fx.shape(disc, {
        name: 'shadows', space: 'ground', dur: duration, pos: [x, 0],
        size: [u => grow(u) * 0.7, u => grow(u) * (0.2 + 0.12 * nod(u * duration))],
        color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.55, p: { hole: -0.1, bloom: 0 },
      });
      fx.shape(tissueRoll, {
        name: 'rolls', dur: duration, size: grow,
        // The near lip advances towards the viewer as the roll tips off its base.
        pos: u => [x, grow(u) * (0.53 * Math.cos(pitch(u)) + 0.49 * Math.sin(pitch(u)) - 0.18 * (pitch(u) - 0.3))],
        rot: u => i * (0.046 + 0.11 * nod(u * duration)),
        color: 'core', color2: i === 0 ? 'accent' : 'primary', color3: 'secondary', glow: 0,
        p: { pitch, bore, turn: i === -1 ? -1 : 1, blink: u => nod(u * duration),
          flap: u => flap * (0.68 + 0.32 * nod(u * duration)) },
      });
    }
    shower(true);
    fx.sound('pop', { at: 0.12, volume: 0.4 });
    fx.sound('sparkle', { at: 0.78, volume: 0.55 });
  },
});

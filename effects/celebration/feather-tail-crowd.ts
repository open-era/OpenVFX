import type { Fx } from '../../core/types.ts';
import { defineEffect, keys } from '../../core/index.ts';
import { paradeCrowd, paradePlumes } from '../../shapes/feather-tail-crowd.ts';

const parade = (reduced: boolean) => (fx: Fx<'feathers' | 'spread' | 'length' | 'ripple' | 'beats' | 'spectators' | 'bounce' | 'size'>) => {
  const { feathers, spread, length, ripple, beats, spectators, bounce, size } = fx.p as Record<
    'feathers' | 'spread' | 'length' | 'ripple' | 'beats' | 'spectators' | 'bounce' | 'size', number>;
  const turn = 2 * Math.PI;
  const seed = fx.rand.range(0, 32);
  const phase = seed * turn;
  const motion = reduced ? 0.16 : Math.min(1.15, Math.sqrt(fx.intensity));
  const close = { size: keys([0, 1], [0.19, 0.94], [0.73, 0], [1, 0]) };
  for (let tier = 0; tier < 2; tier++) {
    const z = (tier ? -0.07 : -0.22) * size;
    fx.shape(paradePlumes, {
      name: tier ? 'coverts' : 'tail', facing: [0, 0, 1], pos: [0, 0, z], size, close,
      color: tier ? 'accent' : 'primary', color2: 'secondary', color3: tier ? 'primary' : 'accent',
      p: {
        count: Math.round(feathers) - tier, spread: spread * (1 - 0.1 * tier),
        reach: length * (1 - 0.4 * tier), breadth: tier ? 1.18 : 1.05,
        wave: ripple * motion, phase: u => phase + turn * u * (reduced ? 1 : 2) - 0.85 * tier,
        drift: u => 0.072 * motion * Math.sin(turn * u + phase - 0.45 * tier),
      },
    });
  }
  for (let row = 0; row < 2; row++) {
    const z = (row ? 0.24 : 0.09) * size;
    fx.shape(paradeCrowd, {
      name: row ? 'frontRow' : 'crowd', facing: [0, 0, 1], pos: [0, 0, z], size, close,
      color: row ? 'secondary' : 'primary', color2: row ? 'primary' : 'accent', color3: 'core',
      p: {
        count: Math.round(spectators) - row * 2, seed, row, bounce: bounce * motion,
        phase: u => phase + turn * u * (reduced ? 1 : Math.round(beats)), cheer: 0.65 + 0.35 * motion,
      },
    });
  }
  fx.sound('hit', { volume: 0.28, pitch: 0.85 });
};

export default defineEffect({
  id: 'celebration.feather-tail-crowd',
  title: 'Feather tail over a cheering crowd',
  category: 'celebration',
  use: 'Place at the centre of a parade or victory stand for a rippling feather fan above jumping spectators.',
  find: {
    en: ['rippling feathered tail bouncing crowd', 'peacock tail parade', 'cheering fans', 'carnival plumes', 'jumping audience'],
    zh: ['羽尾随波摆动', '跳跃欢呼的人群', '孔雀开屏', '嘉年华羽毛扇', '巡游观众'],
  },
  events: ['victory'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 2.5, extentMax: 2.85,
  kind: 'wave', objects: ['crowd', 'frontRow'],
  params: {
    feathers: { default: 7, min: 5, max: 8, about: 'Number of long plumes in the outer tier.' },
    spread: { default: 1.02, min: 0.72, max: 1.16, about: 'Half angle of the open tail in radians.' },
    length: { default: 1.04, min: 0.84, max: 1.13, about: 'Length of the centre feather relative to the fan frame.' },
    ripple: { default: 0.105, min: 0.035, max: 0.16, about: 'How deeply the feather tips bend as the wave passes.' },
    beats: { default: 3, min: 2, max: 5, about: 'Number of crowd jumps per two second cycle.' },
    spectators: { default: 11, min: 8, max: 15, about: 'Number of spectators in the back row.' },
    bounce: { default: 0.14, min: 0.045, max: 0.21, about: 'Height of the wave of jumping shoulders.' },
    size: { default: 2.45, min: 1.85, max: 2.8, about: 'Half width of the parade scene in game units.' },
  },
  variants: {
    peacock: { about: 'A stately spread of blue and turquoise eye feathers for a royal entrance.', colors: ['#19d5bd', '#273685', '#ffc447'], params: { spread: 1.15, feathers: 8, beats: 2, length: 1.1 } },
    samba: { about: 'A quick scarlet and gold fan with a packed crowd jumping high.', colors: ['#ff4164', '#8a174f', '#ffcd39'], params: { beats: 5, spectators: 15, bounce: 0.21, ripple: 0.16 } },
    smallStage: { about: 'A compact upright spray over a small group of swaying fans.', params: { feathers: 5, spread: 0.74, size: 1.85, spectators: 8, bounce: 0.065 }, parts: { frontRow: { off: true } } },
  },
  build: parade(false),
  reduced: parade(true),
});

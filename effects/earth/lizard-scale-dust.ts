import { defineEffect, fade, keys } from '../../core/index.ts';
import { lizardScutes } from '../../shapes/earth-lizard-scale-dust.ts';

type Control = 'patch' | 'flex' | 'lean' | 'sweep' | 'radius' | 'speed' | 'count' | 'spread';

export default defineEffect({
  id: 'earth.lizard-scale-dust',
  title: 'Dust shaken off lizard scales',
  category: 'earth',
  use: 'Place on a lizard’s back when its scales flex and shake loose pockets of dust.',
  find: {
    en: ['dust puffs off lizard scales', 'reptile shaking off sand', 'dust lifting from scaly hide', 'scales ripple and shed grit'],
    zh: ['蜥蜴鳞片抖落灰尘', '爬行动物抖沙', '鳞片起伏扬尘', '鳞缝冒出尘土'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.1, extent: 1.48, extentMax: 2.9, center: [0, 0.38],
  kind: 'vapour', objects: ['scales'],
  params: {
    patch: { default: 1, min: 0.72, max: 1.28, about: 'Width of the scaled patch and spacing of the dust pockets.' },
    flex: { default: 0.15, min: 0.06, max: 0.24, about: 'Height of the travelling ripple through the skin.' },
    lean: { default: 0.22, min: -0.28, max: 0.44, about: 'Slant of the overlapping scale tips.' },
    sweep: { default: 0.28, min: 0.16, max: 0.38, about: 'Seconds for the flex to cross the dusty scales.' },
    radius: { default: 0.21, min: 0.12, max: 0.3, about: 'Size of each expanding tuft of powder.' },
    speed: { default: 2.55, min: 1.6, max: 3.45, about: 'Launch speed of the powder and the loose sand.' },
    count: { default: 9, min: 4, max: 16, about: 'Grains kicked out of each opening seam.' },
    spread: { default: 0.95, min: 0.52, max: 1.5, about: 'Angle in radians over which a puff fans out.' },
  },
  variants: {
    desert: { about: 'A heavy coat of ochre sand billows from a broad sunlit back.', colors: ['#b27d3c', '#613f24', '#fbd890'], params: { patch: 1.2, radius: 0.29, count: 15, sweep: 0.36 } },
    gecko: { about: 'A narrow green gecko flicks away a few fine grains.', colors: ['#83bd4a', '#275648', '#ffe89b'], params: { patch: 0.78, radius: 0.13, count: 5, flex: 0.21, sweep: 0.17 }, speed: 1.22 },
    dryShake: { about: 'A hard sideways shake scatters a wide fan of grit from tilted scales.', params: { lean: -0.26, spread: 1.48, speed: 3.35, flex: 0.23, sweep: 0.19 }, parts: { powder: { opacity: 0.55 } } },
    sandShower: {
      about: 'A quick shake sheds a wide shower of loose pale sand grains with barely any dust cloud.',
      colors: ['#c19a52', '#6f5632', '#e9c97a', '#fff0c4'],
      params: { patch: 1.06, flex: 0.19, lean: 0.06, sweep: 0.17, radius: 0.15, speed: 2.75, count: 16, spread: 1.5 },
      parts: { powder: { opacity: 0.22, size: 0.66, density: 0.7 }, grit: { density: 1.7, size: 1.1 } },
    },
  },
  build(fx) {
    const { patch, flex, lean, sweep, radius, speed, count, spread } = fx.p as Record<Control, number>;
    const calm = fx.reduced ? 0.48 : 1;
    const amplitude = flex * calm;
    const launch = speed * (fx.reduced ? 0.62 : 1);
    const flat = fx.look.solid > 0;
    const open = keys([0, 0.58], [0.09, 1], [0.68, 1], [0.83, 0.72], [1, 0]);
    const span = 0.84 + (sweep - 0.28) * 0.65;
    const crest = (u: number) => Math.min(1.4, -0.72 + (u * span - 0.1) * 1.44 / sweep);
    fx.shape(lizardScutes, {
      name: 'scales', dur: span, size: [u => 1.18 * patch * open(u), u => 0.8 * patch * open(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : fade(0.065, 0.32),
      p: { crest, flex: amplitude, lean, grain: fx.rand.range(0, 8) },
    });

    // A pocket opens as the crest passes its seam. Fine dust floats; the heavier grit falls back.
    const leanWind = fx.rand.range(-0.18, 0.18);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.36 - lean * 0.245;
      const at = 0.1 + (x + 0.72) * sweep / 1.44;
      const y = 0.26 + amplitude - 0.19 * x * x + 0.08 * x;
      const from = { shape: 'disc' as const, r: 0.07 * patch, at: [x * patch, y * patch] as const };
      const dir = Math.PI / 2 - x * 0.66 + leanWind + fx.rand.range(-0.21, 0.21);
      const puff = radius * fx.rand.range(0.8, 1.18) * (flat ? 0.83 : 1.46) / Math.sqrt(fx.look.chunk);
      const toss = launch * fx.rand.range(0.8, 1.12) * (i % 2 ? 0.8 : 1.09);
      if (i === 0 || i === 2) {
        // The lower seam vents a little later, partly veiling the newly exposed tips.
        fx.sprites({
          name: 'powder', sprite: 'puff', at: at + 0.066, count: 4 * fx.intensity, emit: 0.05,
          from: { shape: 'disc', at: [(x + 0.16) * patch, (y - 0.23) * patch], r: 0.05 * patch },
          life: [0.21, 0.38], dir: dir - 0.42, spread, speed: [0.42 * toss, 0.74 * toss], drag: 4, gravity: -0.3,
          size: [0.4 * puff, 0.83 * puff], sizeOver: keys([0, 0.3], [0.31, 1], [1, 0]),
          alphaOver: fade(0.12, 0.63), color: ['accent', 'core'], rot: [0, 6.28], glow: 0,
        });
      }
      fx.sprites({
        name: 'powder', sprite: 'puff', from, at, count: 6 * fx.intensity, emit: 0.065,
        life: [0.36, 0.57], dir, spread, speed: [0.48 * toss, toss], drag: 3.5, gravity: -0.62,
        size: [0.62 * puff, 1.2 * puff], sizeOver: keys([0, 0.25], [0.27, 0.93], [0.56, 1.12], [1, 0]),
        alpha: flat ? 1 : 0.93, alphaOver: fade(0.09, 0.59), rot: [0, 6.28], spin: [-2, 2],
        material: 'earth', color: ['core', 'primary', 'accent'], glow: 0,
      });
      fx.sprites({
        name: 'grit', sprite: 'mote', from, at, count: count * fx.intensity, emit: 0.047,
        life: [0.27, 0.56], dir, spread: spread * 1.5, speed: [0.8 * toss, 1.64 * toss], gravity: 9.2 * calm, drag: 1.35,
        size: [0.023, 0.054], sizeOver: keys([0, 0.5], [0.1, 1], [0.6, 0.86], [1, 0]),
        color: ['core', 'accent', 'secondary'], alphaOver: fade(0.04, 0.36), glow: 0.13,
      });
    }
    fx.sound('hit', { at: 0.1, volume: 0.18, pitch: 1.45 });
  },
});

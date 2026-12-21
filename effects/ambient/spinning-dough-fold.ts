import { defineEffect, ease } from '../../core/index.ts';
import { doughFold } from '../../shapes/spinning-dough-fold.ts';

const duration = 2.4;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));
type Builder = Parameters<typeof defineEffect>[0]['build'];

function makeBuild(calm: boolean): Builder {
  return function build(fx) {
    const { radius, spin, pitch, fold, stretch, thickness, flour, dimples } = fx.p as Record<
      'radius' | 'spin' | 'pitch' | 'fold' | 'stretch' | 'thickness' | 'flour' | 'dimples', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.24, 0.24);
    const seed = fx.rand.range(0, 6.28);
    const size = (u: number) => r * (0.62 + 0.38 * ease.outCubic(Math.min(1, u / 0.19)))
      * (1 - smooth((u - 0.76) / 0.21));
    const roll = (u: number) => smooth((u - 0.21) / 0.46);
    const p = {
      seed, pitch, stretch, grain: dimples,
      turn: (u: number) => phase + 0.29 - spin * Math.PI * 2 * (calm ? 0.055 : 1)
        * (1 - Math.min(1, u / 0.84)) ** 1.5,
      bend: (u: number) => fold * (calm ? 0.66 + 0.34 * roll(u) : roll(u))
        + (calm ? 0 : 0.09 * Math.sin(27 * u) * Math.sin(Math.PI * u)),
    };
    fx.shape(doughFold, {
      name: 'lowerLip', dur: duration, size: u => size(u) * 1.45,
      pos: u => [0, -size(u) * thickness], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, edge: 1 }, glow: 0,
    });
    fx.shape(doughFold, {
      name: 'dough', dur: duration, size: u => size(u) * 1.45,
      color: 'primary', color2: 'secondary', color3: 'accent', p, glow: 0,
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'flour', sprite: 'mote', count: Math.round(flour * fx.intensity / 2), at: side < 0 ? 0.4 : 1.24,
        emit: 0.18, life: [0.32, 0.69],
        from: { shape: 'disc', at: [side * r * 0.81, side * r * 0.1], r: r * 0.25 },
        flight: { from3d: { shape: 'sphere', at: [side * r * 0.81, side * r * 0.1, 0], r: r * 0.25 }, tilt: 0.28 },
        dir: side < 0 ? 2.49 : -0.28, spread: 1.68,
        speed: [0.44 * r, (calm ? 0.67 : 1.29) * r], drag: 2.2, gravity: 1.6 * r,
        size: [0.014 * r, 0.038 * r], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'accent'], glow: 0.08,
      });
    }
    fx.sound('hit', { at: 1.58, volume: 0.32, pitch: 0.78 });
  };
}

export default defineEffect({
  id: 'ambient.spinning-dough-fold', title: 'Spinning dough fold', category: 'ambient',
  use: 'Play at the centre of a cooking station as a spinning round of dough curls over and lands on itself.',
  find: {
    en: ['spinning flat dough fold', 'pizza dough toss', 'rotating pastry sheet', 'fold dough in half', 'flour dust', 'flatbread curl'],
    zh: ['旋转面饼折叠', '面团翻折', '甩披萨面皮', '面粉飞散'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.25, extentMax: 3,
  kind: 'deform', objects: [],
  params: {
    radius: { default: 1.5, min: 1, max: 1.95, about: 'Radius of the uncooked round before stretching.' },
    spin: { default: 1.25, min: 0.6, max: 2, about: 'Turns before the folded sheet settles.' },
    pitch: { default: 0.76, min: 0.58, max: 0.92, about: 'Projected depth of the resting sheet relative to its width.' },
    fold: { default: 3.08, min: 2.54, max: 3.14, about: 'Final bend in radians from an open pocket to a tight fold.' },
    stretch: { default: 1.09, min: 0.86, max: 1.22, about: 'Stretch along the rolling crease.' },
    thickness: { default: 0.094, min: 0.045, max: 0.18, about: 'Depth of the rounded lower lip in dough radii.' },
    flour: { default: 42, min: 12, max: 84, about: 'Number of loose flour flecks across both throws.' },
    dimples: { default: 1, min: 0.25, max: 1.7, about: 'Contrast of little air pockets on the dough.' },
  },
  variants: {
    calzone: { about: 'A plump golden pocket folded slowly shut.', colors: ['#ffda90', '#af592c', '#fff2c7'],
      params: { spin: 0.7, thickness: 0.16, fold: 3.14, dimples: 1.5 }, speed: 0.85 },
    thinCrust: { about: 'A wide thin crust spinning fast through a shower of flour.',
      params: { stretch: 1.22, spin: 1.9, thickness: 0.05, flour: 80, pitch: 0.61 }, speed: 1.18 },
    dumpling: { about: 'A small pale wrapper with its edge still lifted.', colors: ['#eed6b5', '#bb8960', '#fffbdf'],
      params: { radius: 1.04, fold: 2.56, pitch: 0.87, stretch: 0.94, flour: 14 } },
  },
  build: makeBuild(false), reduced: makeBuild(true),
});

import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { cotyledon, splitBark } from '../../shapes/bark-sprout.ts';

const step = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'nature.bark-sprout',
  title: 'Green sprout growing from bark',
  category: 'nature',
  use: 'Play at the split in a fallen branch when a tree comes back to life or a woodland healing spell takes root.',
  find: {
    en: ['green sprout growing from bark', 'new leaves unfurl on a log', 'seedling emerging from cracked wood', 'tree branch regrowth'],
    zh: ['树皮上长出绿芽', '枯木逢春', '木头裂缝里冒出嫩芽', '树枝抽出新叶'],
  },
  events: ['pickup.health'],
  timing: 'once', duration: 2.6, center: [0, 0.76], extent: 1.72, extentMax: 2.65,
  kind: 'growth', objects: ['bark'],
  params: {
    radius: { default: 1.58, min: 1.13, max: 2.04, about: 'Half the length of the fallen branch.' },
    grain: { default: 3.6, min: 2, max: 5.4, about: 'Number of bark furrows per half thickness.' },
    height: { default: 1.39, min: 0.96, max: 1.84, about: 'Height of the stem at the fork.' },
    bend: { default: 0.23, min: 0.06, max: 0.4, about: 'Sideways bow of the growing stem.' },
    length: { default: 1.24, min: 0.84, max: 1.52, about: 'Length of the larger leaf.' },
    spread: { default: 1.08, min: 0.73, max: 1.39, about: 'Angle in radians between the main leaf and vertical.' },
    growth: { default: 0.4, min: 0.26, max: 0.51, about: 'Fraction of the play spent raising the stem.' },
    count: { default: 9, min: 4, max: 17, about: 'Number of bark flakes displaced by the bud.' },
  },
  variants: {
    twig: { about: 'A tiny pair of leaves pops open on a short twig.', scale: 0.76, speed: 1.28,
      params: { radius: 1.17, height: 1, length: 0.89, spread: 1.3, count: 4, growth: 0.27 } },
    sapling: { about: 'A slender shoot slowly opens into a tall upright fork.',
      params: { height: 1.82, length: 1.42, spread: 0.76, bend: 0.1, grain: 2.35, growth: 0.5 } },
    autumn: { about: 'Broad copper leaves unfurl over deeply ridged wood.',
      params: { radius: 1.91, spread: 1.36, length: 1.49, grain: 5.1, bend: 0.35, count: 15 },
      parts: { leaves: { colors: ['#f48c24', '#b53216', '#ffe07c'] }, stem: { colors: '#b4691f' } } },
  },
  build(fx) {
    const { radius, grain, height, bend, length, spread, growth, count } = fx.p as
      Record<'radius' | 'grain' | 'height' | 'bend' | 'length' | 'spread' | 'growth' | 'count', number>;
    const dur = fx.duration;
    const weight = Math.pow(fx.intensity, 0.23);
    const phase = fx.rand.range(0, 6.28);
    const hand = fx.rand.sign();
    const lean = fx.rand.range(-0.11, 0.11);
    const calm = fx.reduced;
    const wood = fx.recoloured('bark') ? 'secondary' : 'gold';
    const green = fx.recoloured('leaves') ? 'primary' : 'good';
    const bed = (u: number) => ease.outCubic(clamp01(u * 9)) * (1 - step((u - 0.79) / 0.14));
    const split = (u: number) => step((u - 0.06) / 0.14) * (1 - step((u - 0.79) / 0.12));
    const grow = (u: number) => step((u - 0.098) / growth);
    const shoot = (u: number) => step((u - 0.096) / 0.12) * (1 - step((u - 0.75) / 0.16));
    const stalk = (s: number, u: number): Vec2 => {
      const g = grow(u);
      const sway = calm ? 0 : 0.058 * Math.sin(13 * u + phase) * s * s;
      const arc = hand * bend * Math.sin(4.38 * s) * (0.55 + 0.45 * g);
      return [shoot(u) * (arc + s * lean + sway), shoot(u) * (s * height * (0.18 + 0.82 * g) - 0.08 * (1 - s))];
    };
    fx.ribbon({
      name: 'stem', dur, head: 1, tail: 0, path: stalk, segments: 18,
      alpha: u => step(2 * shoot(u)),
      width: u => 0.155 * shoot(u) * weight, taper: s => 1.16 - 0.61 * s,
      color: [fx.recoloured('stem') ? 'secondary' : 'good', 'good', 'good'], glow: 0.04,
    });
    fx.shape(splitBark, {
      name: 'bark', dur, pos: u => [0, -0.093 * bed(u)],
      size: [u => radius * bed(u), u => 0.51 * bed(u)],
      color: wood, color2: fx.recoloured('bark') ? 'primary' : 'secondary', color3: 'accent', glow: 0,
      p: { split, grain, phase },
    });
    fx.sprites({
      name: 'flakes', sprite: 'shard', count: count * fx.intensity, at: 0.13 * dur, emit: 0.13,
      from: { shape: 'disc', at: [0, 0.15], r: 0.09 }, life: [0.29, 0.53], speed: [1.65, 3.1],
      spread: 2.46, dir: Math.PI / 2, gravity: 8.2, spin: [-9, 9], drag: 1.4,
      size: [0.038, 0.073], aspect: [1.2, 2.4], sizeOver: u => 1 - step((u - 0.35) / 0.65),
      color: fx.recoloured('flakes') ? ['primary', 'accent', 'secondary'] : ['core', 'gold', 'gold'], glow: 0.05,
    });
    // Both folded blades ride the same moving fork. The shorter blade peels away first.
    for (const side of [hand, -hand]) {
      const large = side !== hand;
      const start = 0.095 + growth * (large ? 0.32 : 0.17);
      const open = (u: number) => step((u - start) / (0.17 + 0.28 * growth));
      const span = (u: number) => length * (large ? 1 : 0.81) * shoot(u) * (0.33 + 0.67 * open(u));
      const angle = (u: number) => {
        const a = spread + (large ? -0.075 : 0.2);
        const tilt = calm ? 0.72 : 0.14;
        const settle = calm ? 0 : 0.12 * Math.sin(Math.PI * open(u));
        return Math.PI / 2 - side * (tilt + (a - tilt) * open(u) + settle);
      };
      fx.shape(cotyledon, {
        name: 'leaves', dur, rot: angle, glow: 0.03,
        pos: u => {
          const [x, y] = stalk(0.986, u);
          return [x + 0.477 * span(u) * Math.cos(angle(u)), y + 0.477 * span(u) * Math.sin(angle(u))];
        },
        size: [u => 0.57 * span(u), u => span(u) * (0.22 + 0.27 * open(u)) * weight],
        color: !large && fx.recoloured('leaves') ? 'accent' : green,
        color2: fx.recoloured('leaves') ? (large ? 'accent' : 'primary') : 'good', color3: 'core',
        p: { side, curl: u => 0.28 - 0.13 * open(u) },
      });
    }
    fx.sound('pop', { at: 0.13 * dur, pitch: 0.78, volume: 0.21 });
    fx.sound('rise', { at: 0.18 * dur, pitch: 1.17, volume: 0.23 });
  },
});

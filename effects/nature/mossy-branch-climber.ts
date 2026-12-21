import { defineEffect, ease, clamp01, TAU } from '../../core/index.ts';
import { boughLichen, mossBough, sproutWalker } from '../../shapes/nature-mossy-branch-climber.ts';

const duration = 3.2;
const slope = Math.atan2(0.6, 0.8);

export default defineEffect({
  id: 'nature.mossy-branch-climber',
  title: 'Mossy creature climbing a branch',
  category: 'nature',
  use: 'Place at the middle of a branch to show a small forest creature scrambling up to the fork.',
  find: {
    en: ['mossy creature climbing branch', 'moss critter climbing a tree', 'leaf sprout forest spirit', 'little woodland animal on a bough'],
    zh: ['苔藓小怪爬树枝', '长满青苔的小动物', '森林精灵爬树', '树枝上的小生灵'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once', duration, extent: 2.6, extentMax: 3.05,
  kind: 'figure', objects: ['branch', 'climber'],
  params: {
    length: { default: 2.45, min: 2.15, max: 2.85, about: 'Half length of the forked bough.' },
    girth: { default: 0.103, min: 0.075, max: 0.145, about: 'Thickness of the bark at the midpoint relative to branch length.' },
    leaves: { default: 1, min: 0.65, max: 1.32, about: 'Size of the paired leaves at the twig tips.' },
    size: { default: 0.94, min: 0.72, max: 1.14, about: 'Size of the creature including its two shoots.' },
    shag: { default: 1, min: 0.72, max: 1.32, about: 'Depth of the scalloped moss tufts and hanging fringe.' },
    steps: { default: 4, min: 2, max: 6, about: 'Stride cycles taken on the way to the fork.' },
    travel: { default: 1, min: 0.6, max: 1.12, about: 'Distance climbed along the bough relative to the normal route.' },
    spores: { default: 6, min: 3, max: 12, about: 'Moss spores shaken free with each little push.' },
  },
  variants: {
    sapling: { about: 'A tiny fast walker on a slim sapling with oversized leaves.', speed: 1.24, params: { size: 0.73, leaves: 1.3, girth: 0.078, steps: 6 } },
    oldGrowth: { about: 'A shaggy elder ambles up a thick old limb shedding clouds of spores.', speed: 0.8, params: { girth: 0.143, size: 1.12, shag: 1.31, steps: 2, spores: 11, travel: 0.77 } },
    autumn: { about: 'A copper and golden climber pauses after a short climb.', colors: ['#df6529', '#683647', '#ffe56e'], params: { leaves: 0.8, travel: 0.68, steps: 3 } },
  },
  build(fx) {
    const { length, girth, leaves, size, shag, steps, travel, spores } = fx.p as Record<
      'length' | 'girth' | 'leaves' | 'size' | 'shag' | 'steps' | 'travel' | 'spores', number>;
    const calm = fx.reduced;
    const span = length * Math.sqrt(fx.intensity);
    const radius = size * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0, TAU);
    const blinkAt = fx.rand.range(0.52, 0.74);
    const cycles = calm ? 1 : Math.round(steps);
    const arch = (u: number) => ease.smooth(clamp01(u / 0.13)) * ease.smooth(clamp01((0.98 - u) / 0.15));
    const appear = (u: number) => ease.outCubic(clamp01((u - 0.058) / 0.12)) * ease.smooth(clamp01((0.92 - u) / 0.115));
    const progress = (u: number) => ease.smooth(clamp01((u - 0.12) / 0.68));
    const stride = (u: number) => TAU * cycles * progress(u);
    const along = (u: number) => (progress(u) - 0.5) * travel * (calm ? 0.4 : 1);
    const perch = (u: number): [number, number] => {
      const x = along(u);
      const walk = x * span * arch(u);
      const top = (girth * (1 - 0.43 * x) + 0.021 * Math.sin(5 * x)) * span * arch(u);
      const height = top + 0.54 * radius * appear(u);
      return [0.8 * walk - 0.6 * height, 0.6 * walk + 0.8 * height];
    };
    fx.shape(mossBough, {
      name: 'branch', dur: duration, size: u => span * arch(u), glow: 0,
      color: 'secondary', color2: 'primary', p: { girth, grain: seed },
    });
    fx.shape(boughLichen, {
      name: 'branch', dur: duration, size: u => span * arch(u), glow: 0,
      color: 'accent', color2: 'primary', p: { girth, grain: seed, leaf: leaves },
    });
    fx.shape(sproutWalker, {
      name: 'climber', dur: duration, size: u => radius * appear(u), pos: perch,
      rot: u => slope + Math.atan(0.105 * Math.cos(5 * along(u)) - 0.43 * girth),
      color: fx.recoloured('climber') ? 'primary' : 'good', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        seed, stride, shag, lift: calm ? 0.28 : 1,
        bob: u => (calm ? 0.012 : 0.054) * Math.sin(stride(u)) ** 2,
        blink: u => 0.15 + 0.85 * ease.smooth(clamp01(Math.abs(u - blinkAt) / 0.023)),
      },
    });
    // Each puff leaves from the coat at the instant of a push, then drifts independently.
    for (let i = 0; i < cycles; i++) {
      const u = 0.17 + 0.55 * (i + 0.35) / cycles;
      const [x, y] = perch(u);
      fx.sprites({
        name: 'spores', at: u * duration, count: spores * fx.intensity, emit: 0.08,
        from: { shape: 'disc', at: [x - 0.43 * radius, y + 0.08 * radius], r: 0.18 * radius },
        sprite: 'mote', life: [0.34, 0.66], dir: 2.75, spread: 1.8, speed: [0.37, 1.04], drag: 1.6,
        gravity: 1.65, size: [0.036, 0.078], sizeOver: t => (1 - t * t) * ease.out(clamp01(t * 7)),
        color: ['core', 'accent', 'primary'], glow: 0.36,
      });
    }
    fx.sound('sweep', { at: 0.15, volume: 0.16, pitch: 0.84 });
    fx.sound('sweep', { at: 2.48, volume: 0.11, pitch: 1.21 });
  },
});

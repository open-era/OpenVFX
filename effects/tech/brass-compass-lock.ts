import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { compassGlimmer, compassLeg, compassLock } from '../../shapes/tech-brass-compass-lock.ts';

const duration = 1.65;
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function compass(calm: boolean) {
  return function build(fx: Fx) {
    const { spread, gauge, hub, lockTime, band, gleam, teeth } = fx.p as Record<
      'spread' | 'gauge' | 'hub' | 'lockTime' | 'band' | 'gleam' | 'teeth', number>;
    const radius = 1.65 * Math.sqrt(fx.intensity);
    const lock = lockTime / duration;
    const seedAngle = fx.rand.next() * 0.48 - 0.24;
    const size = (u: number) => radius * (calm ? 1 : 0.65 + 0.35 * smooth(u / 0.15)) * (1 - smooth((u - 0.76) / 0.2));
    const angle = (u: number) => {
      const swing = smooth((u - 0.045) / (lock - 0.085));
      const settle = smooth((u - lock + 0.04) / 0.055);
      return calm ? spread - 0.046 * (1 - swing) : 0.122 + (spread - 0.122 + 0.045) * swing - 0.045 * settle;
    };
    const turn = (u: number) => seedAngle + (calm ? 0.23 : 1.88) * smooth((u - lock + 0.11) / 0.115);
    const sweep = (u: number) => -0.14 + 1.82 * smooth((u - lock + 0.021) / 0.34)
      + band * smooth((u - lock - 0.22) / 0.095);
    const metal = (part: string) => fx.recoloured(part) ? 'primary' : 'gold';

    for (const z of [-0.046, -0.023]) {
      fx.shape(compassLeg, {
        name: 'legs', size, dur: duration, facing: 'upright', pos: u => [0, 0, z * size(u)],
        color: metal('legs'), color2: 'secondary', color3: 'secondary',
        p: { angle, gauge, patina: fx.recoloured('legs') ? 1 : 0.45 }, glow: 0,
      });
    }
    fx.shape(compassLeg, {
      name: 'legs', size, dur: duration, facing: 'upright', color: metal('legs'), color2: 'secondary',
      color3: fx.recoloured('legs') ? 'accent' : 'core',
      p: { angle, gauge, patina: fx.recoloured('legs') ? 1 : 0.24 }, glow: 0,
    });
    fx.shape(compassLeg, {
      name: 'sheen', size, dur: duration, facing: 'upright', pos: u => [0, 0, 0.012 * size(u)],
      color: fx.recoloured('sheen') ? 'core' : 'light',
      color2: fx.recoloured('sheen') ? 'accent' : 'gold', color3: 'primary',
      p: { angle, gauge, shine: 1, sweep, band }, glow: calm ? 0.12 : 0.56,
    });
    for (const z of [-0.056, -0.028, 0]) {
      fx.shape(compassLock, {
        name: 'hinge', size, dur: duration, facing: 'upright', pos: u => [0, 0, z * size(u)],
        color: metal('hinge'), color2: 'secondary', color3: 'secondary',
        p: { angle, turn, hub, teeth: Math.round(teeth) }, glow: 0,
      });
    }
    fx.shape(compassLock, {
      name: 'hinge', size, dur: duration, facing: 'upright', pos: u => [0, 0, 0.024 * size(u)],
      color: metal('hinge'), color2: 'secondary',
      color3: fx.recoloured('hinge') ? 'accent' : 'core',
      p: { angle, turn, hub, teeth: Math.round(teeth) }, glow: 0,
    });

    // Catch the screw as it seats, then each ferrule as the same reflection reaches it.
    const flare = keys([0, 0], [0.32, 1], [0.57, 0.64], [1, 0]);
    for (const side of [0, -1, 1]) {
      const at = lockTime + (side === 0 ? -0.065 : side === 1 ? 0.216 : 0.185);
      const x = side === 0 ? -hub * 0.6 : side * Math.sin(spread);
      const y = side === 0 ? 0.48 + hub * 0.66 : 0.48 - Math.cos(spread);
      fx.shape(compassGlimmer, {
        name: 'glints', at, dur: 0.29, pos: [x * radius, y * radius, (side === 0 ? 0.045 : 0.02) * radius],
        size: u => radius * gleam * (side === 0 ? 1.16 : 0.91) * (calm ? 0.52 : 1) * flare(u),
        rot: u => seedAngle + (calm ? 0 : 0.44 * u), color: fx.recoloured('glints') ? 'core' : 'light',
        color2: metal('glints'), glow: 0.64,
      });
    }
    fx.sound('sweep', { at: 0.04, volume: 0.22, pitch: 1.22 });
    fx.sound('hit', { at: lockTime, volume: 0.37, pitch: 1.68 });
    fx.sound('sparkle', { at: lockTime + 0.09, volume: 0.24, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'tech.brass-compass-lock',
  title: 'Brass compass locking sheen',
  category: 'tech',
  use: 'Play over a map or drafting panel when the player sets a radius and the compass legs lock into place.',
  find: {
    en: ['brass compass legs locking sheen', 'drafting compass opens', 'map dividers click into place', 'polished compass hinge glint', 'set drawing radius'],
    zh: ['黄铜圆规双腿锁定反光', '绘图圆规张开', '分规固定间距', '圆规转轴闪光', '地图量距'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration, extent: 1.75, extentMax: 1.9,
  kind: 'sweep', objects: ['legs', 'hinge'],
  params: {
    spread: { default: 0.51, min: 0.29, max: 0.74, about: 'Angle of each leg from vertical at the stop, in radians.' },
    gauge: { default: 0.079, min: 0.052, max: 0.106, about: 'Width of the machined legs and their collars.' },
    hub: { default: 0.17, min: 0.128, max: 0.208, about: 'Radius of the slotted pivot plate.' },
    lockTime: { default: 0.54, min: 0.38, max: 0.69, about: 'Seconds from opening to the locking click.' },
    band: { default: 0.165, min: 0.08, max: 0.32, about: 'Breadth of the reflection travelling down each leg.' },
    gleam: { default: 0.235, min: 0.12, max: 0.34, about: 'Reach of the rays on the pivot and collars.' },
    teeth: { default: 6, min: 3, max: 9, about: 'Number of ridges along the adjustment wheel.' },
  },
  variants: {
    pocket: { about: 'Small narrow dividers snap open for a quick distance check.', scale: 0.76, speed: 1.3, params: { spread: 0.31, gauge: 0.058, hub: 0.14, gleam: 0.15 } },
    surveyor: { about: 'Heavy survey dividers spread wide and lock with a broad reflection.', params: { spread: 0.71, gauge: 0.103, hub: 0.2, lockTime: 0.66, band: 0.28 } },
    steel: { about: 'A fine steel compass sets a precise radius with a cool, sharp glint.', colors: ['#a3c6e2', '#3f5478', '#66e1ff', '#fcffff'], params: { gauge: 0.061, band: 0.1, gleam: 0.32, teeth: 8 } },
  },
  build: compass(false),
  reduced: compass(true),
});

import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { carvedFinial, newelSeat, stairRail } from '../../shapes/newel-finial-split.ts';

type Knobs = 'radius' | 'rake' | 'flutes' | 'strain' | 'spread' | 'chips' | 'speed' | 'chipSize';
const duration = 1.36;

function turning(calm: boolean) {
  return function build(fx: Fx<Knobs>) {
    const { radius, rake, flutes, strain, spread, chips, speed, chipSize } = fx.p as Record<Knobs, number>;
    const knot = fx.rand.next() * 1.6 - 0.8;
    const r = radius;
    const thickness = chipSize * Math.min(r, 1);
    const power = Math.sqrt(fx.intensity) * (calm ? 0.46 : 1);
    const seat = keys([0, 1], [0.67, 1], [0.83, 0.68], [0.96, 0]);
    const paint = { color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 } as const;
    fx.shape(stairRail, {
      name: 'handrail', dur: duration, ...paint,
      pos: u => [1.12 * r * seat(u), -1.41 * r * seat(u)],
      size: u => 0.87 * r * seat(u), p: { rake },
    });
    fx.shape(newelSeat, {
      name: 'post', dur: duration, ...paint, pos: u => [0, -1.48 * r * seat(u)],
      size: u => 0.74 * r * seat(u), p: { grain: knot * 4 },
    });
    const run = keys([0, 0], [0.22, 0.24], [0.33, 0.26], [0.52, 0.6], [0.7, 0.62], [0.94, 1]);
    fx.shape(carvedFinial, { name: 'finial', dur: strain, ...paint, size: r, p: { knot, flutes, run } });

    // The carved shell comes away first; the loose wedges spin out of its hollow centre.
    for (const side of [-1, 1]) {
      const life = 0.77 + side * 0.04;
      const roll = (u: number) => ease.out(clamp01(u * 1.38));
      const taper = keys([0, 1], [0.38, 0.97], [0.68, 0.67], [0.96, 0]);
      const toss = (1.92 + side * 0.34 + knot * 0.18) * (calm ? 0.38 : 1);
      fx.shape(carvedFinial, {
        name: 'halves', at: strain, dur: life, ...paint,
        pos: u => {
          const t = u * life;
          const x = side * spread * power * roll(u) + 0.5 * fx.look.wind * t * t;
          const y = toss * t - (calm ? 2.4 : 5.5) * fx.look.gravity * t * t;
          return [x, y];
        },
        size: [u => r * taper(u) * (1 - 0.32 * roll(u)), u => r * taper(u)],
        rot: u => -side * (calm ? 0.31 : 1.35) * u * (1 + side * knot * 0.26),
        p: { side, knot, flutes, reveal: u => ease.outCubic(clamp01(u * 4)) },
      });
      const y = side * 0.26 * r;
      fx.sprites({
        name: 'splinters', at: strain + side * 0.035, emit: 0.15, count: Math.ceil(chips * fx.intensity / 2),
        from: { shape: 'disc', at: [0, y], r: 0.12 * r },
        flight: { from3d: { shape: 'sphere', at: [0, y, 0], r: 0.12 * r }, tilt: side * 0.27, dragZ: 1.6 },
        dir: side > 0 ? 0.39 : Math.PI - 0.52, spread: 1.82, speed: [speed * power * 0.48, speed * power],
        life: [0.35, 0.63], drag: 2.1, spin: [-8 * power, 8 * power], gravity: 8.4,
        size: [thickness * 0.36, thickness * 0.74], aspect: [1.6, 3.2], sizeOver: u => 1 - u * u,
        sprite: 'shard', color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.mesh({
      name: 'wedges', geometry: 'shards', at: strain + 0.074, dur: 0.65, count: Math.ceil(chips * fx.intensity * 0.32),
      pos: [0, 0, 0.08 * r], radius: 0.14 * r, variation: 0.67, rot: knot,
      size: u => thickness * 1.74 * (1 - u ** 3), speed: speed * 0.58 * power, lift: 2.2 * power,
      gravity: 8, spin: 7 * power, drag: 1.5, color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.36, fallback: 'none',
    });
    fx.field({
      name: 'sawdust', at: strain * 0.49, emit: strain * 0.56, count: Math.round(2.5 * chips * fx.intensity),
      from3d: { shape: 'box', w: 0.13 * r, h: 1.22 * r, d: 0.35 * r }, sprite: 'mote',
      size: [0.018, 0.045], life: [0.23, 0.58], gravity: 4.6, drag: 3.1, speed: [0.4 * speed * power, speed * power],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'secondary'], glow: 0.13,
    });
    fx.signal('split', strain);
    fx.sound('pop', { at: strain * 0.32, volume: 0.38, pitch: 1.34 });
    fx.sound('hit', { at: strain, volume: 0.81, pitch: 1.08 });
    fx.feel({ at: strain, shake: 0.1, hitstop: 19 });
  };
}

export default defineEffect({
  id: 'destruction.newel-finial-split', title: 'Stair post finial cracking apart', category: 'destruction',
  use: 'Centre on the carved cap of a stair newel when it splits down the grain and sheds chips above the intact post.',
  find: {
    en: ['stair post finial cracking apart', 'newel cap splitting', 'banister ornament breaking', 'wooden acorn finial shattering'],
    zh: ['楼梯立柱顶饰开裂', '扶手柱头碎裂', '木雕柱帽裂成两半'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.36, extentMax: 3.16, center: [0, -0.46],
  kind: 'debris', objects: ['post', 'handrail', 'finial'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.26, about: 'Size of the turning and matching newel.' },
    rake: { default: 0.51, min: 0.24, max: 0.7, about: 'Rise of the handrail per unit of run.' },
    flutes: { default: 9, min: 4, max: 15, about: 'Number of carved grooves around the cap.' },
    strain: { default: 0.36, min: 0.22, max: 0.5, about: 'Seconds for the split to reach the neck.' },
    spread: { default: 1.34, min: 0.84, max: 1.84, about: 'Outward reach of each half as it rolls away.' },
    chips: { default: 18, min: 6, max: 36, about: 'Splinter count and amount of loose filling.' },
    speed: { default: 5.4, min: 3, max: 7, about: 'Launch speed of fragments in units per second.' },
    chipSize: { default: 0.115, min: 0.07, max: 0.17, about: 'Thickness of chips and broken wedges.' },
  },
  variants: {
    oak: { about: 'A broad oak knob cracks slowly into thick pieces.', colors: ['#b56730', '#482319', '#ffcc77'], params: { radius: 1.18, flutes: 5, strain: 0.49, chipSize: 0.16, chips: 10 } },
    porcelain: { about: 'A steep rail loses a pale glazed ornament in a spray of fine chips.', colors: ['#d9f6ff', '#274477', '#67bfda'], params: { rake: 0.68, chips: 35, speed: 6.7, chipSize: 0.08, strain: 0.23 } },
    looseCap: { about: 'A small loose cap parts close to its mounting with little debris.', params: { radius: 0.76, spread: 0.9, speed: 3.2, chips: 7 }, parts: { sawdust: { off: true } } },
  },
  build: turning(false), reduced: turning(true),
});

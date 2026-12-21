import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

type Control = 'count' | 'speed' | 'spread' | 'width' | 'length' | 'twist' | 'bend' | 'bits';

function build(fx: Fx<Control>) {
  const { count, speed, spread, width, length, twist, bend, bits } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const rush = speed * (calm ? 0.57 : 1);
  const turn = twist * (calm ? 0.22 : 1);
  const close = { size: keys([0, 1], [0.16, 0.8], [0.44, 0]) };
  const phase = fx.rand.angle();
  const recolourBlades = fx.recoloured('blades');
  const cut = fx.recoloured('stubble') ? 'primary' : 'good';
  const breadth = 1 + 0.85 * fx.look.edge;

  // The cut runs along the ground, pulling the last attached fibres into a ragged fork.
  for (let i = 0; i < 5; i++) {
    const side = (i - 2) * 0.095;
    const reach = fx.rand.range(0.42, 0.79) * length;
    const curve = fx.rand.range(-0.22, 0.22) * bend;
    const offset = fx.rand.range(-0.11, 0.06);
    const beat = phase + i * 1.43;
    fx.ribbon({
      name: 'stubble', space: 'ground', segments: 10, close: { size: close.size, alpha: close.size },
      path: (s, u) => {
        const wave = Math.sin(beat + u * Math.PI * 4 - 2 * s) * (calm ? 0.012 : 0.06);
        return [offset - s * (reach + wave), side * (0.65 + s) + s * (curve * s + wave)];
      },
      taper: s => (1 - s) ** 0.7 * (0.65 + 1.8 * s), width: width * 1.25,
      color: ['secondary', cut, cut, 'accent'], glow: 0,
    });
  }

  // Two banks peel away on opposite sides of the track; long tips turn over more slowly.
  for (const side of [-1, 1]) {
    const angle = Math.PI - 0.51 + side * 0.12 + fx.rand.range(-0.05, 0.05);
    fx.field({
      name: 'blades', sprite: 'petal', rate: count * 0.5 * fx.intensity, life: [0.64, 1],
      from3d: { shape: 'box', at: [-0.06, 0.09, side * 0.11], w: 0.17, h: 0.14, d: 0.22 },
      dir: angle, tilt: side * 0.19, spread, drag: 1.25, dragZ: 1.9,
      speed: [rush * 0.65, rush], gravity: 4.5 * (calm ? 0.58 : 1),
      flow: { strength: 0.29 * bend, scale: 0.55, scroll: 2, z: 0.32 * bend },
      size: [width * 0.8 * breadth, width * 1.35 * breadth], aspect: [2.65 * length / breadth, 4.9 * length / breadth],
      rot: 'velocity', spin: [-turn, turn], sizeOver: keys([0, 0], [0.1, 1], [0.54, 0.95], [0.83, 0.58], [1, 0]),
      color: recolourBlades
        ? (side < 0 ? ['primary', 'secondary', 'secondary'] : ['primary', 'primary', 'accent', 'accent'])
        : ['good', 'good', 'good', 'secondary'], glow: 0, close,
    });
  }

  // Torn ends tumble separately from the long leaves, exposing their brighter undersides.
  fx.field({
    name: 'splinters', sprite: 'triangle', rate: count * 0.55 * fx.intensity, life: [0.48, 1],
    from3d: { shape: 'sphere', at: [-0.1, 0.14, 0], r: 0.13 },
    dir: Math.PI - 0.64, spread: spread * 1.2, speed: [rush * 0.55, rush * 0.94], drag: 1.5,
    gravity: calm ? 2.8 : 5, flow: { strength: 0.4 * bend, z: 0.5 * bend, scale: 0.45 },
    size: [width * 0.65 * breadth, width * 1.1 * breadth], aspect: [1.6 * length / breadth, 3.4 * length / breadth],
    rot: 'velocity', spin: [-turn * 2.5, turn * 2.5], sizeOver: keys([0, 0], [0.13, 1], [0.56, 0.86], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0, close,
  });
  fx.sprites({
    name: 'chaff', sprite: 'shard', rate: bits * fx.intensity, life: [0.28, 0.5],
    from: { shape: 'disc', at: [-0.1, 0.1], r: 0.08 },
    flight: { from3d: { shape: 'sphere', at: [-0.1, 0.1, 0], r: 0.08 }, tilt: -0.16, flowZ: 0.45 },
    dir: Math.PI - 0.37, spread: spread * 1.15, speed: [rush * 0.67, rush * 1.16], drag: 1,
    gravity: calm ? 2.6 : 5.2, size: [width * 0.29, width * 0.6], aspect: [1.2, 2.7],
    spin: [-turn * 3, turn * 3], sizeOver: keys([0, 0], [0.18, 1], [0.65, 0.8], [1, 0]),
    color: ['primary', 'accent', 'secondary'], glow: 0, close,
  });
  fx.sound('hit', { volume: 0.12 });
}

export default defineEffect({
  id: 'trail.torn-grass', title: 'Torn grass trail', category: 'trail',
  use: 'Attach to a heel or wheel moving along +x to send torn grass blades streaming behind it until it stops.',
  find: {
    en: ['torn green blades streaming behind', 'grass clippings trail', 'running through tall grass', 'turf kicked up by tires', 'mower wake'],
    zh: ['草叶向后飞散', '奔跑带起碎草', '割草机草屑拖尾', '车轮卷起草叶'],
  },
  events: ['slide'], kind: 'spray', objects: [],
  timing: 'loop', duration: 2, attack: 0.14, release: 0.46, center: [-1.22, 0.32], extent: 1.98, extentMax: 2.85,
  params: {
    count: { default: 34, min: 16, max: 56, about: 'Long blades stripped per second.' },
    speed: { default: 5.3, min: 3.6, max: 6.7, about: 'Rearward launch speed of the grass.' },
    spread: { default: 0.65, min: 0.25, max: 0.95, about: 'Opening angle of the spray in radians.' },
    width: { default: 0.073, min: 0.05, max: 0.104, about: 'Half width of the cut blades.' },
    length: { default: 1, min: 0.65, max: 1.42, about: 'Length of each blade and its trailing fibres.' },
    twist: { default: 2.4, min: 0.4, max: 5, about: 'How fast the leaves turn in flight.' },
    bend: { default: 1, min: 0.3, max: 1.5, about: 'Curl in the cut tips and airborne stream.' },
    bits: { default: 42, min: 14, max: 75, about: 'Small flecks knocked loose per second.' },
  },
  variants: {
    freshCut: { about: 'A low, dense green spray of short lawn clippings.', colors: ['#65cf38', '#20682d', '#c6ee50'], params: { length: 0.66, count: 54, bits: 72, spread: 0.32 } },
    meadow: { about: 'Long wet blades roll lazily in a wide wake through tall grass.', colors: ['#74c945', '#176543', '#d0ec64'], params: { length: 1.39, count: 22, spread: 0.92, twist: 1, width: 0.09 }, speed: 0.82 },
    dryStraw: { about: 'Brittle golden straw shatters into chaff at speed.', colors: ['#e1ac47', '#945120', '#ffe697'], params: { speed: 6.3, bits: 74, width: 0.055, twist: 4.8 } },
  },
  build,
  reduced: build,
});

import { defineEffect, ease, keys } from '../../core/index.ts';
import { seedDisk } from '../../shapes/pressed-seed-disk.ts';

export default defineEffect({
  id: 'destruction.pressed-seed-disk-cracks',
  title: 'Pressed seed disk cracks',
  category: 'destruction',
  use: 'Play at the centre of a pressed seed cake when a split runs from the top rim across its face and knocks loose a handful of kernels.',
  find: {
    en: ['pressed seed disk cracks', 'crack a sesame brittle disc', 'compressed seed cake breaking apart', 'split a round grain cracker', 'seed wafer fracture'],
    zh: ['压制籽饼开裂', '芝麻饼裂开', '圆形种子饼碎裂', '芝麻脆饼掰开'],
  },
  events: ['hit.light', 'hit.heavy'],
  kind: 'branch',
  objects: ['cake'],
  timing: 'once',
  duration: 1.25,
  extent: 1.85,
  extentMax: 2.55,
  params: {
    radius: { default: 1.12, min: 0.82, max: 1.45, about: 'Radius of the intact disk in game units.' },
    grain: { default: 1.15, min: 0.8, max: 1.65, about: 'Size of the kernels packed into the face.' },
    teeth: { default: 1, min: 0.4, max: 1.45, about: 'Depth of the zigzags along the fracture.' },
    travel: { default: 0.3, min: 0.18, max: 0.45, about: 'Seconds for the crack to cross the cake.' },
    gap: { default: 0.125, min: 0.045, max: 0.19, about: 'How far each bank recoils as a share of the drawing half-width.' },
    count: { default: 19, min: 7, max: 36, about: 'Number of seeds kicked out by the snap.' },
    speed: { default: 3.8, min: 2.2, max: 5.3, about: 'Launch speed of the loose kernels in units per second.' },
  },
  variants: {
    sesame: { about: 'A thin honey wafer densely packed with small toasted sesame seeds.', colors: ['#c27a33', '#672e12', '#ffe7aa', '#fff7d5'], params: { grain: 0.82, travel: 0.2, count: 29 } },
    sunflower: { about: 'Large pale kernels split out of a broad dark sunflower cake.', colors: ['#977a50', '#342427', '#fff0b8', '#ffcf75'], params: { radius: 1.36, grain: 1.62, gap: 0.18, speed: 4.7 } },
    hairline: { about: 'A narrow slow fracture pries open a small biscuit with little scatter.', params: { radius: 0.86, travel: 0.44, gap: 0.045, count: 8, speed: 2.25, teeth: 0.58 }, speed: 0.86 },
  },
  build(fx) {
    const { radius, grain, teeth, travel, gap, count, speed } = fx.p as Record<
      'radius' | 'grain' | 'teeth' | 'travel' | 'gap' | 'count' | 'speed', number>;
    const salt = fx.rand.range(1, 27);
    const tilt = fx.rand.range(-0.25, 0.25);
    const snap = 0.13 + travel;
    const dur = 1.15;
    const span = radius * (1 + 0.12 * (Math.sqrt(fx.intensity) - 1)) / 0.745;
    const compression = keys([0, 0.88], [0.09, 1], [snap / dur, 0.94], [(snap + 0.09) / dur, 1.025], [0.67, 1]);
    const size = (u: number) => span * (1 - ease.smooth(Math.max(0, (u - 0.66) / 0.34)));
    const front = (u: number) => Math.min(1, Math.max(0, (u * dur - 0.13) / travel));
    const open = (u: number) => gap * (fx.reduced ? 0.58 : 1) * ease.outCubic(Math.min(1, Math.max(0, (u * dur - snap) / 0.22)));
    for (const fracture of [0, 1]) {
      fx.shape(seedDisk, {
        name: fracture ? 'fissure' : 'cake', dur, size: [size, u => size(u) * compression(u)], rot: tilt,
        color: 'primary', color2: 'secondary', color3: fracture ? 'core' : 'accent', glow: 0,
        p: { grain, teeth, front, gap: open, salt, fracture },
      });
    }
    // A first few hulls loosen at the entry notch; whole kernels follow the break.
    fx.sprites({
      name: 'crumbs', sprite: 'shard', at: 0.13, emit: travel * 0.6,
      from: { shape: 'point', at: [-(0.22 + tilt) * radius * 0.79, radius * 0.79] },
      count: Math.ceil(count * 0.44 * fx.intensity), life: [0.21, 0.38],
      dir: 1.57, spread: 2.5, speed: [0.48 * speed, 0.74 * speed], drag: 2.6, gravity: 6,
      size: [0.04, 0.082], aspect: [1, 1.55], spin: [-12, 12], sizeOver: u => 1 - u * u,
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'kernels', sprite: 'disc', at: snap - 0.04, emit: 0.09, count: count * fx.intensity,
      from: { shape: 'box', w: radius * 0.2, h: radius * 0.92 },
      life: [0.36, 0.51], dir: 1.57, spread: 4.1, speed: [speed * 0.82, speed * 1.28], drag: 1.75, gravity: 6,
      size: [0.05 * grain, 0.079 * grain], aspect: [1.45, 2.1], rot: [-3, 3], spin: [-10, 10],
      sizeOver: u => 1 - u ** 3, color: ['core', 'accent', 'primary'], glow: 0,
    });
    fx.feel({ at: snap, shake: 0.085, hitstop: 18 });
    fx.sound('hit', { at: 0.13, volume: 0.24, pitch: 1.8 });
    fx.sound('hit', { at: snap, volume: 0.5, pitch: 1.21 });
  },
});

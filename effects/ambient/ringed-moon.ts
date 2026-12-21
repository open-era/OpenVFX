import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { lunarBands, lunarFace } from '../../shapes/ringed-moon.ts';

type Params = 'radius' | 'reach' | 'width' | 'opening' | 'tilt' | 'count' | 'precession' | 'relief';

// The orbit plane lies in space, its normal facing the default view: local right, height and depth axes.
const ORBIT_PLANE: Vec3 = [0, 0.427, 0.904];
// Depth of the back (drawn behind the moon) and front (drawn over it) halves of each belt in space.
const BELT_Z: Record<'outerRing' | 'innerRing' | 'stones', readonly [number, number]> = {
  outerRing: [-0.009, 0.009],
  innerRing: [-0.003, 0.003],
  stones: [-0.006, 0.006],
};

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const size = Math.sqrt(fx.intensity);
  const shift = fx.rand.next() * TAU;
  const angle = (u: number) => shift + (calm ? 0 : TAU * u);
  const rot = (u: number) => p.tilt + (calm ? 0 : p.precession * Math.sin(angle(u)));
  const close = { size: keys([0, 1], [0.18, 0.96], [0.58, 0.2], [0.85, 0]) };
  const dur = 6;
  function belts(side: number) {
    for (const name of ['outerRing', 'innerRing', 'stones'] as const) {
      const inner = name === 'innerRing';
      const stones = name === 'stones';
      const tint = fx.recoloured(name);
      const opening = (u: number) => p.opening + (calm ? 0 : p.precession * 0.22 * Math.cos(angle(u)));
      fx.shape(lunarBands, {
        name, dur, close, size: size * p.reach * (inner ? 0.74 : 1) / 0.84,
        pos: [0, 0, BELT_Z[name][side > 0 ? 0 : 1]], facing: ORBIT_PLANE,
        color: stones ? 'accent' : 'primary', color2: stones ? 'core' : 'secondary', color3: 'accent',
        glow: 0,
        p: {
          side, opening, tilt: rot, width: p.width * (inner ? 0.84 : 1), phase: (u) => angle(u) * (inner ? 2 : 1),
          shade: tint ? 0.9 : 0.24, grains: stones ? 1 : 0, count: Math.round(p.count),
        },
      });
    }
  }
  belts(1);
  fx.shape(lunarFace, {
    name: 'moon', size: size * p.radius / 0.86, dur, close, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { relief: p.relief, libration: (u) => 0.15 * Math.sin(angle(u)) },
  });
  belts(-1);
  fx.sound('portal', { loop: true, pitch: 0.55, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.ringed-moon',
  title: 'Dark rings around a moon',
  category: 'ambient',
  use: 'Place at the centre of a cratered moon in a night sky or star map for two dark rings with orbiting stones.',
  find: {
    en: ['dark rings around moons', 'ringed moon', 'lunar orbit', 'planet with rings', 'cratered satellite'],
    zh: ['月亮暗环', '带环月球', '行星环', '卫星轨道', '月球陨石坑'],
  },
  events: [],
  timing: 'loop',
  duration: 6,
  release: 0.65,
  extent: 2.25,
  extentMax: 2.75,
  kind: 'orbit',
  objects: ['moon'],
  params: {
    radius: { default: 1.07, min: 0.75, max: 1.18, about: 'Radius of the moon in world units.' },
    reach: { default: 2, min: 1.77, max: 2.42, about: 'Radius of the outer orbit in world units.' },
    width: { default: 0.068, min: 0.039, max: 0.091, about: 'Thickness of both rings relative to their orbit.' },
    opening: { default: 0.34, min: 0.22, max: 0.5, about: 'Ratio of the short axis to the long axis of each orbit.' },
    tilt: { default: 0.38, min: -0.76, max: 0.86, about: 'Mean angle of the ring plane in radians.' },
    count: { default: 5, min: 2, max: 10, about: 'Number of small stones following the outer orbit.' },
    precession: { default: 0.14, min: 0.03, max: 0.32, about: 'Amplitude of the slow rocking of the ring plane.' },
    relief: { default: 0.9, min: 0, max: 1, about: 'Depth of the impact craters, with 0 for a smooth sphere.' },
  },
  variants: {
    lightRing: {
      about: 'A thin light ring circles a smooth blue sphere for a navigation marker.',
      colors: ['#5484dc', '#25316d', '#a9edff'],
      params: { width: 0.039, relief: 0, tilt: -0.35, reach: 1.82, precession: 0.05 },
      parts: { outerRing: { colors: ['#ffffff', '#affaff', '#ffffff'] }, innerRing: { off: true }, stones: { off: true } },
    },
    ember: {
      about: 'Thick copper bands and a dense train of rocks surround a hot volcanic satellite.',
      colors: ['#fd672d', '#87215a', '#ffd27a'],
      params: { tilt: 0.75, count: 10, radius: 0.88, width: 0.086, opening: 0.46 },
    },
    ice: {
      about: 'A wide belt of pale ice floats almost edge on around a small frozen moon.',
      colors: ['#e1ffff', '#4982cc', '#86fff8'],
      params: { radius: 0.77, reach: 2.34, tilt: -0.08, count: 3, opening: 0.24, width: 0.041 },
      speed: 0.65,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

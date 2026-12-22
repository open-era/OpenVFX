import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunFace, sunPeel, sunRays } from '../../shapes/sun-rings.ts';

type Params = 'radius' | 'reach' | 'count' | 'width' | 'peel' | 'rays' | 'length' | 'grain';
const period = 5;

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next() * TAU;
  const phase = (u: number) => seed + (calm ? 0 : u * TAU);
  const close = { size: keys([0, 1], [0.16, 0.92], [0.57, 0.27], [0.83, 0]) };
  const count = Math.round(p.count);
  const fixed = calm || p.peel === 0;
  const box = p.reach / 0.82;
  const ringPlanes: readonly (readonly [number, number, number])[] = [
    [0.18, 0.42, 0.89],
    [0.32, -0.34, 0.88],
    [-0.16, 0.54, 0.83],
    [0.42, 0.18, 0.89],
    [0.1, -0.38, 0.92],
    [0.08, 0.62, 0.78],
  ];
  fx.shape(sunRays, {
    name: 'rays', dur: period, size: k * p.radius / 0.45, pos: [0, 0, -0.04 * k * p.radius], facing: 'upright', close,
    color: 'secondary', color2: 'accent', glow: 0.48,
    p: { phase, rays: Math.round(p.rays), length: p.length },
  });
  for (let i = 0; i < count; i++) {
    const offset = (i + 0.5) / count;
    const origin = seed + i * 2.4;
    const age = (u: number) => fixed ? offset : (u + offset) % 1;
    const zRing = ((i / Math.max(1, count - 1)) - 0.5) * 0.24 * k * p.radius * (count === 1 ? 0 : 1);
    fx.shape(sunPeel, {
      name: 'rings', dur: period, close, size: k * box, glow: 0.55,
      pos: [0, 0, zRing], facing: ringPlanes[i % ringPlanes.length]!,
      color: 'primary', color2: 'accent', color3: 'core',
      p: {
        age, angle: u => origin + (fixed ? 0 : age(u) * 2.7),
        start: p.radius * 1.2 / box, reach: 0.82, width: p.width / box,
        peel: fixed ? 0 : p.peel,
      },
    });
  }
  fx.shape(sunFace, {
    name: 'sun', dur: period, size: k * p.radius / 0.84, close,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
    p: { phase, grain: p.grain },
  });
  fx.sound('portal', { pitch: 0.72, volume: 0.13, loop: true });
}

export default defineEffect({
  id: 'ambient.sun-rings',
  title: 'Peeling light rings around a sun',
  category: 'ambient',
  kind: 'rings',
  objects: ['sun'],
  use: 'Place at the centre of a sun in a sky or star map to send curling rings of light out from its rim.',
  find: {
    en: ['peeling light rings around sun', 'solar halo', 'sun shedding rings', 'rippling corona', 'stellar light waves'],
    zh: ['太阳剥离光环', '日晕', '太阳光环向外扩散', '日冕光波', '恒星光圈'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: period,
  release: 0.7,
  extent: 2.6,
  extentMax: 3.4,
  params: {
    radius: { default: 0.78, min: 0.52, max: 0.95, about: 'Radius of the solar disc in world units.' },
    reach: { default: 2.1, min: 1.74, max: 2.75, about: 'Distance from the centre to the last unfurling ring.' },
    count: { default: 4, min: 1, max: 6, about: 'Number of light shells shed per cycle, rounded to a whole number.' },
    width: { default: 0.085, min: 0.038, max: 0.14, about: 'Thickness of a band of light in world units.' },
    peel: { default: 0.9, min: 0, max: 1, about: 'How widely the seams open as the rings lift, with 0 for stationary closed halos.' },
    rays: { default: 17, min: 8, max: 26, about: 'Number of pointed rays around the sun, rounded to a whole number.' },
    length: { default: 0.25, min: 0.09, max: 0.41, about: 'Length of the largest rays as a fraction of the corona box radius.' },
    grain: { default: 0.74, min: 0, max: 1.4, about: 'Contrast of moving solar granules, with 0 for a smooth disc.' },
  },
  variants: {
    frozen: {
      about: 'A single faint ice-blue halo hangs still around a pale winter sun.',
      params: { count: 1, peel: 0, width: 0.043, reach: 2.65, length: 0.11, grain: 0.25 },
      colors: ['#ffd477', '#ff994a', '#ffefa6', '#fffde2'],
      parts: { rings: { colors: ['#86b5ef', '#b8edff', '#e9ffff'], opacity: 0.5 } },
      speed: 0.5,
    },
    icyWindow: {
      about: 'A pale blue halo widens from the rim of a round frosted window.',
      params: { radius: 0.95, reach: 1.8, count: 1, width: 0.13, peel: 0.025, grain: 0.58 },
      colors: ['#72bce2', '#c8f4ff', '#a3efff', '#f3ffff'],
      parts: { rays: { off: true }, sun: { colors: ['#6dbadc', '#264769', '#edffff'], size: 1.25, opacity: 0.32 } },
      speed: 0.8,
    },
    flare: {
      about: 'Two broad copper arcs peel away from a fierce, long-rayed sun during a solar storm.',
      params: { count: 2, width: 0.14, peel: 1, rays: 11, length: 0.4, grain: 1.3 },
      colors: ['#ffab34', '#ed4223', '#ff7533', '#fff3ad'], speed: 1.5,
    },
    pulsar: {
      about: 'Tightly spaced violet waves stream from a small star for a deep-space beacon.',
      params: { count: 6, radius: 0.54, width: 0.054, peel: 0.42, reach: 2.6, rays: 8 },
      colors: ['#78deff', '#5954ec', '#d978ff', '#edffff'], speed: 1.25,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { mirrorSword } from '../../shapes/mirror-sword.ts';

export default defineEffect({
  id: 'water.blade-mirror',
  title: 'Rippling sword reflection',
  category: 'water',
  use: 'Place at the waterline when a sword tip touches still water and ripples break its reflection.',
  find: {
    en: ['rippling blade water mirror', 'sword reflection in water', 'sword tip pond ripples', 'mirrored blade', 'blade touches lake'],
    zh: ['水镜剑影', '水中剑倒影', '剑尖点水', '剑影涟漪'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8, extent: 2.1, extentMax: 2.75,
  elemental: true, kind: 'reflect', objects: ['sword', 'reflection'],
  params: {
    length: { default: 2, min: 1.45, max: 2.55, about: 'Length of the sword from point to pommel in units.' },
    breadth: { default: 1, min: 0.66, max: 1.55, about: 'Width of the steel blade relative to its hilt.' },
    tilt: { default: 0.39, min: -0.68, max: 0.72, about: 'Lean of the sword from vertical in radians.' },
    depth: { default: 0.75, min: 0.5, max: 0.95, about: 'Vertical reach of the reflection relative to the sword.' },
    chop: { default: 0.052, min: 0.012, max: 0.115, about: 'Sideways displacement of the reflected steel in the waves.' },
    radius: { default: 1.86, min: 1.2, max: 2.5, about: 'Distance the leading ripple travels across the surface.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of crests spreading from the point.' },
    spread: { default: 0.23, min: 0.14, max: 0.36, about: 'Depth of each ripple ellipse relative to its radius.' },
    pace: { default: 1, min: 0.65, max: 1.35, about: 'Speed of the undulations in the mirrored blade.' },
  },
  variants: {
    stillPond: {
      about: 'An upright narrow sword and a nearly unbroken reflection in a quiet pond.',
      params: { tilt: 0.04, breadth: 0.72, depth: 0.93, chop: 0.012, count: 2, pace: 0.68 }, speed: 0.78,
    },
    storm: {
      about: 'A broad blade striking from the left sends a tight train of waves across rough water.',
      params: { tilt: -0.62, chop: 0.105, count: 6, breadth: 1.45, spread: 0.32, pace: 1.3 }, speed: 1.22,
    },
    sunset: {
      about: 'A short sword over a wide, shallow pool with copper and rose highlights.',
      colors: ['#ff9753', '#832861', '#ff5180', '#fff1b0'],
      params: { length: 1.55, radius: 2.4, spread: 0.16, depth: 0.6, tilt: 0.68 },
    },
  },
  build(fx) {
    const { length, breadth, tilt, depth, chop, radius, count, spread, pace } = fx.p as
      Record<'length' | 'breadth' | 'tilt' | 'depth' | 'chop' | 'radius' | 'count' | 'spread' | 'pace', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lean = tilt + 0.045 * Math.sin(phase);
    const calm = fx.reduced;
    const open = keys([0, 0.12], [0.1, 0.95], [0.16, 1], [0.65, 1], [0.78, 0.85], [0.98, 0]);
    const span = (u: number) => length * k * open(u) / 0.957;
    const steel = { tilt: lean, breadth, shine: (u: number) => calm ? 0.54 : 1.45 * u - 0.08 };
    fx.shape(mirrorSword, {
      name: 'reflection', dur: 1.62, size: [span, u => span(u) * depth],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { ...steel, image: 1, chop: u => chop * (calm ? 0.35 : 1.22 - 0.75 * u),
        phase: u => phase + u * pace * (calm ? 2 : 15) },
    });
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const start = phase + i * 2.4;
      const r = radius * k * (1 - 0.44 * f);
      const weight = k * (0.142 - 0.038 * f);
      const recede = keys([0, 1], [0.42, 1], [0.78, 0.5], [0.93, 0]);
      fx.ribbon({
        name: 'ripples', at: 0.08 + 0.64 * f, dur: 1.28 - 0.25 * f,
        path: (s, u) => {
          const a = start + s * Math.PI * 2;
          const reach = r * (calm ? 0.62 + 0.3 * u : 0.05 + 0.95 * ease.out(u));
          return [reach * Math.cos(a), reach * spread * Math.sin(a)];
        },
        width: u => weight * recede(u) * (0.35 + 0.65 * Math.min(1, 7 * u)),
        taper: s => 0.68 + 0.32 * Math.sin(6 * Math.PI * s),
        color: i % 2 ? ['accent', 'primary', 'core', 'accent'] : ['primary', 'secondary', 'accent', 'primary'], glow: 0.32,
      });
    }
    fx.shape(mirrorSword, {
      name: 'sword', dur: 1.62, size: span, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.18, p: steel,
    });
    fx.sprites({
      name: 'drops', at: 0.12, sprite: 'mote', count: Math.round(n * 2.5 * fx.intensity), life: [0.28, 0.55],
      dir: Math.PI / 2, spread: 2.75, speed: [1.2 * k, 3.4 * k], gravity: 9 * k, drag: 1.2,
      size: [0.04 * k, 0.08 * k], sizeOver: fall(0.32), color: ['core', 'primary', 'accent'], glow: 0.42,
    });
    fx.sound('hit', { at: 0.12, volume: 0.3 });
  },
});

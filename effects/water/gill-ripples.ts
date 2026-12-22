import { defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

const params = {
  radius: { default: 1.68, min: 1.24, max: 2.2, about: 'Reach of the outermost crest from the centre.' },
  count: { default: 3, min: 2, max: 5, about: 'Number of breaths that disturb the water.' },
  span: { default: 2.32, min: 1.5, max: 3.14, about: 'Arc of each half wave in radians.' },
  depth: { default: 0.69, min: 0.48, max: 0.94, about: 'Depth of the ripple relative to its width.' },
  width: { default: 0.16, min: 0.105, max: 0.205, about: 'Thickness of a fresh wave front.' },
  flutter: { default: 0.16, min: 0.06, max: 0.26, about: 'How far each gill cover opens.' },
  interval: { default: 0.58, min: 0.43, max: 0.69, about: 'Seconds between the first and last breath.' },
};

function breathe(fx: Fx<keyof typeof params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(p.count);
  const phase = fx.rand.next() * TAU;
  const folds = fade(0.09, 0.25);
  const wave = fade(0.12, 0.52);

  for (const side of [-1, 1]) {
    const delay = side > 0 ? 0.024 : 0;
    // The hinge stays put while the free edge bows out, tip following base.
    for (let j = 0; j < 3; j++) {
      fx.ribbon({
        name: 'gills', space: 'ground', at: delay + j * 0.021, dur: p.interval + 0.4,
        head: 1, segments: 10,
        path(s, u) {
          const beat = (u * (p.interval + 0.4) - 0.066 * s - 0.032) * (n - 1) / p.interval + 0.5;
          const open = calm ? 0.46 : (0.5 - 0.5 * Math.cos(TAU * beat)) ** 2;
          const arch = Math.sin(Math.PI * s);
          const x = 0.082 + 0.09 * j + 0.1 * s + (0.073 + p.flutter * open * (0.5 + j * 0.25)) * arch;
          return [k * side * x, k * (0.38 - s * 0.7 - j * 0.055)];
        },
        width: u => k * (0.104 + 0.025 * j) * folds(u),
        taper: s => Math.sin(Math.PI * s) ** 0.68,
        color: j === 2 ? ['accent', 'primary', 'core'] : ['secondary', 'accent', 'primary'],
        glow: 0.22,
      });
    }

    for (let i = 0; i < n; i++) {
      const at = 0.05 + delay + p.interval * i / (n - 1);
      const dur = 0.92;
      const bend = phase + i * 1.9 + side;
      const crest = (s: number, u: number, offset: number): Vec2 => {
        const arc = 1 - 0.72 * Math.max(0, (u - 0.62) / 0.38) ** 2;
        const a = (s - 0.5) * p.span * arc;
        const progress = calm ? 0.47 + u * 0.29 : ease.out(u);
        const ripple = 0.041 * Math.sin(5 * a + bend + progress * 3);
        const r = k * (0.48 + (p.radius - 0.48) * progress + ripple + offset);
        return [side * Math.cos(a) * r, Math.sin(a) * r * p.depth];
      };
      const thickness = k * p.width * (1 - i * 0.055);
      fx.ribbon({
        name: 'ripples', space: 'ground', at, dur, segments: 22, head: 1,
        path: (s, u) => crest(s, u, 0),
        width: u => thickness * wave(u) ** (1 - 0.34 * fx.look.solid) * (1 + fx.look.solid * 0.25),
        taper: s => Math.sin(Math.PI * s) ** 0.48,
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.32,
      });
      for (const start of [0.1, 0.61]) {
        const length = 0.17 + fx.rand.next() * 0.13;
        fx.ribbon({
          name: 'reflections', space: 'ground', at, dur, segments: 7, head: 1,
          path: (s, u) => crest(start + s * length, u, -p.width * (0.58 + 0.88 * u)),
          width: u => thickness * 0.63 * wave(u),
          taper: s => Math.sin(Math.PI * s) ** 0.6,
          color: ['accent', 'core', 'primary'], glow: 0.48,
        });
      }
    }
  }
  for (let i = 0; i < n; i++) {
    fx.sound('pop', { at: 0.08 + i * p.interval / (n - 1), pitch: 1.3 - 0.1 * i, volume: 0.19 });
  }
}

export default defineEffect({
  id: 'water.gill-ripples',
  title: 'Fluttering gill ripples',
  category: 'water',
  kind: 'rings',
  objects: ['gills'],
  use: 'Place between the gills of a resting fish as its breathing stirs the surface.',
  find: {
    en: ['fluttering gill water ripples', 'fish breathing', 'gill flutter', 'paired ripple arcs'],
    zh: ['鱼鳃扇动水波', '鱼呼吸', '水面涟漪'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.74,
  extent: 1.79,
  extentMax: 2.32,
  params,
  variants: {
    layered: {
      about: 'Four overlapping rings widen across a quiet pool.',
      parts: { gills: { off: true } }, params: { count: 4, span: 3.14, depth: 0.78, interval: 0.68 },
      colors: ['#42ccf8', '#246ab0', '#89ffed'], speed: 0.78,
    },
    panting: {
      about: 'Rapid gill beats push short choppy waves out to either side.',
      params: { count: 4, radius: 1.31, span: 1.69, flutter: 0.25, depth: 0.87 }, speed: 1.28,
    },
    twilight: {
      about: 'Two wide violet swells mark a slow breath at dusk.',
      params: { count: 2, depth: 0.51, width: 0.145, radius: 2.03, flutter: 0.1 },
      colors: ['#a58cff', '#6049cf', '#ff98c9'], speed: 0.72,
    },
    grainyShimmer: {
      about: 'Cool teal water glitters in grainy flecks across the fluttering gill slits while smooth arcs spread out.',
      colors: ['#2fe3cf', '#0d6f96', '#c8fff4', '#f4ffff'],
      glow: 1.3,
      params: { flutter: 0.26, interval: 0.46, width: 0.175 },
      parts: {
        gills: {
          colors: [
            { at: 0, color: '#f4ffff' }, { at: 0.1, color: '#075a70' },
            { at: 0.2, color: '#6fe8dc' }, { at: 0.3, color: '#ffffff' },
            { at: 0.4, color: '#075a70' }, { at: 0.5, color: '#b8fff4' },
            { at: 0.6, color: '#075a70' }, { at: 0.7, color: '#ffffff' },
            { at: 0.8, color: '#2a9fb0' }, { at: 0.9, color: '#d8fffa' },
            { at: 1, color: '#f4ffff' },
          ],
          blend: 'add', glow: 2, size: 1.12, speed: 1.28,
        },
        ripples: { opacity: 0.95 },
      },
    },
  },
  build(fx) { breathe(fx, false); },
  reduced(fx) { breathe(fx, true); },
});

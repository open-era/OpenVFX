import { clamp01, defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

const duration = 1.65;
const bell = (s: number) => Math.sin(Math.PI * clamp01(s));

function paint(calm: boolean) {
  return function build(fx: Fx) {
    const { height, bend, girth, foliage, span, rise, glints } = fx.p as Record<
      'height' | 'bend' | 'girth' | 'foliage' | 'span' | 'rise' | 'glints', number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const start = 0.11;
    const travel = calm ? 1.04 : rise;
    const offset = fx.rand.range(-0.05, 0.05);
    const stem = (s: number) => bend * Math.sin(s * 6.1) + offset * s;
    const stemZ = (s: number) => (bend * 0.9 + girth * 0.55) * Math.sin(s * 4.8) * Math.min(1, s * 3);
    const bodyTime = duration * 0.93;
    const body = fade(0.1, 0.23);
    const point = (s: number): [number, number, number] => [stem(s), height * s, stemZ(s)];
    const front = (u: number) => u - 0.036 * Math.sin(2 * Math.PI * u);
    const band = calm ? span * 1.6 : span;
    const leafZ = [0.68, -0.58, 0.82, -0.72, 0.45] as const;

    // Each leaf spirals out around the 3D stem with a cupped blade and offset midrib that catches the passing light.
    for (let i = 0; i < 5; i++) {
      const node = 0.18 + i * 0.17;
      const side = i % 2 ? 1 : -1;
      const zDir = leafZ[i] ?? 0;
      const length = foliage * (1.08 - i * 0.10) * fx.rand.range(0.92, 1.08);
      const lift = length * (0.44 + 0.08 * i);
      const blade = (s: number): [number, number, number] => [
        stem(node) + side * length * s,
        height * node + lift * s + length * (0.115 * bell(s) - 0.06 * Math.sin(2 * Math.PI * s)),
        stemZ(node) + zDir * length * s,
      ];
      const leaf = (u: number) => length * body(u);
      fx.ribbon({ name: 'leaves', dur: bodyTime, path: blade, head: 1, tail: 0, segments: 18,
        width: u => 0.43 * leaf(u), taper: s => bell(s) ** 0.85,
        color: ['secondary', 'good', 'accent'], glow: 0 });
      fx.ribbon({ name: 'leaves', dur: bodyTime, path: blade, head: 0.94, tail: 0, segments: 14,
        width: u => 0.064 * leaf(u), taper: s => 1 - s, color: 'primary', glow: 0.1 });
      fx.ribbon({ name: 'veins', at: start + travel * node, dur: calm ? 0.38 : 0.29,
        path: blade, head: u => Math.min(1, u * 1.6), tail: u => u * u, segments: 14,
        width: u => length * 0.115 * bell(u) * k, taper: s => 1 - 0.6 * s,
        color: ['gold', 'gold', 'core'], glow: 0.45 });
    }

    const taper = (s: number) => (1 - 0.46 * s) * Math.min(1, (1 - s) * 16);
    fx.ribbon({ name: 'stem', dur: bodyTime, path: point, head: 1, tail: 0, segments: 36,
      width: u => girth * body(u), taper, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'stem', dur: bodyTime, head: 1, tail: 0, segments: 36,
      path: (s, u) => [stem(s) - 0.14 * taper(s) * girth * body(u), height * s, stemZ(s) + 0.18 * taper(s) * girth * body(u)],
      width: u => girth * 0.61 * body(u), taper, color: ['good', 'good', 'primary'], glow: 0 });

    // Sample a moving window of the 3D stem, keeping the gradient attached to the reflection.
    const trace = (s: number, u: number): [number, number, number] => {
      const p = point(clamp01(front(u) - band * (1 - s)));
      return [p[0], p[1], p[2] + 0.22 * girth];
    };
    const envelope = fade(0.1, 0.15);
    const shine = (u: number) => girth * k * envelope(u);
    fx.ribbon({ name: 'sheen', at: start, dur: travel, path: trace, head: 1, tail: 0, segments: 22,
      width: u => 1.38 * shine(u), taper: s => bell(s * 0.68) ** 0.8,
      color: ['primary', 'gold', 'gold', 'gold'], glow: 0.18 });
    fx.ribbon({ name: 'sheen', at: start, dur: travel, head: 1, tail: 0, segments: 14,
      path: (s, u) => trace(0.42 + s * 0.58, u), width: u => 0.47 * shine(u),
      taper: s => bell(s * 0.75), color: ['gold', 'core', 'gold'], glow: 0.58 });
    if (soft) fx.shape(glow, { name: 'sheen', at: start, dur: travel,
      pos: u => { const p = point(front(u)); return [p[0], p[1], p[2] + 0.26 * girth]; },
      size: u => 3.7 * shine(u), alpha: 0.68, color: 'gold', color2: 'gold', glow: 0.85 });

    // A broad horizontal reflection turns into a four-point glint at the shoot tip.
    for (let axis = 0; axis < 2; axis++) {
      fx.ribbon({ name: 'glint', at: start, dur: travel + 0.24, head: 1, tail: 0, segments: 16,
        path: (s, u) => {
          const t = front(Math.min(1, u * (travel + 0.24) / travel));
          const d = (2 * s - 1) * shine(u) * (axis ? 1.15 : 2.25) * (0.8 + 0.5 * t);
          return [stem(t) + (axis ? d * 0.14 : d), height * t + (axis ? d : -0.14 * d), stemZ(t) + 0.28 * girth];
        }, width: u => shine(u) * 0.85, taper: s => (1 - Math.abs(2 * s - 1)) ** 2.5,
        color: ['gold', 'core', 'gold'], glow: 0.5 });
    }
    const count = Math.max(1, Math.round(glints * k * (calm ? 0.4 : 1)));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const s = front(t);
      const x = stem(s) + fx.rand.sign() * fx.rand.range(0.12, 0.49);
      const y = s * height + fx.rand.range(-0.04, 0.09);
      const z = stemZ(s) + fx.rand.range(-0.46, 0.46);
      const r = fx.rand.range(0.085, 0.17) * k;
      for (let axis = 0; axis < 2; axis++) {
        fx.ribbon({ name: 'flecks', at: start + travel * t, dur: 0.32, head: 1, tail: 0, segments: 6,
          path: (a, u) => [x + (axis ? 0 : 0.78 * r * (2 * a - 1) * bell(u)),
            y + (axis ? r * (2 * a - 1) * bell(u) : 0), z],
          width: u => r * bell(u) * 0.6, taper: a => (1 - Math.abs(2 * a - 1)) ** 2,
          color: 'gold', glow: 0.36 });
      }
    }
    fx.sound('rise', { at: start, pitch: 1.32, volume: 0.42 });
  };
}

export default defineEffect({
  id: 'light.golden-stem-sheen', title: 'Gold sheen rising up a stem', category: 'light',
  use: 'Play at the root of a plant when a growth spell lights its stem from base to tip.',
  find: {
    en: ['gold sheen rising up stem', 'golden light climbing a plant stalk', 'leaf veins shimmer', 'enchanted sprout', 'crop growth glint'],
    zh: ['金光沿茎上升', '植物茎秆泛金光', '叶脉闪光', '作物生长', '幼苗发光'],
  },
  events: ['spell.cast', 'spawn'], timing: 'once', duration, center: [0, 1.55], extent: 1.92, extentMax: 2.55,
  kind: 'sweep', objects: ['leaves', 'stem'],
  params: {
    height: { default: 3, min: 2.3, max: 3.65, about: 'Height of the shoot above its root.' },
    bend: { default: 0.16, min: 0, max: 0.34, about: 'Sideways curve of the stalk, with 0 for a straight stem.' },
    girth: { default: 0.17, min: 0.11, max: 0.24, about: 'Base width of the stalk and its travelling reflection.' },
    foliage: { default: 0.99, min: 0.62, max: 1.24, about: 'Length of the leaves and the shine along their ribs.' },
    span: { default: 0.34, min: 0.16, max: 0.62, about: 'Fraction of the stem lit behind the moving glint.' },
    rise: { default: 0.98, min: 0.65, max: 1.12, about: 'Seconds for the glint to climb to the tip.' },
    glints: { default: 9, min: 3, max: 15, about: 'Number of little reflections beside the stem.' },
  },
  variants: {
    seedling: { about: 'A quick glimmer on a small shoot for a newly planted seed.',
      scale: 0.78, speed: 1.25, params: { height: 2.35, foliage: 0.69, glints: 4, span: 0.2 } },
    moonvine: { about: 'A long silver sweep up a winding blue vine for a night garden.',
      colors: ['#85ceff', '#434891', '#f1fbff'], params: { bend: 0.33, height: 3.42, span: 0.56, rise: 1.12 } },
    harvest: { about: 'A thick amber stalk scatters glints when a crop is ready to pick.',
      colors: ['#ffbc39', '#ac4a14', '#fff2ab'], params: { girth: 0.23, glints: 15, foliage: 1.2, bend: 0.06 } },
    mushroomStalk: { about: 'A pale glow climbs a thick bare stalk for a mushroom.',
      colors: ['#b6ffdc', '#446b5e', '#f4fff0'], glow: 1.3, params: { height: 2.35, bend: 0, girth: 0.24, span: 0.62, rise: 1.12, glints: 3 },
      parts: { leaves: { off: true }, veins: { off: true } } },
  },
  build: paint(false), reduced: paint(true),
});

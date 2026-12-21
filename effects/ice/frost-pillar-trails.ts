import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const unit = (v: number) => Math.max(0, Math.min(1, v));

type Controls = 'count' | 'height' | 'span' | 'girth' | 'rise' | 'curl' | 'chips';

export default defineEffect({
  id: 'ice.frost-pillar-trails',
  title: 'Frost pillars shedding trails',
  category: 'ice',
  use: 'Play at the centre of a freeze strike to sprout a crown of ice pillars that shed curling trails of frost.',
  find: {
    en: ['sprouting frost pillars shedding trails', 'rising ice columns with curling wakes', 'crystal spires shedding frost', 'ice pillars erupt from the ground'],
    zh: ['冰柱破土而出', '寒冰柱升起拖尾', '冰晶柱散落冰屑', '冰柱卷曲霜迹'],
  },
  events: ['hit.heavy'],
  timing: 'once', elemental: true, duration: 1.56,
  center: [0, 1.34], extent: 2.65, extentMax: 3.6,
  kind: 'wave', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of pillars breaking through the ground.' },
    height: { default: 3.16, min: 2.2, max: 3.85, about: 'Height of the central crystal.' },
    span: { default: 1.43, min: 1.08, max: 1.94, about: 'Distance out to the last pair of pillars.' },
    girth: { default: 0.58, min: 0.38, max: 0.75, about: 'Width of the largest prismatic face.' },
    rise: { default: 0.27, min: 0.16, max: 0.4, about: 'Seconds from ground break to full height.' },
    curl: { default: 0.86, min: 0.45, max: 1.26, about: 'Outward reach of the frost streamers.' },
    chips: { default: 9, min: 4, max: 16, about: 'Number of loose splinters flung from each tip.' },
  },
  variants: {
    trident: { about: 'Three tall narrow spires pierce a single target.', params: { count: 3, height: 3.75, girth: 0.43, span: 1.1, rise: 0.17 } },
    barricade: { about: 'A wide bank of squat crystals grows slowly across a path.', params: { count: 7, height: 2.28, span: 1.9, girth: 0.73, rise: 0.39, curl: 0.51 } },
    aurora: { about: 'Long violet and mint streamers peel away in a shower of glinting fragments.', colors: ['#6ddfff', '#6145c9', '#77ffca', '#eeffff'], params: { chips: 16, curl: 1.25 }, speed: 0.82 },
  },
  build(fx) {
    const { count, height, span, girth, rise, curl, chips } = fx.p as Record<Controls, number>;
    const n = Math.round(count), power = Math.sqrt(fx.intensity);
    const calm = fx.reduced, lift = calm ? 0.41 : rise;
    const flat = fx.look.solid > 0;
    const details: Array<() => void> = [], debris: Array<() => void> = [];
    const spread = (u: number) => (0.12 + 0.88 * ease.outCubic(unit(u * 2.7))) * (1 - ease.inOut(unit((u - 0.68) / 0.32)));
    fx.shape(ring, {
      name: 'frostLine', space: 'ground', dur: 1.24,
      size: [u => (span + girth) * 1.15 * spread(u), u => girth * 1.2 * spread(u)],
      color: 'secondary', color2: 'accent', glow: 0.18, p: { radius: 0.83, width: u => 0.15 - 0.08 * u, bloom: 0.32 },
    });
    // The outside pair sits further back. Work towards the front so the tallest prism occludes its neighbours.
    for (let j = n - 1; j >= 0; --j) {
      const lane = (j % 2 ? -1 : 1) * (2 * Math.floor((j + (n % 2)) / 2) + (1 - n % 2)) / (n - 1);
      const distance = Math.abs(lane), side = Math.sign(lane) || fx.rand.sign();
      const x = span * lane, z = distance * 0.32 + fx.rand.range(-0.07, 0.07);
      const at = 0.025 + distance * (calm ? 0.07 : 0.25) + fx.rand.range(0, 0.035);
      const dur = 1.22 - 0.14 * distance + fx.rand.range(-0.035, 0.035);
      const h = height * (1 - 0.43 * distance) * fx.rand.range(0.93, 1.03);
      const w = girth * (1 - distance * 0.24) * fx.rand.range(0.9, 1.09) * power;
      const grow = (u: number) => ease.outCubic(unit(u * dur / lift)) * (1 - ease.inOut(unit((u - 0.61) / 0.38)));
      const bevel = (s: number) => Math.min(1 - s * 0.22, (1 - s) * 3.55);
      const foot = 0.5 * z, tip = h * 0.866;
      fx.mesh({
        name: 'pillars', geometry: 'spikes', at, dur, pos: [x, z, 0], rot: fx.rand.angle(),
        size: u => grow(u) * h, variation: 0, color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.43, emissive: 0.14, erode: u => (flat ? 0 : 0.24) * unit((u - 0.62) / 0.36), fallback: 'none',
      });
      // The facets and their ridge also carry the full silhouette on hosts without solid meshes.
      for (const face of [-1, 1]) {
        const fraction = face < 0 ? 0.39 : 0.61;
        details.push(() => fx.ribbon({
          name: 'facets', at, dur, segments: 9,
          path: (s, u) => [x + w * grow(u) * bevel(s) * (face * fraction * 0.5 - 0.11), foot + s * tip * grow(u)],
          width: u => w * fraction * grow(u), taper: bevel,
          color: face < 0 ? ['secondary', 'secondary', 'primary'] : ['primary', 'accent', 'core'], glow: 0.08,
        }));
      }
      details.push(() => fx.ribbon({
        name: 'facets', at, dur, segments: 6,
        path: (s, u) => [x - w * grow(u) * bevel(s) * 0.11, foot + s * tip * grow(u)],
        width: u => w * grow(u) * (0.08 + 0.1 * unit(1 - u * 2)), taper: s => Math.sin(s * Math.PI), color: 'core', glow: 0.42,
      }));
      // Two staggered filaments unspool from opposite shoulders; the tail follows the leading curl off the ice.
      for (const sign of [side, -side]) {
        const main = sign === side;
        const reach = curl * (main ? 1 : 0.62) * fx.rand.range(0.86, 1.09) * (calm ? 0.52 : 1);
        const start = at + lift * (main ? 0.78 : 1.08);
        const root = foot + tip * (main ? 0.95 : 0.77);
        const drop = tip * fx.rand.range(0.51, 0.78);
        details.push(() => fx.ribbon({
          name: 'trails', at: start, dur: main ? 0.73 : 0.65, segments: 14,
          path: s => [x + sign * (w * 0.14 + reach * (s + 0.39 * Math.sin(s * Math.PI * 1.65))),
            root + reach * 0.52 * Math.sin(Math.PI * s) - drop * s * s],
          head: u => ease.out(unit(u / 0.68)), tail: u => ease.inOut(unit((u - 0.34) / 0.64)),
          width: u => power * (main ? 0.156 : 0.083) * (flat ? 1.08 : 1) * fall(0.64)(u),
          taper: s => 0.13 + 0.87 * Math.sin(s * Math.PI), color: ['primary', 'accent', 'core', 'primary'], glow: 0.48,
        }));
      }
      const y = foot + tip * 0.91;
      debris.push(() => fx.sprites({
        name: 'splinters', at: at + lift * 0.82, count: chips * fx.intensity, emit: 0.16, life: [0.29, 0.61],
        from: { shape: 'disc', at: [x, y], r: w * 0.19 },
        flight: { from3d: { shape: 'sphere', at: [x, h * 0.91, z], r: w * 0.19 }, tilt: side * 0.28, dragZ: 1.3 },
        sprite: 'shard', dir: Math.PI / 2, spread: 3.55, speed: calm ? [0.2, 0.65] : [0.72, 2.1], gravity: calm ? 2 : 6.8, drag: 1.6,
        size: [0.042, 0.087], aspect: [1.1, 2.1], spin: [-6, 6], sizeOver: keys([0, 0.6], [0.16, 1], [0.62, 0.7], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.39,
      }));
    }
    // Keep the crystal faces together in one ribbon pass and the loose chips in front.
    for (const draw of details) draw();
    for (const draw of debris) draw();
    fx.feel({ shake: 0.11 });
    fx.sound('hit', { at: 0.04, pitch: 1.32, volume: 0.67 });
    fx.sound('hit', { at: lift + 0.06, pitch: 1.78, volume: 0.28 });
  },
});

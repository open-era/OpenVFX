import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { silkGlint } from '../../shapes/silk-glint.ts';

type Param = 'radius' | 'spokes' | 'rings' | 'sag' | 'silk' | 'count' | 'laps' | 'starSize' | 'tail';
const turn = Math.PI * 2;

function weave(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const n = Math.round(p.spokes);
  const rings = Math.round(p.rings);
  const seed = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const width = p.silk * k * (fx.look.theme.pixel > 0 ? 3.4 : flat ? 2.65 : 2.3);
  const close = { size: keys([0, 1], [0.32, 0.84], [0.74, 0]), alpha: keys([0, 1], [0.55, 1], [0.76, 0]) };
  const tension = (u: number, phase: number): number => 1 + (calm ? 0.035 : 0.16) * Math.cos(turn * (2 * u + phase));
  const dim = fx.look.backdrop === 'light';
  const bends = Array.from({ length: n }, () => fx.rand.range(-0.08, 0.08));
  const reach = Array.from({ length: n }, () => fx.rand.range(1.03, 1.16));

  // At each knot the cross-thread and its spoke use the same seeded radius and height.
  // Between knots the silk bows inward and dips into a gentle funnel off the floor.
  function point(t: number, radius: number): Vec3 {
    const x = (t - Math.floor(t)) * n;
    const i = Math.floor(x) % n;
    const f = x - Math.floor(x);
    const offset = bends[i]! * (1 - f) + bends[(i + 1) % n]! * f;
    const r = radius * p.radius * (1 + p.sag * (offset - 0.76 * f * (1 - f)));
    const a = seed + turn * t;
    const z = 0.08 + p.radius * (0.28 * radius * radius + 0.08 * p.sag * (0.25 - f * (1 - f)));
    return [r * Math.cos(a), r * Math.sin(a), z];
  }
  for (let i = 0; i < n; i++) {
    fx.ribbon({
      name: 'spokes', space: 'ground', path: s => point(i / n, s * reach[i]!), segments: 6,
      taper: s => 0.52 + 0.62 * Math.sin(Math.PI * s), width: u => width * tension(u, i / n), color: ['secondary', 'accent', 'secondary'],
      glow: 0.18, close,
    });
  }
  const lane = (i: number): number => 0.2 + 0.8 * i / (rings - 1);
  for (let i = 0; i < rings; i++) {
    const path = (s: number): Vec3 => point(s, lane(i));
    const color = i % 2 ? 'primary' : 'secondary';
    if (!flat && !dim) {
      fx.ribbon({
        name: 'threads', space: 'ground', path, segments: n * 3, taper: () => 1,
        width: u => width * 2.8 * tension(u, i / rings), color, glow: 1, alpha: 0.12, close,
      });
    }
    fx.ribbon({
      name: 'threads', space: 'ground', path, segments: n * 4, taper: () => 1,
      width: u => width * (0.82 + i * 0.1) * tension(u, i / rings), color,
      glow: dim ? 0.06 : 0.46, close,
    });
  }

  const count = Math.max(2, Math.round(p.count * k));
  const laps = calm ? 0 : Math.round(p.laps);
  const size = p.starSize * Math.sqrt(k) * (flat ? 1.24 : 1.12);
  const end = { size: keys([0, 1], [0.28, 0.42], [0.57, 0]), alpha: keys([0, 1], [0.3, 1], [0.55, 0]) };
  const stars = Array.from({ length: count }, (_, j) => {
    const track = rings - 1 - j % (rings - 1);
    const r = lane(track);
    const phase = j * 0.382 + fx.rand.range(-0.023, 0.023);
    const spin = track % 2 ? 1 : -1;
    const head = (u: number): number => phase + spin * laps * u;
    const behind = spin * p.tail / (turn * r);
    const weight = fx.rand.range(0.8, 1.14) * size * (0.72 + 0.28 * r);
    const gleam = (u: number): number => calm ? 0.84 + 0.06 * Math.cos(turn * (phase + u))
      : 0.72 + 0.28 * Math.cos(turn * n * head(u));
    fx.ribbon({
      name: 'trails', space: 'ground', path: (s, u) => point(head(u) - behind * (1 - s), r), segments: 8,
      width: u => weight * (0.34 + 0.14 * gleam(u)), taper: s => s ** 1.1,
      color: ['accent', fx.recoloured('trails') ? 'primary' : 'bad'], glow: 0.38, close: end,
    });
    return { head, r, weight, gleam, phase };
  });
  for (const { head, r, weight, gleam, phase } of stars) {
    fx.shape(silkGlint, {
      name: 'stars', space: 'ground', facing: 'camera', pos: u => point(head(u), r), size: u => weight * (0.62 + 0.6 * gleam(u)),
      rot: u => calm ? 0 : 0.32 * Math.sin(turn * (phase + u * 2)),
      color: fx.recoloured('stars') ? 'primary' : 'bad', color2: 'core',
      glow: dim ? 0 : 0.26, p: { haze: flat ? 0 : 0.72 }, close: end,
    });
  }
  fx.sound('sparkle', { volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.cobweb-sparkle-chase',
  title: 'Cobweb sparkle chase',
  category: 'ambient',
  use: 'Place the hub over a web trap to send red sparkles racing along its silk until the trap disarms.',
  find: {
    en: ['red sparkles chasing cobweb threads', 'spiderweb glints', 'cursed silk', 'sparks running along a web', 'sparkling spider trap'],
    zh: ['红色星光沿蛛网追逐', '蜘蛛网闪光', '蛛丝火花', '发光蛛网陷阱'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop', duration: 6, release: 0.6, attack: 0.2,
  extent: 2.7, extentMax: 3.6,
  kind: 'pathpulse', objects: ['spokes', 'threads'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.65, about: 'Radius of the outer woven strand.' },
    spokes: { default: 9, min: 6, max: 12, about: 'Number of anchor threads meeting at the hub.' },
    rings: { default: 4, min: 3, max: 5, about: 'How many strands encircle the hub.' },
    sag: { default: 0.86, min: 0, max: 1.2, about: 'Inward bow between knots, with 0 for perfectly round paths.' },
    silk: { default: 0.029, min: 0.018, max: 0.052, about: 'Thickness of each strand of silk.' },
    count: { default: 7, min: 3, max: 10, about: 'Number of leading stars split between the strands.' },
    laps: { default: 1, min: 1, max: 3, about: 'Whole turns each spark makes in six seconds.' },
    starSize: { default: 0.31, min: 0.21, max: 0.44, about: 'Reach of the rays on each star.' },
    tail: { default: 0.34, min: 0.16, max: 0.63, about: 'Length of each trailing streak relative to the web radius.' },
  },
  variants: {
    glowingCircles: {
      about: 'Bright stars chase each other around smooth glowing circles for a magical waypoint.',
      colors: ['#ffdf76', '#50eaff', '#b372ff'], parts: { spokes: { off: true } },
      params: { sag: 0, rings: 3, silk: 0.05, count: 5, tail: 0.54 }, glow: 1.6,
    },
    frost: {
      about: 'A dense net of fine frozen silk catches a few large ice crystals.',
      colors: ['#b5fcff', '#448afa', '#75cee6'], params: { spokes: 12, rings: 5, count: 4, starSize: 0.42, silk: 0.021 },
    },
    venom: {
      about: 'Fast acid-green streaks trace a loose hexagonal web for a poisoned snare.',
      colors: ['#bdff36', '#469548', '#fde476'], params: { spokes: 6, laps: 2, sag: 1.2, tail: 0.58, rings: 3 },
    },
    candyFizz: {
      about: 'A dense pastel web fizzes with flickering candy-colored sparks racing round it.',
      colors: ['#fff07a', '#5ef2ff', '#ff5cc0'],
      parts: {
        spokes: { colors: '#5ef2ff', size: 1.2 },
        threads: { colors: { primary: '#5ef2ff', secondary: '#ff5cc0' }, glow: 0.95, size: 1.25 },
        trails: { colors: { accent: '#ffb3e6', bad: '#ff4fb0' }, size: 1.15 },
        stars: { colors: { bad: '#fff07a', core: '#ffffff' }, size: 1.25, glow: 1.25 },
      },
      params: { spokes: 12, rings: 5, silk: 0.036, count: 10, laps: 2, starSize: 0.38, tail: 0.24 },
      glow: 1.1, speed: 1.35, saturation: 1.15,
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});

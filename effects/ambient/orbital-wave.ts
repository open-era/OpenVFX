import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'radius' | 'depth' | 'tilt' | 'width' | 'height' | 'span' | 'laps' | 'glints';
const period = 4;

function build(fx: Fx<Param>) {
  const { radius, depth, tilt, width, height, span, laps, glints } = fx.p as Record<Param, number>;
  const start = fx.rand.next() * TAU;
  const turns = Math.round(laps);
  const phase = (u: number) => start + (fx.reduced ? 0.055 * Math.sin(TAU * u) : TAU * turns * u);
  const k = Math.sqrt(fx.intensity);
  const r = radius * k;
  const w = width * r;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const close = {
    size: keys([0, 1], [0.24, 0.9], [0.68, 0.16], [0.84, 0]),
    alpha: keys([0, 1], [0.48, 1], [0.78, 0]),
  };
  const flat = fx.look.solid > 0;

  // Measure along the ellipse from the crest. A steep leading face falls into a longer, rippled wake.
  const swell = (d: number) => Math.exp(-((d * (d > 0 ? 7 : 3.4)) ** 2)) * Math.cos(10 * d)
    + 0.22 * Math.exp(-(((d + 0.56) * 6) ** 2));
  // Lean the flat ellipse into an orbital ring in 3D. The z term keeps the plane's own tilt, so the
  // projected x and y stay exactly as drawn while the orbit opens up as the camera turns around it.
  const leanX = 0.45, leanY = -0.7;
  const orbit = (d: number, u: number, offset = 0): [number, number, number] => {
    const a = phase(u) + d * span;
    const x = Math.cos(a), y = Math.sin(a);
    // Compress the displacement at the two tight turns, where the orbit has least room to bend.
    const normal = Math.hypot(depth * x, y);
    const swellAt = height * swell(d) * (0.42 + 0.58 * normal);
    const lift = (swellAt + offset) / normal;
    const px = r * x * (1 + depth * lift), py = r * y * (depth + lift);
    // The crest also rises out of the ring's plane, so the travelling swell has depth of its own.
    const rise = 0.8 * r * swellAt;
    return [px * c - py * s, px * s + py * c, leanX * px + (leanY / depth) * py + rise];
  };
  // Slopes of the ring's plane in the turned frame, so detail lying on the rim follows its tilt.
  const slopeX = leanX * c - (leanY / depth) * s, slopeY = leanX * s + (leanY / depth) * c;
  // Put more of the rim samples near the wave and use longer chords on the quiet side.
  const rim = (t: number, u: number) => orbit(((t - 0.5) * TAU + 0.6 * Math.sin(TAU * t)) / span, u);
  const wave = (t: number, u: number) => orbit(1.32 * t - 0.98, u);
  const lens = (t: number) => Math.sin(Math.PI * t) * (0.35 + 1.6 * t);
  const line = { dur: period, head: 1, tail: 0, close };

  const rimWeight = (t: number) => 1 + 0.18 * Math.cos(TAU * (t - 0.5));
  fx.ribbon({ ...line, name: 'rim', path: rim, segments: 96, width: w * 1.14,
    taper: rimWeight, color: 'secondary', glow: 0.18 });
  fx.ribbon({ ...line, name: 'rim', path: rim, segments: 96, width: w * 0.53,
    taper: rimWeight, color: 'primary', glow: 0.45 });
  fx.ribbon({ ...line, name: 'wake', path: wave, segments: 42, width: w * (flat ? 2.1 : 3.4),
    taper: lens, color: ['secondary', 'primary', 'accent', 'primary'], alpha: flat ? 1 : 0.42, glow: 0.68 });
  fx.ribbon({ ...line, name: 'crest', path: wave, segments: 42, width: w * 1.3,
    taper: lens, color: ['primary', 'core', 'core', 'core'], glow: 0.74 });
  fx.ribbon({ ...line, name: 'wake', segments: 28, width: w * 0.52, taper: t => Math.sin(Math.PI * t),
    path: (t, u) => {
      const d = t * 0.93 - 0.8;
      const room = Math.hypot(depth, Math.sin(phase(u) + d * span));
      return orbit(d, u, -0.125 * Math.min(1, room) * Math.sin(Math.PI * t));
    },
    color: ['primary', 'accent', 'core'], glow: 0.52 });

  // Pinpoint reflections follow the crest without drifting off the tilted rim in wind.
  const count = Math.max(1, Math.round(glints * k));
  for (let i = 0; i < count; i++) {
    const d = i === 0 ? 0 : -(i + fx.rand.next() * 0.55) / count;
    const offset = i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.08 + fx.rand.next() * 0.08);
    const size = r * (i === 0 ? 0.185 : 0.058 + fx.rand.next() * 0.048);
    const seed = fx.rand.next() * TAU;
    const twinkle = (u: number) => fx.reduced ? 0.85 : 0.8 + 0.2 * Math.sin(seed + TAU * 2 * u);
    for (const vertical of [false, true]) {
      fx.ribbon({ ...line, name: 'glints', segments: 4, width: u => size * 0.65 * twinkle(u),
        color: i % 3 === 1 ? 'primary' : 'core', glow: 0.72, taper: t => (1 - Math.abs(2 * t - 1)) ** 1.5,
        path: (t, u) => {
          const [x, y, z] = orbit(d, u, offset);
          const length = size * (2 * t - 1) * twinkle(u);
          // Keep each arm in the ring's plane so the sparkle turns with the orbit in space.
          return vertical ? [x, y + length, z + slopeY * length]
            : [x + length * 0.74, y, z + slopeX * length * 0.74];
        } });
    }
  }
  fx.sound('portal', { loop: true, volume: 0.11, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.orbital-wave', title: 'Pale wave on an orbital ring', category: 'ambient',
  kind: 'rings', objects: [], events: ['objective'], timing: 'loop', duration: period, release: 0.55,
  use: 'Centre on an orbital route in a star map to send a pale wave around its rim while the route is active.',
  find: {
    en: ['pale wave along space ring', 'orbital ripple', 'light crest circling an orbit', 'travelling wave on a tilted ring'],
    zh: ['星环上的浅色波浪', '沿轨道传播的光波', '环形波峰', '星环涟漪'],
  },
  extent: 2.55, extentMax: 3.7,
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.6, about: 'Half the long diameter of the orbit in world units.' },
    depth: { default: 0.53, min: 0.36, max: 0.92, about: 'Ratio of the short diameter to the long one.' },
    tilt: { default: 0.32, min: -0.75, max: 0.85, about: 'Angle of the long axis in radians.' },
    width: { default: 0.054, min: 0.034, max: 0.082, about: 'Rim thickness as a fraction of the radius.' },
    height: { default: 0.16, min: 0.06, max: 0.23, about: 'Outward rise of the crest in orbit radii.' },
    span: { default: 1.75, min: 1.15, max: 2.6, about: 'Angular reach of the wave behind its crest in radians.' },
    laps: { default: 1, min: 1, max: 3, about: 'Whole circuits made in four seconds, rounded to the nearest lap.' },
    glints: { default: 6, min: 2, max: 11, about: 'Number of star glints riding the wave and its wake.' },
  },
  variants: {
    equator: { about: 'A low, nearly horizontal orbit carries a long slow blue swell.', speed: 0.7,
      colors: ['#88d9ff', '#40689e', '#a7bfff', '#f0ffff'], params: { tilt: 0.04, depth: 0.37, span: 2.5, glints: 3 } },
    beacon: { about: 'A short golden pulse races around a nearly circular route.',
      colors: ['#ffd060', '#a95a36', '#ff934f', '#fff8ca'], params: { depth: 0.9, laps: 2, span: 1.2, width: 0.075 } },
    stardust: { about: 'A steep violet orbit trails a cluster of stars behind a high crest.',
      colors: ['#bfa4ff', '#7052ae', '#eb9bff', '#fff5ff'], params: { tilt: -0.7, glints: 11, height: 0.22, width: 0.04 } },
  },
  build, reduced: build,
});

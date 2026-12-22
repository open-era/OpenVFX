import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { dustBeetle, dustGleam, dustPrint } from '../../shapes/gold-dust-beetle.ts';

const crossing = 2.2;
const duration = 2.8;

export default defineEffect({
  id: 'nature.gold-dust-beetle',
  title: 'Walking beetle with gold dust trails',
  category: 'nature',
  use: 'Play at the middle of a treasure route to have a beetle walk across it from left to right, leaving twin tracks of glinting gold dust.',
  find: {
    en: ['gold dust trails walking insect', 'walking beetle leaving gold dust', 'golden insect footprints', 'crawling scarab glitter trail', 'sparkling bug tracks'],
    zh: ['甲虫走过留下金粉', '昆虫爬行金色拖尾', '金粉足迹', '圣甲虫闪光轨迹'],
  },
  events: ['footstep'],
  timing: 'once',
  duration,
  extent: 2.55,
  extentMax: 3.4,
  kind: 'trace',
  objects: ['beetle'],
  params: {
    distance: { default: 3.6, min: 2.5, max: 4.6, about: 'Distance walked across the centre of the effect.' },
    size: { default: 0.71, min: 0.51, max: 0.97, about: 'Size of the beetle and separation of its foot tracks.' },
    bend: { default: 0.39, min: 0.1, max: 0.65, about: 'Sideways reach of the winding walk.' },
    steps: { default: 14, min: 9, max: 18, about: 'Number of alternating footfalls along the route.' },
    grain: { default: 0.21, min: 0.14, max: 0.25, about: 'Radius of the largest grains in each pinch of dust.' },
    spread: { default: 0.81, min: 0.48, max: 1, about: 'How far the gold scatters around a footfall.' },
    linger: { default: 1.32, min: 0.74, max: 1.85, about: 'Seconds a footprint glitters before it wears away.' },
    gleam: { default: 0.245, min: 0.14, max: 0.35, about: 'Length of the rays reflected by polished flecks.' },
  },
  variants: {
    moonSilver: {
      about: 'A large blue beetle takes long, slow steps through bright silver powder.',
      colors: ['#c4efff', '#26448a', '#799fff', '#f6ffff'], speed: 0.8,
      params: { size: 0.9, steps: 10, bend: 0.19, grain: 0.21, linger: 1.81 },
    },
    fireAnt: {
      about: 'A small red runner dashes along a straight path and scatters copper sparks.',
      colors: ['#ff7733', '#8e2351', '#ffcf69'], speed: 1.34,
      params: { size: 0.67, steps: 16, distance: 4.5, bend: 0.11, linger: 1.16, spread: 0.87, grain: 0.24 },
    },
    emerald: {
      about: 'An emerald shell winds between two broad trails of long-lived, glittering dust.',
      parts: { beetle: { colors: ['#14d497', '#144354', '#beff7d'] } },
      params: { bend: 0.62, spread: 1, gleam: 0.245, linger: 1.78, steps: 16 },
    },
    parallelTrails: {
      about: 'Two straight, parallel trails of warm sand-gold dust run side by side with no beetle in sight.',
      colors: ['#ffbe32', '#8a4a14', '#ffe08a', '#fff5d0'],
      speed: 0.96,
      parts: { beetle: { off: true } },
      params: { distance: 4.5, size: 0.8, bend: 0.1, steps: 18, grain: 0.21, spread: 0.88, linger: 1.85, gleam: 0.27 },
    },
  },
  build: walk(false),
  reduced: walk(true),
});

type Parameter = 'distance' | 'size' | 'bend' | 'steps' | 'grain' | 'spread' | 'linger' | 'gleam';

function walk(calm: boolean) {
  return function build(fx: Fx<Parameter>) {
    const { distance, size, bend, steps, grain, spread, linger, gleam } = fx.p as Record<Parameter, number>;
    const span = distance * (calm ? 0.56 : 1);
    const wave = bend * (calm ? 0.28 : 1);
    const n = Math.round(steps * (calm ? 0.53 : 1));
    const phase = (fx.rand.next() - 0.5) * 0.82;
    const path = (u: number): Vec2 => [span * (u - 0.5), wave * Math.sin(TAU * u + phase)];
    const heading = (u: number) => Math.atan2(wave * TAU * Math.cos(TAU * u + phase), span);
    const grow = keys([0, 0], [0.064, 1], [0.91, 1], [1, 0]);
    const weight = Math.sqrt(fx.intensity);

    // Each contact deposits two patches on the leading and trailing sides of a tripod.
    // Their centres are fixed at contact, so old steps never slide when the head turns.
    // Pair consecutive footfalls and glints into shared quads to stay well inside the draw-item budget.
    const radius = 0.71 * size + 0.36;
    const contacts: { at: number; dur: number; px: number; py: number; a: number; side: number; gx: number; gy: number; gdur: number }[] = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const [x, y] = path(u);
      const a = heading(u);
      const side = i % 2 === 0 ? 1 : -1;
      const at = crossing * u;
      const dur = Math.min(duration - at - 0.12, linger * (0.88 + 0.12 * fx.rand.next()));
      const c = Math.cos(a);
      const s = Math.sin(a);
      const px = x - 0.26 * size * c + 0.0575 * size * side * s;
      const py = y - 0.26 * size * s - 0.0575 * size * side * c;
      const lane = i % 4 === 0 ? 1 : -1;
      const dx = -0.2 * size * lane;
      const dy = 0.6525 * size * lane;
      contacts.push({ at, dur, px, py, a, side, gx: px + dx * c - dy * s, gy: py + dx * s + dy * c, gdur: Math.min(dur * 0.68, 0.74) });
    }
    for (let i = 0; i < contacts.length; i += 2) {
      const c0 = contacts[i]!;
      const c1 = contacts[i + 1];
      if (!c1) {
        fx.shape(dustPrint, {
          name: 'goldDust', at: c0.at, dur: c0.dur, space: 'ground', pos: [c0.px, c0.py, 0.015],
          size: radius, color: 'gold', color2: 'accent', color3: 'core',
          p: { grain: grain * Math.min(1.18, weight), spread, gap: 0.6525 * size / radius,
            patch: 0.36 * (0.66 + 0.48 * size) / radius, span: 1, ox: 0, oy: 0,
            a0: c0.a, a1: 0, age0: t => t, age1: 2, lead: c0.side, has1: 0 },
          glow: 0.38,
        });
      } else {
        const mx = (c0.px + c1.px) * 0.5;
        const my = (c0.py + c1.py) * 0.5;
        const ox = (c1.px - c0.px) * 0.5;
        const oy = (c1.py - c0.py) * 0.5;
        const total = Math.max(c0.dur, c1.at + c1.dur - c0.at);
        const qSize = radius + Math.hypot(ox, oy);
        fx.shape(dustPrint, {
          name: 'goldDust', at: c0.at, dur: total, space: 'ground', pos: [mx, my, 0.015],
          size: qSize, color: 'gold', color2: 'accent', color3: 'core',
          p: { grain: grain * Math.min(1.18, weight), spread, gap: 0.6525 * size / radius,
            patch: 0.36 * (0.66 + 0.48 * size) / radius, span: qSize / radius,
            ox: ox / radius, oy: oy / radius, a0: c0.a, a1: c1.a,
            age0: t => (t * total) / c0.dur,
            age1: t => (t * total - (c1.at - c0.at)) / c1.dur,
            lead: c0.side, has1: 1 },
          glow: 0.38,
        });
      }
    }
    const glints = contacts.filter((_, idx) => idx % 2 === 0);
    for (let i = 0; i < glints.length; i += 2) {
      const g0 = glints[i]!;
      const g1 = glints[i + 1];
      const maxG = Math.max(0.01, gleam);
      if (!g1) {
        fx.shape(dustGleam, {
          name: 'glints', at: g0.at + 0.09, dur: g0.gdur, space: 'ground',
          pos: [g0.gx, g0.gy, 0.035], size: maxG, color: 'gold', color2: 'core', glow: 0.66,
          p: { span: 1, ox: 0, oy: 0, s0: t => Math.sin(Math.PI * t) ** 2, s1: 0, has1: 0 },
        });
      } else {
        const mx = (g0.gx + g1.gx) * 0.5;
        const my = (g0.gy + g1.gy) * 0.5;
        const ox = (g1.gx - g0.gx) * 0.5;
        const oy = (g1.gy - g0.gy) * 0.5;
        const total = Math.max(g0.gdur, g1.at + g1.gdur - g0.at);
        const qSize = maxG + Math.hypot(ox, oy);
        fx.shape(dustGleam, {
          name: 'glints', at: g0.at + 0.09, dur: total, space: 'ground',
          pos: [mx, my, 0.035], size: qSize, color: 'gold', color2: 'core', glow: 0.66,
          p: { span: qSize / maxG, ox: ox / maxG, oy: oy / maxG,
            s0: t => { const u = (t * total) / g0.gdur; return u >= 0 && u <= 1 ? Math.sin(Math.PI * u) ** 2 : 0; },
            s1: t => { const u = (t * total - (g1.at - g0.at)) / g1.gdur; return u >= 0 && u <= 1 ? Math.sin(Math.PI * u) ** 2 : 0; },
            has1: 1 },
        });
      }
    }
    // Lay the beetle flat on the floor and stack carapace slices bottom-to-top for a domed 3D shell.
    const heights = [0.025, 0.08, 0.145, 0.21, 0.27, 0.32];
    for (let li = 0; li < heights.length; li++) {
      const h = heights[li]!;
      fx.shape(dustBeetle, {
        name: 'beetle', dur: crossing, space: 'ground',
        pos: (u: number): [number, number, number] => {
          const [x, y] = path(u);
          return [x, y, h * size * grow(u)];
        },
        rot: heading, size: u => size * grow(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { layer: li, phase: u => u * Math.PI * n, stride: calm ? 0.07 : 0.16, sweep: u => 0.73 * Math.sin(u * TAU - 1.6) },
      });
    }
    fx.sound('sparkle', { at: 0.19, volume: 0.18, pitch: 1.38 });
    fx.sound('sparkle', { at: 1.63, volume: 0.13, pitch: 1.64 });
  };
}

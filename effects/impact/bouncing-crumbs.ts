import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'count' | 'size' | 'spread' | 'speed' | 'bounce' | 'spin' | 'grains';
type Crumb = {
  x: number; y: number; vx: number; vy: number; angle: number; spin: number;
  radius: number; aspect: number; spring: number; delay: number; end: number; color: Role;
};

function spray(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const reach = calm ? 0.66 : 1;
  for (const name of ['grains', 'flakes', 'chunks'] as const) {
    const coarse = name === 'chunks';
    const fine = name === 'grains';
    const amount = fine ? p.grains : p.count * (coarse ? 0.4 : 0.6);
    const size = p.size * (fine ? 0.42 : coarse ? 1 : 0.7) * (1 + 0.48 * fx.look.edge) * (calm ? 1.55 : 1);
    const colors: Role[] = coarse ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'secondary'];
    fx.sim<Crumb[]>({
      name,
      init: () => [],
      step(bits, dt, t, rng, io) {
        const floor = io.floor?.y ?? 0;
        if (!bits.length) {
          const n = Math.round(amount * io.density * io.intensity);
          const side = rng.sign();
          for (let i = 0; i < n; i++) {
            // Alternate sides so even a sparse handful splits cleanly.
            const dir = i % 2 ? -side : side;
            const fan = 0.06 + 0.94 * (Math.floor(i / 2) + rng.next()) / Math.ceil(n / 2);
            const radius = size * rng.range(0.66, 1.2);
            const delay = rng.range(0, fine ? 0.035 : 0.07);
            bits.push({
              x: rng.range(-0.14, 0.14), y: Math.max(floor, 0) + radius,
              vx: dir * fan * p.spread * reach,
              vy: p.speed * reach * (1 - 0.32 * fan * fan) * rng.range(fine ? 0.32 : 0.74, 1),
              angle: rng.angle(), spin: -dir * rng.range(0.45, 1.45) * p.spin * reach,
              radius, aspect: rng.range(0.65, 1.15), spring: rng.range(0.78, 1.1),
              delay, end: delay + rng.range(fine ? 0.42 : 0.78, fine ? 0.82 : 1.14),
              color: colors[i % colors.length] ?? 'primary',
            });
          }
        }
        for (const b of bits) if (t >= b.delay && t < b.end) {
          b.vx = (b.vx + io.wind * dt) * Math.exp(-(fine ? 1.8 : 1.32) * dt);
          b.vy -= 27 * io.gravity * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.spin * dt;
          if (b.y <= floor + b.radius && b.vy < 0) {
            b.y = floor + b.radius;
            b.vy *= -(io.floor?.bounce ?? p.bounce * b.spring);
            b.vx *= 1 - (io.floor?.friction ?? 0.32);
            b.spin *= -0.53;
            if (b.vy < 0.55) b.vy = 0;
          }
        }
      },
      draw(bits, pen, t) {
        for (const b of bits) if (t >= b.delay && t < b.end) {
          const r = b.radius * clamp01((b.end - t) / 0.22);
          const y = b.y - (b.radius - r);
          pen.mark({
            x: b.x, y, size: r, sprite: fine ? 'disc' : coarse ? 'square' : 'triangle',
            aspect: b.aspect, rot: b.angle, color: b.color, glow: 0,
          });
          if (coarse) {
            // A torn corner tumbles with the crust.
            pen.mark({
              x: b.x + Math.cos(b.angle) * r * 0.72, y: y + Math.sin(b.angle) * r * 0.72,
              size: r * 0.76, sprite: 'triangle', rot: b.angle + 0.4,
              color: b.color === 'accent' ? 'primary' : 'accent', glow: 0,
            });
          }
        }
      },
    });
  }
  fx.sound('hit', { pitch: 1.8, volume: 0.32 });
  fx.sound('pop', { at: 0.035, pitch: 2.4, volume: 0.15 });
}

export default defineEffect({
  id: 'impact.bouncing-crumbs',
  title: 'Bouncing crumbs',
  category: 'impact',
  use: 'Play on the surface where a cracker snaps or a crust breaks to scatter crumbs that skip and settle.',
  find: {
    en: ['bouncing dry crumbs spray', 'cookie crumbs', 'bread crust scatter', 'cracker crumbling', 'dry flakes bouncing'],
    zh: ['饼干碎屑飞溅', '面包屑弹跳', '干碎屑散落'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.3,
  extent: 2.25,
  extentMax: 3.5,
  center: [0, 0.6],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 22, min: 10, max: 36, about: 'Number of tumbling chunks and flakes.' },
    size: { default: 0.12, min: 0.08, max: 0.17, about: 'Radius of a large crumb in units.' },
    spread: { default: 4.35, min: 2.8, max: 6.4, about: 'Sideways launch speed at the edge of the spray.' },
    speed: { default: 8.4, min: 6, max: 10, about: 'Upward launch speed of the highest crumbs.' },
    bounce: { default: 0.59, min: 0.28, max: 0.72, about: 'Fraction of the landing speed kept on each hop.' },
    spin: { default: 12, min: 3, max: 22, about: 'Tumbling speed in radians per second before the first landing.' },
    grains: { default: 28, min: 8, max: 48, about: 'Fine grains that fall out ahead of the larger pieces.' },
  },
  variants: {
    toast: {
      about: 'Golden crumbs skim a wide surface as a slice of toast breaks.',
      colors: ['#e89536', '#a65425', '#ffd47b'], params: { spread: 6.2, speed: 6.4, grains: 44 },
    },
    cocoa: {
      about: 'A few thick chocolate cookie pieces tumble and stop quickly.',
      colors: ['#ad6740', '#72392b', '#f6b467'], params: { count: 13, size: 0.165, bounce: 0.29, grains: 10 },
    },
    wafer: {
      about: 'Light wafer flakes leap high in a narrow spray and rebound sharply.',
      colors: ['#ffba59', '#bf5822', '#ffe59f'], params: { speed: 10, spread: 3.1, bounce: 0.67, count: 33, size: 0.125 },
    },
    stampedEdge: {
      about: 'A short line of golden crumbs breaks free from a stamped edge and tumbles down.',
      colors: ['#d17b29', '#90411c', '#ffcb6b'], gravity: -0.12,
      params: { count: 30, size: 0.16, speed: 6, spread: 3.6, grains: 42, spin: 8 },
      parts: {
        chunks: { rotation: Math.PI, stretch: [0.41, 0.25], size: 3.2 },
        flakes: { rotation: Math.PI, offset: [0.66, 0], stretch: [0.44, 0.22], size: 3.5 },
        grains: { rotation: Math.PI, offset: [-0.63, 0], stretch: [0.48, 0.27], size: 3.9 },
      },
    },
    eraserDrift: {
      about: 'Pink eraser crumbs streaked with graphite drift slowly down in a loose scatter.',
      colors: ['#d86982', '#806977', '#ff9fa9'], speed: 0.38, gravity: 0.02, glow: 0,
      params: { count: 23, size: 0.165, speed: 6, spread: 3.9, spin: 4 },
      parts: {
        chunks: { rotation: Math.PI, offset: [-0.46, 1.95], stretch: [0.68, 0.52], size: 2.05 },
        flakes: { rotation: Math.PI, offset: [0.46, 1.58], stretch: [0.72, 0.47], size: 2.65 },
        grains: { off: true },
      },
    },
    greyCrumbs: {
      about: 'Fine grey crumbs and charcoal shavings drop cleanly off a blade and settle with a low hop.',
      colors: ['#9ea0a3', '#57595c', '#d7d9dc'], gravity: 1.15,
      params: { count: 24, size: 0.125, spread: 3.6, speed: 7.8, bounce: 0.32, spin: 9, grains: 44 },
    },
    goldShavings: {
      about: 'Pale rubber eraser shavings and gold flecks drift down and settle over a golden surface.',
      colors: ['#ffd700', '#c08a12', '#fff4d6'], speed: 0.46, gravity: 0.03, glow: 0.25,
      params: { count: 26, size: 0.155, speed: 6.1, spread: 2.8, bounce: 0.35, spin: 5.5, grains: 44 },
      parts: {
        chunks: { rotation: Math.PI, offset: [-0.3, 1.25], stretch: [0.85, 0.22], size: 2.3 },
        flakes: { rotation: Math.PI, offset: [0.3, 1.05], stretch: [0.9, 0.2], size: 3.1 },
        grains: { rotation: Math.PI, offset: [0, 0.8], stretch: [0.55, 0.35], size: 1.6 },
      },
    },
    oatFlakes: {
      about: 'Thin oat flakes fan out wide and skim low across a slick icy surface instead of tumbling as chunks.',
      colors: ['#d8b878', '#a87c44', '#f2d98f'],
      params: { count: 34, size: 0.155, spread: 6.3, speed: 7.4, bounce: 0.33, spin: 7, grains: 42 },
      parts: {
        chunks: { off: true },
        flakes: { stretch: [1.45, 0.62], size: 1.5 },
        grains: { stretch: [1.3, 0.75], size: 0.9 },
      },
    },
  },
  build: fx => spray(fx, false),
  reduced: fx => spray(fx, true),
});

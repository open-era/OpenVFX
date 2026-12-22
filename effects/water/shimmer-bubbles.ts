import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { lensGlimmer, prismBubble, risingRefraction } from '../../shapes/water-shimmer-bubbles.ts';

type Controls = 'count' | 'radius' | 'spread' | 'rise' | 'sway' | 'film' | 'shimmer' | 'glint';

function upwelling(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const power = Math.sqrt(fx.intensity);
  const count = Math.max(4, Math.round(p.count * power * (calm ? 0.72 : 1)));
  const start = fx.rand.next();
  const close = { size: keys([0, 1], [0.12, 0.88], [0.64, 0]) };

  // Keep the clear centres open: a host without a scene still sees the moving film.
  if (!calm) {
    fx.post(risingRefraction, {
      name: 'bubbles', anchored: true, fallback: 'none',
      p: { span: 0.29 * p.spread, height: 0.17 * p.rise, bend: 0.016 * p.shimmer * power, phase: start },
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // Stagger both depth and launch time. The same trajectory carries a lens and its flash.
  for (let i = 0; i < count; i++) {
    const far = i % 2 === 0;
    const phase = TAU * fx.rand.next();
    const offset = (i + 0.16 + fx.rand.next() * 0.64) / count;
    const lane = 2 * ((start + i * 0.381966 + fx.rand.next() * 0.1) % 1) - 1;
    const scale = p.radius * power * (far ? 0.58 : 1.12) * (0.8 + 0.37 * fx.rand.next());
    const age = (u: number) => (offset + (calm ? 0 : u)) % 1;
    const tilt = (u: number) => phase + (calm ? 0 : 2 * TAU * age(u));
    const size = (u: number) => {
      const a = age(u);
      const life = ease.smooth(Math.min(1, a * 9, (1 - a) * 7));
      return scale * (0.91 + 0.23 * a) * life / 0.77;
    };
    const pos = (u: number): Vec2 => {
      const a = age(u);
      const drift = p.sway * Math.sin(phase + 8 * a) * (calm ? 0.25 : 1);
      return [p.spread * lane + drift + fx.look.wind * 0.15 * a * a,
        p.rise * fx.look.gravity * a * (0.74 + 0.26 * a) + fx.look.lift * 0.18 * a];
    };
    fx.shape(prismBubble, {
      name: far ? 'beads' : 'bubbles', pos, size: u => size(u) * 1.36, close,
      color: far ? 'accent' : 'primary', color2: 'secondary', color3: far ? 'primary' : 'accent',
      glow: 0.27,
      p: {
        rim: p.film * (far ? 1.24 : 1) * (fx.look.solid > 0 ? 1.6 : 1.18),
        phase: tilt, wobble: u => 0.048 * Math.sin(tilt(u)), sheen: p.shimmer * 1.12,
      },
    });
    if (i % 4 === 1) {
      fx.shape(lensGlimmer, {
        name: 'glints', close, color: 'core', color2: 'accent', glow: 0.86,
        pos: u => {
          const [x, y] = pos(u);
          const angle = 2.17 + 0.21 * Math.sin(tilt(u));
          return [x + 0.74 * size(u) * Math.cos(angle), y + 0.74 * size(u) * Math.sin(angle)];
        },
        size: u => size(u) * p.glint * (calm ? 0.48 : 0.24 + 0.86 * Math.pow(0.5 + 0.5 * Math.cos(tilt(u)), 3)),
        rot: u => 0.27 * Math.sin(tilt(u)),
      });
    }
  }
  fx.sound('rise', { volume: 0.09, pitch: 1.42, loop: true });
}

export default defineEffect({
  id: 'water.shimmer-bubbles', title: 'Rising shimmer bubbles', category: 'water',
  use: 'Place at the bottom of an underwater current to send up clear bubbles that ripple the view behind them.',
  find: {
    en: ['rising bubbles shimmering view behind', 'underwater bubble refraction', 'air bubbles distorting the background', 'sparkling bubble stream'],
    zh: ['上升气泡后方水波晃动', '水下气泡折射', '气泡背景扭曲', '闪光气泡流'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 3, release: 0.55,
  extent: 2.25, center: [0, 1.8], extentMax: 3.1,
  needs: ['scene-image'], kind: 'bubbles', objects: [], elemental: true,
  params: {
    count: { default: 10, min: 7, max: 12, about: 'Number of large and small air lenses in one cycle.' },
    radius: { default: 0.32, min: 0.19, max: 0.38, about: 'Typical front bubble radius in world units.' },
    spread: { default: 1.36, min: 0.68, max: 1.82, about: 'Half-width of the bubbling current.' },
    rise: { default: 3.6, min: 2.7, max: 4.4, about: 'Distance climbed per cycle, controlling upward speed.' },
    sway: { default: 0.16, min: 0.04, max: 0.35, about: 'Sideways roll as each bubble rises.' },
    film: { default: 0.115, min: 0.075, max: 0.18, about: 'Thickness of the iridescent edge.' },
    shimmer: { default: 1, min: 0.55, max: 1.45, about: 'Strength of the rippling refraction and reflected crescents.' },
    glint: { default: 0.57, min: 0.25, max: 0.88, about: 'Reach of the travelling points of light on the rims.' },
  },
  variants: {
    goldShimmer: {
      about: 'A shower of smaller gold bubbles with brilliant glints for a treasure spring.',
      colors: ['#ffc735', '#d77310', '#fff095', '#fffdeb'], params: { radius: 0.27, count: 12, glint: 0.84, film: 0.15 },
    },
    slowPearls: {
      about: 'A few broad opalescent bubbles drift slowly up through still water.',
      speed: 0.6, colors: ['#93deff', '#8581df', '#ffd2fc'], params: { count: 9, radius: 0.38, sway: 0.08, shimmer: 0.67 },
    },
    springJet: {
      about: 'A narrow jet of jade beads for a fast bubbling fissure.',
      speed: 1.4, colors: ['#29e5bd', '#127e86', '#c7ffbd'], params: { spread: 0.69, radius: 0.2, rise: 4.25, sway: 0.07 },
    },
    sudsDrain: {
      about: 'A slow curtain of small rainbow suds sliding downward, for iridescent lather draining over wool.',
      speed: 0.55, reverse: true, colors: ['#ff70c8', '#58d8ff', '#b4ff5a', '#ffe98a'],
      params: { count: 12, radius: 0.2, spread: 1.72, rise: 2.8, sway: 0.08, film: 0.18, shimmer: 1.42, glint: 0.85 },
    },
  },
  build(fx) { upwelling(fx, false); },
  reduced(fx) { upwelling(fx, true); },
});

import { defineEffect, fall, ease } from '../../core/index.ts';
import type { Role } from '../../core/types.ts';
import { woolCentre, woolFiber, woolHash, woolPly, woolReach, WOOL_HALF, type WoolStrand } from '../../shapes/wool-strand.ts';

/** Round the ribbon ends like the cord's caps, narrowing the width past the straight span. */
function capTaper(half: number, cap: number): (s: number) => number {
  return (s: number) => {
    const d = Math.abs((s * 2 - 1) * half) - WOOL_HALF;
    return d <= 0 ? 1 : Math.sqrt(Math.max(0, 1 - (d / cap) ** 2));
  };
}

export default defineEffect({
  id: 'ambient.wool-yarn-fuzz',
  title: 'Fuzzy wool yarn',
  category: 'ambient',
  use: 'Center on a strand in a knitting close-up to show the short nap and loose wool fibers flexing as the yarn moves.',
  find: {
    en: ['fuzzy wool yarn surface fibers', 'fluffy knitting yarn', 'brushed wool nap', 'twisted thread with flyaway fibres', 'hairy yarn texture'],
    zh: ['羊毛纱线表面绒毛', '毛线起毛', '蓬松毛线', '毛线纤维', '绞纱纹理'],
  },
  events: [],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 2.4,
  extentMax: 3,
  kind: 'cord',
  objects: [],
  params: {
    span: { default: 2.4, min: 1.6, max: 3, about: 'Half-size of the strand close-up in scene units.' },
    radius: { default: 0.135, min: 0.095, max: 0.17, about: 'Thickness of the spun yarn relative to the close-up.' },
    bend: { default: 0.18, min: 0.05, max: 0.22, about: 'Depth of the loose bend in the strand.' },
    turns: { default: 8, min: 4, max: 12, about: 'Number of ply ridges per half-span.' },
    count: { default: 46, min: 24, max: 68, about: 'Density of wool fibers rooted along the strand.' },
    length: { default: 0.115, min: 0.075, max: 0.16, about: 'Reach of the brushed nap and longer stray hairs.' },
    sway: { default: 0.045, min: 0.01, max: 0.08, about: 'Amplitude of the traveling flex through the yarn.' },
  },
  variants: {
    hairOutline: {
      about: 'Fine hairs trace both edges of a hollow curve in close-up.',
      colors: ['#bc875a', '#573731', '#eac08b'], speed: 0.55,
      params: { span: 2.85, radius: 0.15, bend: 0.2, count: 56, length: 0.11, sway: 0.015 },
      parts: { yarn: { off: true } },
    },
    mohair: { about: 'A cloud of long fine hairs surrounds a thin, loosely spun yarn.', colors: ['#f4c9bc', '#af687b', '#fff0d6'], params: { radius: 0.1, length: 0.16, turns: 5, count: 64 } },
    worsted: { about: 'Short combed fibers hug a taut, tightly twisted thread.', colors: ['#55aba0', '#1f4c66', '#cceac1'], params: { bend: 0.05, turns: 12, length: 0.075, count: 28, sway: 0.012 } },
    roving: { about: 'Thick, loosely spun wool hangs in a deep slow bend.', colors: ['#d07645', '#753951', '#ffcb73'], speed: 0.65, params: { radius: 0.17, bend: 0.22, turns: 4, count: 56 } },
    mycelium: { about: 'Pale fuzzy threads sway in a loose bundle like mushroom mycelium.', colors: ['#e8dfc6', '#cfc4aa', '#fff6e0'], speed: 0.65, params: { radius: 0.095, bend: 0.1, turns: 4, count: 68, length: 0.16, sway: 0.08 } },
  },
  build(fx) {
    const { span, radius, bend, turns, count, length, sway } = fx.p;
    const motion = fx.reduced ? 0.1 : 1;
    const w: WoolStrand = {
      span, radius, bend, turns, length,
      sway: sway * motion,
      phase: fx.rand.next(),
      r: 0.92 * radius * span,
    };
    const close = { size: fall(0, ease.outCubic), alpha: fall(0, ease.outCubic) };
    // The strand runs in space: its centre line sweeps up, sways and winds through depth, and the
    // two plies braid around it on a helix that wraps upward and toward the viewer.
    const cap = 0.92 * radius;
    const half = WOOL_HALF + cap;
    const taper = capTaper(half, cap);
    const xu = (s: number): number => (s * 2 - 1) * half;
    const segs = Math.max(48, Math.round(turns * 2 * half * 5));
    // A deep base band carries the silhouette between the two twisted plies.
    fx.ribbon({
      name: 'yarn', path: (s, u) => woolCentre(xu(s), u, w),
      width: 1.78 * w.r, taper, color: 'secondary', glow: 0.14, close, segments: 48,
    });
    // The two plies cross over and under each other, upper or lower on screen and front or back in depth.
    fx.ribbon({
      name: 'yarn', path: (s, u) => woolPly(xu(s), u, 0, w),
      width: 0.94 * w.r, taper, color: 'primary', glow: 0.22, close, segments: segs,
    });
    fx.ribbon({
      name: 'yarn', path: (s, u) => woolPly(xu(s), u, 1, w),
      width: 0.94 * w.r, taper, color: 'accent', glow: 0.18, close, segments: segs,
    });
    // A thin bright thread rides the crown of the cord, the lit ridge of the spun yarn.
    fx.ribbon({
      name: 'yarn',
      path: (s, u) => {
        const p = woolCentre(xu(s), u, w);
        return [p[0], p[1], p[2] + 0.3 * w.r];
      },
      width: 0.22 * w.r, taper, color: 'primary', glow: 0.16, close, segments: 64,
    });
    // The nap and the guard hairs are rooted around the cord's surface, fanning out in space and flexing with it.
    const hairLayer = (name: string, longHair: boolean, color: Role): void => {
      const freq = Math.max(5, count * (longHair ? 0.52 : 1.25));
      const reach = woolReach(w, longHair);
      const cells = Math.max(1, Math.round(2 * reach * freq));
      const n = 2 * cells;
      const width = (longHair ? 0.011 : 0.016) * span * 1.6;
      const size = width / 1.72;
      const at = (i: number, u: number) => {
        const side = (i & 1) === 0 ? 1 : -1;
        const k = i >> 1;
        const r: [number, number, number, number] = [
          woolHash(i, 0, w.phase), woolHash(i, 1, w.phase), woolHash(i, 2, w.phase), woolHash(i, 3, w.phase),
        ];
        const x = -reach + (2 * reach) * (k + r[0]) / cells;
        const f = woolFiber(x, u, side, r, longHair, freq, w);
        const dx = f.tip[0] - f.root[0], dy = f.tip[1] - f.root[1], dz = f.tip[2] - f.root[2];
        const full = Math.hypot(dx, dy, dz);
        return {
          x: (f.root[0] + f.tip[0]) / 2,
          y: (f.root[1] + f.tip[1]) / 2,
          z: (f.root[2] + f.tip[2]) / 2,
          rot: Math.atan2(f.root[1] - f.tip[1], f.root[0] - f.tip[0]),
          aspect: full / (1.86 * size),
        };
      };
      fx.sprites({
        name, sprite: 'streak', count: n, life: fx.duration, emit: 0, from: { shape: 'point' },
        speed: 0, size, aspect: 1, rot: 0, color, alphaOver: () => 1, glow: 0.36, close,
        each(p) {
          const h = at(p.i, p.u);
          p.x += h.x; p.y += h.y;
          p.rot += h.rot;
          p.aspect = h.aspect;
        },
        depthOffset: (p) => at(p.i, p.u).z,
      });
    };
    hairLayer('nap', false, 'secondary');
    hairLayer('flyaways', true, 'core');
    fx.sound('whoosh', { volume: 0.09, pitch: 0.72 });
  },
});

import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'columns' | 'spacing' | 'dotSize' | 'settle' | 'scatter' | 'ring' | 'twinkle' | 'drift';

const DURATION = 3.8;
// The first dot may settle at START; each dot glides in over GLIDE seconds, so it starts to move GLIDE before it settles.
const START = 0.6;
const GLIDE = 0.5;
const FADE = 3.2;
const RING = 0.5;

const DOT_COLORS: readonly Role[] = ['gold', 'gold', 'secondary', 'accent', 'secondary', 'accent', 'gold'];

interface Dot {
  /** Where it ends up, in the field. */
  tx: number;
  ty: number;
  /** Where it starts, far from the field. */
  sx: number;
  sy: number;
  /** What it does before it settles: a slow wander. */
  p1: number;
  p2: number;
  /** Second at which it is in place. */
  arrive: number;
  color: Role;
  /** Spreads out the fading at the end. */
  late: number;
  /** Whether it gives a ring of light (every one, unless the game asks for fewer particles). */
  lit: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const cols = Math.max(3, Math.round(fx.p.columns));
  const rows = Math.max(3, Math.round(cols * 0.75));
  const sp = fx.p.spacing;
  // A soft style draws a dot as a glow, which reads smaller than a flat dot of the same size.
  const size = fx.p.dotSize * (1 + 0.5 * Math.max(0, fx.look.edge - 0.2));
  const drift = calm ? fx.p.drift * 0.3 : fx.p.drift;
  const fieldW = cols * sp;
  const fieldH = rows * sp * 0.87;

  const dotsOf = (rng: { next(): number }): Dot[] => {
    const out: Dot[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        // The dots lie in staggered rows, an even field.
        const tx = (c - (cols - 1) / 2) * sp + (r % 2 === 0 ? -0.25 : 0.25) * sp;
        const ty = ((rows - 1) / 2 - r) * sp * 0.87;
        const a = rng.next() * 6.2832;
        const d = fx.p.scatter * (0.55 + 0.45 * rng.next());
        out.push({
          tx, ty, sx: tx + Math.cos(a) * d * 1.25, sy: ty + Math.sin(a) * d,
          p1: rng.next() * 6.28, p2: rng.next() * 6.28,
          arrive: START + fx.p.settle * rng.next(), color: DOT_COLORS[Math.floor(rng.next() * DOT_COLORS.length)] ?? 'gold',
          late: rng.next() * 0.25, lit: rng.next(),
        });
      }
    }
    return out;
  };
  // Where a dot is at second t: wandering across the ground plane, then gliding into its place in the field.
  const place = (d: Dot, t: number): [number, number, number] => {
    const e = ease.inOut(clamp01((t - (d.arrive - GLIDE)) / GLIDE));
    const wx = d.sx + drift * 0.3 * Math.cos(1.3 * t + d.p1) + drift * 0.08 * t * Math.cos(d.p2);
    const wy = d.sy + drift * 0.3 * Math.sin(1.7 * t + d.p2) + drift * 0.08 * t * Math.sin(d.p1);
    return [lerp(wx, d.tx, e), lerp(wy, d.ty, e), e];
  };
  const bye = (d: Dot, t: number): number => 1 - ease.smooth(clamp01((t - FADE - d.late) / 0.4));

  // ---- The ground: a faint warm glow lying under the field that grows as it fills.
  if (!flat) fx.shape(glow, {
    name: 'ground', space: 'ground', facing: 'floor',
    size: (u) => Math.max(fieldW, fieldH) * 0.62 * (0.7 + 0.3 * ease.out(clamp01((u * DURATION) / (START + fx.p.settle)))),
    color: 'secondary', color2: 'primary', alpha: keys([0, 0], [0.3 / DURATION, 0.35], [FADE / DURATION, 0.35], [(FADE + 0.4) / DURATION, 0], [1, 0]),
    glow: 1, p: { power: 1.4 },
  });

  const all = dotsOf(fx.rand);
  const initOf = () => ({ dots: all });

  // ---- The dots: points of light drifting across the ground plane, each gliding into its place in the field (z=0 avoids gl2 ortho clip).
  fx.sim<{ dots: Dot[] }>({
    name: 'dots', space: 'ground', init: initOf, step: () => undefined,
    draw(s, pen, t) {
      for (const d of s.dots) {
        const [x, y, e] = place(d, t);
        const born = ease.out(clamp01(t / 0.35));
        const bloom = e >= 1 ? 1 + 0.15 * fx.p.twinkle * Math.sin(6 * t + d.p1) : 1 + 0.25 * e;
        const vis = born * bye(d, t);
        pen.mark({ x, y, z: 0, size: size * bloom * (flat ? vis : 0.5 + 0.5 * vis), sprite: 'mote', color: d.color, glow: 0.7, alpha: flat ? 1 : vis });
      }
    },
  });

  // ---- The rings: when a dot settles, a flat ring of dots opens around it on the ground (never clips into the floor grid or gl2 ortho).
  fx.sim<{ dots: Dot[] }>({
    name: 'rings', space: 'ground', init: initOf, step: () => undefined,
    draw(s, pen, t, io) {
      for (const d of s.dots.filter((q) => t - q.arrive >= 0 && t - q.arrive <= RING && q.lit <= io.density)) {
        const o = (t - d.arrive) / RING;
        const open = Math.sin(Math.PI * clamp01(o)) ** 0.7;
        const rr = size * (1.2 + 2.6 * fx.p.ring * ease.out(o)) * open * (calm ? 0.8 : 1);
        const dotR = size * 0.34 * open;
        for (let k = 0; k < 10; k += 1) {
          const ang = (k / 10) * 6.2832 + d.p1;
          pen.mark({ x: d.tx + Math.cos(ang) * rr, y: d.ty + Math.sin(ang) * rr, z: 0, size: dotR, sprite: 'mote', color: 'core', glow: 0.9, alpha: flat ? 1 : (1 - o) * 0.9 });
        }
        if (!flat) pen.mark({ x: d.tx, y: d.ty, z: 0, size: size * 2.4 * open, sprite: 'glow', color: 'accent', glow: 1, alpha: (1 - o) * 0.5 });
      }
    },
  });

  fx.light({
    name: 'light', color: 'primary', radius: 0.7 * Math.max(fieldW, fieldH),
    intensity: keys([0, 0], [0.3 / DURATION, 0.5], [(START + fx.p.settle) / DURATION, 1], [FADE / DURATION, 0.8], [(FADE + 0.5) / DURATION, 0], [1, 0]),
  });
  // A few soft notes spread over the settling, not one for each of the dots.
  for (let i = 0; i < 6; i += 1) fx.sound('sparkle', { at: START + (fx.p.settle * (i + 0.5)) / 6, pitch: 0.85 + 0.07 * i, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.aboriginal-art',
  title: 'Settling dots',
  category: 'ambient',
  kind: 'motes',
  objects: [],
  use: 'Points of warm light drift across a dark ground and settle one by one into an even field of dots, each giving off a brief ring. Play it for a pattern forming, a map or a menu filling in, or a calm unlock.',
  find: {
    en: ['dots settling', 'dot painting', 'dot field', 'ochre dots', 'dot pattern', 'points of light', 'dots forming a grid', 'dots arrive', 'ripple dots', 'pattern fills'],
    zh: ['圆点', '点画', '点阵', '赭石色', '光点汇聚', '图案成形', '点点落定'],
  },
  events: ['level.start', 'spawn', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  extentMax: 6.2,
  source: 'aboriginal-art/dots-settling-into-place',
  params: {
    columns: { default: 7, min: 4, max: 9, about: 'Dots across the field; the rows follow. Rounded to a whole number.' },
    spacing: { default: 0.4, min: 0.28, max: 0.55, about: 'Distance between neighbouring dots in the field, in units.' },
    dotSize: { default: 0.09, min: 0.05, max: 0.15, about: 'Size of each dot, in units.' },
    settle: { default: 1.4, min: 0.6, max: 1.9, about: 'How long the dots take to settle: the time from the first dot to the last, in seconds.' },
    scatter: { default: 1.7, min: 1, max: 2.5, about: 'How far from the field the dots start, in units.' },
    ring: { default: 1, min: 0.5, max: 1.6, about: 'How far the ring of light opens round a dot as it settles.' },
    twinkle: { default: 0.6, min: 0, max: 1, about: 'How much a settled dot breathes in size; 0 for still dots.' },
    drift: { default: 0.6, min: 0, max: 1, about: 'How much the dots wander on the way in; 0 slides them straight to their places.' },
  },
  variants: {
    sparse: {
      about: 'A few big dots settling slowly into a wide, open field.',
      params: { columns: 4, spacing: 0.55, dotSize: 0.13, settle: 1.9, ring: 1.4 },
    },
    dense: {
      about: 'A tight field of many tiny dots with small rings, settling quickly.',
      params: { columns: 9, spacing: 0.3, dotSize: 0.06, settle: 0.8, ring: 0.6, twinkle: 0.2 },
    },
    desert: {
      about: 'Warm earth tones, red ochre, sand and umber, settling gently.',
      colors: ['#d9822b', '#8c3b1a', '#f4d6a0'], params: { drift: 0.9, twinkle: 0.9 },
    },
    night: {
      about: 'Cool blue points that gather slowly, as stars settle into a sky chart.',
      colors: ['#4aa3ff', '#1b3a8a', '#cfe8ff'], params: { drift: 1, scatter: 2.3, settle: 1.7 }, speed: 0.85,
    },
    ceilingDrift: {
      about: 'Soft blue and lavender dots drift slowly into rows like a night light projected on a ceiling.',
      colors: { primary: '#829aff', secondary: '#a795ff', accent: '#89dfff', gold: '#95baff' },
      speed: 0.42, glow: 1.5, intensity: 0.48,
      params: { columns: 6, spacing: 0.54, dotSize: 0.15, settle: 1.9, scatter: 1.75, drift: 1, twinkle: 0.35 },
      parts: { dots: { size: 2.1 }, ground: { off: true }, rings: { off: true } },
    },
    inkStipple: {
      about: 'Tiny charcoal dots settle into a close field of still stippling on a light surface.',
      colors: { primary: '#514d52', secondary: '#706865', accent: '#514d57', gold: '#5e5a60' },
      blend: 'normal', glow: 0,
      params: { columns: 9, spacing: 0.44, dotSize: 0.11, settle: 0.6, scatter: 1, drift: 0, twinkle: 0 },
      parts: { ground: { off: true }, rings: { off: true }, light: { off: true } },
    },
    glowGrid: {
      about: 'A crisp, steady glowing grid of bright cyan dots that snap quickly into place without rings or haze.',
      colors: ['#00e5ff', '#009dff', '#7cf3ff'], glow: 2.4,
      params: { columns: 8, spacing: 0.48, dotSize: 0.1, settle: 0.6, scatter: 1, drift: 0, twinkle: 0 },
      parts: { ground: { off: true }, rings: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { defineEffect, ease, TAU, clamp01 } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'bursts' | 'length' | 'width' | 'coilRadius' | 'coilTurns' | 'spurt' | 'waves' | 'sway' | 'flecks';

const duration = 3.6;
const HALF_PI = Math.PI / 2;

// 3D-first design: a wound paper roll stands upright on the floor at the origin (centre x = 0, resting on y = 0).
// Its outer end leaves the top of the roll along +x and pays out a camera-facing paper band that winds through
// space in a helix (y and z in quadrature), while the roll itself turns through depth. The payout advances in
// short spurts separated by still pauses, where a settle ripple shivers through the paid-out paper.
function unroll(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(8, Math.round(p.bursts)));
  const cycle = duration / n;
  const spurtDur = cycle * p.spurt;
  const pauseDur = cycle - spurtDur;
  const lastEnd = (n - 1) * cycle + spurtDur;
  // The final pause holds the fully paid-out paper briefly, then everything curls away before the play ends.
  const leave0 = lastEnd + pauseDur * 0.15;
  const leave1 = lastEnd + pauseDur * 0.55;
  const L = p.length * k;
  const W = p.width * k;
  const R0 = p.coilRadius * k;
  const rollDepth = (0.16 + 0.55 * p.sway) * k;
  const zExit = rollDepth * 0.5;
  const phase0 = fx.rand.range(0, TAU);
  const swayPhase = fx.rand.range(0, TAU);

  const goneAt = (u: number): number => ease.smooth(clamp01((u * duration - leave0) / Math.max(0.02, leave1 - leave0)));

  // Fraction of the ribbon paid out: a swift dart per spurt, then a dead pause.
  const runAt = (u: number): number => {
    const t = Math.min(duration, Math.max(0, u * duration));
    if (calm) return ease.smooth(clamp01(t / Math.max(0.1, leave0)));
    const i = Math.min(n - 1, Math.floor(t / cycle));
    const local = t - i * cycle;
    const e = local < spurtDur ? ease.outCubic(local / spurtDur) : 1;
    return Math.min(1, (i + e) / n);
  };

  // Current outer radius of the roll: it shrinks with the paid-out share and rests on the floor.
  const rcAt = (u: number): number => R0 * (0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - runAt(u)))) * (1 - goneAt(u));

  // Settle ripple: full at the start of each pause and dying away to rest before the next spurt.
  const settleAt = (u: number): number => {
    if (calm) return 0;
    const t = Math.min(duration, Math.max(0, u * duration));
    const i = Math.min(n - 1, Math.floor(t / cycle));
    const local = t - i * cycle;
    if (local <= spurtDur) return 0;
    const rest = 1 - clamp01((local - spurtDur) / pauseDur);
    return rest * rest * (1 - goneAt(u));
  };

  const widthFade = (u: number): number => 1 - goneAt(u);
  const headAt = (u: number): number => runAt(u) * widthFade(u);

  // The paid-out paper: s = 0 at the top of the roll (x = 0, y = 2 rc), s = 1 at the far end.
  const paperPath = (s: number, u: number): Vec3 => {
    const y0 = 2 * rcAt(u);
    const env = s * s * (3 - 2 * s);
    const bob = calm ? 0 : u;
    const ph = phase0 + s * p.waves * TAU - bob * TAU * 0.75;
    const settle = settleAt(u);
    const rph = s * p.waves * 2.1 * TAU - settle * 4.5 + swayPhase;
    const wy = Math.sin(ph) + 0.2 * Math.sin(2 * ph + 0.9 + phase0);
    const wz = Math.cos(ph + 1.15) + 0.2 * Math.cos(2 * ph + 2.5 + phase0);
    const A = p.sway * k;
    const y = Math.max(0.035 * k, y0 + A * 0.62 * env * (wy + 0.55 * settle * Math.sin(rph)));
    const z = zExit + A * env * (wz + 0.55 * settle * Math.cos(rph));
    return [s * L, y, z];
  };

  // The wound roll: a spiral from its inner end (s = 0) to its outer end at the top (s = 1, angle +90 degrees),
  // turned slightly in depth so the turns advance like a coiled strip and the 45 degree view sees its thickness.
  const coilPath = (s: number, u: number): Vec3 => {
    const rem = Math.max(0, 1 - runAt(u));
    const g = goneAt(u);
    const rc = R0 * (0.42 + 0.58 * Math.sqrt(rem)) * (1 - g);
    const turnsNow = p.coilTurns * (0.35 + 0.65 * Math.sqrt(rem)) * (1 - 0.85 * g);
    const r = rc * (0.2 + 0.8 * s);
    const a = HALF_PI + (1 - s) * turnsNow * TAU;
    const x = r * Math.cos(a);
    const y = rc + r * Math.sin(a);
    const z = (s - 0.5) * rollDepth * (1 - g) + 0.26 * x;
    return [x, y, z];
  };
  const coilWidth = (u: number): number => {
    const rem = Math.max(0, 1 - runAt(u));
    const rc = R0 * (0.42 + 0.58 * Math.sqrt(rem));
    const turnsNow = p.coilTurns * (0.35 + 0.65 * Math.sqrt(rem));
    return (0.8 * rc / (turnsNow + 0.6)) * 1.08 * widthFade(u);
  };

  const bandTaper = (q: number): number => 0.92 + 0.08 * Math.sin(Math.PI * q);

  // A hairline of contact around the paper: dark border, body, and a bright crease highlight along the upper edge.
  fx.ribbon({
    name: 'ribbon', dur: duration, segments: 44, path: paperPath,
    width: u => W * 1.16 * widthFade(u), taper: bandTaper,
    head: headAt, tail: 0, color: 'secondary', glow: 0.08,
  });
  fx.ribbon({
    name: 'ribbon', dur: duration, segments: 44, path: paperPath,
    width: u => W * widthFade(u), taper: bandTaper,
    head: headAt, tail: 0,
    color: ['secondary', 'primary', 'accent', 'primary', 'accent', 'core'], glow: 0.1,
  });
  fx.ribbon({
    name: 'ribbon', dur: duration, segments: 32,
    path: (s: number, u: number): Vec3 => {
      const [x, y, z] = paperPath(s, u);
      return [x, y + W * 0.22, z];
    },
    width: u => W * 0.22 * widthFade(u), taper: q => 0.8 + 0.2 * Math.sin(Math.PI * q),
    head: headAt, tail: 0, color: ['accent', 'core', 'accent'], glow: 0.22,
  });

  // The rolled coil itself, winding in on the floor under the ribbon's start.
  fx.ribbon({
    name: 'coil', dur: duration, segments: 64, path: coilPath,
    width: coilWidth, taper: q => 0.78 + 0.22 * q,
    head: u => 1 - goneAt(u), tail: 0,
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary', 'primary'], glow: 0.1,
  });

  // Contact mark on the floor: the roll's squashed shadow and a small dust ring kicked out at each spurt.
  fx.shape(disc, {
    name: 'floorMark', space: 'ground', dur: duration, pos: [0, 0],
    size: [u => rcAt(u) * 1.06, u => rcAt(u) * 1.06 * 0.3],
    color: 'secondary', color2: 'secondary', glow: 0.04, alpha: 1, p: { hole: -0.1, radius: 0.68, bloom: 0.45 },
  });
  const pulseAt = (u: number): { q: number; on: number } => {
    const t = Math.min(duration, Math.max(0, u * duration));
    if (calm) {
      const q = clamp01(t / 0.6);
      return { q, on: 1 - q };
    }
    const i = Math.min(n - 1, Math.floor(t / cycle));
    const local = t - i * cycle;
    const span = spurtDur + pauseDur * 0.45;
    const q = clamp01(local / span);
    return { q, on: local <= span && goneAt(u) < 0.5 ? 1 - q : 0 };
  };
  fx.shape(ring, {
    name: 'floorMark', space: 'ground', dur: duration, pos: [0, 0],
    size: [R0 * 1.75, R0 * 1.75 * 0.36],
    color: 'primary', color2: 'accent', glow: 0.3,
    alpha: u => pulseAt(u).on,
    p: {
      radius: u => 0.38 + 0.55 * ease.outCubic(pulseAt(u).q),
      width: u => 0.15 * pulseAt(u).on + 0.001,
    },
  });

  // Paper flecks flicked off the top of the roll at each spurt, launched in three dimensions around it.
  if (p.flecks > 0) {
    for (let i = 0; i < n; ++i) {
      const rem = 1 - i / n;
      const rcI = R0 * (0.42 + 0.58 * Math.sqrt(rem));
      fx.field({
        name: 'flecks', sprite: 'mote', at: i * cycle,
        emit: Math.min(0.08, spurtDur * 0.55),
        count: p.flecks * fx.intensity,
        life: [0.22, 0.42],
        from3d: { shape: 'sphere', r: 0.12 * k, at: [rcI * 0.25, 2 * rcI + 0.12 * k, zExit] },
        speed: [0.9 * k, 2.4 * k],
        gravity: 2.4 * k, drag: 2.0,
        size: [0.026 * k, 0.056 * k], aspect: [1, 1.8], rot: [0, TAU], spin: [-7, 7],
        color: ['core', 'primary', 'accent'], alphaOver: u => 1 - u * u, glow: 0.45,
      });
    }
  }

  for (let i = 0; i < n; ++i) {
    fx.sound('whoosh', { at: i * cycle, volume: 0.3 - 0.03 * i, pitch: 1.25 + 0.12 * (i % 2) + 0.05 * i });
  }
}

export default defineEffect({
  id: 'wind.ribbon-burst-unroll',
  title: 'Ribbon burst unroll',
  category: 'wind',
  use: 'Place at the foot of a streamer or reward prop to let a wound paper coil pay its ribbon out to the right in short spurts with pauses between them.',
  find: {
    en: ['ribbon unrolls in short bursts', 'paper coil unrolling in bursts', 'spurting streamer payout', 'ribbon stutter unroll', 'coiled paper ribbon pausing'],
    zh: ['彩带断续展开', '纸卷分段展开', '丝带一阵阵吐出', '纸卷间歇展开', '弹跳展开的纸带'],
  },
  events: ['reward.big'],
  timing: 'once',
  duration,
  center: [1.45, 0.55],
  extent: 2.2,
  extentMax: 3.5,
  kind: 'strips',
  objects: [],
  params: {
    bursts: { default: 4, min: 2, max: 5, about: 'Number of short spurts the ribbon pays out in.' },
    length: { default: 3.4, min: 2.2, max: 4.6, about: 'Reach of the fully paid-out ribbon in units.' },
    width: { default: 0.34, min: 0.22, max: 0.5, about: 'Breadth of the paper ribbon.' },
    coilRadius: { default: 0.5, min: 0.32, max: 0.72, about: 'Outer radius of the wound roll at rest.' },
    coilTurns: { default: 2.6, min: 1.4, max: 4.2, about: 'Winding turns in the rolled coil.' },
    spurt: { default: 0.38, min: 0.22, max: 0.58, about: 'Share of each spurt-and-pause cycle spent paying paper out.' },
    waves: { default: 1.6, min: 0.6, max: 2.4, about: 'Ripples along the paid-out ribbon.' },
    sway: { default: 0.32, min: 0.12, max: 0.52, about: 'Height and depth of the ribbon undulation.' },
    flecks: { default: 8, min: 0, max: 18, about: 'Paper flecks flicked off the coil at each spurt; 0 for none.' },
  },
  variants: {
    snapDarts: {
      about: 'The coil snaps out in many quick darts with long restful pauses.',
      params: { bursts: 5, spurt: 0.22, length: 2.9, width: 0.28, waves: 1.2 },
      speed: 1.1,
      colors: ['#ffb42e', '#d6452f', '#fff0a8'],
    },
    slowPause: {
      about: 'Fewer, slower spurts let each wavering length rest longer before the next.',
      params: { bursts: 2, spurt: 0.5, length: 4.2, width: 0.44, waves: 2, sway: 0.44, coilTurns: 3.6 },
      speed: 1.25,
      colors: ['#5fd0ff', '#2a4f9e', '#e8fbff'],
    },
    fineSpool: {
      about: 'A small tightly wound spool pays out a narrow ribbon in brisk little bursts.',
      params: { bursts: 4, coilRadius: 0.36, coilTurns: 4, width: 0.24, length: 2.6, spurt: 0.3 },
      colors: ['#9be86b', '#2d7d46', '#f3ffd6'],
    },
    longSweep: {
      about: 'A long broad streamer sweeps out in three bold bursts with flecks flying.',
      params: { bursts: 3, length: 4.4, width: 0.48, waves: 1, sway: 0.46, flecks: 16, coilRadius: 0.56 },
      colors: ['#ff6fb5', '#7a2f9a', '#ffe0f2'],
    },
  },
  build(fx) { unroll(fx, false); },
  reduced(fx) { unroll(fx, true); },
});

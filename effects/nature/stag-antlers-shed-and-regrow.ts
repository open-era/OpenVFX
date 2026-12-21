import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'spread' | 'height' | 'girth' | 'shedAt' | 'regrow' | 'fork' | 'velvet' | 'dust';

type P3 = [number, number, number];
type Curve3 = (s: number) => P3;

/** Total play duration in seconds. */
const DUR = 3.9;
/** Height of the brow pedicles above the forest floor (the floor is local y = 0). */
const BROW_Y = 1.42;
/** Seconds the torn-off old rack takes to topple onto the floor. */
const FALL = 0.56;
/** Seconds the shed rack lies on the floor before it fades into dust. */
const LIE = 0.26;
/** Seconds the old rack takes to wear away once it has landed. */
const OLD_FADE = 0.36;
/** Radians through which the old rack tips outward as it falls. */
const TILT = 1.32;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** Cubic Bézier spine/tine in 3D: the rack is designed in space and projected for the 2D view. */
function bez(a: P3, b: P3, c: P3, d: P3): Curve3 {
  return (s) => {
    const t = 1 - s;
    const w0 = t * t * t;
    const w1 = 3 * s * t * t;
    const w2 = 3 * s * s * t;
    const w3 = s * s * s;
    return [
      a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3,
      a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3,
      a[2] * w0 + b[2] * w1 + c[2] * w2 + d[2] * w3,
    ];
  };
}

/** Project the 3D rack to the 2D plane: the backward sweep (z < 0) reads slightly higher. */
const project = ([x, y, z]: P3): Vec2 => [x, y - 0.2 * z];

interface Rack {
  beam: Curve3;
  brow: Curve3;
  crown: Curve3;
}

/** One side of a rack: main beam sweeping out and back, a brow tine and an upper crown tine. */
function buildRack(side: number, spread: number, height: number, fork: number, jx: number, jy: number): Rack {
  const S = spread * jx;
  const H = height * jy;
  const P = (x: number, y: number, z: number): P3 => [side * x * S, BROW_Y + y * H, z * S];
  const beam = bez(P(0.22, 0, 0), P(0.64, 1.05, -0.32), P(1.44, 1.62, -0.2), P(1.24, 2.62, 0.3));
  const q1 = beam(0.2);
  const brow = bez(
    q1,
    [q1[0] - side * 0.02 * S * fork, q1[1] + 0.22 * H * fork, q1[2] + 0.2 * fork],
    [q1[0] - side * 0.08 * S * fork, q1[1] + 0.46 * H * fork, q1[2] + 0.38 * fork],
    [q1[0] - side * 0.12 * S * fork, q1[1] + 0.72 * H * fork, q1[2] + 0.55 * fork],
  );
  const q2 = beam(0.62);
  const crown = bez(
    q2,
    [q2[0] + side * 0.12 * S * fork, q2[1] + 0.22 * H * fork, q2[2] - 0.1 * fork],
    [q2[0] + side * 0.26 * S * fork, q2[1] + 0.44 * H * fork, q2[2] - 0.2 * fork],
    [q2[0] + side * 0.36 * S * fork, q2[1] + 0.7 * H * fork, q2[2] - 0.28 * fork],
  );
  return { beam, brow, crown };
}

/**
 * Rigid fall of the shed rack: it tips outward about its own centre while dropping to the floor, so its outer
 * beam and tines come to rest on the ground (lowest point at y ≈ 0.12) and never sink through the floor.
 */
function buildFall(side: number, rack: Rack): (q: Vec2, f: number) => Vec2 {
  const pts: Vec2[] = [];
  for (const cv of [rack.beam, rack.brow, rack.crown]) {
    for (let i = 0; i <= 14; i += 1) pts.push(project(cv(i / 14)));
  }
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p[0];
    sy += p[1];
  }
  const cx = sx / pts.length;
  const cy = sy / pts.length;
  const rel: Vec2[] = pts.map(([x, y]) => [x - cx, y - cy]);
  const angAt = (f: number): number => -side * TILT * Math.pow(clamp(f), 1.3);
  const minRel = (ang: number): number => {
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    let m = Infinity;
    for (const [x, y] of rel) {
      const yy = sn * x + cs * y;
      if (yy < m) m = yy;
    }
    return m;
  };
  const steps = 16;
  const tab: number[] = [];
  for (let i = 0; i <= steps; i += 1) tab.push(minRel(angAt(i / steps)));
  const rest = 0.12;
  const endY = rest - (tab[steps] ?? rest);
  return (q, f) => {
    const p = clamp(f);
    const ang = angAt(p);
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const s = p * steps;
    const i = Math.min(steps, Math.floor(s));
    const fr = s - i;
    const m = i >= steps ? (tab[steps] ?? rest) : (tab[i] ?? rest) + ((tab[i + 1] ?? rest) - (tab[i] ?? rest)) * fr;
    const quad = cy + (endY - cy) * p * p;
    const cyNow = Math.max(quad, 0.1 - m);
    const x = q[0] - cx;
    const y = q[1] - cy;
    return [cx + cs * x - sn * y, cyNow + sn * x + cs * y];
  };
}

/** Small quiver on the rack just before it tears loose. */
function tremble(t: number, shedAt: number, calm: boolean): Vec2 {
  if (calm || t >= shedAt) return [0, 0];
  const a = smooth((t - (shedAt - 0.22)) / 0.22);
  if (a <= 0) return [0, 0];
  return [Math.sin(t * 82) * 0.012 * a, Math.cos(t * 67) * 0.006 * a];
}

/** Antler taper: thick at the pedicle, a slim point at the tip. */
const taper = (s: number): number => Math.max(0.26, 1 - 0.74 * Math.pow(clamp(s), 1.15));

function compose(fx: Fx<Params>): void {
  const { spread, height, girth, shedAt, regrow, fork, velvet, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const calm = !!fx.reduced;
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid;

  const landAt = shedAt + FALL * 0.92;
  const oldFadeStart = shedAt + FALL + LIE;
  const oldDur = oldFadeStart + OLD_FADE;
  const growStart = shedAt + 0.58;
  const fadeAt = DUR - 0.62;
  const fadeEnd = DUR - 0.24;
  const growSpan = Math.min(1.26 / regrow, Math.max(0.5, fadeAt - 0.08 - growStart));

  const oldFade = (t: number): number => 1 - smooth((t - oldFadeStart) / OLD_FADE);
  const newFade = (t: number): number => 1 - smooth((t - fadeAt) / (fadeEnd - fadeAt));

  for (const side of [-1, 1]) {
    const jx = fx.rand.range(0.94, 1.06);
    const jy = fx.rand.range(0.94, 1.06);
    const rack = buildRack(side, spread, height, fork, jx, jy);
    const fall = buildFall(side, rack);
    const beamW = girth * k * (1 + 0.1 * solid);
    const tineW = girth * 0.7 * k * (1 + 0.1 * solid);

    // ---- 1. The old velvet-covered rack: standing, quivering, tearing loose and falling to the floor.
    const oldPath = (cv: Curve3) => (s: number, u: number): Vec2 => {
      const t = u * oldDur;
      const q0 = project(cv(s));
      const tr = tremble(t, shedAt, calm);
      if (t <= shedAt) return [q0[0] + tr[0], q0[1] + tr[1]];
      return fall(q0, (t - shedAt) / FALL);
    };
    const oldW = (w: number) => (u: number): number => w * 1.06 * oldFade(u * oldDur);
    fx.ribbon({
      name: 'antlers', at: 0, dur: oldDur, path: oldPath(rack.beam),
      head: 1, tail: 0, width: oldW(beamW), taper, alpha: (u) => oldFade(u * oldDur),
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.28 : 0.1, segments: 22,
    });
    fx.ribbon({
      name: 'antlers', at: 0, dur: oldDur, path: oldPath(rack.brow),
      head: 1, tail: 0, width: oldW(tineW), taper, alpha: (u) => oldFade(u * oldDur),
      color: ['primary', 'accent', 'core'], glow: soft ? 0.24 : 0.08, segments: 12,
    });
    fx.ribbon({
      name: 'antlers', at: 0, dur: oldDur, path: oldPath(rack.crown),
      head: 1, tail: 0, width: oldW(tineW), taper, alpha: (u) => oldFade(u * oldDur),
      color: ['primary', 'accent', 'core'], glow: soft ? 0.26 : 0.08, segments: 12,
    });

    // ---- 2. The new rack pushing out of the bare pedicles: beam first, then the tines as it reaches each fork.
    const beamHeadDur = growSpan * 0.92;
    const newBeam = (u: number): number => {
      const p = clamp((u * (DUR - growStart)) / beamHeadDur);
      return 1 - (1 - p) * (1 - p);
    };
    fx.ribbon({
      name: 'antlers', at: growStart, dur: DUR - growStart, path: (s) => project(rack.beam(s)),
      head: newBeam, tail: 0, width: (u) => beamW * 0.94 * newFade(growStart + u * (DUR - growStart)), taper,
      alpha: (u) => newFade(growStart + u * (DUR - growStart)),
      color: ['secondary', 'primary', 'core'], glow: soft ? 0.42 : 0.16, segments: 22,
    });
    const tineSpecs: readonly [Curve3, number][] = [[rack.brow, 0.1], [rack.crown, 0.35]];
    for (const [cv, reach] of tineSpecs) {
      const at = growStart + reach * growSpan;
      const dur = DUR - at;
      const head = (u: number): number => ease.outCubic(clamp((u * dur) / (growSpan * 0.56)));
      fx.ribbon({
        name: 'antlers', at, dur, path: (s) => project(cv(s)),
        head, tail: 0, width: (u) => tineW * 0.96 * newFade(at + u * dur), taper,
        alpha: (u) => newFade(at + u * dur),
        color: ['accent', 'primary', 'core'], glow: soft ? 0.36 : 0.12, segments: 12,
      });
    }
  }

  // ---- 3. Velvet flakes peeling off the rack and drifting down through the air in three dimensions.
  const emitSpan = Math.min(growStart + growSpan * 0.95, DUR - 1.08);
  fx.field({
    name: 'velvet', sprite: 'shard', count: Math.max(1, Math.round(velvet * n)),
    at: 0, emit: emitSpan, life: [0.52, 0.96],
    from3d: { shape: 'box', at: [0, BROW_Y + 1.2 * height, 0], w: 2.2 * spread, h: 2.1 * height, d: 0.95 },
    speed: [0.12, 0.55], gravity: 2.5, drag: 1.15, gravityZ: 0.25, dragZ: 1.4,
    flow: { strength: calm ? 0.05 : 0.2, z: calm ? 0.02 : 0.16, scale: 0.6, scroll: 1.3 },
    size: [0.09 * k, 0.19 * k], aspect: [1.2, 2.2], rot: [0, TAU], spin: [-3.5, 3.5],
    sizeOver: keys([0, 0.9], [0.25, 1], [0.85, 0.85], [1, 0]),
    alphaOver: fade(0.06, 0.3),
    color: ['accent', 'primary', 'secondary'], glow: 0.38,
  });

  // ---- 4. Contact scuff where the shed rack hits the forest floor: a ground ring and low dust puffs.
  const contact = landAt + 0.02;
  fx.shape(ring, {
    name: 'scuff', space: 'ground', at: contact, dur: 0.58, pos: [0, 0],
    size: [1.05 * spread * k, 0.9 * spread * k],
    color: 'primary', color2: 'accent', glow: soft ? 0.35 : 0.12,
    p: {
      radius: (u) => 0.18 + 0.7 * ease.outCubic(u),
      width: (u) => 0.2 * Math.pow(1 - u, 1.5),
      bloom: 0.8,
    },
  });
  fx.sprites({
    name: 'scuff', sprite: 'puff', count: Math.max(2, Math.round(dust * n)),
    at: contact, emit: 0.12, life: [0.4, 0.75],
    from: { shape: 'ring', r: 0.82 * spread * k, at: [0, 0.08] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: 0.7 * spread * k }, tilt: 0.2, dragZ: 1.6, flowZ: 0.08 },
    dir: Math.PI / 2, spread: 2.2,
    speed: [0.15, 0.6], gravity: 0.75, drag: 2.5,
    size: [0.07 * k, 0.15 * k], aspect: [1.2, 1.8],
    rot: [0, TAU], spin: [-0.6, 0.6],
    sizeOver: keys([0, 0.55], [0.2, 1], [0.6, 1.08], [0.9, 0.35], [1, 0]),
    alphaOver: fade(0.1, 0.42),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.12 : 0,
  });

  fx.feel({ at: landAt, shake: 0.07 });
  fx.sound('whoosh', { at: shedAt, pitch: 0.88, volume: 0.42 });
  fx.sound('boom', { at: landAt, pitch: 1.25, volume: 0.3 });
  fx.sound('rise', { at: growStart, pitch: 0.98 + 0.08 * regrow, volume: 0.46 });
  fx.sound('sparkle', { at: growStart + growSpan * 0.72, pitch: 1.28, volume: 0.32 });
}

export default defineEffect({
  id: 'nature.stag-antlers-shed-and-regrow',
  title: 'Stag antlers shed and regrow',
  category: 'nature',
  kind: 'growth',
  objects: ['antlers'],
  use: 'Place at a stag’s brow when its old velvet-covered rack tears loose and drops to the floor before a fresh crown pushes out of the bare pedicles.',
  find: {
    en: ['stag antlers shed and regrow', 'antlers drop and grow back', 'deer antler cycle', 'velvet shedding antlers', 'old rack falls new antlers grow', 'buck sheds and regrows antlers'],
    zh: ['雄鹿脱角重长', '鹿角脱落再生', '鹿角换角', '鹿茸脱落', '旧鹿角掉落长新角', '雄鹿换角'],
  },
  events: ['spawn', 'levelup'],
  timing: 'once',
  duration: DUR,
  center: [0, 1.82],
  extent: 2.5,
  extentMax: 3.25,
  elemental: true,
  params: {
    spread: { default: 1, min: 0.78, max: 1.22, about: 'Lateral spread of both racks and how far the fork tines flare outward.' },
    height: { default: 1, min: 0.78, max: 1.28, about: 'Height of the antler rack rising above the brow pedicles.' },
    girth: { default: 0.17, min: 0.11, max: 0.26, about: 'Thickness of the main beams and their tines.' },
    shedAt: { default: 0.8, min: 0.55, max: 1.1, about: 'Seconds the old rack holds before it tears loose and falls to the floor.' },
    regrow: { default: 1, min: 0.65, max: 1.4, about: 'Speed at which the bare pedicles push out the new rack.' },
    fork: { default: 1, min: 0.6, max: 1.35, about: 'Length of the brow and crown tines branching off each beam.' },
    velvet: { default: 34, min: 8, max: 60, about: 'Number of velvet flakes shed from the old rack and the fresh growing tines.' },
    dust: { default: 10, min: 4, max: 22, about: 'Number of dust puffs kicked up around the floor where the shed rack lands.' },
  },
  variants: {
    heavyRack: {
      about: 'A massive weather-beaten old rack tears loose early and drops with a heavy cloud of ground dust.',
      colors: ['#a8763f', '#3d2413', '#e3b375', '#fff1d6'],
      params: { girth: 0.26, height: 1.22, fork: 1.25, spread: 1.16, shedAt: 0.62, regrow: 0.8, dust: 22, velvet: 14 },
    },
    velvetStorm: {
      about: 'Pale spring antlers regrow quickly under a thick shower of fresh velvet flakes.',
      colors: ['#b8e6c4', '#256b4e', '#f2fff4', '#ffffff'],
      params: { velvet: 60, regrow: 1.38, girth: 0.12, fork: 0.85, dust: 6, shedAt: 0.95, height: 1.08, spread: 0.92 },
    },
    bareBone: {
      about: 'A slender bleached old rack snaps off quickly and regrows tall and narrow with long thin tines.',
      colors: ['#d8d1c2', '#4a433a', '#f6f1e4', '#ffffff'],
      params: { velvet: 8, girth: 0.11, height: 1.26, fork: 1.32, shedAt: 0.56, regrow: 1.3, dust: 16, spread: 1.05 },
    },
    bloodVelvet: {
      about: 'Crimson blood-rich velvet drips heavily from a broad rack during a slow regrowth.',
      colors: ['#c9243f', '#4e1020', '#ff7a5c', '#ffe9d6'],
      params: { velvet: 46, shedAt: 0.9, girth: 0.2, fork: 1.1, regrow: 0.72, dust: 14, spread: 1.12, height: 0.95 },
    },
  },
  build(fx) {
    compose(fx);
  },
});

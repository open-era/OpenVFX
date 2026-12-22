import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, RngLike } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'leaves' | 'leafSize' | 'swirl' | 'markSize' | 'strokeWidth' | 'gather' | 'hold' | 'glints' | 'drift';

/** Total length of the one-shot confirm. */
const DURATION = 2.4;
/** Seconds the finished mark takes to break up and blow away. */
const OUT_TIME = 0.5;
/** Seconds a sparkle lives at most; keeps the glint burst inside the effect's length. */
const GLINT_LIFE = 0.6;

// The upright checkmark in world units at markSize 1: left tip, bottom vertex, right tip.
const TIP_L: readonly [number, number] = [-0.95, 0.8];
const VERTEX: readonly [number, number] = [0, 0.16];
const TIP_R: readonly [number, number] = [0.92, 1.62];
// The mark scales about its bottom vertex, which stays just above the floor.
const PIVOT_Y = VERTEX[1];
const ARM_A = Math.hypot(VERTEX[0] - TIP_L[0], VERTEX[1] - TIP_L[1]);
const ARM_B = Math.hypot(TIP_R[0] - VERTEX[0], TIP_R[1] - VERTEX[1]);
const SPLIT = ARM_A / (ARM_A + ARM_B);

/** A point (x, y, z) along the checkmark stroke: s runs 0 (left tip) through the vertex to 1 (right tip). */
function markPoint(s: number, k: number): [number, number, number] {
  const c = clamp01(s);
  let x: number;
  let y: number;
  if (c <= SPLIT) {
    const t = c / SPLIT;
    x = TIP_L[0] + (VERTEX[0] - TIP_L[0]) * t;
    y = TIP_L[1] + (VERTEX[1] - TIP_L[1]) * t;
  } else {
    const t = (c - SPLIT) / (1 - SPLIT);
    x = VERTEX[0] + (TIP_R[0] - VERTEX[0]) * t;
    y = VERTEX[1] + (TIP_R[1] - VERTEX[1]) * t;
  }
  // The stroke arcs toward the viewer at the vertex, so the mark stands in space instead of lying in a plane.
  const z = (0.5 * Math.sin(Math.PI * c) - 0.2 - 0.18 * c) * k;
  return [x * k, PIVOT_Y + (y - PIVOT_Y) * k, z];
}

const LEAF_ROLES: readonly Role[] = ['accent', 'primary', 'accent', 'secondary', 'primary', 'core', 'accent', 'primary'];

interface Leaf {
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  ax: number;
  ay: number;
  az: number;
  start: number;
  travel: number;
  rot0: number;
  spin: number;
  tang: number;
  phase: number;
  size: number;
  aspect: number;
  color: Role;
  glow: number;
  outDelay: number;
  ox: number;
  oy: number;
  oz: number;
}

interface LeafState {
  leaves: Leaf[];
  next: number;
}

/** Shared builder for the normal and the calm (reduced-motion) versions. */
function buildAll(fx: Fx<Params>, calm: boolean): void {
  const { leaves, leafSize, swirl, markSize, strokeWidth, gather, hold, glints, drift } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const m = markSize * 1;
  const soft = fx.look.edge > 0.2;
  const n = Math.max(4, Math.round(leaves * k * (calm ? 0.8 : 1)));
  const gatherT = gather;
  // The last leaf lands just before this moment, then the stroke locks.
  const lockAt = 0.06 + 1.06 * gatherT;
  const outStart = lockAt + hold;
  const outEnd = outStart + OUT_TIME;
  const centreY = PIVOT_Y + 0.73 * m;
  const wStroke = strokeWidth * m;
  // Flat themes enlarge marks by look.chunk; the leaves here already span the stroke, so scale them back.
  const flatAdj = fx.look.chunk > 1 ? 1 / (1 + 0.8 * (fx.look.chunk - 1)) : 1;
  // Art pixels need a thicker ring band so its circumference stays continuous.
  const pixW = fx.look.theme.pixel > 0 ? 1.5 : 1;
  const tangA = Math.atan2(VERTEX[1] - TIP_L[1], VERTEX[0] - TIP_L[0]);
  const tangB = Math.atan2(TIP_R[1] - VERTEX[1], TIP_R[0] - VERTEX[0]);

  // ---- 1. Floor contact: a soft pool of light and a spreading ring under the floating mark.
  fx.shape(disc, {
    name: 'floorGlow', space: 'ground', at: lockAt - 0.12, dur: outEnd - (lockAt - 0.12),
    pos: [0, 0.04 * m],
    size: (u) => 0.74 * m * k * (0.5 + 0.5 * ease.out(clamp01(u * 2.2))) * (1 - clamp01((u - 0.7) / 0.26)),
    color: 'secondary', color2: 'primary',
    alpha: keys([0, 0], [0.1, 0.85], [0.3, 1], [0.72, 0.95], [0.98, 0], [1, 0]),
    p: { radius: 0.78, hole: -0.1, bloom: 0.7 },
  });
  fx.light({
    name: 'floorGlow', at: lockAt, dur: 0.85, color: 'accent', radius: 2.5 * m * k,
    intensity: (u) => 1.6 * (1 - u) * (1 - u),
  });
  fx.shape(ring, {
    name: 'floorRing', space: 'ground', at: lockAt - 0.02, dur: 0.62,
    pos: [0.02 * m, 0.04 * m], size: 1.05 * m * k,
    color: 'accent', color2: 'core', glow: soft ? 0.8 : 0.15,
    alpha: keys([0, 0], [0.07, 1], [0.5, 0.95], [1, 0]),
    p: { radius: ramp(0.16, 0.82, ease.outCubic), width: ramp(0.18 * pixW, 0.09 * pixW, ease.out), bloom: 0.7 },
  });

  // ---- 2. The glowing checkmark stroke: a 3D ribbon that sweeps itself out along the mark, then erases away.
  const sec = (u: number): number => u * outEnd;
  const drawEnd = Math.max(0.24, lockAt - 0.04);
  fx.ribbon({
    name: 'stroke', at: 0, dur: outEnd, segments: 56,
    path: (s) => markPoint(s, m),
    head: (u) => ease.outCubic(clamp01((sec(u) - 0.04) / drawEnd)),
    tail: (u) => clamp01((sec(u) - outStart) / OUT_TIME) ** 2,
    width: (u) => {
      const grow = ease.out(clamp01(sec(u) / 0.16));
      const gone = 1 - clamp01((sec(u) - outStart) / OUT_TIME);
      return wStroke * grow * gone;
    },
    taper: (s) => 0.72 + 0.28 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.45 : 0.15,
  });

  // ---- 3. Wind-blown leaves: a 3D swarm from around the target that swirls in and packs along the stroke.
  const spawnSpan = swirl * (0.7 + 0.3 * m);
  const leafGlow = soft ? 0.3 : 0.1;
  const arcAmp = swirl * m * (calm ? 0.05 : 0.16);
  const makeLeaf = (i: number, count: number, rng: RngLike): Leaf => {
    const s = clamp01((i + 0.5 + rng.range(-0.28, 0.28)) / count);
    const [tx, ty, tz] = markPoint(s, m);
    const theta = rng.angle();
    const rr = spawnSpan * rng.range(0.72, 1.05) * (calm ? 0.55 : 1);
    const sx = Math.cos(theta) * rr;
    const sy = Math.max(0.12, centreY + Math.sin(theta) * rr * 0.72);
    const sz = rng.range(-1, 1) * spawnSpan * 0.62 * (calm ? 0.45 : 1);
    const aa = rng.angle();
    const am = arcAmp * rng.range(0.6, 1);
    const oa = rng.angle();
    const od = (0.35 + 0.45 * swirl) * m * rng.range(0.6, 1.05);
    const tang = (s <= SPLIT ? tangA : tangB) + rng.range(-0.3, 0.3);
    return {
      sx, sy, sz,
      tx: tx + rng.range(-0.045, 0.045) * m,
      ty: ty + rng.range(-0.045, 0.045) * m,
      tz: tz + 0.05 * m + rng.range(-0.05, 0.05) * m,
      ax: Math.cos(aa) * am,
      ay: Math.sin(aa) * am * 0.55,
      az: rng.range(-1, 1) * swirl * m * 0.42 * (calm ? 0.35 : 1),
      start: rng.range(0, 0.36 * gatherT),
      travel: gatherT * rng.range(0.55, 0.68),
      rot0: rng.range(0, TAU),
      spin: rng.range(-2.6, 2.6) * (calm ? 0.25 : 1),
      tang,
      phase: rng.range(0, TAU),
      size: leafSize * m * flatAdj * rng.range(0.72, 1.15),
      aspect: rng.range(1.45, 1.85),
      color: LEAF_ROLES[i % LEAF_ROLES.length]!,
      glow: leafGlow,
      outDelay: rng.range(0, 0.16),
      ox: (Math.cos(oa) * 0.85) * od,
      oy: (0.35 + 0.45 * rng.next()) * od,
      oz: rng.range(-0.5, 0.5) * od,
    };
  };
  fx.sim<LeafState>({
    name: 'leaves', facing: 'upright',
    init: () => ({ leaves: [], next: 0 }),
    step(state, _dt, _t, rng, io) {
      const want = Math.max(1, Math.round(n * io.density));
      while (state.next < want) {
        const i = state.next;
        state.next += 1;
        state.leaves.push(makeLeaf(i, want, rng));
      }
    },
    draw(state, pen, t, io) {
      for (const l of state.leaves) {
        const tt = t - l.start;
        if (tt > 0) {
          const p = clamp01(tt / l.travel);
          const e = ease.outCubic(p);
          const arc = Math.sin(Math.PI * p);
          const fl = Math.min(tt, l.travel);
          // The game's gravity and wind bend the flight slightly, so the swarm answers the weather.
          let x = l.sx + (l.tx - l.sx) * e + l.ax * arc + 0.035 * io.wind * fl * fl;
          let y = l.sy + (l.ty - l.sy) * e + l.ay * arc - 0.07 * io.gravity * fl * fl;
          let z = l.sz + (l.tz - l.sz) * e + l.az * arc;
          const flightRot = l.rot0 + l.spin * tt;
          let rot = p < 1 ? flightRot + (l.tang - flightRot) * e : l.tang;
          let size = l.size * (0.45 + 0.55 * ease.out(p));
          if (p >= 1) {
            y += 0.012 * Math.sin(l.phase + t * 3.2);
            rot += 0.06 * Math.sin(l.phase + t * 2.6);
          }
          const outT = t - outStart - l.outDelay;
          if (outT > 0) {
            const q = clamp01(outT / (OUT_TIME - 0.16));
            const qe = q * q;
            x += l.ox * qe * 1.2;
            y += l.oy * qe * 1.2;
            z += l.oz * qe * 1.2;
            rot += l.spin * q * 0.5;
            size *= 1 - q * q;
          }
          if (size > 0.003) {
            pen.mark({ sprite: 'petal', x, y, z, size, aspect: l.aspect, rot, color: l.color, alpha: 1, glow: l.glow });
          }
        }
      }
    },
  });

  // ---- 4. Glints popping off the finished mark when it locks.
  if (glints > 0) {
    fx.sprites({
      name: 'sparkles', sprite: 'spark', at: lockAt, dur: 0.72,
      count: Math.max(1, glints * k * (calm ? 0.5 : 1)), emit: 0.14, life: [0.32, GLINT_LIFE],
      from: { shape: 'box', at: [0.02 * m, centreY], w: 1.72 * m, h: 1.08 * m },
      flight: { from3d: { shape: 'sphere', at: [0.02 * m, centreY, 0.12 * m], r: 0.42 * m }, tilt: 0.25, dragZ: 0.8 },
      speed: [0.5 * m, 2.0 * m], gravity: 1.3, drag: 2.4,
      size: [0.045 * m * k, 0.09 * m * k], aspect: [1.8, 3.2],
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 5. Loose leaves that peel off the mark and drift down on the air.
  if (drift > 0) {
    fx.sprites({
      name: 'drift', sprite: 'petal', at: lockAt + 0.04, dur: 0.95,
      count: Math.max(1, drift * k * (calm ? 0.5 : 1)), emit: 0.22, life: [0.5, 0.72],
      from: { shape: 'box', at: [0, centreY], w: 1.65 * m, h: 1.05 * m },
      flight: { from3d: { shape: 'sphere', at: [0, centreY, 0.05 * m], r: 0.45 * m }, tilt: 0.35, dragZ: 1.2 },
      speed: [0.35 * m, 1.15 * m], gravity: 1.25, drag: 1.7,
      rot: [0, TAU], spin: [-2.2 * (calm ? 0.3 : 1), 2.2 * (calm ? 0.3 : 1)],
      size: [leafSize * m * 0.55, leafSize * m * 0.95], aspect: [1.45, 1.85],
      color: ['primary', 'accent', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.95], [1, 0]),
      glow: soft ? 0.3 : 0.1,
    });
  }

  // ---- Timing, feel and sound.
  fx.signal('locked', lockAt);
  fx.feel({ at: lockAt, zoom: 0.035 });
  fx.sound('wind', { at: 0, volume: 0.5, pitch: 1.15 });
  fx.sound('chime', { at: lockAt, volume: 0.7, pitch: 1.1 });
  fx.sound('sparkle', { at: lockAt + 0.02, volume: 0.45 });
}

export default defineEffect({
  id: 'ui.leaf-checkmark',
  title: 'Leaf checkmark',
  category: 'ui',
  use: 'Play over a selected unit or option when the player confirms, as wind-blown leaves gather into a bright checkmark that locks and disperses.',
  find: {
    en: ['leaves form selection checkmark', 'leaf checkmark', 'confirm tick', 'selection confirm'],
    zh: ['树叶勾选', '确认对勾', '选择标记', '叶子打勾'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 3.05,
  center: [0, 0.8],
  kind: 'motes',
  objects: [],
  params: {
    leaves: { default: 34, min: 12, max: 64, about: 'How many leaves gather into the checkmark.' },
    leafSize: { default: 0.15, min: 0.09, max: 0.24, about: 'Size of each leaf.' },
    swirl: { default: 0.85, min: 0.3, max: 1.35, about: 'How wide the leaves swirl in from around the mark.' },
    markSize: { default: 1, min: 0.7, max: 1.35, about: 'Scale of the checkmark.' },
    strokeWidth: { default: 0.2, min: 0.12, max: 0.32, about: 'Thickness of the glowing check stroke.' },
    gather: { default: 0.75, min: 0.45, max: 1.05, about: 'Seconds the leaves take to fly in and settle.' },
    hold: { default: 0.45, min: 0.25, max: 0.65, about: 'Seconds the finished mark holds before it disperses.' },
    glints: { default: 16, min: 0, max: 36, about: 'Sparkles that pop off the mark when it locks; 0 for none.' },
    drift: { default: 10, min: 0, max: 24, about: 'Loose leaves that drift off on the air; 0 for none.' },
  },
  variants: {
    quick: { about: 'A quick confirm that gathers fast with a burst of glints and clears almost at once.', params: { gather: 0.45, hold: 0.25, glints: 26, drift: 6, leaves: 30 } },
    lavish: { about: 'An abundant tick with many big leaves, a wide swirl and heavy sparkle.', params: { leaves: 62, leafSize: 0.2, swirl: 1.25, glints: 32, drift: 22, strokeWidth: 0.28 } },
    minimal: { about: 'A spare, quiet tick: few small leaves, a thin stroke and no glints or drift.', params: { leaves: 16, leafSize: 0.1, strokeWidth: 0.13, swirl: 0.45, glints: 0, drift: 0, hold: 0.35 } },
    mini: { about: 'A small compact tick for tight UI spots.', params: { markSize: 0.72, leafSize: 0.11, swirl: 0.45, strokeWidth: 0.14, glints: 10, drift: 4, leaves: 24 } },
  },
  build(fx) {
    buildAll(fx, false);
  },
  reduced(fx) {
    buildAll(fx, true);
  },
});

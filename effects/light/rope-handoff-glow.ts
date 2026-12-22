import { clamp01, defineEffect, ease, fall, keys, ramp, TAU, type Fx, type Role, type Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Knob = 'span' | 'sag' | 'gauge' | 'twists' | 'travel' | 'handoffs' | 'linger' | 'flare' | 'motes';

/** Total play length in seconds. */
const D = 2.4;
const PI = Math.PI;
/** Resting height of the lowest point of the hanging rope, above the floor. */
const LOW = 0.12;
/** How deeply the hang steepens toward its two anchors. */
const CURVE_K = 1.9;
/** Share of the core ribbon taken by each tied loop at the two anchors. */
const LOOP = 0.15;
const LOOP_SPINS = 1.12;

const TINTS: readonly Role[] = ['accent', 'primary', 'core', 'accent'];

const smooth01 = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const cosh = (x: number): number => (Math.exp(x) + Math.exp(-x)) * 0.5;

interface Mote {
  born: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rise: number;
  drag: number;
  size: number;
  tint: number;
  turn: number;
  aspect: number;
  sprite: 'mote' | 'spark';
  rand: number;
}

interface MoteState {
  seeded: boolean;
  list: Mote[];
}

/** Shared builder for the normal and the reduced-motion version, so parts, colours and sounds never drift apart. */
function glowRun(fx: Fx<Knob>, calm: boolean): void {
  const { span, sag, gauge, twists, travel, handoffs, linger, flare, motes } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const g = gauge * k;
  const half = (span * k) / 2;
  const low = LOW * k;
  const top = (LOW + sag) * k;
  const drop = sag * k;
  const bow = sag / 1.95;
  const soft = fx.look.edge > 0.2;

  // ---- the hanging rope in space: right, height, depth toward the viewer
  const hang = (s: number): number => {
    const u = 2 * s - 1;
    return (cosh(CURVE_K * u) - 1) / (cosh(CURVE_K) - 1);
  };
  const P = (s: number): Vec3 => {
    const u = 2 * s - 1;
    const z = half * (0.26 * u + 0.4 * Math.sin(PI * s) * bow);
    return [half * u, low + drop * hang(s), z];
  };
  const frameAt = (s: number) => {
    const e = 0.0008;
    const a = P(Math.max(0, s - e));
    const b = P(Math.min(1, s + e));
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    // First cross-section axis: the viewer axis made perpendicular to the tangent.
    let nx = -tx * tz;
    let ny = -ty * tz;
    let nz = 1 - tz * tz;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    // Second axis: in the rope's own hanging plane, across the tangent.
    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;
    return { t: [tx, ty, tz] as Vec3, n: [nx, ny, nz] as Vec3, b: [bx, by, bz] as Vec3 };
  };

  // Tied loops at the two anchors: each wraps once round a peg at the end tangent.
  const loopR = g * 0.86;
  const end0 = P(0);
  const end1 = P(1);
  const tan0 = frameAt(0).t;
  const tan1 = frameAt(1).t;
  const th0 = Math.atan2(tan0[1], tan0[0]) - PI / 2;
  const th1 = Math.atan2(tan1[1], tan1[0]) - PI / 2;
  const c0x = end0[0] - loopR * Math.cos(th0);
  const c0y = end0[1] - loopR * Math.sin(th0);
  const c1x = end1[0] - loopR * Math.cos(th1);
  const c1y = end1[1] - loopR * Math.sin(th1);
  const corePath = (p: number): Vec3 => {
    if (p < LOOP) {
      const tau = p / LOOP;
      const th = th0 - (1 - tau) * TAU * LOOP_SPINS;
      return [c0x + loopR * Math.cos(th), c0y + loopR * Math.sin(th), end0[2]];
    }
    if (p > 1 - LOOP) {
      const tau = (p - (1 - LOOP)) / LOOP;
      const th = th1 + tau * TAU * LOOP_SPINS;
      return [c1x + loopR * Math.cos(th), c1y + loopR * Math.sin(th), end1[2]];
    }
    return P((p - LOOP) / (1 - 2 * LOOP));
  };

  // ---- timing: the spark lights at the left anchor and runs to the right one
  const t0 = 0.08 * D;
  const t1 = (0.08 + travel) * D;
  const tS = Math.min(D - 0.3, t1 + 0.14);
  const endFade = (t: number): number => 1 - smooth01((t - tS) / (D - 0.08 - tS));
  const endAlpha = (t: number): number => 1 - smooth01((t - tS) / (D - 0.06 - tS));
  const appear = (t: number): number => ease.outCubic(clamp01(t / 0.16));
  const body = (t: number): number => appear(t) * endFade(t);
  const progress = (t: number): number => clamp01((t - t0) / (t1 - t0));
  const sAt = (t: number): number => ease.inOut(progress(t));
  const tAt = (level: number): number => {
    const p = level < 0.5 ? Math.sqrt(level / 2) : 1 - Math.sqrt((1 - level) / 2);
    return t0 + p * (t1 - t0);
  };

  const litPoint = (s: number): Vec3 => {
    const pt = P(s);
    return [pt[0], pt[1], pt[2] + g * 0.46];
  };
  const beadPoint = (s: number): Vec3 => {
    const pt = P(s);
    return [pt[0], pt[1], pt[2] + g * 0.62];
  };

  // ---- 1. The rope itself (`rope`): a braided, slack line hung in space between two pegs.
  fx.ribbon({
    name: 'rope', dur: D, segments: 96, alpha: u => endAlpha(u * D), glow: 0.05,
    path: p => corePath(p),
    width: u => g * body(u * D),
    taper: p => {
      const loopMask = 1 - smooth01((Math.min(p, 1 - p) - LOOP * 0.82) / (LOOP * 0.18));
      const cap = Math.min(1, Math.sqrt(Math.min(p, 1 - p) / 0.018));
      return (1 + 0.09 * loopMask) * cap;
    },
    color: 'secondary',
  });
  const turn = fx.rand.range(0, TAU);
  for (let ply = 0; ply < 2; ply += 1) {
    const phase = turn + ply * PI;
    const orbit = g * 0.31;
    fx.ribbon({
      name: 'rope', dur: D, segments: 120, alpha: u => endAlpha(u * D), glow: 0.07,
      path: p => {
        const f = frameAt(p);
        const th = TAU * twists * p + phase;
        const cn = Math.cos(th) * orbit;
        const sn = Math.sin(th) * orbit;
        const pt = P(p);
        return [
          pt[0] + f.n[0] * cn + f.b[0] * sn,
          pt[1] + f.n[1] * cn + f.b[1] * sn,
          pt[2] + f.n[2] * cn + f.b[2] * sn,
        ];
      },
      width: u => g * 0.46 * body(u * D),
      taper: p => Math.min(1, Math.sqrt(Math.min(p, 1 - p) / 0.03)),
      color: ply === 0 ? ['primary', 'accent'] : ['accent', 'primary'],
    });
  }

  // ---- 2. The glow that changes hands (`glow`): one lit band per relay span. Each span lights
  //         behind the spark, then narrows to a warm afterglow when the glow is handed on.
  const H = Math.max(1, Math.min(3, Math.round(handoffs)));
  const segs = H + 1;
  for (let j = 0; j < segs; j += 1) {
    const a = j / segs;
    const b = (j + 1) / segs;
    const enter = tAt(a);
    const exit = tAt(b);
    const dur = D - enter;
    fx.ribbon({
      name: 'glow', at: enter, dur, segments: 28, alpha: u => endAlpha(enter + u * dur), glow: 0.85,
      path: (p, u) => {
        const t = enter + u * dur;
        const front = a + (b - a) * clamp01((sAt(t) - a) / (b - a));
        return litPoint(a + (front - a) * p);
      },
      width: u => {
        const t = enter + u * dur;
        const cool = clamp01((t - exit) / (linger * D));
        return g * (0.44 + 1.36 * (1 - ease.outCubic(cool))) * endFade(t);
      },
      taper: p => 0.88 + 0.12 * Math.sin(PI * p),
      color: ['secondary', 'primary', 'accent'],
    });
  }

  // ---- 3. The travelling spark (`spark`): a hot bead riding the rope, in front of it in space.
  const beadSize = (t: number): number => {
    const on = ease.outCubic(clamp01((t - t0 + 0.02) / 0.07));
    const off = 1 - ease.outCubic(clamp01((t - t1) / 0.14));
    return flare * k * 0.62 * on * off;
  };
  const beadPos = (u: number): Vec3 => beadPoint(sAt(u * D));
  if (soft) {
    fx.shape(glow, {
      name: 'spark', dur: D, pos: beadPos, size: u => 2.5 * beadSize(u * D),
      color: 'accent', color2: 'primary', alpha: 0.75, glow: 1,
    });
  }
  fx.shape(burst, {
    name: 'spark', dur: D, pos: beadPos, size: u => 1.5 * beadSize(u * D),
    color: 'accent', color2: 'core', glow: 0.95,
    rot: u => 0.1 + (calm ? 0.15 : 0.6) * progress(u * D),
    p: { spikes: 4, sharp: 2.7, inner: 0.24, jitter: 0 },
  });
  fx.shape(disc, {
    name: 'spark', dur: D, pos: beadPos, size: u => 1.02 * beadSize(u * D),
    color: 'primary', color2: 'core', glow: 0.85, p: { hole: -0.15, radius: 0.55, bloom: 0.35 },
  });

  // ---- 4. Handoff beats (`handoff`): a flare at each span junction and one arrival ring at the far anchor.
  for (let j = 1; j <= H; j += 1) {
    const s = j / (H + 1);
    const at = Math.max(0, tAt(s) - 0.05);
    const dur = Math.min(0.34, D - at - 0.02);
    fx.shape(burst, {
      name: 'handoff', at, dur, pos: beadPoint(s),
      size: ramp((calm ? 0.16 : 0.24) * flare * k, (calm ? 0.8 : 1.12) * flare * k, ease.outCubic),
      rot: u => 0.35 + j * 0.5 + (calm ? 0 : 1.1 * u),
      alpha: keys([0, 0], [0.18, 1], [0.52, 0.82], [1, 0]),
      color: 'accent', color2: 'core', glow: 0.95,
      p: { spikes: 4, sharp: 2.4, inner: 0.22, jitter: calm ? 0 : 0.16 },
    });
    fx.sound('tick', { at: tAt(s), volume: calm ? 0.28 : 0.42, pitch: 1.05 + 0.12 * j });
  }
  const arriveAt = Math.max(0, t1 - 0.015);
  fx.shape(ring, {
    name: 'handoff', at: arriveAt, dur: Math.min(0.44, D - arriveAt - 0.01), pos: beadPoint(1),
    size: ramp(0.36 * flare * k, 1.8 * flare * k, ease.outCubic),
    alpha: fall(0.14, ease.out), color: 'accent', color2: 'primary', glow: 0.9,
    p: { radius: ramp(0.32, 0.86, ease.outCubic), width: ramp(0.22, 0.035), bloom: 0.5 },
  });

  // ---- 5. Light motes (`motes`): flecks shaken off the rope where the spark passes, drifting up in space.
  const moteTotal = Math.max(1, Math.round(motes * fx.intensity));
  fx.sim<MoteState>({
    name: 'motes',
    init: () => ({ seeded: false, list: [] }),
    step(s, _dt, _t, rng, io) {
      if (s.seeded) return;
      s.seeded = true;
      const n = Math.max(1, Math.round(moteTotal * io.density));
      for (let i = 0; i < n; i += 1) {
        const raw = t0 + (t1 - t0) * ((i + rng.next()) / n);
        const born = Math.min(raw, t1 - 0.02);
        const life = Math.min(rng.range(0.42, 0.86), D - 0.04 - born);
        if (life >= 0.1) {
          const at = sAt(born);
          const pt = P(at);
          const dir = rng.angle();
          const out = rng.range(0.12, 0.5);
          const up = rng.range(0.18, 0.62);
          s.list.push({
            born, life,
            x: pt[0] + Math.cos(dir) * g * 0.36,
            y: pt[1] + Math.sin(dir) * g * 0.36,
            z: pt[2] + g * 0.42,
            vx: Math.cos(dir) * out,
            vy: Math.sin(dir) * out * 0.6 + up,
            vz: rng.range(-0.16, 0.46),
            rise: rng.range(0.25, 0.85),
            drag: rng.range(1.1, 2.2),
            size: rng.range(0.07, 0.15) * k * (calm ? 0.86 : 1),
            tint: rng.int(4),
            turn: rng.angle(),
            aspect: rng.range(1.3, 2.4),
            sprite: i % 2 === 0 ? 'spark' : 'mote',
            rand: rng.next(),
          });
        }
      }
    },
    draw(s, pen, t, io) {
      for (const m of s.list) {
        const age = t - m.born;
        if (age > 0 && age < m.life) {
          const tr = (1 - Math.exp(-m.drag * age)) / m.drag;
          const wind = io.wind * 0.25;
          const lift = -m.rise * io.gravity * 0.9;
          const x = m.x + m.vx * tr + (wind / m.drag) * (age - tr);
          const y = m.y + m.vy * tr + (lift / m.drag) * (age - tr);
          const z = m.z + m.vz * tr;
          const u = age / m.life;
          const env = clamp01(Math.min(1, age / 0.06) * Math.min(1, (1 - u) / 0.55));
          const sz = m.size * (soft ? 0.55 + 0.45 * env : env) * (1 - 0.25 * u);
          if (sz > 0.02) {
            const vx = (m.vx + wind / m.drag) * Math.exp(-m.drag * age) - wind / m.drag;
            const vy = (m.vy + lift / m.drag) * Math.exp(-m.drag * age) - lift / m.drag;
            const heading = Math.atan2(vy, vx);
            pen.mark({
              x, y, z, size: sz, sprite: m.sprite,
              aspect: m.sprite === 'spark' ? m.aspect : 1,
              rot: m.sprite === 'spark' ? heading : m.turn + (calm ? 0 : 1.5 * age),
              color: TINTS[m.tint] ?? 'accent',
              alpha: soft ? env : 1, glow: 0.85, rand: m.rand,
            });
          }
        }
      }
    },
  });

  // ---- sound: the wake lights, then a chime as it is handed to the far anchor
  fx.sound('sparkle', { at: t0, volume: calm ? 0.26 : 0.36, pitch: 1.25 });
  fx.sound('sweep', { at: t0, volume: calm ? 0.2 : 0.3, pitch: 1.1 });
  fx.sound('chime', { at: t1, volume: calm ? 0.34 : 0.48, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.rope-handoff-glow',
  title: 'Rope handoff glow',
  category: 'light',
  use: 'Place over a slack rope hanging between two fixed anchors when a spark runs along it and passes its glow from span to span.',
  find: {
    en: ['rope glows while changing hands', 'glow passes along a hanging rope', 'spark runs down a hanging rope', 'rope lights up in turn', 'relay glow on slack rope'],
    zh: ['绳索传递时发光', '绳子上的光交接', '火花沿垂绳滑过', '绳索接力发光'],
  },
  events: ['charge.release', 'spell.cast'],
  timing: 'once',
  duration: D,
  extent: 2.9,
  extentMax: 3.65,
  center: [0, 1.35],
  kind: 'pathpulse',
  objects: ['rope'],
  elemental: true,
  params: {
    span: { default: 3.6, min: 2.6, max: 4.6, about: 'Distance between the two anchor points.' },
    sag: { default: 1.95, min: 1.1, max: 2.7, about: 'How far the middle of the rope hangs below its ends.' },
    gauge: { default: 0.34, min: 0.2, max: 0.52, about: 'Thickness of the braided rope.' },
    twists: { default: 13, min: 7, max: 21, about: 'Number of twists in the two rope plies.' },
    travel: { default: 0.6, min: 0.38, max: 0.76, about: 'Share of the play the spark takes to reach the far anchor.' },
    handoffs: { default: 2, min: 1, max: 3, about: 'Number of relay handoffs along the rope.' },
    linger: { default: 0.38, min: 0.2, max: 0.6, about: 'Share of the play a spent span keeps its warm afterglow before settling.' },
    flare: { default: 0.6, min: 0.4, max: 0.85, about: 'Size of the spark bead and each handoff burst.' },
    motes: { default: 18, min: 4, max: 36, about: 'Number of light motes shaken off the rope.' },
  },
  variants: {
    taut: {
      about: 'A taut, thin cord whose quick pale glow ticks hop between three spans.',
      colors: ['#6fe6ff', '#244a9c', '#d8f7ff', '#ffffff'], speed: 1.15,
      params: { span: 4.1, sag: 1.15, gauge: 0.22, twists: 19, travel: 0.5, flare: 0.55 },
    },
    hawser: {
      about: 'A thick, deep mooring rope that carries a slow amber glow.',
      colors: ['#ffb04a', '#7d3a1d', '#ffe3a0', '#fff8e6'], speed: 0.8,
      params: { span: 3.4, sag: 2.45, gauge: 0.48, twists: 9, travel: 0.7, flare: 0.72, linger: 0.5 },
    },
    relay: {
      about: 'A fast run with three quick handoffs and a long golden afterglow.',
      params: { handoffs: 3, travel: 0.46, linger: 0.56, flare: 0.66, motes: 28, twists: 16 },
    },
    ember: {
      about: 'A short warm rope that sheds a slow drift of red-gold embers.',
      colors: ['#ff7a4d', '#7a2333', '#ffd27a', '#fff0d0'], speed: 0.85,
      params: { span: 2.9, sag: 1.6, motes: 32, flare: 0.5, linger: 0.45, twists: 9 },
    },
  },
  build: fx => glowRun(fx, false),
  reduced: fx => glowRun(fx, true),
});

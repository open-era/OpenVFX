import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'size' | 'weight' | 'veins' | 'veinLength' | 'veinSpread' | 'curl' | 'unroll' | 'pulse' | 'motes';

const DURATION = 1.9;

interface Check {
  A: Vec2;
  C: Vec2;
  total: number;
  point: (t: number) => Vec2;
  angle: (t: number) => number;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

// Inverse of smooth(): the play fraction at which the stroke head reaches arc fraction f.
function invSmooth(f: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(f)) / 3);
}

// The target checkmark: a downstroke and a rising stroke joined by a rounded elbow.
// Points and tangents are tabulated by arc length so every vein root and the pulse can ride it.
function makeCheck(k: number): Check {
  const A: Vec2 = [-0.72 * k, 0.05 * k];
  const B: Vec2 = [-0.24 * k, -0.5 * k];
  const C: Vec2 = [0.78 * k, 0.66 * k];
  const dx1 = B[0] - A[0], dy1 = B[1] - A[1];
  const dx2 = C[0] - B[0], dy2 = C[1] - B[1];
  const len1 = Math.hypot(dx1, dy1);
  const len2 = Math.hypot(dx2, dy2);
  const th1 = Math.atan2(dy1, dx1);
  const th2 = Math.atan2(dy2, dx2);
  let dth = th2 - th1;
  while (dth > Math.PI) dth -= 2 * Math.PI;
  while (dth < -Math.PI) dth += 2 * Math.PI;
  const total = len1 + len2;
  const corner = 0.34 * k;
  const angle = (t: number): number => {
    const s = clamp01((t - (len1 - corner * 0.5)) / corner);
    return th1 + dth * smooth(s);
  };
  const N = 96;
  const dt = total / N;
  const xs: number[] = [A[0]];
  const ys: number[] = [A[1]];
  for (let i = 0; i < N; i++) {
    const a = angle((i + 0.5) * dt);
    xs.push((xs[i] ?? 0) + Math.cos(a) * dt);
    ys.push((ys[i] ?? 0) + Math.sin(a) * dt);
  }
  const point = (t: number): Vec2 => {
    const u = clamp01(t / total) * N;
    const i = Math.min(N - 1, Math.floor(u));
    const f = u - i;
    return [(xs[i] ?? 0) + ((xs[i + 1] ?? 0) - (xs[i] ?? 0)) * f, (ys[i] ?? 0) + ((ys[i + 1] ?? 0) - (ys[i] ?? 0)) * f];
  };
  return { A, C, total, point, angle };
}

// The stroke stays on its target curve behind the head; the last length `zone` before the moving
// head bends by an extra angle, so a small curl leads the check and unrolls as the stroke finishes.
function strokePoint(chk: Check, t: number, tHead: number, curlAngle: number, zone: number): Vec2 {
  const start = Math.max(0, tHead - zone);
  if (curlAngle <= 1e-4 || t <= start) return chk.point(t);
  const steps = 6;
  const dt = (t - start) / steps;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < steps; i++) {
    const tm = start + (i + 0.5) * dt;
    const q = clamp01((tm - start) / zone);
    const a0 = chk.angle(tm);
    const a = a0 + curlAngle * q * q;
    dx += (Math.cos(a) - Math.cos(a0)) * dt;
    dy += (Math.sin(a) - Math.sin(a0)) * dt;
  }
  const p = chk.point(t);
  return [p[0] + dx, p[1] + dy];
}

interface Vein {
  root: Vec2;
  angle: number;
  side: number;
  len: number;
  spread: number;
  curl: number;
  rootAt: number;
  grow: number;
  pulseAt: number;
}

function makeVeins(chk: Check, k: number, p: Record<Param, number>, fx: Fx<Param>, calm: boolean): Vein[] {
  const count = Math.max(1, Math.round(p.veins));
  const grow = calm ? 0.13 : 0.19;
  const list: Vein[] = [];
  for (let i = 0; i < count; i++) {
    for (const side of [-1, 1]) {
      const jitter = fx.rand.range(-0.03, 0.03);
      const stagger = side > 0 ? 0.24 : -0.04;
      const f = clamp01(0.07 + 0.86 * (i + 0.5 + stagger) / count + jitter);
      const t0 = f * chk.total;
      const shape = 0.6 + 0.4 * Math.sin(Math.PI * (0.16 + 0.72 * f));
      const reach = side > 0 ? 0.6 : 1.06;
      const len = p.veinLength * k * shape * reach * fx.rand.range(0.84, 1.12);
      const rootAt = calm ? 0.03 + 0.13 * f : p.unroll * invSmooth(Math.min(0.98, f + 0.04)) + 0.025;
      list.push({
        root: chk.point(t0),
        angle: chk.angle(t0),
        side,
        len,
        spread: p.veinSpread * fx.rand.range(0.84, 1.14),
        curl: p.curl * 1.15,
        rootAt,
        grow,
        pulseAt: calm ? 0 : rootAt + grow * 0.85,
      });
    }
  }
  return list;
}

function veinPoint(v: Vein, q: number, gv: number): Vec2 {
  const steps = 5;
  const dq = q / steps;
  let x = v.root[0];
  let y = v.root[1];
  for (let i = 0; i < steps; i++) {
    const qm = (i + 0.5) * dq;
    const a = v.angle + v.side * (v.spread * (1 - 0.68 * qm) + v.curl * (1 - gv) * qm * qm);
    x += Math.cos(a) * v.len * dq;
    y += Math.sin(a) * v.len * dq;
  }
  return [x, y];
}

function branch(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = p.size * Math.sqrt(fx.intensity);
  const chk = makeCheck(k);
  const weight = p.weight * k;
  const rem = (u: number) => 1 - ease.smooth(clamp01((u - 0.7) / 0.22));
  const rampIn = (u: number) => ease.outCubic(clamp01(u / 0.045));
  const head = (u: number) => (calm ? ease.outCubic(clamp01(u / 0.16)) : ease.smooth(clamp01(u / p.unroll)));
  const curlNow = (u: number) => {
    if (calm) return 0;
    return p.curl * 1.7 * (1 - ease.smooth(clamp01((head(u) - 0.45) / 0.55)));
  };
  const zone = 0.34 * k;
  const strokePath = (s: number, u: number): Vec2 => {
    const h = head(u);
    return strokePoint(chk, s * chk.total, h * chk.total, curlNow(u), zone);
  };
  const capTaper = (q: number) => Math.pow(Math.sin(Math.PI * q), 0.35);

  // The check stroke: a broad body with a hot filament inside it, both curling at the growing tip.
  fx.ribbon({
    name: 'check', dur: DURATION, path: strokePath, segments: 32, head,
    width: u => weight * rampIn(u), alpha: rem, taper: capTaper,
    color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.35,
  });
  fx.ribbon({
    name: 'check', dur: DURATION, path: strokePath, segments: 32, head,
    width: u => weight * 0.44 * rampIn(u), alpha: rem, taper: capTaper,
    color: ['accent', 'core', 'core', 'accent'], glow: 0.9,
  });

  // A bright crest that runs the finished check from tail to tip.
  const pulseStart = calm ? 0 : p.unroll * 1.04;
  const pulseSpan = calm ? 1 : 0.25;
  fx.ribbon({
    name: 'pulse', dur: DURATION, path: (s: number) => chk.point(s * chk.total), segments: 32,
    head: calm ? 0.72 : (u: number) => clamp01((u - pulseStart) / pulseSpan),
    tail: calm ? 0.44 : (u: number) => clamp01((u - pulseStart - pulseSpan * 0.42) / (pulseSpan * 0.62)),
    width: u => weight * (calm ? 0.62 : 1.08) * p.pulse * (calm ? rampIn(u) : 1)
      * (0.8 + 0.2 * Math.sin(Math.PI * clamp01(u / 0.8))),
    alpha: u => (calm ? rem(u) : 1),
    taper: q => Math.pow(Math.sin(Math.PI * q), 1.3),
    color: ['accent', 'core', 'accent'], glow: 0.95,
  });

  const veins = makeVeins(chk, k, p, fx, calm);
  const growAt = (v: Vein, u: number) => ease.outCubic(clamp01((u - v.rootAt) / v.grow));
  const veinTaper = (q: number) => (1 - 0.5 * q) * Math.pow(Math.sin(Math.PI * q), 0.4);

  for (const v of veins) {
    const gAt = (u: number) => growAt(v, u);
    fx.ribbon({
      name: 'veins', dur: DURATION, path: (s: number, u: number) => veinPoint(v, s, gAt(u)),
      segments: 6, head: gAt,
      width: () => weight * 0.34, alpha: rem, taper: veinTaper,
      color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.5,
    });
  }
  if (!calm) {
    for (const v of veins) {
      const gAt = (u: number) => growAt(v, u);
      const path = (s: number, u: number) => veinPoint(v, s, gAt(u));
      const span = 0.16;
      const t0 = v.pulseAt;
      fx.ribbon({
        name: 'pulse', dur: DURATION, path, segments: 6,
        head: u => clamp01((u - t0) / span),
        tail: u => clamp01((u - t0 - span * 0.45) / (span * 0.6)),
        width: () => weight * 0.74 * p.pulse,
        alpha: rem,
        taper: q => Math.pow(Math.sin(Math.PI * q), 1.2),
        color: ['accent', 'core', 'accent'], glow: 0.9,
      });
    }
  }

  // A crisp ring of light springs outward when the check closes, over the veins' work.
  const flat = fx.look.solid > 0;
  fx.shape(ring, {
    name: 'ring', at: calm ? DURATION * 0.14 : DURATION * p.unroll * 0.94, dur: calm ? 0.6 : 0.4,
    pos: [0.03 * k, 0.09 * k],
    size: k * 1.04, color: 'primary', color2: 'core', glow: 0.65,
    alpha: u => (flat ? 1 : Math.sin(Math.PI * clamp01(u * 0.92 + 0.04)) ** 1.2),
    p: {
      radius: u => 0.3 + 0.62 * ease.outCubic(u),
      width: u => (0.075 + 0.04 * p.pulse) * (1 - ease.smooth(clamp01((u - 0.25) / 0.75))),
      bloom: u => 1 - u,
    },
  });

  // Buoyant motes shaken loose from the finished veins.
  const endPt = chk.point(chk.total);
  fx.sprites({
    name: 'motes', sprite: 'mote', at: calm ? 0.05 : 0.28, emit: calm ? 0.35 : 0.72,
    count: Math.round(p.motes * fx.intensity),
    life: [0.32, 0.72], from: { shape: 'line', from: chk.A, to: endPt },
    dir: Math.PI / 2, spread: 2.2, speed: [0.12, 0.55], gravity: -0.6 * k, drag: 0.8,
    size: [0.044 * k, 0.094 * k], sizeOver: keys([0, 0], [0.16, 1], [1, 0]),
    alphaOver: fade(0.12, 0.5), color: ['core', 'accent', 'primary'], glow: 0.9,
    wobble: { amp: 0.05 * k, freq: 5 }, depth: 0.55 * k, rot: [0, Math.PI * 2],
  });

  const done = DURATION * (calm ? 0.16 : p.unroll);
  fx.signal('checked', done);
  fx.sound('shimmer', { volume: 0.35 });
  fx.sound('sparkle', { at: done, volume: 0.45, pitch: 1.2 });
}

export default defineEffect({
  id: 'ui.uncurling-checkmark-veins',
  title: 'Uncurling checkmark veins',
  category: 'ui',
  use: 'Play over a completed task or a confirmed choice when a glowing checkmark uncurls with branching vein light.',
  find: {
    en: ['uncurling glowing checkmark veins', 'glowing vine checkmark', 'vein check tick', 'unrolling check mark', 'botanical success tick'],
    zh: ['藤蔓发光对勾', '舒展发光对勾', '叶脉对勾', '卷曲成功标记'],
  },
  events: ['ui.confirm', 'ui.ready', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 1.4,
  extentMax: 2.05,
  center: [0.03, 0.14],
  kind: 'glyph',
  objects: [],
  params: {
    size: { default: 1, min: 0.72, max: 1.3, about: 'Scale of the whole checkmark and its veins.' },
    weight: { default: 0.17, min: 0.1, max: 0.25, about: 'Thickness of the checkmark stroke in units.' },
    veins: { default: 6, min: 2, max: 10, about: 'Pairs of veins branching from each side of the stroke.' },
    veinLength: { default: 0.46, min: 0.24, max: 0.72, about: 'Length of the longest veins in units.' },
    veinSpread: { default: 1.05, min: 0.6, max: 1.5, about: 'How far the veins fan out from the stroke, in radians.' },
    curl: { default: 1, min: 0, max: 1.8, about: 'Tightness of the curling tips as they unroll; 0 for clean straight strokes.' },
    unroll: { default: 0.32, min: 0.2, max: 0.5, about: 'Fraction of the play spent unrolling the checkmark.' },
    pulse: { default: 0.85, min: 0.25, max: 1.4, about: 'Brightness and width of the travelling vein pulses.' },
    motes: { default: 18, min: 0, max: 40, about: 'Number of glowing motes released by the veins, 0 for none.' },
  },
  variants: {
    mint: {
      about: 'A fresh mint-green check with steady veins for a clean success toast.',
      colors: ['#3ddc97', '#0b6b62', '#b5ffb0', '#f6fff2'],
      speed: 1.05, params: { weight: 0.16, veinLength: 0.42, pulse: 0.8 },
    },
    gilded: {
      about: 'A heavy gold check with a full fan of bright veins for a rare reward.',
      colors: ['#ffcf4a', '#9a4d12', '#fff1a8', '#fff8dc'],
      speed: 0.9, params: { weight: 0.21, veins: 9, veinLength: 0.56, motes: 36, pulse: 1.1 },
    },
    sprout: {
      about: 'A small quick check with short tender veins for compact layout badges.',
      colors: ['#7ee787', '#1a7a4d', '#d9ffb8', '#fbfff0'],
      scale: 0.76, speed: 1.3, params: { veins: 4, veinLength: 0.3, motes: 8, unroll: 0.24, weight: 0.15 },
    },
    flourish: {
      about: 'A slow grand uncurl with long curling veins and a wide fan for a staged reveal.',
      colors: ['#8ed1ff', '#3a4fd0', '#ffe58a', '#ffffff'],
      speed: 0.82, params: { veinSpread: 1.45, veinLength: 0.68, curl: 1.5, unroll: 0.46, veins: 8, motes: 32, weight: 0.19 },
    },
  },
  build(fx) { branch(fx, false); },
  reduced(fx) { branch(fx, true); },
});

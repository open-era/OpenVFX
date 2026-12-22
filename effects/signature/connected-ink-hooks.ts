import { clamp01, defineEffect, ease, fade, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { brushNib, inkPool } from '../../shapes/connected-ink-hooks.ts';

type Knob = 'hooks' | 'reach' | 'lift' | 'width' | 'curl' | 'depth' | 'draw' | 'droplets';

/** Lowest point of the hooks above the floor, and the hold and melt that follow the brush lifting. */
const BASE_Y = 0.22;
const HOLD = 0.26;
const MELT = 0.36;
const HOOK_PTS = 11;
const SEG_PER_HOOK = 26;

/** The twelve local control points of one hook: press at the top, sweep down, round the bottom and flick over the crest. */
function hookShape(curl: number): [number, number][] {
  return [
    [0.00, 0.90],
    [0.03, 0.74],
    [0.11, 0.46],
    [0.22, 0.16],
    [0.38, 0.03],
    [0.55, 0.08],
    [0.65 + 0.02 * curl, 0.26 + 0.10 * curl],
    [0.71 + 0.03 * curl, 0.50 + 0.14 * curl],
    [0.75 + 0.05 * curl, 0.66 + 0.20 * curl],
    [0.82 + 0.06 * curl, 0.84 + 0.12 * curl],
    [0.92 + 0.06 * curl, 0.86 - 0.10 * curl],
    [1.00, 0.90],
  ];
}

/** Shared builder; `calm` is the reduced-motion version: even, unhurried head with no writing rhythm. */
function makeHooks(fx: Fx<Knob>, calm: boolean): void {
  const { hooks, reach, lift, width, curl, depth, draw, droplets } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const N = Math.max(2, Math.round(hooks));
  const A = reach / N;
  const w0 = width * k;

  // Calligraphy pressure along one hook, t from 0 (press) to 1 (thin flick into the next press).
  const weight = keys(
    [0, 0.55], [0.04, 1.0], [0.12, 0.62], [0.24, 0.34], [0.36, 0.98], [0.46, 0.86],
    [0.58, 0.30], [0.72, 0.40], [0.82, 0.72], [0.90, 0.90], [0.96, 0.45], [1, 0.12],
  );

  // The chain bows toward the viewer across its length; nearer hooks read a little larger, as perspective does.
  const zBow = (s: number): number => -0.55 + 1.45 * Math.sin(Math.PI * Math.pow(clamp01(s), 0.85)) - 0.35 * s;
  const persp = (s: number): number => 1 + 0.22 * depth * zBow(s);

  // Seeded variation per hook: lean, height and depth bow, all fading to zero at the joins so the stroke stays connected.
  const jit: number[] = [];
  for (let i = 0; i < N; i += 1) jit.push(fx.rand.range(-1, 1));

  // World control points of the single connected stroke.
  const cps: Vec3[] = [];
  const CPN = N * HOOK_PTS;
  for (let c = 0; c <= CPN; c += 1) {
    const i = Math.min(N - 1, Math.floor(c / HOOK_PTS));
    const m = c - i * HOOK_PTS;
    const j = jit[i] ?? 0;
    const local = hookShape(Math.max(0.05, curl * (1 + 0.16 * j)));
    const pt = local[m] ?? [1, 0.9] as [number, number];
    const lx0 = pt[0];
    const ly0 = pt[1];
    const t = m / HOOK_PTS;
    const s = c / CPN;
    const lx = lx0 + 0.045 * j * Math.sin(Math.PI * 2 * lx0);
    const ly = 0.90 + (ly0 - 0.90) * (1 + 0.09 * j);
    const bow = persp(s);
    const x = -reach / 2 + (i + lx) * A;
    const y = BASE_Y + ly * lift * bow;
    const z = depth * zBow(s) + depth * 0.18 * j * 4 * t * (1 - t) * (0.35 + 0.65 * ly);
    cps.push([x, y, z]);
  }

  // Uniform Catmull-Rom through the control points: one continuous, smooth brush path.
  const chain = (s: number): Vec3 => {
    const c = clamp01(s) * CPN;
    const i = Math.min(CPN - 1, Math.floor(c));
    const f = c - i;
    const p0 = cps[Math.max(0, i - 1)] ?? cps[0]!;
    const p1 = cps[i] ?? cps[0]!;
    const p2 = cps[Math.min(CPN, i + 1)] ?? cps[CPN]!;
    const p3 = cps[Math.min(CPN, i + 2)] ?? cps[CPN]!;
    const f2 = f * f;
    const f3 = f2 * f;
    const cr = (a: number, b: number, d: number, e: number): number =>
      0.5 * (2 * b + (-a + d) * f + (2 * a - 5 * b + 4 * d - e) * f2 + (-a + 3 * b - 3 * d + e) * f3);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
  };

  // Width multiplier along the whole chain: brush pressure per hook, sharp entry, flicked point, and perspective.
  const taperAt = (s: number): number => {
    const g = clamp01(s) * N;
    const i = Math.min(N - 1, Math.floor(g));
    const j = jit[i] ?? 0;
    const pressure = weight(g - i) * (1 + 0.06 * j);
    const entry = Math.min(1, 0.7 + s * 30);
    const tip = Math.min(1, (1 - s) * 44);
    return pressure * entry * tip * persp(s);
  };

  const pressureAt = (s: number): number => {
    const g = clamp01(s) * N;
    const i = Math.min(N - 1, Math.floor(g));
    return clamp01(weight(g - i));
  };

  // Timeline: the brush writes the chain, lifts, then the ink runs away from the start to the end.
  const drawTime = Math.max(0.2, Math.min(draw, D - HOLD - MELT - 0.04));
  const t1 = drawTime + HOLD;
  const tEnd = t1 + MELT;
  const headAt = (t: number): number => {
    if (t <= 0) return 0;
    if (t >= drawTime) return 1;
    const x = t / drawTime;
    if (calm) return ease.smooth(x);
    return clamp01(x + 0.01 * Math.sin(Math.PI * 2 * x * N) * Math.sin(Math.PI * x));
  };
  const tailAt = (t: number): number => {
    if (t <= t1) return 0;
    if (t >= tEnd) return 1;
    return ease.smooth((t - t1) / MELT);
  };
  const tangentAt = (s: number): number => {
    const a = chain(Math.max(0, s - 0.004));
    const b = chain(Math.min(1, s + 0.004));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  const segs = Math.min(260, Math.max(48, N * SEG_PER_HOOK));

  // The connected ink chain: a broad body and a thinner wet sheen riding on top of it.
  fx.ribbon({
    name: 'ink', dur: D, segments: segs, path: (s) => chain(s),
    head: (u) => headAt(u * D), tail: (u) => tailAt(u * D),
    width: w0, taper: taperAt,
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary', 'primary', 'accent'],
    glow: 0.5,
  });
  fx.ribbon({
    name: 'ink', dur: D, segments: segs,
    path: (s) => { const p = chain(s); return [p[0], p[1], p[2] + 0.035 * w0]; },
    head: (u) => headAt(u * D), tail: (u) => tailAt(u * D),
    width: w0 * 0.42, taper: (s) => Math.pow(Math.max(0, taperAt(s)), 0.9),
    color: ['accent', 'core', 'accent', 'core', 'accent'],
    glow: 0.85,
  });

  // The brush nib riding the moving head of the stroke, swelling with the pressure of each hook.
  const brushBase = w0 * 0.95 + 0.02;
  const brushAt = (t: number): number => {
    if (t <= 0 || t >= drawTime + 0.1) return 0;
    const grow = ease.outCubic(clamp01(t / 0.035));
    const liftOff = 1 - ease.in(clamp01((t - drawTime) / 0.1));
    const pulse = 0.78 + 0.42 * pressureAt(headAt(t));
    return brushBase * grow * liftOff * pulse;
  };
  fx.shape(brushNib, {
    name: 'brush', dur: D,
    pos: (u) => { const p = chain(headAt(u * D)); return [p[0], p[1], p[2] + 0.03 * w0]; },
    rot: (u) => tangentAt(headAt(u * D)),
    size: (u) => brushAt(u * D),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.72,
    p: { belly: 0.62, glint: 0.85 },
  });

  // Ink droplets flung off the brush at a few points along the chain as it grows, falling through the scene.
  const nDrops = Math.round(droplets * k);
  const nBursts = Math.min(4, N);
  const perBurst = nDrops > 0 ? Math.max(1, Math.round(nDrops / nBursts)) : 0;
  for (let b = 0; b < nBursts; b += 1) {
    const sB = (b + 0.5) / nBursts;
    const pB = chain(sB);
    fx.sprites({
      name: 'drops', sprite: 'mote', count: perBurst, at: drawTime * sB, emit: 0.06,
      from: { shape: 'disc', r: 0.07, at: [pB[0], pB[1]] },
      flight: { from3d: { shape: 'sphere', at: [pB[0], pB[1], pB[2]], r: 0.07 }, tilt: 0.55, dragZ: 0.6 },
      dir: Math.PI / 2 + (b % 2 === 0 ? -0.4 : 0.4), spread: 1.5,
      speed: [0.35, 1.15], gravity: 2.4, drag: 0.6, life: [0.3, 0.5],
      size: [0.036, 0.085], aspect: [1.2, 2.1], rot: 'velocity',
      alphaOver: fade(0.05, 0.45), color: ['core', 'primary', 'secondary'], glow: 0.55,
    });
  }

  // Wet ink pools left on the floor below the chain, appearing as the brush passes and melting away at the end.
  const poolS = [0.28, 0.52, 0.76];
  const poolSize = [0.46, 0.34, 0.30];
  for (let p = 0; p < poolS.length; p += 1) {
    const sP = poolS[p] ?? 0.5;
    const x = -reach / 2 + sP * reach + 0.2 * A * (fx.rand.next() - 0.5);
    const away = 0.03 + 0.11 * depth * (p === 1 ? 1 : -1) * (0.35 + 0.65 * fx.rand.next());
    const base = (poolSize[p] ?? 0.36) * k;
    const appear = drawTime * sP;
    const sz = (u: number): number => {
      const t = u * D;
      if (t <= appear || t >= tEnd) return 0;
      const grow = ease.outCubic(clamp01((t - appear) / 0.24));
      const melt = 1 - ease.smooth(clamp01((t - t1) / MELT));
      return base * grow * melt;
    };
    fx.shape(inkPool, {
      name: 'stain', space: 'ground', dur: D,
      pos: [x, away, 0.014],
      size: [sz, (u) => sz(u) * 0.62],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.3,
      p: { radius: 0.72, rough: 0.9, glint: 0.55 },
    });
  }

  fx.sound('whoosh', { at: 0, volume: 0.34 });
  fx.sound('sweep', { at: drawTime * 0.35, volume: 0.36 });
  fx.sound('drip', { at: t1, volume: 0.3 });
}

export default defineEffect({
  id: 'signature.connected-ink-hooks',
  title: 'Connected calligraphy hooks',
  category: 'signature',
  use: 'Place where a flourish begins: a brush draws a growing chain of connected ink hooks through the air, with droplets and ink pools on the floor.',
  find: {
    en: ['connected calligraphy hooks growing', 'connected calligraphy hooks', 'calligraphy hooks', 'brush hook chain', 'growing ink hooks', 'cursive brush flourish', 'ink hook stroke chain'],
    zh: ['连笔书法钩', '书法钩连', '墨迹钩链生长', '连笔钩', '毛笔钩线生长', '书法连笔'],
  },
  events: ['attack.slash', 'spell.cast'],
  timing: 'once',
  duration: 2,
  center: [0, 0.8],
  extent: 2,
  extentMax: 2.75,
  kind: 'trace',
  objects: [],
  params: {
    hooks: { default: 5, min: 3, max: 8, about: 'Connected hooks drawn in the chain. Rounded to a whole number.' },
    reach: { default: 3.4, min: 2.2, max: 4.6, about: 'Total length of the chain across the scene, in units.' },
    lift: { default: 1.15, min: 0.6, max: 1.6, about: 'Height of each hook above its baseline.' },
    width: { default: 0.21, min: 0.13, max: 0.32, about: 'Thickness of the brush stroke in units before its pressure swells.' },
    curl: { default: 0.55, min: 0.15, max: 1, about: 'How tightly each hook rises and flicks over at its crest.' },
    depth: { default: 0.95, min: 0, max: 1.6, about: 'How far the chain bows toward and away from the viewer; 0 keeps it in one upright plane.' },
    draw: { default: 0.9, min: 0.5, max: 1.25, about: 'Seconds the brush takes to write the whole chain.' },
    droplets: { default: 24, min: 0, max: 48, about: 'Ink droplets flicked off along the stroke; 0 for none.' },
  },
  variants: {
    scroll: {
      about: 'A long, unhurried scroll of many fine golden hooks with sparse droplets.',
      colors: ['#ffb02e', '#9a5a12', '#ffe6a8'], speed: 0.85,
      params: { hooks: 7, reach: 4.4, lift: 1.3, width: 0.14, curl: 0.8, depth: 1.2, draw: 1.15, droplets: 12 },
    },
    bold: {
      about: 'A fat, quick violet brush that presses only a few huge hooks and throws a heavy spray.',
      colors: ['#8a6cff', '#3a1f8a', '#ffeaa8'], speed: 1.1,
      params: { hooks: 3, reach: 2.9, lift: 1.4, width: 0.3, curl: 0.9, depth: 0.75, draw: 0.55, droplets: 44 },
    },
    brisk: {
      about: 'A quick cyan flick of shallow, tightly curled hooks with almost no spray.',
      colors: ['#3cf0ff', '#1a6fbf', '#e8ffff'], speed: 1.2,
      params: { hooks: 6, reach: 3.5, lift: 0.72, width: 0.15, curl: 0.2, depth: 0.4, draw: 0.5, droplets: 8 },
    },
    floating: {
      about: 'A high vermilion chain that bows far out across the scene over wide floor pools and a full spray.',
      colors: ['#ff5a36', '#a81f2a', '#ffe0a8'], speed: 0.9,
      params: { hooks: 4, reach: 3.8, lift: 1.55, width: 0.22, curl: 0.65, depth: 1.5, draw: 1, droplets: 34 },
    },
  },
  build(fx) { makeHooks(fx, false); },
  reduced(fx) { makeHooks(fx, true); },
});

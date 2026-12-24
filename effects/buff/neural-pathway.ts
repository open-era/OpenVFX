import { defineEffect, clamp01, ease, fade, fall, lerp, TAU } from '../../core/index.ts';
import type { Curve, Fx, Role, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Params = 'repetitions' | 'sweep' | 'reach' | 'fan' | 'thickness' | 'pulseLength' | 'sparks' | 'curl';

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so stepped themes stay smooth. */
const DUR = 3;
/** Timeline shares of the play: the quiet root, the repeated passes that brighten the path, then the fade out. */
const INTRO = 0.05;
const BODY = 0.8;
const FADE = 0.15;
/** Share of each repetition slot the pulse spends on the trunk before the branches take over. */
const TRUNK = 0.44;

type Fiber = {
  path: (s: number) => Vec3;
  taper: (s: number) => number;
  color: readonly Role[];
  weight: number;
  seg: number;
  sSeg: number;
  /** Slot fractions (multiplied by the sweep share) where the pulse leaves and arrives. */
  launch: number;
  arrive: number;
};

const vAdd = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vScale = (a: Vec3, t: number): Vec3 => [a[0] * t, a[1] * t, a[2] * t];
const vMix = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function bezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, s: number): Vec3 {
  const m = 1 - s;
  const a = m * m * m;
  const b = 3 * m * m * s;
  const c = 3 * m * s * s;
  const d = s * s * s;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
  ];
}

/** A cubic fibre with a gentle wave in height and depth that fades to nothing at both ends. */
function wavePath(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, wy: Vec3, wz: Vec3): (s: number) => Vec3 {
  return (s) => {
    const p = bezier(p0, p1, p2, p3, s);
    const env = Math.sin(Math.PI * s);
    return [
      p[0],
      p[1] + env * wy[0] * Math.sin(s * wy[1] * Math.PI + wy[2]),
      p[2] + env * wz[0] * Math.sin(s * wz[1] * Math.PI + wz[2]),
    ];
  };
}

/** A round bead on a taper: peaks at the middle of [start, end] and vanishes at both ends. */
function bead(s: number, start: number, end: number, peak: number): number {
  if (s <= start || s >= end) return 0;
  const t = (s - start) / (end - start);
  return peak * Math.pow(Math.sin(Math.PI * t), 0.78);
}

/** Shared builder for the full play and the reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { repetitions, sweep, reach, fan, thickness, pulseLength, sparks, curl } = fx.p;
  const k = reach / 2;
  const flat = fx.look.solid > 0;
  const light = fx.look.backdrop === 'light';
  const lineWeight = flat ? fx.look.chunk * 1.12 : 1;
  // Soft themes over a light backdrop need a little more body at the dim start of the path.
  const dimA = light ? 0.66 : 0.44;
  const dimW = light ? 0.64 : 0.5;
  const N = Math.max(2, Math.round(repetitions));
  const slot = BODY / N;
  const L = pulseLength;
  const jit = (amount: number): number => (fx.rand.next() - 0.5) * 2 * amount;
  const jitVec = (x: number, y: number, z: number): Vec3 => [jit(x), jit(y), jit(z)];

  // ---- The arbor in space: a soma on the left, a trunk sweeping right and forward, three branches
  // fanning up, straight and down across depth, and one twig forking up and back off the upper branch.
  const soma = vScale([-1.45, -0.16, 0.04], k);
  const fork = vScale([0.02, 0.1, 0.14], k);
  const tp1 = vAdd(vScale([-1.0, 0.46, 0.42], k), vScale(jitVec(0.07, 0.13, 0.13), k));
  const tp2 = vAdd(vScale([-0.42, -0.32, -0.3], k), vScale(jitVec(0.07, 0.11, 0.11), k));
  const trunkPath = wavePath(soma, tp1, tp2, fork,
    [0.055 * curl * k, 2.2, fx.rand.next() * TAU],
    [0.075 * curl * k, 1.8, fx.rand.next() * TAU]);

  const branch = (dir: Vec3, b1: Vec3, b2: Vec3): ((s: number) => Vec3) => {
    const d = vAdd(dir, jitVec(0.07, 0.07, 0.07));
    const end = vAdd(fork, vScale(d, fan * k));
    const c1 = vAdd(vAdd(fork, vScale(d, fan * 0.3 * k)), vScale(vAdd(b1, jitVec(0.05, 0.05, 0.05)), k));
    const c2 = vAdd(vAdd(fork, vScale(d, fan * 0.68 * k)), vScale(vAdd(b2, jitVec(0.05, 0.05, 0.05)), k));
    return wavePath(fork, c1, c2, end,
      [0.05 * curl * k, 2.3, fx.rand.next() * TAU],
      [0.07 * curl * k, 2.0, fx.rand.next() * TAU]);
  };
  const pathA = branch([1.22, 0.86, 0.62], [-0.05, 0.22, 0.1], [0.05, 0.2, 0.16]);
  const pathC = branch([1.35, 0.06, 0.3], [0.0, 0.16, -0.16], [0.02, -0.16, 0.22]);
  const pathB = branch([1.18, -0.74, -0.6], [0.02, -0.18, -0.14], [0.04, 0.14, 0.18]);

  const twigFrom = pathA(0.52);
  const twigEnd = vAdd(twigFrom, vScale(vAdd([0.22, 0.58, -0.62], jitVec(0.06, 0.06, 0.06)), k));
  const twigC1 = vAdd(vMix(twigFrom, twigEnd, 0.35), vScale(vAdd([0.02, 0.12, -0.24], jitVec(0.04, 0.04, 0.04)), k));
  const twigC2 = vAdd(vMix(twigFrom, twigEnd, 0.7), vScale(vAdd([-0.08, 0.1, -0.16], jitVec(0.04, 0.04, 0.04)), k));
  const pathD = wavePath(twigFrom, twigC1, twigC2, twigEnd,
    [0.045 * curl * k, 2.1, fx.rand.next() * TAU],
    [0.06 * curl * k, 1.9, fx.rand.next() * TAU]);

  const trunkTaper = (s: number): number =>
    (0.95 - 0.32 * ease.smooth(clamp01(s / 0.9))) + bead(s, 0, 0.17, 1.3);
  const branchTaper = (s: number): number =>
    (0.88 - 0.28 * ease.smooth(clamp01(s / 0.85))) + bead(s, 0.82, 1, 1.65);
  const twigTaper = (s: number): number =>
    (0.74 - 0.18 * ease.smooth(clamp01(s / 0.8))) + bead(s, 0.8, 1, 1.55);

  const fibers: Fiber[] = [
    { path: trunkPath, taper: trunkTaper, color: ['secondary', 'secondary', 'primary'], weight: 1, seg: 22, sSeg: 12, launch: 0, arrive: TRUNK },
    { path: pathA, taper: branchTaper, color: ['primary', 'accent', 'accent', 'core'], weight: 0.92, seg: 16, sSeg: 10, launch: TRUNK, arrive: 1 },
    { path: pathC, taper: branchTaper, color: ['primary', 'accent', 'accent', 'core'], weight: 0.92, seg: 16, sSeg: 10, launch: TRUNK + 0.03, arrive: 1 },
    { path: pathB, taper: branchTaper, color: ['primary', 'accent', 'accent', 'core'], weight: 0.92, seg: 16, sSeg: 10, launch: TRUNK + 0.06, arrive: 1 },
    { path: pathD, taper: twigTaper, color: ['accent', 'accent', 'core'], weight: 0.7, seg: 10, sSeg: 8, launch: 0.68, arrive: 1 },
  ];
  const terminals: Vec3[] = [pathA(1), pathC(1), pathB(1), pathD(1)];

  // ---- Timing: each repetition completes at its arrival; every arrival adds exactly 1/N of the glow.
  const arrivals: number[] = [];
  for (let i = 0; i < N; i += 1) arrivals.push(INTRO + (i + sweep) * slot);
  const rise = 0.32 * slot;
  const lit = (u: number): number => {
    let v = 0;
    for (let i = 0; i < N; i += 1) v += ease.smooth(clamp01((u - arrivals[i]!) / rise));
    return v / N;
  };
  const fadeOut = (u: number): number => ease.smooth(clamp01((1 - u) / FADE));
  const passIndex = (u: number): number => Math.min(N - 1, Math.max(0, Math.floor((u - INTRO) / slot)));
  const grow = (u: number): number => 0.82 + 0.42 * (passIndex(u) / (N - 1));

  /** The travelling pulse band [tail, head] along a fibre during its slot; empty before launch and after arrival. */
  const band = (u: number, launch: number, arrive: number): [number, number] => {
    const t = (u - INTRO) / slot;
    const kk = Math.min(N - 1, Math.max(0, Math.floor(t)));
    const local = t - kk;
    const q = clamp01((local - launch * sweep) / (sweep * (arrive - launch)));
    const e = ease.inOut(q);
    return [clamp01(e * (1 + L) - L), clamp01(e * (1 + L))];
  };
  /** Reduced motion: a soft wash over the whole fibre as each repetition lands, instead of a travelling band. */
  const wash = (u: number): number => {
    let w = 0;
    for (let i = 0; i < N; i += 1) {
      const dt = (u - arrivals[i]!) / (0.9 * slot);
      if (dt >= 0 && dt < 1) w = Math.max(w, (1 - dt) * (1 - dt));
    }
    return w;
  };
  const flareEnv = (u: number): number => {
    let e = 0;
    for (let i = 0; i < N; i += 1) {
      const dt = (u - arrivals[i]!) / (0.6 * slot);
      if (dt >= 0 && dt < 1) e = Math.max(e, (1 - dt) * (1 - dt));
    }
    return e;
  };

  const fiberW = 0.105 * thickness * k * lineWeight;
  const signalW = 0.15 * thickness * k * lineWeight;
  const pulseTaper = (q: number): number => 0.28 + 0.72 * Math.pow(q, 1.35) + 1.25 * Math.pow(q, 7);
  const calmTaper = (q: number): number => 0.34 + 0.66 * Math.pow(Math.sin(Math.PI * q), 0.5);

  // ---- 1. The nerve fibres: faint at first, widening and catching light with each completed repetition.
  for (const f of fibers) {
    fx.ribbon({
      name: 'pathway', segments: f.seg,
      path: (s) => f.path(s),
      width: (u) => fiberW * f.weight * (dimW + (1.82 - dimW) * lit(u)) * fadeOut(u),
      taper: f.taper,
      color: f.color,
      alpha: (u) => (flat ? 1 : (dimA + (1 - dimA) * lit(u)) * fadeOut(u)),
      glow: 0.7,
    });
  }

  // ---- 2. The signal: a bright bead with a tail that runs trunk, branches and twig on every repetition.
  for (const f of fibers) {
    const head: Curve = calm ? 1 : (u) => band(u, f.launch, f.arrive)[1];
    const tail: Curve = calm ? 0 : (u) => band(u, f.launch, f.arrive)[0];
    fx.ribbon({
      name: 'signal', segments: f.sSeg,
      path: (s) => f.path(s),
      head, tail,
      width: calm
        ? (u) => signalW * f.weight * (0.3 + 0.45 * lit(u) + 0.75 * wash(u)) * fadeOut(u)
        : (u) => signalW * f.weight * grow(u) * fadeOut(u),
      taper: calm ? calmTaper : pulseTaper,
      color: ['accent', 'core', 'core', 'accent'],
      alpha: (u) => (flat ? 1 : ((light ? 0.78 : 0.55) + (light ? 0.22 : 0.45) * lit(u)) * fadeOut(u)),
      glow: 0.92,
    });
  }

  // ---- 3. Synaptic sparks drifting off the arbor in space, a little denser with each repetition's glow.
  const sparkCount = Math.round(sparks * fx.intensity);
  fx.field({
    name: 'sparks', sprite: 'mote', count: sparkCount, at: INTRO * DUR, emit: 1.8,
    life: [0.45, 0.9], size: [0.036, 0.085], sizeOver: fall(0.35), alphaOver: fade(0.15, 0.5),
    color: ['core', 'accent', 'primary'],
    from3d: { shape: 'box', w: 2.5 * k, h: 1.55 * k, d: 1.3 * k, at: [0.12 * k, 0.2 * k, 0.05 * k] },
    speed: [0.04, 0.2], gravity: -0.1, drag: 1.4,
    flow: { strength: 0.12 * curl, scale: 0.5, scroll: 0.9, z: 0.08 },
    glow: 0.95,
  });

  // ---- 4. Synapse flares: each terminal flares as the signal lands, brighter on every pass.
  for (const p of terminals) {
    const r0 = fx.rand.next() * TAU;
    fx.shape(burst, {
      name: 'synapses', pos: p,
      size: (u) => 0.18 * k * (0.46 + 0.78 * lit(u) + 1.15 * flareEnv(u)) * fadeOut(u),
      rot: (u) => r0 + (calm ? 0 : 0.7 * u),
      color: 'core', color2: 'accent',
      alpha: (u) => (flat ? 1 : ((light ? 0.7 : 0.5) + (light ? 0.3 : 0.5) * lit(u)) * fadeOut(u)),
      glow: 0.85,
      p: { radius: 0.9, spikes: 8, sharp: 1.6, inner: 0.25, jitter: 0.5 },
    });
  }

  fx.sound('charge', { volume: 0.36, pitch: 0.92 });
  for (let i = 0; i < N; i += 1) {
    const share = N > 1 ? i / (N - 1) : 1;
    fx.sound('tick', { at: arrivals[i]! * DUR, volume: 0.2 + 0.12 * share, pitch: 0.82 + 0.18 * share });
  }
  fx.sound('sparkle', { at: arrivals[N - 1]! * DUR, volume: 0.5, pitch: 1 });
  if (!calm) fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'buff.neural-pathway',
  title: 'Neural pathway',
  category: 'buff',
  use: 'Play on a character or machine that grows stronger through repetition: a signal runs the same nerve path again and again, leaving it brighter and thicker with every pass.',
  find: {
    en: ['neural pathway brightens with repetition', 'neural pathway', 'nerve pathway lighting up', 'synapse pathway glow', 'repeated pulse brightens a path', 'learning path light up', 'brain pathway glow'],
    zh: ['神经通路重复变亮', '神经通路', '突触发光', '重复强化的神经路径', '神经脉冲通路'],
  },
  events: ['combo', 'levelup'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 3,
  elemental: true,
  kind: 'branch',
  objects: [],
  params: {
    repetitions: { default: 4, min: 2, max: 6, about: 'How many times the signal sweeps the pathway; each pass brightens it further.' },
    sweep: { default: 0.6, min: 0.3, max: 0.9, about: 'Share of each repetition the signal takes to cross the pathway, from a quick snap to a slow crawl.' },
    reach: { default: 2, min: 1.5, max: 2.5, about: 'Overall span of the nerve arbor in units.' },
    fan: { default: 1, min: 0.55, max: 1.35, about: 'How wide the branches fan out from the fork.' },
    thickness: { default: 1, min: 0.6, max: 1.6, about: 'Weight of the nerve fibres and the travelling signal.' },
    pulseLength: { default: 0.28, min: 0.12, max: 0.5, about: 'Length of the bright pulse along a fibre, as a share of its path.' },
    sparks: { default: 24, min: 0, max: 40, about: 'Synaptic motes drifting off the arbor; 0 for none.' },
    curl: { default: 1, min: 0.5, max: 1.6, about: 'How much the fibres bend and wave in space.' },
  },
  variants: {
    blaze: {
      about: 'A thick, fiery overdrive that floods the arbor with six hot passes and a shower of sparks.',
      colors: ['#ff8a2b', '#7a2410', '#ffd257', '#fff6dc'],
      params: { repetitions: 6, sweep: 0.45, thickness: 1.3, pulseLength: 0.34, sparks: 32, fan: 1.15 },
    },
    faint: {
      about: 'A faint first connection: two quiet violet passes that leave a thin, pale path ticking over.',
      colors: ['#8c7dff', '#2b2359', '#c9bcff', '#fbf7ff'],
      params: { repetitions: 2, sweep: 0.75, thickness: 0.8, pulseLength: 0.2, sparks: 8, curl: 0.8 },
    },
    wide: {
      about: 'A broad teal arbor spread wide with a fast sweeping signal and plenty of drifting sparks.',
      colors: ['#18c8c0', '#0a4b57', '#7bffe9', '#f2fffd'],
      params: { reach: 2.4, fan: 1.35, thickness: 1.05, sweep: 0.55, sparks: 26, pulseLength: 0.24 },
    },
    rapid: {
      about: 'A rapid magenta staccato volley of short pulses that lights the path in a quick burst.',
      colors: ['#ff3ba7', '#5a1044', '#ff9ad2', '#fff0fa'],
      speed: 1.35,
      params: { repetitions: 6, sweep: 0.35, pulseLength: 0.18, sparks: 28, thickness: 0.9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

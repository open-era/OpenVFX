import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bedCaustics, platypusPaddles, platypusSwimmer } from '../../shapes/platypus-arc-wake.ts';

type Params = 'reach' | 'swoop' | 'trail' | 'arcs' | 'arcWidth' | 'fan' | 'bubbles' | 'bubbleSize';
type P3 = [number, number, number];

const DURATION = 2.8;
const SWIM_AT = 0.12;
const SWIM_DUR = 2.2;
const BUBBLE_EMIT = 0.22;
const BUBBLE_LIFE: [number, number] = [0.44, 0.68];
const PALETTES: readonly (readonly Role[])[] = [
  ['accent', 'primary', 'secondary'],
  ['secondary', 'accent', 'core'],
  ['primary', 'secondary', 'accent'],
];

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** One builder for the full and the calm (reduced-motion) play. Everything lives in the water column: the
 *  platypus and its ribbon arcs carry a z, bubbles launch from3d, and light and ripples lie on the riverbed. */
function scene(fx: Fx<Params>, calm: boolean): void {
  const { reach, swoop, trail, arcs, arcWidth, fan, bubbles, bubbleSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = TAU * fx.rand.next();
  const zPhase = TAU * fx.rand.next();
  const yBias = fx.rand.range(-0.07, 0.07);
  const zBias = fx.rand.range(-0.15, 0.15);
  const paddlePhase = TAU * fx.rand.next();
  const nArcs = Math.max(2, Math.round(arcs));

  const X = 1.22 * reach * k;
  const rise = swoop * k * (calm ? 0.7 : 1);
  const zAmp = 0.58 * k * (calm ? 0.62 : 1);
  const yBase = 1.12 + yBias;

  const swimAt = (q: number): P3 => {
    const c = clamp01(q);
    const x = -X + 2 * X * c;
    const y = yBase + rise * Math.sin(Math.PI * c) + 0.06 * k * Math.sin(TAU * c + phase);
    const z = zBias + zAmp * Math.sin(TAU * c + zPhase);
    return [x, y, z];
  };
  const progress = (u: number): number => ease.smooth(clamp01(u));
  const uAt = (q: number): number => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 16; i += 1) {
      const m = (lo + hi) * 0.5;
      if (progress(m) < q) lo = m;
      else hi = m;
    }
    return (lo + hi) * 0.5;
  };
  const headingAt = (q: number): number => {
    const a = swimAt(q - 0.015);
    const b = swimAt(q + 0.015);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  // 1. The platypus: an upright body card and a nearer paddle card, gliding the swim arc in the water column.
  const bodySize = 0.82 * k;
  const sizeEnv = keys([0, 0.35], [0.055, 1], [1, 1]);
  const fadeEnv = keys([0, 0], [0.05, 1], [0.9, 1], [0.99, 0]);
  const wag = (u: number): number => (calm ? 0.4 : 1) * Math.sin(TAU * 2 * u + paddlePhase);
  const paddle = (u: number): number => {
    const osc = 0.5 + 0.5 * Math.sin(TAU * 3 * u + paddlePhase * 1.3);
    return calm ? 0.5 + (osc - 0.5) * 0.45 : osc;
  };
  const at3 = (u: number, zLift: number): P3 => {
    const pt = swimAt(progress(u));
    return [pt[0], pt[1], pt[2] + zLift];
  };
  fx.shape(platypusSwimmer, {
    name: 'platypus',
    at: SWIM_AT,
    dur: SWIM_DUR,
    facing: 'upright',
    pos: u => at3(u, 0),
    rot: u => headingAt(progress(u)),
    size: u => bodySize * sizeEnv(u),
    alpha: fadeEnv,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.14,
    p: { wag },
  });
  fx.shape(platypusPaddles, {
    name: 'platypus',
    at: SWIM_AT,
    dur: SWIM_DUR,
    facing: 'upright',
    pos: u => at3(u, 0.14 * k),
    rot: u => headingAt(progress(u)),
    size: u => bodySize * sizeEnv(u),
    alpha: fadeEnv,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.1,
    p: { paddle },
  });

  // 2. The glowing underwater arcs: ribbons with 3D paths that fan behind the swimmer and bow in height and depth.
  const trailLen = clamp01(trail);
  const wEnv = keys([0, 0], [0.07, 1], [0.76, 1], [0.985, 0]);
  for (let i = 0; i < nArcs; i += 1) {
    const lane = nArcs > 1 ? (i / (nArcs - 1)) * 2 - 1 : 0;
    const abs = Math.abs(lane);
    const key = PALETTES[nArcs === 3 ? i : i % 3] ?? PALETTES[0]!;
    const laneLag = 0.04 * abs;
    const laneTrail = trailLen * (1 - 0.12 * abs);
    const fanK = fan * k * (1 - 0.26 * abs);
    const wBase = arcWidth * k * (flat ? 1.26 : 1) * (1 - 0.22 * abs);
    const headAt = (u: number): number => clamp01(progress(u) - laneLag);
    const tailAt = (u: number): number => Math.max(0, headAt(u) - laneTrail);
    fx.ribbon({
      name: 'arcs',
      at: SWIM_AT,
      dur: SWIM_DUR,
      segments: 44,
      head: headAt,
      tail: tailAt,
      path: (q, u) => {
        const h = headAt(u);
        const t = tailAt(u);
        const f = clamp01((q - t) / Math.max(1e-4, h - t));
        const base = swimAt(q);
        const bow = Math.sin(Math.PI * f);
        const along = Math.sin(Math.PI * q);
        const spread = bow * (0.24 + 0.76 * along);
        const ripple = 0.05 * k * Math.sin(TAU * (q * 1.5 + 0.5) + phase + lane * 1.4) * bow;
        return [
          base[0],
          base[1] + lane * fanK * 0.92 * spread + ripple * 0.45,
          base[2] + lane * fanK * 0.78 * spread + ripple,
        ];
      },
      width: u => wBase * wEnv(u),
      taper: s => 0.34 + 0.66 * Math.pow(s, 0.8),
      color: key,
      glow: 0.58,
    });
  }

  // 3. Bubbles loosed along the wake: real spatial bursts (from3d sphere) that rise buoyantly through the water.
  const perEmit = Math.max(0, Math.round(bubbles * fx.intensity));
  if (perEmit > 0) {
    const bScale = bubbleSize * k * (flat ? 0.5 : 1);
    for (let j = 0; j < 4; j += 1) {
      const u = 0.1 + j * 0.22;
      const at = SWIM_AT + SWIM_DUR * u;
      const pt = swimAt(progress(u) - 0.02);
      fx.sprites({
        name: 'bubbles',
        sprite: 'mote',
        at,
        emit: BUBBLE_EMIT,
        count: perEmit,
        life: BUBBLE_LIFE,
        from: { shape: 'disc', at: [pt[0], pt[1]], r: 0.11 * k },
        flight: { from3d: { shape: 'sphere', at: [pt[0], pt[1], pt[2]], r: 0.18 * k } },
        speed: [0.15 * k, 0.65 * k],
        gravity: -2.2 * k,
        drag: 1.15,
        size: [0.075 * bScale, 0.15 * bScale],
        sizeOver: keys([0, 0.35], [0.14, 1], [0.72, 0.92], [1, 0]),
        alphaOver: keys([0, 0.25], [0.1, 1], [0.68, 0.9], [1, 0]),
        aspect: [1, 1.22],
        spin: [-1.6, 1.6],
        color: ['core', 'accent', 'primary'],
        glow: 0.9,
      });
    }
  }

  // 4. Riverbed marks: wavy caustic light rings sliding beneath the swimmer and ripples pulsing where it passes.
  const poolReach = reach * k;
  const causticPhase = TAU * fx.rand.next();
  fx.shape(bedCaustics, {
    name: 'floorGlow',
    space: 'ground',
    at: SWIM_AT,
    dur: SWIM_DUR,
    pos: u => {
      const pt = swimAt(progress(u));
      return [pt[0] * 0.45, -pt[2] * 0.75];
    },
    size: [1.38 * poolReach, 0.95 * poolReach],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: keys([0, 0], [0.12, 1], [0.8, 1], [1, 0]),
    glow: 0.68,
    p: {
      phase: u => causticPhase + u * 4.4,
      width: 0.065 + 0.03 * (poolReach - 0.72) / 0.58,
      grow: u => 0.035 * u,
    },
  });
  const rippleQ = [0.24, 0.5, 0.76];
  for (let r = 0; r < rippleQ.length; r += 1) {
    const q = rippleQ[r] ?? 0.5;
    const pt = swimAt(q);
    const at = SWIM_AT + SWIM_DUR * uAt(q) + 0.04;
    const maxR = 0.88 * reach * k * (1 - 0.08 * r);
    const rel = (0.14 * reach * k) / maxR;
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at,
      dur: 0.88,
      pos: [pt[0] * 0.92, -pt[2] * 0.85],
      size: maxR,
      color: r === 1 ? 'accent' : 'primary',
      color2: r === 1 ? 'accent' : 'primary',
      glow: 0.55,
      p: {
        radius: ramp(0.14, 0.74, ease.outCubic),
        width: keys([0, 0.02], [0.1, rel], [0.62, rel * 0.82], [0.86, 0]),
        bloom: 0.6,
      },
    });
  }

  // 5. A soft light on the water column from the glowing arcs.
  fx.light({
    name: 'arcs',
    color: 'primary',
    intensity: keys([0, 0], [0.16, 1.35], [0.8, 1.05], [1, 0]),
    radius: 3.2 * reach * k,
    pos: [0, 1.15, 0],
  });

  // 6. Sound: a muffled underwater glide and a rising bubble burble.
  fx.sound('water', { volume: 0.42, pitch: 0.92 });
  fx.sound('bubble', { at: SWIM_AT + 0.45, volume: 0.32, pitch: 1.1 });
  fx.sound('bubble', { at: SWIM_AT + 1.25, volume: 0.24, pitch: 1.26 });
}

export default defineEffect({
  id: 'water.platypus-arc-wake',
  title: 'Platypus arc wake',
  category: 'water',
  use: 'Play underwater when a platypus glides across, sweeping glowing arcs behind its paddle tail and trailing rising bubbles.',
  find: {
    en: ['platypus tracing glowing underwater arcs', 'swimming platypus glow wake', 'luminous underwater arcs trail',
      'platypus duck bill swim', 'glowing river creature wake'],
    zh: ['鸭嘴兽 水下 发光 弧线', '鸭嘴兽 游泳 发光尾迹', '水下发光弧线轨迹'],
  },
  events: ['water.splash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.65,
  center: [0, 1.0],
  kind: 'trail',
  objects: ['platypus'],
  elemental: true,
  params: {
    reach: { default: 1, min: 0.72, max: 1.3, about: 'How far the platypus swims across the pool.' },
    swoop: { default: 0.38, min: 0.2, max: 0.7, about: 'How high the swim arc rises above the riverbed.' },
    trail: { default: 0.7, min: 0.35, max: 0.88, about: 'Share of the swim path the glowing arcs keep behind the platypus.' },
    arcs: { default: 3, min: 2, max: 4, about: 'How many glowing arcs fan out behind the swimmer.' },
    arcWidth: { default: 0.26, min: 0.12, max: 0.36, about: 'Width of each glowing arc in units.' },
    fan: { default: 0.32, min: 0.12, max: 0.46, about: 'How widely the arcs fan apart in height and depth.' },
    bubbles: { default: 9, min: 0, max: 20, about: 'Bubbles released at each point along the wake; 0 for none.' },
    bubbleSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the rising bubbles.' },
  },
  variants: {
    moonlit: {
      about: 'A violet and cyan night swimmer with long trailing arcs and a thick bubble trail.',
      colors: ['#9a8cff', '#3d2c9e', '#58f0ff'],
      params: { trail: 0.82, bubbles: 15, arcWidth: 0.24, fan: 0.31 },
    },
    sunlit: {
      about: 'A warm golden daylight platypus with broad arcs and large bright bubbles.',
      colors: ['#ffb347', '#1f8a7a', '#fff1a8'],
      params: { reach: 1.22, swoop: 0.58, arcWidth: 0.3, fan: 0.4, bubbleSize: 1.4 },
    },
    shallow: {
      about: 'A small, low swimmer hugging the riverbed with two slim arcs and few bubbles.',
      params: { reach: 0.76, swoop: 0.22, trail: 0.4, arcs: 2, arcWidth: 0.12, fan: 0.12, bubbles: 3, bubbleSize: 0.7 },
    },
    torrent: {
      about: 'A heavy surge with four wide arcs, dense bubbles and a long wake.',
      params: { arcs: 4, arcWidth: 0.3, trail: 0.8, fan: 0.4, bubbles: 18, bubbleSize: 1.25 },
      parts: { floorGlow: { opacity: 0.55 } },
    },
  },
  build: fx => scene(fx, false),
  reduced: fx => scene(fx, true),
});

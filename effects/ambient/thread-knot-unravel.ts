import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

type Param =
  | 'reach'
  | 'knotSize'
  | 'thickness'
  | 'slack'
  | 'tightenTime'
  | 'unravelTime'
  | 'loosen'
  | 'snips'
  | 'glints';

const DURATION = 3;
/** Seconds the taut knot is held before it starts to come undone. */
const HOLD = 0.3;
/** Seconds the thread takes to thin away at the very end. */
const FADE = 0.32;
/** Height of the knot above the floor at intensity 1. */
const BASE_H = 1;
/** Tail anchors sit this far above the knot's hanging height. */
const TAIL_LIFT = 0.16;
/** Depth of the two tail anchors, toward and away from the viewer. */
const TAIL_Z = 0.55;
/** Depth of the trefoil loops relative to its width. */
const Z_DEPTH = 1.45;
/** Normalizer that keeps the trefoil about one unit across. */
const NORM = 2.75;
/** Share of the thread's parameter taken by each tail. */
const TAIL_FRAC = 0.23;

const smooth = (x: number) => ease.smooth(clamp01(x));

function build(fx: Fx<Param>) {
  const p = fx.p as Record<Param, number>;
  const { reach, knotSize, thickness, slack, tightenTime, unravelTime, loosen, snips, glints } = p;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);

  // Seeded choices that make each play a slightly different knot.
  const tStart = fx.rand.range(-0.35, 0.35);
  const spin = fx.rand.range(-0.5, 0.5);
  const lean = fx.rand.range(-0.05, 0.05);
  const skew = fx.rand.range(-0.04, 0.04);
  const zGain = fx.rand.range(0.88, 1.16);
  const phase = fx.rand.range(0, TAU);

  const uTight = clamp01(tightenTime / DURATION);
  const uRavelStart = Math.min((tightenTime + HOLD) / DURATION, 0.9);
  const uRavelEnd = Math.min((tightenTime + HOLD + unravelTime) / DURATION, 0.95);
  const uRavelLen = Math.max(0.02, uRavelEnd - uRavelStart);
  const uFade = FADE / DURATION;

  const tight = (u: number) => ease.inOut(clamp01(u / Math.max(0.02, uTight)));
  const untie = (u: number) => ease.inOut(clamp01((u - uRavelStart) / uRavelLen));
  const fadeIn = (u: number) => smooth(u / 0.025);
  const fadeOut = (u: number) => smooth((1 - u) / uFade);
  const strength = (u: number) => fadeIn(u) * fadeOut(u);
  const alphaOut = (u: number) => smooth((1 - u) / (0.22 / DURATION));
  const threadAlpha = (u: number) => fadeIn(u) * alphaOut(u);

  const thick = thickness * k;
  const gauge = (u: number) => thick * strength(u) * (1 - 0.12 * tight(u) + 0.08 * untie(u)) * (flat ? 1.15 : 1);

  const R0 = knotSize * k;
  const span = reach * k;
  const H = BASE_H * k;
  const anchorY = H + TAIL_LIFT * k;
  const zTail = TAIL_Z * k * zGain;
  const leftA: Vec3 = [-span, anchorY, zTail];
  const rightA: Vec3 = [span, anchorY, -zTail];

  // The trefoil curve, normalised so it spans about one unit and centred on its own middle.
  const rawKnot = (t: number, r: number, turn: number): Vec3 => {
    const x0 = (Math.sin(t) + 2 * Math.sin(2 * t)) / NORM;
    const y0 = (Math.cos(t) - 2 * Math.cos(2 * t) + 0.5) / NORM;
    const z0 = (-Math.sin(3 * t) / NORM) * Z_DEPTH;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return [(x0 * c + z0 * s) * r, y0 * r, (-x0 * s + z0 * c) * r * zGain];
  };
  const knotR = (u: number) => R0 * (1 + 0.9 * slack * (1 - tight(u))) * (1 + 0.22 * untie(u));
  const turnOf = (u: number) => spin + 0.26 * (1 - tight(u));

  // The still-tied thread: two tails feeding into a full loop of the trefoil.
  const knotState = (s: number, u: number): Vec3 => {
    const r = knotR(u);
    const turn = turnOf(u);
    const [ex, ey, ez] = rawKnot(tStart, r, turn);
    const E: Vec3 = [ex, H + ey, ez];
    if (s <= TAIL_FRAC || s >= 1 - TAIL_FRAC) {
      const left = s <= TAIL_FRAC;
      const f = left ? s / TAIL_FRAC : (s - (1 - TAIL_FRAC)) / TAIL_FRAC;
      const A = left ? leftA : rightA;
      const bow = slack * k * 0.62 * (1 - tight(u)) * Math.sin(Math.PI * f);
      const bowZ = slack * k * 0.42 * (1 - tight(u)) * Math.sin(Math.PI * f);
      const x = lerp(A[0], E[0], f);
      const y = lerp(A[1], E[1], f) - bow;
      const z = lerp(A[2], E[2], f) + (left ? bowZ : -bowZ);
      return [x, y, z];
    }
    const q = (s - TAIL_FRAC) / (1 - 2 * TAIL_FRAC);
    const [kx, ky, kz] = rawKnot(tStart + TAU * q, r, turn);
    return [kx, H + ky, kz];
  };

  // The untied thread: a sagging, rippling line between the same two anchors.
  const untied = (s: number, u: number): Vec3 => {
    const x = lerp(leftA[0], rightA[0], s);
    const env = k * (calm ? 0.045 : 0.045 + 0.26 * Math.sin(Math.PI * untie(u)));
    const wave = env * Math.sin(Math.PI * s) * Math.sin(s * Math.PI * 2.4 + u * DURATION * 12 + phase);
    const sag = loosen * k * Math.sin(Math.PI * s) * (0.2 + 0.8 * untie(u));
    const y = anchorY - sag - wave;
    const zWave = 0.14 * k * Math.sin(Math.PI * s) * Math.sin(u * DURATION * 7 + phase * 1.7) * untie(u) * (calm ? 0.3 : 1);
    return [x, y, lerp(leftA[2], rightA[2], s) + zWave];
  };

  const point = (s: number, u: number): Vec3 => {
    const a = knotState(s, u);
    const w = untie(u);
    let x = a[0], y = a[1], z = a[2];
    if (w > 0) {
      const b = untied(s, u);
      x = lerp(x, b[0], w);
      y = lerp(y, b[1], w);
      z = lerp(z, b[2], w);
    }
    return [x + skew * y, y + lean * x, z];
  };
  const silkPath = (s: number, u: number): Vec3 => {
    const [x, y, z] = point(s, u);
    return [x, y, z + 0.014 * k];
  };

  const taper = (s: number) => 0.32 + 0.68 * smooth(Math.min(s, 1 - s) * 16);
  const silkTaper = (s: number) => 0.12 + 0.88 * smooth(Math.min(s, 1 - s) * 20);

  // ---- THE THREAD: a twisted cord with a brighter silk highlight running along its heart.
  fx.ribbon({
    name: 'cord', dur: DURATION, segments: 104, path: point, taper, alpha: threadAlpha, glow: 0.12,
    width: (u) => gauge(u),
    color: ['secondary', 'primary', 'secondary', 'accent', 'secondary', 'primary', 'secondary'],
  });
  fx.ribbon({
    name: 'silk', dur: DURATION, segments: 104, path: silkPath, taper: silkTaper, alpha: threadAlpha, glow: 0.34,
    width: (u) => 0.42 * gauge(u),
    color: ['primary', 'core', 'accent', 'core', 'primary'],
  });

  // ---- CONTACT SHADOW: a soft oval on the floor under the hanging knot that tightens with it.
  const shadowRole = fx.recoloured() || fx.recoloured('shadow', true) ? 'primary' : 'dark';
  const shadowScale = (u: number) =>
    R0 * 1.15 * smooth(u / 0.03) * (1 + 0.5 * slack * (1 - tight(u)))
    * (1 - 0.22 * tight(u) + 0.24 * untie(u)) * smooth((1 - u) / uFade);
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [u => shadowScale(u), u => shadowScale(u) * 0.58],
    color: shadowRole, color2: shadowRole, alpha: 0.62, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.55 },
  });

  // ---- LOCK GLINTS: small catches of light on the tightened knot while it holds.
  const glintCount = Math.max(2, Math.round(glints));
  const ring = clamp01(TAIL_FRAC + 0.06 * (1 - 2 * TAIL_FRAC));
  const entry = (u: number) => {
    const [x, y, z] = point(ring, u);
    return [x, y, z + 0.026 * k] as Vec3;
  };
  const mainPeak = Math.min(0.9, uTight + 0.015);
  fx.shape(burst, {
    name: 'glint', dur: DURATION, pos: entry, glow: 0.65, color: 'core', color2: 'accent',
    size: (u) => (calm ? 0.22 : 0.3) * k * smooth(1 - Math.abs(u - mainPeak) / 0.06),
    p: { spikes: 4, inner: 0.25, jitter: 0.2, sharp: 2.4 },
  });
  for (let i = 0; i < glintCount; i++) {
    const q = (i + fx.rand.range(0.18, 0.82)) / glintCount;
    const s = TAIL_FRAC + q * (1 - 2 * TAIL_FRAC);
    const peak = Math.min(0.92, uTight + 0.025 + (i + 0.3) / (glintCount + 0.6) * 0.09);
    const size = fx.rand.range(0.09, 0.16) * k * (calm ? 0.8 : 1);
    const here = (u: number) => {
      const [x, y, z] = point(s, u);
      return [x, y, z + 0.032 * k] as Vec3;
    };
    fx.shape(burst, {
      name: 'glint', dur: DURATION, pos: here, glow: 0.55, color: i % 2 ? 'accent' : 'core', color2: 'primary',
      size: (u) => size * smooth(1 - Math.abs(u - peak) / 0.045),
      p: { spikes: 4, inner: 0.2, jitter: 0.15, sharp: 2.5 },
    });
  }

  // ---- FRAY: short thread snips and fibres flung off in 3D as the knot comes apart.
  const frayAt = Math.max(0.05, tightenTime + HOLD - 0.02);
  const frayEmit = Math.min(Math.max(0.12, unravelTime * 0.82), 0.68);
  const frayLife = [0.28, 0.55] as const;
  fx.field({
    name: 'fray', sprite: 'spark', count: Math.max(4, Math.round(snips * fx.intensity)),
    at: frayAt, emit: frayEmit, life: frayLife,
    from3d: { shape: 'box', at: [0, H, 0], w: R0 * 2.3, h: R0 * 1.8, d: R0 * 1.5 },
    speed: [0.55 * k, 1.9 * k], gravity: 2.6 * k, drag: 0.35,
    size: [0.065 * k, 0.125 * k], aspect: [2, 3.2], rot: [-Math.PI, Math.PI], spin: [-3.5, 3.5],
    sizeOver: keys([0, 0.85], [0.25, 1], [0.75, 0.8], [1, 0]), alphaOver: fade(0.08, 0.42),
    color: ['core', 'accent', 'primary'], glow: 0.35,
  });

  // ---- SOUNDS: a rising pull, a click as the knot locks, and a softer release as it comes undone.
  fx.sound('sweep', { volume: 0.22, pitch: 1.2 });
  fx.sound('click', { at: tightenTime * 0.45, volume: 0.12, pitch: 0.95 });
  fx.sound('click', { at: tightenTime, volume: 0.2, pitch: 1.35 });
  fx.sound('sweep', { at: tightenTime + HOLD, volume: 0.18, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.thread-knot-unravel',
  title: 'Thread knot tightening then unraveling',
  category: 'ambient',
  use: 'Play at a stitching point or binding as a knotted thread pulls taut, holds, then loosens into a fraying slack strand.',
  find: {
    en: ['thread knot tightening then unraveling', 'knot pulls tight then comes undone', 'cinched knot loosening and fraying', 'thread knot untying loose', 'tight knot unravels into thread'],
    zh: ['线结收紧后散开', '绳结拉紧又解开', '丝线打结后松脱', '线头收紧散线'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.75,
  center: [0, 1],
  kind: 'cord',
  objects: [],
  params: {
    reach: { default: 1.85, min: 1.35, max: 2.35, about: 'Distance from the knot to each tail tip, in units.' },
    knotSize: { default: 0.55, min: 0.4, max: 0.72, about: 'Size of the tied knot when pulled tight, in units.' },
    thickness: { default: 0.09, min: 0.06, max: 0.125, about: 'Width of the thread in units.' },
    slack: { default: 0.38, min: 0.15, max: 0.6, about: 'How loose and bowed the thread starts before it is pulled tight.' },
    tightenTime: { default: 1.05, min: 0.65, max: 1.25, about: 'Seconds the thread takes to pull the knot tight.' },
    unravelTime: { default: 0.95, min: 0.55, max: 1.15, about: 'Seconds the tightened knot takes to come undone.' },
    loosen: { default: 0.48, min: 0.22, max: 0.8, about: 'How far the freed thread sags after the knot unravels.' },
    snips: { default: 18, min: 6, max: 36, about: 'Number of fraying thread snips thrown off as it unravels.' },
    glints: { default: 5, min: 2, max: 9, about: 'Number of sparkle highlights caught on the taut knot.' },
  },
  variants: {
    mini: {
      about: 'A small fine linen knot cinches quickly and frays away with only a few snips.', speed: 1.2,
      params: { reach: 1.4, knotSize: 0.4, thickness: 0.065, slack: 0.2, tightenTime: 0.7, unravelTime: 0.6, loosen: 0.32, snips: 7, glints: 2 },
    },
    silk: {
      about: 'A thick golden silk cord draws tight slowly and sparkles as it comes undone.',
      colors: ['#ffd27a', '#9a5a2c', '#fff2c9'], speed: 0.92,
      params: { reach: 2.05, knotSize: 0.66, thickness: 0.118, slack: 0.32, tightenTime: 1.18, unravelTime: 1.12, loosen: 0.62, snips: 26, glints: 8 },
    },
    coarse: {
      about: 'A heavy, thick hemp rope snaps taut fast and drops deeply into a loose sag.',
      colors: ['#d2a56d', '#5f4229', '#f4e0b5'],
      params: { reach: 2.25, knotSize: 0.7, thickness: 0.122, slack: 0.58, tightenTime: 0.68, unravelTime: 0.6, loosen: 0.78, snips: 34, glints: 2 },
    },
    rewind: {
      about: 'Plays backwards: a loose frayed thread gathers itself into a tight knot.',
      reverse: true,
    },
  },
  build,
  reduced: build,
});

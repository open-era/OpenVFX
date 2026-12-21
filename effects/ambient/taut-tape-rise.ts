import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { tapeBand, tapeLead, tapeSheen } from '../../shapes/taut-tape-rise.ts';

type Params = 'length' | 'width' | 'stripes' | 'ticks' | 'riseSpeed' | 'quiver' | 'slant' | 'motes' | 'puffs';

const DURATION = 1.8;
// Taut hold runs from the snap until END_START; the tape then rips upward into its tip and is gone at END_END.
const END_START = 0.78;
const END_END = 0.94;

/** Shared builder for the full and reduced-motion plays (`calm` softens the quiver and the kicked-up dust). */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // Choices made once per play: lean, stripe phase, bow asymmetry and small size changes keep every seed distinct.
  const lSeed = fx.rand.range(0.94, 1.06);
  const wSeed = fx.rand.range(0.93, 1.07);
  const leanSeed = fx.rand.range(-0.075, 0.075);
  const phaseSeed = fx.rand.next();
  const bowSeed = fx.rand.next();

  const stripeCount = Math.max(1, Math.round(p.stripes));
  const tickCount = Math.max(1, Math.round(p.ticks));
  const L = p.length * k * lSeed;
  const halfW = p.width * k * 0.5 * wSeed;
  const riseFrac = clamp01(0.34 / Math.max(0.2, p.riseSpeed));
  const riseDur = DURATION * riseFrac;
  const snapT = riseDur;
  const quiverAmt = p.quiver * (calm ? 0.22 : 1);
  const endSpan = END_END - END_START;

  type State = { top: number; vis: number; end: number };
  // Along the tape axis: `top` is the tip's height, `vis` the length still shown beneath it (base at top - vis).
  const state = (u: number): State => {
    if (u <= 0) return { top: 0, vis: 0, end: 0 };
    if (u < riseFrac) {
      const top = L * ease.outCubic(u / riseFrac);
      return { top, vis: top, end: 0 };
    }
    if (u < END_START) return { top: L, vis: L, end: 0 };
    if (u < END_END) {
      const e = ease.inCubic((u - END_START) / endSpan);
      return { top: L, vis: L * (1 - e), end: e };
    }
    return { top: L, vis: 0, end: 1 };
  };

  // Small seed lean plus a quick damped whip when the tape snaps taut.
  const leanAt = (u: number): number => {
    const rise = clamp01(u / Math.max(riseFrac, 1e-4));
    let th = leanSeed * (0.55 + 0.45 * ease.outCubic(rise));
    if (u > riseFrac) {
      const t = (u - riseFrac) * DURATION;
      th += quiverAmt * 0.03 * Math.exp(-4.6 * t) * Math.sin(t * 24 + phaseSeed * TAU);
    }
    return th;
  };

  // Lateral bow of the taut tape at its middle, in effect units.
  const bowAt = (u: number): number => {
    if (quiverAmt <= 0 || u <= 0) return 0;
    const amp = 0.10 * quiverAmt * k * (0.6 + 0.8 * bowSeed);
    if (u < riseFrac) {
      const r = u / riseFrac;
      return amp * 0.22 * Math.sin(r * Math.PI) * (1 - r);
    }
    const t = (u - riseFrac) * DURATION;
    const decay = Math.exp(-4.2 * t);
    const wave = Math.sin(t * 23 + phaseSeed * TAU) + 0.32 * Math.sin(t * 37 + 1.4);
    return amp * decay * wave;
  };

  const centreAt = (u: number): [number, number] => {
    const st = state(u);
    const d = st.top - st.vis * 0.5;
    const th = leanAt(u);
    return [d * Math.sin(th), d * Math.cos(th)];
  };
  const tipAt = (u: number): [number, number] => {
    const st = state(u);
    const th = leanAt(u);
    const d = st.top + 0.02 * k;
    return [d * Math.sin(th), d * Math.cos(th)];
  };
  const quadHalfW = halfW + 0.20 * Math.max(1, p.quiver) * k + 0.04 * k;
  const pad = 0.06 * k + 0.012 * L;
  const tapeHalf = (u: number): number => state(u).vis * 0.5;

  // ---- 1. Ring: ground pulse where the tape leaves the floor, drawn behind the band.
  const ringDur = Math.min(0.68, riseDur + 0.08);
  fx.shape(ring, {
    name: 'ring',
    space: 'ground',
    at: 0,
    dur: ringDur,
    size: [0.9 * k, 0.9 * k],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.55 : 0,
    alpha: keys([0, 0], [0.1, 1], [0.55, 1], [0.92, 0], [1, 0]),
    p: { radius: ramp(0.14, 0.72, ease.outCubic), width: ramp(0.26, 0.02, ease.outCubic), bloom: 1 },
  });

  // ---- 2. Tape band: long, straight and taut, with rails, stripes, ticks and a tension bow.
  fx.shape(tapeBand, {
    name: 'tape',
    pos: centreAt,
    rot: leanAt,
    size: [(u: number) => (state(u).vis > 0 ? quadHalfW : 0), (u: number) => (state(u).vis > 0 ? tapeHalf(u) + pad : 0)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      halfLen: (u: number) => Math.max(0.001 * k, tapeHalf(u)),
      quadH: (u: number) => tapeHalf(u) + pad,
      halfWidth: halfW,
      bow: bowAt,
      stripeFreq: stripeCount / L,
      tickFreq: tickCount / L,
      slant: p.slant,
      rail: (pix ? 0.085 : 0.07) * k,
      tickHalfW: (pix ? 0.042 : 0.032) * k,
      phase: phaseSeed,
    },
  });

  // ---- 3. Sheen: a bright glint band sweeping up the face of the taut tape once it holds.
  const sweepStart = riseFrac + 0.035;
  const sweepEnd = END_START;
  const sweepAt = (u: number): number => clamp01((u - sweepStart) / Math.max(1e-4, sweepEnd - sweepStart));
  const sheenShow = (u: number): number => {
    if (u <= sweepStart || u >= sweepEnd) return 0;
    const t = sweepAt(u);
    return ease.smooth(clamp01(t / 0.12)) * ease.smooth(clamp01((1 - t) / 0.16));
  };
  const sheenHalfW = halfW * 1.32 + 0.02 * k;
  const sheenHalfH = 0.42 * k;
  fx.shape(tapeSheen, {
    name: 'sheen',
    pos: (u: number): [number, number] => {
      const st = state(u);
      const th = leanAt(u);
      const d = st.top - st.vis + ease.inOut(sweepAt(u)) * st.vis;
      return [d * Math.sin(th), d * Math.cos(th)];
    },
    rot: leanAt,
    size: [(u: number) => sheenHalfW * sheenShow(u), (u: number) => sheenHalfH * sheenShow(u)],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.85 : 0,
    p: { skew: 0.55, bandW: 0.34, glowR: 0.85 },
  });

  // ---- 4. Head: bright rounded end cap riding the tip, plus a small snap burst when it locks taut.
  const headScale = (u: number): number => {
    const st = state(u);
    if (st.vis <= 0) return 0;
    const grow = clamp01(st.vis / (0.4 * k));
    const end = 1 - ease.inCubic(clamp01((u - END_START) / endSpan));
    return grow * end;
  };
  const headHalfW = halfW * 1.55 + 0.03 * k;
  const headHalfH = 0.34 * k;
  fx.shape(tapeLead, {
    name: 'head',
    pos: tipAt,
    rot: leanAt,
    size: [(u: number) => headHalfW * headScale(u), (u: number) => headHalfH * headScale(u)],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.78 : 0.12,
  });
  const snapPos: [number, number] = [L * Math.sin(leanSeed), L * Math.cos(leanSeed)];
  fx.shape(burst, {
    name: 'head',
    at: snapT,
    dur: 0.3,
    pos: snapPos,
    rot: leanSeed,
    size: (u: number) => 0.62 * k * ease.outCubic(clamp01(u / 0.35)) * (1 - ease.inCubic(clamp01((u - 0.35) / 0.55))),
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.85 : 0,
    p: { radius: 0.86, spikes: 8, sharp: 2.1, inner: 0.18, jitter: 0.4 },
  });

  // ---- 5. Motes: bright specks kicked up around the base as the tape shoots out.
  const moteCount = Math.round(p.motes * fx.intensity);
  if (moteCount >= 1) {
    fx.sprites({
      name: 'motes',
      at: 0.02,
      sprite: 'mote',
      count: moteCount,
      emit: Math.max(0.1, riseDur * 0.85),
      life: [0.3, 0.6],
      from: { shape: 'line', from: [-halfW, 0.05 * k], to: [halfW, 0.05 * k] },
      dir: Math.PI / 2,
      spread: calm ? 0.75 : 1.35,
      speed: calm ? [0.22, 0.8] : [0.5, 2.2],
      gravity: -0.75,
      drag: 1.9,
      size: [0.04 * k, 0.085 * k],
      sizeOver: (u: number) => 1 - 0.55 * u * u,
      alphaOver: keys([0, 0.8], [0.25, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // ---- 6. Puffs: pale dust shoved outward at the base.
  const puffCount = Math.round(p.puffs * fx.intensity);
  if (puffCount >= 1) {
    fx.sprites({
      name: 'puffs',
      at: 0.01,
      sprite: 'puff',
      count: puffCount,
      emit: Math.max(0.1, riseDur * 0.8),
      life: [0.4, 0.74],
      from: { shape: 'line', from: [-halfW * 1.15, 0.07 * k], to: [halfW * 1.15, 0.07 * k] },
      dir: Math.PI / 2,
      spread: calm ? 1.05 : 1.9,
      speed: calm ? [0.2, 0.6] : [0.38, 1.2],
      gravity: -0.16,
      drag: 2.3,
      size: [0.11 * k, 0.2 * k],
      sizeOver: keys([0, 0.55], [0.3, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.72], [0.55, 0.6], [1, 0]),
      color: ['secondary', 'primary'],
      glow: 0.15,
    });
  }

  fx.sound('rise', { pitch: 1.08, volume: 0.55 });
  fx.sound('tick', { at: snapT, pitch: 1.32, volume: 0.34 });
  fx.feel({ at: snapT, shake: calm ? 0 : 0.04 + 0.05 * Math.min(1.2, p.quiver) });
}

export default defineEffect({
  id: 'ambient.taut-tape-rise',
  title: 'Taut tape rising',
  category: 'ambient',
  use: 'Place at a point on the ground to pull a long graduated tape straight up, snap it taut with a quick quiver, then whip it away.',
  find: {
    en: ['long taut tape rising up', 'tape strip shoots upward', 'straight ribbon pulled up taut', 'measuring tape rises from the ground', 'stretched band lifting up'],
    zh: ['长绷带向上拉起', '拉紧的胶带升起', '绷带垂直上升', '卷尺向上弹直', '带子绷紧向上'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.35,
  center: [0, 1.6],
  elemental: true,
  kind: 'strips',
  objects: [],
  params: {
    length: { default: 3.3, min: 2.4, max: 4.2, about: 'Length of the tape from the ground to its tip.' },
    width: { default: 0.5, min: 0.32, max: 0.74, about: 'Width of the tape band.' },
    stripes: { default: 6, min: 3, max: 11, about: 'Number of diagonal stripes along the full tape.' },
    ticks: { default: 11, min: 5, max: 19, about: 'Number of graduation ticks along the full tape.' },
    riseSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How fast the tape shoots up and snaps taut.' },
    quiver: { default: 0.6, min: 0, max: 1.1, about: 'Strength of the taut quiver and bow; 0 holds the tape perfectly still.' },
    slant: { default: 0.7, min: 0, max: 1.6, about: 'Slant of the diagonal stripes; 0 leaves straight cross bars.' },
    motes: { default: 14, min: 0, max: 34, about: 'Number of bright motes kicked up around the base; 0 for none.' },
    puffs: { default: 8, min: 0, max: 22, about: 'Number of pale dust puffs pushed out at the base; 0 for none.' },
  },
  variants: {
    tautSnap: {
      about: 'A scarlet tape snaps up fast and rings with a strong taut quiver.',
      colors: ['#ff4a3d', '#7a1420', '#ffd35c'], speed: 1.25,
      params: { riseSpeed: 1.55, quiver: 1.05, width: 0.44, stripes: 8 },
    },
    measuringRibbon: {
      about: 'A cream measuring tape rises gently with dense ticks and shallow bands.',
      colors: ['#ece0c4', '#8a6335', '#ffe6a6'], speed: 0.88,
      params: { ticks: 18, stripes: 3, slant: 0.12, width: 0.62, quiver: 0.28 },
    },
    hazardStripe: {
      about: 'A bold yellow hazard tape with wide steep stripes throws plenty of dust.',
      colors: ['#ffe14d', '#1d1b24', '#ff8a2a'], speed: 1.12,
      params: { stripes: 10, slant: 1.45, ticks: 6, width: 0.68, motes: 26, puffs: 16 },
    },
    deadSteady: {
      about: 'A cool blue tape glides up slowly and holds dead straight with no motes or dust.',
      colors: ['#9fc7ff', '#1f3a6e', '#eaf4ff'], speed: 0.82,
      params: { quiver: 0, motes: 0, puffs: 0, riseSpeed: 0.7, stripes: 4 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

import { clamp01, defineEffect, ease, keys, ramp, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { inkBead, inkStroke, penFallback } from '../../shapes/pen-stroke-recall.ts';

type Params = 'strokes' | 'reach' | 'weight' | 'curl' | 'writeTime' | 'pullTime' | 'flecks' | 'bead' | 'penSize';

const DURATION = 2.2;
// The pen stands with its nib on the page at the origin, leaning up and to the right.
const LEAN = 0.72;
const LEAN_AZ = 0.16;
const NIB_RATIO = 0.7;
// Stroke quad geometry: the spine runs x = -X0 .. X0 + SPINE inside the quad, which is `tall` times taller than wide.
const X0 = 0.78;
const SPINE = 1.5;
// Timing layout in seconds: strokes write, hold briefly, then pull back; flecks, bead and ripple follow the pull.
const T0 = 0.02;
const WRITE_PAD = 0.12;
const HOLD = 0.05;
const PULL_SPREAD = 0.18;
const FAN = 1.7;

export default defineEffect({
  id: 'text.pen-stroke-recall',
  title: 'Ink strokes pulled back into pen',
  category: 'text',
  use: 'Play at the pen point when written ink strokes peel off the page and are pulled back into the nib.',
  find: {
    en: ['ink strokes pulled back into pen', 'strokes retracting into pen', 'pen recalls ink', 'writing sucked back into nib', 'ink stroke recall'],
    zh: ['墨迹收回笔尖', '笔画缩回钢笔', '墨水被吸回笔尖', '书法笔画回笔', '墨线拉回笔里'],
  },
  events: ['ui.confirm', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.45,
  center: [-0.62, 0],
  kind: 'trace',
  objects: ['pen'],
  elemental: true,
  params: {
    strokes: { default: 4, min: 3, max: 8, about: 'Number of ink strokes that fan out and pull back.' },
    reach: { default: 2.05, min: 1.35, max: 2.5, about: 'How far the longest stroke reaches from the nib.' },
    weight: { default: 0.38, min: 0.26, max: 0.52, about: 'Breadth of the broadest part of a stroke.' },
    curl: { default: 0.55, min: 0.1, max: 0.85, about: 'How far each stroke bows off a straight line.' },
    writeTime: { default: 0.36, min: 0.26, max: 0.48, about: 'Seconds the strokes take to write out from the nib.' },
    pullTime: { default: 0.88, min: 0.55, max: 0.98, about: 'Seconds the ink takes to pull back into the nib.' },
    flecks: { default: 36, min: 6, max: 44, about: 'Number of ink droplets drawn into the nib.' },
    bead: { default: 0.55, min: 0.15, max: 1, about: 'Size of the wet bead at the moving end and on the nib.' },
    penSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the pen: barrel length and nib together.' },
  },
  variants: {
    quickSnap: {
      about: 'A quick blue jot snaps back into the nib in little more than half a second.',
      colors: ['#4e8dff', '#1c2f8f', '#c8e6ff'], speed: 1.28,
      params: { strokes: 4, writeTime: 0.28, pullTime: 0.58, curl: 0.3, flecks: 14 },
    },
    calligraphy: {
      about: 'Three broad slow sepia swashes bow wide before sinking back into the pen.',
      colors: ['#e3a45f', '#7a4322', '#fff0c4'],
      params: { strokes: 3, weight: 0.52, curl: 0.85, reach: 2.4, writeTime: 0.48, pullTime: 0.98, flecks: 12, bead: 0.9, penSize: 1.22 },
    },
    fountainBlue: {
      about: 'A busy fountain pen lays eight thin wet strokes that drain back with a wide shower of drops.',
      colors: ['#63d2ff', '#2a4ed8', '#eafcff'],
      params: { strokes: 8, weight: 0.27, curl: 0.45, reach: 1.7, pullTime: 0.9, flecks: 44, bead: 0.8 },
    },
    dryScratch: {
      about: 'A dry nib leaves three scratchy sparse strokes with a small bead and no ripple.',
      colors: ['#c9c2b2', '#5a5140', '#fff6df'], speed: 1.12,
      params: { strokes: 3, weight: 0.3, curl: 0.14, reach: 1.7, flecks: 18, bead: 0.2 },
      parts: { ripple: { off: true } },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});

/** Shared builder: `calm` is the reduced-motion version, the swashes already written and retracting gently. */
function buildLayers(fx: Fx<Params>, calm: boolean): void {
  const { strokes, reach, weight, curl, writeTime, pullTime, flecks, bead, penSize } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(8, Math.round(strokes)));
  const R = reach * k;
  const wWorld = weight * k;
  const tWrite = calm ? 0.3 : writeTime;
  const tPull = calm ? 1.05 : pullTime;
  const pullBase = calm ? 0.18 : T0 + WRITE_PAD + tWrite + HOLD;
  const lastPullEnd = pullBase + PULL_SPREAD + tPull;

  // The pen: a barrel, a collar ring and a cone nib standing in space with the nib point on the page at the origin.
  // Hosts without meshes draw the side-on pen shape instead, leaning the same way.
  const pen = penSize * k;
  const nib = pen * NIB_RATIO;
  const penLen = pen + nib;
  const ax = Math.cos(LEAN_AZ) * Math.sin(LEAN);
  const ay = Math.sin(LEAN_AZ) * Math.sin(LEAN);
  const az = Math.cos(LEAN);
  fx.mesh({
    name: 'pen', geometry: 'column', size: pen, rot: LEAN_AZ, tilt: LEAN,
    pos: [ax * nib * 0.82, ay * nib * 0.82, az * nib * 0.82],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.04,
    fallback: {
      shape: penFallback,
      spec: {
        pos: [Math.sin(LEAN) * penLen * 0.5, Math.cos(LEAN) * penLen * 0.5],
        rot: -LEAN,
        size: [pen * 0.733, penLen * 0.52],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { slit: 0.55 },
      },
    },
  });
  fx.mesh({
    name: 'pen', geometry: 'ring3', size: 0.245 * pen, rot: LEAN_AZ, tilt: LEAN,
    pos: [ax * nib * 0.95, ay * nib * 0.95, az * nib * 0.95],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.7, emissive: 0.14,
    fallback: 'none',
  });
  fx.mesh({
    name: 'pen', geometry: 'spikes', size: nib, rot: LEAN_AZ, tilt: LEAN + Math.PI,
    pos: [ax * nib, ay * nib, az * nib],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.18,
    fallback: 'none',
  });

  // The ink swashes: each lies flat on the page plane, fanning left from the nib, and retracts along its spine.
  const fanCentre = Math.PI + fx.rand.range(-0.12, 0.12);
  for (let i = 0; i < n; i++) {
    const lane = n === 1 ? 0.5 : i / (n - 1);
    const ang = fanCentre + (lane - 0.5) * FAN + fx.rand.range(-0.11, 0.11);
    const rf = fx.rand.range(0.55, 1.0);
    const strokeReach = R * rf;
    const Sx = strokeReach / SPINE;
    const bowSign = fx.rand.sign();
    const bow = curl * bowSign * fx.rand.range(0.7, 1.0);
    const tw = fx.rand.range(0.25, 0.55);
    const pWeight = (wWorld * 0.5) / Sx;
    const rbQ = Math.min(0.09, pWeight * (0.30 + 0.45 * bead));
    const needY = (0.62 + 0.26 * tw) * Math.abs(bow) + pWeight + rbQ;
    const tall = Math.max(0.9, needY * 1.1);
    const Sy = Sx * tall;
    const writeDelay = calm ? 0 : fx.rand.range(0, WRITE_PAD);
    const pullDelay = fx.rand.range(0, PULL_SPREAD);
    const wStart = T0 + writeDelay;
    const pStart = pullBase + pullDelay;
    const pEnd = pStart + tPull;
    const reachAt = (t: number): number => {
      if (calm) return 1 - ease.inOut(clamp01((t - pStart) / tPull));
      const written = ease.outCubic(clamp01((t - wStart) / tWrite));
      const pulled = ease.in(clamp01((t - pStart) / tPull));
      return written * (1 - pulled);
    };
    const strokeDur = Math.max(0.05, pEnd - T0);
    fx.shape(inkStroke, {
      name: 'strokes', at: T0, dur: strokeDur,
      pos: [Math.cos(ang) * X0 * Sx, Math.sin(ang) * X0 * Sx],
      size: [Sx, Sy],
      rot: ang,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
      p: { weight: pWeight, reach: (u: number) => reachAt(T0 + u * strokeDur), bow, twist: tw, bead, dry: 0.55, tall },
    });
  }

  // Ink droplets: a 3D box of drops hovering over the written area, each sinking to the page while it is drawn in.
  const flecksAt = pullBase - 0.05;
  const flecksEmit = tPull * 0.72 + 0.05;
  fx.field({
    name: 'flecks', sprite: 'drop', at: flecksAt, emit: flecksEmit,
    count: Math.max(1, Math.round(flecks * fx.intensity)),
    life: [0.4, 0.56],
    from3d: { shape: 'box', w: 1.8 * R, h: 2.1 * R, d: 0.18 * k, at: [-0.72 * R, 0, 0.14] },
    space: 'ground',
    speed: [0.08, 0.4], drag: 2.2,
    gravityZ: -0.55, dragZ: 1.4,
    size: [0.08 * k, 0.14 * k],
    sizeOver: u => 1 - 0.4 * u * u,
    color: ['accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.14, 1], [0.76, 1], [1, 0]),
    pull: { to: [0, 0], over: u => u * u * u },
    glow: 0.6,
  });

  // A wet bead of ink swells at the nib as the ink returns and is swallowed at the end.
  const beadAt = pullBase - 0.05;
  const beadDur = lastPullEnd + 0.14 - beadAt;
  const beadR = (0.07 + 0.09 * bead) * k;
  fx.shape(inkBead, {
    name: 'bead', at: beadAt, dur: beadDur,
    pos: [0, 0.05 * k],
    size: (u: number) => {
      const t = beadAt + u * beadDur;
      const grow = 0.35 + 0.65 * ease.out(clamp01((t - beadAt) / Math.max(0.05, lastPullEnd - beadAt)));
      const snap = 1 - ease.in(clamp01((t - lastPullEnd) / 0.14));
      return beadR * grow * snap;
    },
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.4,
    p: { crown: 0.7 },
  });

  // A ripple on the page where the last of the ink snaps into the nib.
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: lastPullEnd - 0.02, dur: 0.3,
    size: 0.92 * k,
    color: 'primary', color2: 'accent', glow: 0.35,
    alpha: (u: number) => 1 - u * u,
    p: { radius: ramp(0.18, 0.94, ease.outCubic), width: ramp(0.22, 0.03, ease.out), bloom: 0.6 },
  });

  fx.sound('whoosh', { at: T0, pitch: calm ? 0.9 : 1.05, volume: 0.2 });
  fx.sound('sweep', { at: pullBase, pitch: calm ? 0.85 : 1.12, volume: 0.34 });
  fx.sound('drip', { at: lastPullEnd, pitch: 1.05, volume: 0.36 });
}

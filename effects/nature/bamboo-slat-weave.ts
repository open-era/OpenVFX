import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { bambooNodes, bambooSlat, cordKnot } from '../../shapes/bamboo-slat.ts';

type Params =
  | 'count' | 'span' | 'height' | 'cordWidth' | 'wave' | 'knotSize' | 'threadTime' | 'withdrawTime' | 'motes';

/** One weaving period in seconds: a multiple of 1/3 s so the stepped themes hold whole drawings. */
const DURATION = 3;
/** Quiet beat before the cord's leading knot enters. Longer than the release, so no new cycle grows while ending. */
const LEAD = 0.45;
/** How far past the outermost slat centre each end of the cord runs. */
const LOOSE = 0.46;
/** Half the 3D weave offset: slats alternate this far in front of and behind the cord's plane. */
const DEPTH = 0.2;
/** Screen height of a slat of height 1 in the 2D view: the column mesh stands upright, tilted 30 degrees. */
const RISE = 0.866;

/** Smooth 0..1 ramp between edges a and b. */
function ramp01(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** One builder for the playing loop and the calm reduced-motion still of the finished weave. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flatSolid = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const count = Math.max(3, Math.min(6, Math.round(p.count)));
  const H = p.height;
  // The column mesh is a cane with radius 0.22 of its height, so a slat's screen half-width follows its height.
  const r = 0.22 * H;
  // Keep the canes from overlapping at any mix of count, span and height: spacing never drops below 1.16 diameters.
  const spacing = Math.max((2 * p.span) / (count - 1), r * 2 * 1.16);
  const halfSpan = (spacing * (count - 1)) / 2;
  const x0 = -(halfSpan + r + LOOSE);
  const x1 = halfSpan + r + LOOSE;
  const width = p.cordWidth * k;
  const knot = p.knotSize * k;
  // The cord runs across the middle of the slats' screen height.
  const sh = RISE * H;
  const yC = sh * 0.5;
  const waveAmp = p.wave;
  const cycles = Math.max(1, (x1 - x0) / (2 * spacing));
  const wavePhase = fx.rand.range(0, TAU);

  const threadEnd = LEAD + p.threadTime;
  const withdrawStart = Math.max(threadEnd + 0.12, DURATION - p.withdrawTime);
  const withdrawDur = Math.max(0.08, DURATION - withdrawStart);

  // The cord's leading head sweeps across while threading, then holds at the far end; the tail follows to clear it.
  const headAt = (t: number): number => {
    if (calm) return 1;
    if (t <= LEAD) return 0;
    if (t < threadEnd) return ease.inOut((t - LEAD) / (threadEnd - LEAD));
    return 1;
  };
  const tailAt = (t: number): number => {
    if (calm) return 0;
    if (t <= withdrawStart) return 0;
    return ease.inOut(clamp01((t - withdrawStart) / withdrawDur));
  };
  const headU = (u: number): number => headAt(u * DURATION);
  const tailU = (u: number): number => tailAt(u * DURATION);
  const pathAt = (s: number): [number, number] => [
    x0 + (x1 - x0) * s,
    yC + waveAmp * Math.sin(TAU * cycles * s + wavePhase),
  ];
  const closeLayer = { size: (e: number): number => 1 - e };

  // ---- 1. In soft styles a faint shadow pools on the floor beneath the slats, lying flat in the ground plane.
  if (!flatSolid) {
    fx.shape(disc, {
      name: 'slats', space: 'ground', dur: DURATION, loop: true,
      pos: [0, 0.02], size: [halfSpan + r + 0.3, 0.36 * k],
      color: 'secondary', color2: 'secondary', alpha: 0.34, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.4 },
      close: closeLayer,
    });
  }

  // ---- 2. Cord laid behind every slat: one ribbon of the full weave path, revealed up to the head and cleared
  // from the tail, so it seems to dive behind the slats it passes under.
  fx.ribbon({
    name: 'cord', dur: DURATION, loop: true, segments: 64,
    path: (s) => pathAt(s),
    head: headU, tail: tailU, width, taper: () => 1, color: 'accent', alpha: 1, glow: 0.32,
    close: closeLayer,
  });

  // ---- 3. The bound knot at the cord's leading end, drawn behind the slats so a slat hides it while the cord
  // passes under. An over-copy is drawn in front of the slats while the knot crosses one of the over slats.
  const slatX: number[] = [];
  const knotSizeAt = (u: number): number => {
    if (calm) return knot;
    const h = headU(u);
    const t = tailU(u);
    const appear = clamp01(h * 14);
    const leave = clamp01((1 - t) * 7);
    return knot * appear * leave;
  };
  const knotOverAt = (u: number): number => {
    if (calm) return 0;
    const [hx] = pathAt(headU(u));
    let gate = 0;
    for (let i = 0; i < count; i += 2) {
      const sx = slatX[i];
      if (sx !== undefined) gate = Math.max(gate, 1 - ramp01(r * 0.9, r * 1.04, Math.abs(hx - sx)));
    }
    return gate;
  };
  const drawKnot = (size: (u: number) => number): void => {
    fx.shape(cordKnot, {
      name: 'cord', dur: DURATION, loop: true,
      pos: (u) => pathAt(headU(u)), size,
      color: 'core', color2: 'accent', color3: 'primary',
      glow: soft ? 0.55 : 0.12, close: closeLayer,
    });
  };
  drawKnot(knotSizeAt);

  // ---- 4. The row of bamboo slats: each a column mesh standing on the floor, alternating in front of and behind
  // the cord's plane, with the shaped bamboo fallback for 2D hosts.
  for (let i = 0; i < count; i += 1) {
    const over = i % 2 === 0;
    const h = H * (1 + 0.02 * fx.rand.range(-1, 1));
    const x = -halfSpan + i * spacing + fx.rand.range(-0.01, 0.01);
    const away = (over ? 1 : -1) * DEPTH + fx.rand.range(-0.02, 0.02);
    slatX.push(x);
    const rw = 0.22 * h;
    const halfH = 0.543 * h;
    fx.mesh({
      name: 'slats', geometry: 'column', dur: DURATION, loop: true, size: h, pos: [x, away, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.08, alpha: 1,
      close: closeLayer,
      fallback: {
        shape: bambooSlat,
        spec: {
          pos: [x, 0.433 * h], size: [rw, halfH],
          color: 'secondary', color2: 'primary', color3: 'accent',
          glow: soft ? 0.15 : 0.04,
          p: { aspect: rw / halfH, nodes: 3 },
        },
      },
    });
  }

  // ---- 5. Raised bamboo node rings wrapping the canes, drawn together in one quad over the slats.
  fx.shape(bambooNodes, {
    name: 'slats', dur: DURATION, loop: true,
    pos: [0, yC + 0.02],
    size: [halfSpan + r + 0.06, yC + 0.2],
    color: 'secondary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0.04,
    p: {
      n: count, x0: -halfSpan, step: spacing, rw: r, sh, depth: DEPTH, cy: yC + 0.02,
      thick: r * 0.16, dip: r * 0.11,
    },
    close: closeLayer,
  });

  // ---- 6. Over-pieces: while the cord passes over a slat, a short copy of the same cord is drawn in front of it.
  const sOf = (x: number): number => clamp01((x - x0) / (x1 - x0));
  for (let i = 0; i < count; i += 2) {
    const sx = slatX[i] ?? 0;
    const sa = sOf(sx - r - 0.015);
    const sb = sOf(sx + r + 0.015);
    const band = Math.max(1e-4, sb - sa);
    fx.ribbon({
      name: 'cord', dur: DURATION, loop: true, segments: 12,
      path: (t) => pathAt(sa + band * t),
      head: (u) => clamp01((headU(u) - sa) / band),
      tail: (u) => clamp01((tailU(u) - sa) / band),
      width, taper: () => 1, color: 'accent', alpha: 1, glow: 0.32,
      close: closeLayer,
    });
  }
  // The knot in front of the over slats only while it crosses one of them.
  drawKnot((u) => knotSizeAt(u) * knotOverAt(u));

  // ---- 7. Drifting bamboo dust motes filling a shallow volume around the slats, added light with real gravity.
  const motes = p.motes;
  if (motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity,
      life: [1, 1.5], from3d: { shape: 'box', w: halfSpan * 2 + 1.1, h: 1.6, d: 0.7, at: [0, 0.85, 0] },
      speed: [0.02, 0.1], gravity: 0.3, drag: 1, dragZ: 1,
      size: [0.032, 0.065], sizeOver: (u) => 0.7 + 0.3 * u, alphaOver: fade(0.2, 0.45),
      color: ['core', 'accent', 'primary'], glow: 0.5,
      close: closeLayer,
    });
  }

  fx.sound('sweep', { at: LEAD, pitch: 1.22, volume: 0.2 });
  fx.sound('click', { at: withdrawStart, pitch: 1.3, volume: 0.12 });
}

export default defineEffect({
  id: 'nature.bamboo-slat-weave',
  title: 'String threading through bamboo slats',
  category: 'nature',
  use: 'Place a row of upright bamboo slats where a cord should be laced over and under them, such as a bamboo blind, a fence repair or a craft station.',
  find: {
    en: ['string threading through bamboo slats', 'cord weaving over and under bamboo slats', 'thread laced through bamboo reeds', 'bamboo slat lacing', 'string woven through bamboo screen'],
    zh: ['绳子穿过竹条', '细绳穿梭竹片', '竹条穿绳编织', '绳子上下穿过竹排'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.4,
  attack: 0.06,
  extent: 3.3,
  extentMax: 4.35,
  center: [0, 0.72],
  kind: 'cord',
  objects: ['slats'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of bamboo slats in the row.' },
    span: { default: 2.15, min: 1.6, max: 2.9, about: 'Half-width across the row of slats, centre to outer slat.' },
    height: { default: 1.7, min: 1.3, max: 2.0, about: 'Height of each bamboo slat.' },
    cordWidth: { default: 0.3, min: 0.2, max: 0.4, about: 'Thickness of the threading cord.' },
    wave: { default: 0.13, min: 0, max: 0.26, about: 'How far the cord wanders up and down as it crosses; 0 for a straight cord.' },
    knotSize: { default: 0.28, min: 0.18, max: 0.4, about: 'Radius of the bound knot at the cord end.' },
    threadTime: { default: 1.2, min: 0.8, max: 1.7, about: 'Seconds the cord takes to thread across the slats.' },
    withdrawTime: { default: 0.7, min: 0.4, max: 0.9, about: 'Seconds the cord takes to pull through and clear.' },
    motes: { default: 5, min: 0, max: 12, about: 'Drifting bamboo dust motes per second; 0 for none.' },
  },
  variants: {
    greenStems: {
      about: 'Six fresh green bamboo stems bound with a pale straw-coloured cord.',
      colors: ['#8fd67a', '#3f8f4a', '#efe2ae', '#fffbe8'],
      params: { count: 6, span: 2.6, height: 1.5, cordWidth: 0.22, wave: 0.1 },
    },
    goldenLacquer: {
      about: 'Five tall golden-lacquered reeds bound with a thick vermilion cord.',
      colors: ['#ffd27a', '#d98a2b', '#ff5a36', '#fff0c8'],
      params: { count: 5, span: 2.4, height: 1.8, cordWidth: 0.32, wave: 0.14, knotSize: 0.34 },
    },
    swiftLace: {
      about: 'Three widely spaced slats laced quickly with a thin pale thread for a brisk craft loop.',
      colors: ['#b9d6e2', '#4a6e80', '#f0e4be', '#ffffff'],
      params: { count: 3, span: 1.8, height: 1.5, cordWidth: 0.2, wave: 0.04, threadTime: 0.8, withdrawTime: 0.4 },
    },
    festiveWeave: {
      about: 'Six close golden reeds woven with a fat red-gold cord that takes its time.',
      colors: ['#ffe08a', '#d8a03c', '#e63a2c', '#fff1c4'],
      params: { count: 6, span: 2.9, height: 1.7, cordWidth: 0.36, wave: 0.16, knotSize: 0.36, threadTime: 1.6, withdrawTime: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

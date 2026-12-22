import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, RngLike } from '../../core/types.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'gapWidth' | 'gapHeight' | 'peaks' | 'rise' | 'span' | 'snow' | 'openTime' | 'curl' | 'wisps' | 'motes';

/** Total play length in seconds. */
const D = 2.4;
/** Seconds the bright seam takes to cut from the bottom of the air to the top. */
const T_SEAM = 0.24;
/** Seconds before the seam starts to part. */
const T_OPEN0 = 0.08;
/** Seconds the healed air takes to seal at the end. */
const T_CLOSE = 0.72;
/** Depth the main range stands at (away is positive into the scene). */
const AWAY = 0.16;
/** Height share of a peak's shoulder ring and its radius share. */
const MID_H = 0.42;
const MID_R = 0.62;
/** Depth of a peak's base as a share of its width radius. */
const RD_R = 1;

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };
type Peak = { cx: number; cy: number; rx: number; rd: number; h: number; turn: number; lean: number };

/** A row of faceted summits laid across the range, seeded so two plays never show the same ridge line. */
function makePeaks(rand: RngLike, count: number, span: number, rise: number, away: number): Peak[] {
  const n = Math.max(2, Math.round(count));
  const rx = (span * 1.6) / Math.max(1, n - 1);
  const reach = Math.max(0, span - rx);
  const list: Peak[] = [];
  for (let i = 0; i < n; i += 1) {
    const q = (i / (n - 1)) * 2 - 1;
    const env = 0.48 + 0.52 * Math.pow(1 - Math.abs(q), 0.7);
    const cx = q * reach + rand.range(-0.04, 0.04) * span;
    const cy = away + rand.range(-0.09, 0.09) * span;
    const turn = rand.range(0, TAU);
    const h = rise * env * rand.range(0.9, 1.07);
    list.push({ cx, cy, rx: rx * rand.range(0.84, 1.1), rd: rx * RD_R, h, turn, lean: rand.range(-0.16, 0.16) * rx });
  }
  return list;
}

/** The ridge radius of a peak at height z, matching its faceted profile. */
function peakRadius(p: Peak, z: number): number {
  const mid = p.h * MID_H;
  return z <= mid
    ? p.rx * (1 - (1 - MID_R) * (z / mid))
    : p.rx * MID_R * (1 - (z - mid) / Math.max(0.001, p.h - mid));
}

/** One closed, faceted 3D massif of peaks standing on the floor, local axes right/away/up. */
function rangeSolid(peaks: Peak[], sides: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  for (const p of peaks) {
    const base: number[] = [];
    const mid: number[] = [];
    for (let j = 0; j < sides; j += 1) {
      const a = p.turn + (j / sides) * TAU;
      base.push(add(p.cx + p.rx * Math.cos(a), p.cy + p.rd * Math.sin(a), 0));
    }
    for (let j = 0; j < sides; j += 1) {
      const a = p.turn + ((j + 0.28) / sides) * TAU;
      const jag = MID_R + 0.07 * Math.sin(j * 2.3 + p.turn);
      mid.push(add(p.cx + p.rx * jag * Math.cos(a), p.cy + p.rd * jag * Math.sin(a), p.h * (MID_H + 0.05 * Math.cos(j * 1.9 + p.turn))));
    }
    const apex = add(p.cx + p.lean, p.cy + p.lean * 0.4, p.h);
    const centre = add(p.cx, p.cy, 0);
    for (let j = 0; j < sides; j += 1) {
      const k = (j + 1) % sides;
      const bj = base[j] as number;
      const bk = base[k] as number;
      const mj = mid[j] as number;
      const mk = mid[k] as number;
      indices.push(bj, bk, mk, bj, mk, mj, mj, mk, apex, centre, bk, bj);
    }
  }
  return { kind: 'custom', positions, indices };
}

/** Jagged snow caps hugging the upper summits above a zigzag snowline. */
function snowSolid(peaks: Peak[], snowFrac: number, sides: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  for (const p of peaks) {
    const z0 = p.h * (1 - clamp01(snowFrac));
    const ring: number[] = [];
    for (let j = 0; j < sides; j += 1) {
      const a = p.turn + ((j + 0.28) / sides) * TAU;
      const tooth = j % 2 === 0 ? 0.07 : -0.13;
      const z = clamp01((z0 + tooth * (p.h - z0)) / Math.max(0.001, p.h)) * p.h;
      const r = Math.max(peakRadius(p, z) * 1.075, p.rx * 0.035);
      ring.push(add(p.cx + r * Math.cos(a), p.cy + r * RD_R * Math.sin(a), z + 0.004));
    }
    const apex = add(p.cx + p.lean, p.cy + p.lean * 0.4, p.h + 0.006);
    for (let j = 0; j < sides; j += 1) {
      const k = (j + 1) % sides;
      indices.push(ring[j] as number, ring[k] as number, apex);
    }
  }
  return { kind: 'custom', positions, indices };
}

function buildTear(fx: Fx<Params>): void {
  const { gapWidth, gapHeight, peaks: peakCount, rise, span, snow, openTime, curl, wisps, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const tClose0 = Math.max(T_OPEN0 + openTime + 0.22, D - T_CLOSE);
  const tCloseSpan = D - tClose0;
  const opening = (t: number): number => ease.smooth(clamp01((t - T_OPEN0) / Math.max(0.05, openTime)));
  const closing = (t: number): number => ease.smooth(clamp01((t - tClose0) / Math.max(0.05, tCloseSpan)));
  /** 0 before the tear parts, 1 when the gap is fully open, 0 again once the air heals. */
  const openAt = (t: number): number => opening(t) * (1 - closing(t));
  const openU = (u: number): number => openAt(u * D);
  const closeU = (u: number): number => closing(u * D);
  /** Scale for the revealed solids and lights: vanishes once the gap is nearly shut, before quads go sub-pixel. */
  const revealU = (u: number): number => {
    const v = ease.smooth(clamp01((openU(u) - 0.05) / 0.95));
    return v < 0.06 ? 0 : v;
  };
  const ribbonAlpha = (u: number): number => 1 - ease.in(clamp01((u - 0.84) / 0.11));
  const seamHead = (u: number): number => ease.out(clamp01((u * D) / T_SEAM));

  // ---- the mountain range, solid 3D massifs standing on the floor behind the tear
  const fitSpan = Math.min(span, gapWidth * 0.88);
  const mainPeaks = makePeaks(fx.rand, peakCount, fitSpan, rise, AWAY);
  const snowFrac = clamp01(0.2 + 0.6 * snow);
  // Draw the outer summits first so the tallest middle peak reads in front.
  const mid = (mainPeaks.length - 1) / 2;
  const ordered = mainPeaks
    .map((p, i) => ({ p, far: Math.abs(i - mid) }))
    .sort((a, b) => b.far - a.far)
    .map((e) => e.p);
  const snowCaps = snowSolid(mainPeaks, snowFrac, 6);

  // Warm light pouring out of the opened air, behind the peaks.
  const glowSize: readonly [(u: number) => number, (u: number) => number] = [
    (u: number) => gapWidth * k * revealU(u) * 1.02,
    (u: number) => gapHeight * k * revealU(u) * 0.95,
  ];
  if (soft) {
    fx.shape(glow, {
      name: 'tear', pos: [0, gapHeight, -0.04], facing: 'upright', size: glowSize,
      color: 'accent', color2: 'primary', glow: 0.45, alpha: 1,
      p: { radius: 1, power: 2.2 },
    });
  }

  // Ground mist at the foot of the revealed range; flat themes take a solid contact ellipse.
  if (soft) {
    fx.shape(glow, {
      name: 'mist', space: 'ground', pos: [0, 0.16, 0.006],
      size: [u => fitSpan * k * 1.5 * revealU(u), u => fitSpan * k * 0.68 * revealU(u)],
      color: 'secondary', color2: 'primary', glow: 0.45, alpha: 1,
      p: { radius: 0.96, power: 1.7 },
    });
  } else {
    fx.shape(disc, {
      name: 'mist', space: 'ground', pos: [0, 0.1, 0.006],
      size: [u => fitSpan * k * 1.28 * revealU(u), u => fitSpan * k * 0.44 * revealU(u)],
      color: 'secondary', color2: 'primary', glow: 0, alpha: 1,
      p: { radius: 0.92, hole: -0.1, bloom: 0.2 },
    });
  }

  // Snowcaps sit just outside the rock faces, drawn before the rock so flat views show them between the peaks.
  fx.mesh({
    name: 'snow', geometry: snowCaps, pos: [0, 0, 0], size: u => k * revealU(u),
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.6, emissive: 0.3, fallback: 'none',
  });
  for (const peak of ordered) {
    fx.mesh({
      name: 'peaks', geometry: rangeSolid([peak], 6), pos: [0, 0, 0], size: u => k * revealU(u),
      color: 'accent', color2: 'primary', color3: 'secondary',
      rim: 0.5, emissive: 0.14, fallback: 'none',
    });
  }

  // ---- the torn air: a jagged vertical seam that splits into two peeling lips
  const seedA = fx.rand.range(0, TAU);
  const seedB = fx.rand.range(0, TAU);
  const seedC = fx.rand.range(0, TAU);
  const profile = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.85);
  const jag = (s: number, side: number): number =>
    1 + 0.11 * Math.sin(s * 21 + seedA + side * 1.7) + 0.075 * Math.sin(s * 37 + seedB - side * 2.3)
    + 0.045 * Math.sin(s * 59 + seedC + side * 0.9);
  const bottom = 0.02;
  const top = gapHeight * 2;
  const lipY = (s: number): number => bottom + (top - bottom) * s;

  for (const side of [-1, 1] as const) {
    // Wide, dark peeled-back air flanking each lip.
    fx.ribbon({
      name: 'flaps', segments: 28, dur: D,
      head: seamHead,
      path: (s, u) => {
        const op = openU(u);
        const p = profile(s);
        return [
          side * gapWidth * op * p * (jag(s, side) + 0.16 + 0.12 * curl),
          lipY(s),
          0.06 + curl * op * 0.1 * p,
        ];
      },
      width: u => (0.24 + 0.08 * curl) * k * Math.pow(openU(u), 0.85),
      taper: s => Math.pow(clamp01(Math.sin(Math.PI * clamp01(s))), 0.55),
      color: ['secondary', 'primary', 'secondary'], glow: 0.24, alpha: ribbonAlpha,
    });
    // Bright torn rim peeling toward the viewer.
    fx.ribbon({
      name: 'tear', segments: 32, dur: D,
      head: seamHead,
      path: (s, u) => {
        const op = openU(u);
        const p = profile(s);
        return [
          side * gapWidth * op * p * jag(s, side),
          lipY(s),
          0.2 + curl * op * (0.14 + 0.32 * p),
        ];
      },
      width: u => 0.075 * k * (0.38 + 0.62 * Math.min(1, openU(u) * 2.5)) * (1 - closeU(u)),
      taper: s => Math.pow(clamp01(Math.sin(Math.PI * clamp01(s))), 0.45),
      color: ['primary', 'core', 'accent'], glow: 0.85, alpha: ribbonAlpha,
    });
  }

  // ---- air torn loose and streaming through the gap in 3D
  const openEmit = Math.max(0.25, Math.min(openTime * 0.95, D - 0.06 - 0.72));
  fx.field({
    name: 'wisps', sprite: 'spark', at: 0.06, emit: openEmit,
    count: Math.max(1, Math.round(wisps * fx.intensity)),
    life: [0.35, 0.68],
    from3d: { shape: 'box', at: [0, gapHeight, 0.2], w: gapWidth * 1.45, h: gapHeight * 1.45, d: 0.16 },
    speed: [0.35, 1.1], gravity: -0.22, drag: 2.3,
    size: [0.03, 0.075], aspect: [1.8, 4],
    sizeOver: keys([0, 0.45], [0.16, 1], [0.72, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
    flow: { strength: 0.24, z: 0.2, scale: 0.7, scroll: 0.8 },
  });

  // ---- snow motes drifting off the revealed summits and settling on the floor
  const moteEmit = Math.max(0.25, Math.min(0.92, D - 0.04 - 0.24 - 0.95));
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.24, emit: moteEmit,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.55, 0.95],
    from3d: { shape: 'box', at: [0, rise * 0.82, AWAY - 0.05], w: fitSpan * 1.6 * k, h: rise * 0.9, d: 0.45 },
    speed: [0.06, 0.3], gravity: 0.8, drag: 0.5,
    size: [0.028, 0.065],
    sizeOver: keys([0, 0.35], [0.15, 1], [0.78, 0.65], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.85,
    flow: { strength: 0.16, z: 0.1, scale: 0.5, scroll: 0.6 },
  });

  fx.feel({ at: 0.08, shake: 0.07 });
  fx.sound('whoosh', { at: 0.04, volume: 0.5, pitch: 1.2 });
  fx.sound('rise', { at: T_OPEN0 + openTime * 0.35, volume: 0.42, pitch: 0.95 });
  fx.sound('shimmer', { at: tClose0, volume: 0.26, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.torn-air-gap-mountain',
  title: 'Torn air revealing a mountain',
  category: 'ambient',
  use: 'Play where a hidden vista opens in mid-air: a vertical tear rips the air apart to reveal snowy mountain peaks, then seals again.',
  find: {
    en: ['torn air gap revealing mountain', 'tear in the air opens to mountains', 'air rips open on a peak vista', 'sky slit reveals snowy range', 'rift in the air opens a mountain'],
    zh: ['撕裂空气露出山脉', '空中裂口显现雪山', '天空裂开露出山峰', '裂隙中看见群山'],
  },
  events: ['spell.cast', 'spawn', 'level.start'],
  timing: 'once',
  duration: D,
  center: [0, 1.5],
  extent: 2,
  extentMax: 2.5,
  kind: 'peel',
  objects: ['peaks', 'snow'],
  params: {
    gapWidth: { default: 1.32, min: 0.92, max: 1.72, about: 'Half-width of the opened air gap.' },
    gapHeight: { default: 1.34, min: 1.1, max: 1.88, about: 'Half-height of the tear, measured from the floor.' },
    peaks: { default: 5, min: 3, max: 7, about: 'Number of summits in the revealed range.' },
    rise: { default: 1.78, min: 1.1, max: 2.0, about: 'Height of the tallest summit.' },
    span: { default: 1.02, min: 0.72, max: 1.32, about: 'Half-width of the mountain range; narrow gaps trim it.' },
    snow: { default: 0.45, min: 0.22, max: 0.82, about: 'How far the snowcaps reach down each summit.' },
    openTime: { default: 0.85, min: 0.5, max: 1.25, about: 'Seconds the tear takes to rip fully open.' },
    curl: { default: 1, min: 0.45, max: 1.5, about: 'How far the torn lips curl toward the viewer.' },
    wisps: { default: 28, min: 10, max: 52, about: 'Air wisps streaming out of the torn gap.' },
    motes: { default: 34, min: 12, max: 64, about: 'Snow motes drifting off the revealed peaks.' },
  },
  variants: {
    coldPeak: {
      about: 'A tall icy range unfolds slowly behind a wide blue tear.',
      colors: ['#9fd9ff', '#2f5a9e', '#6fb8ff', '#ffffff'],
      params: { rise: 1.95, gapHeight: 1.7, snow: 0.72, openTime: 1.1, wisps: 20 },
    },
    quickRip: {
      about: 'A fast rip tears wide over a warm dawn range with only a few wisps.',
      colors: ['#ffd27a', '#8a3556', '#ff9a5a', '#fff1cf'],
      speed: 1.35,
      params: { openTime: 0.5, gapWidth: 1.62, gapHeight: 1.28, curl: 0.65, wisps: 12, motes: 16, peaks: 4, snow: 0.36 },
    },
    miniVista: {
      about: 'A small close-up tear opens on three low hills for a quiet dialogue beat.',
      scale: 0.7,
      params: { gapWidth: 0.95, gapHeight: 1.12, rise: 1.15, span: 0.72, peaks: 3, wisps: 12, motes: 14, snow: 0.3, curl: 0.6 },
    },
    darkRift: {
      about: 'Many jagged violet peaks show through a wide, strongly curled rift.',
      colors: ['#b48cff', '#2e1457', '#6b3fb8', '#fdf3ff'],
      params: { peaks: 7, curl: 1.45, gapWidth: 1.55, rise: 1.5, snow: 0.28, motes: 50, wisps: 46, openTime: 0.95 },
    },
  },
  build: buildTear,
});

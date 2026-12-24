import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';

type Params = 'columns' | 'height' | 'girth' | 'passes' | 'trailLength' | 'trailWidth' | 'depth';

/** Pillars take their body colour in turn, so a list of colours gives the colonnade its full palette. */
const BODY_ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];

/** One beat: 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop cleanly. */
const PERIOD = 2;
const RELEASE = 0.5;
/** Half-width of the sweep, in units: a pillar enters at -SWEEP and leaves at +SWEEP. */
const SWEEP = 2.25;
/** Furthest left a streak tail reaches, in units, so every tip stays inside the frame. */
const TAIL_LIMIT = 2.55;
/** Share of the sweep over which a pillar fades in at the left and out at the right edge. */
const EDGE = 0.1;
/** Sliver of the sweep around the wrap point where nothing is drawn, hiding the loop seam. */
const DEAD = 0.025;
const LATHE_SEG = 12;
const RIB_SEG = 16;
/** Streak heights as shares of a pillar's height: the main band and the thinner bright line above it. */
const MAIN_Y = 0.42;
const LINE_Y = 0.66;
/** Thickness of the thin line as a share of the main band's thickness. */
const LINE_W = 0.5;

const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};
const frac = (v: number): number => v - Math.floor(v);
/** On stop every layer shrinks and fades to nothing by 85% of the release, so nothing lingers at the end. */
const CLOSE = { size: keys([0, 0.85], [1, 0]), alpha: keys([0, 0.85], [1, 0]) };

/** Lathe profile of a pillar: stepped base, straight shaft and modestly flared capital; unit tall, radii scaled by girth. */
function pillarProfile(girth: number): Vec2[] {
  const r = (v: number): number => v * girth;
  return [
    [0, 0], [r(0.125), 0], [r(0.125), 0.04], [r(0.10), 0.065], [r(0.082), 0.10],
    [r(0.074), 0.5], [r(0.068), 0.86], [r(0.082), 0.895], [r(0.115), 0.925], [r(0.115), 1], [0, 1],
  ];
}

interface Column {
  phase: number;
  lane: number;
  height: number;
  trail: number;
  off: number;
  yMain: number;
  yLine: number;
  body: Role;
  shade: Role;
  rim: Role;
  colX: (u: number) => number;
  vis: (u: number) => number;
  len: (u: number) => number;
}

/** Shared builder for the full and reduced-motion builds, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(2, Math.round(fx.p.columns));
  const height = fx.p.height;
  const girth = fx.p.girth;
  const passes = Math.max(1, Math.round(fx.p.passes));
  const trailLen = fx.p.trailLength;
  const trailW = fx.p.trailWidth;
  const depth = fx.p.depth;
  const layerDur = calm ? PERIOD : PERIOD / passes;
  const geometry = { kind: 'lathe' as const, profile: pillarProfile(girth), segments: LATHE_SEG };

  // Seeded depth lanes: evenly spaced slots, shuffled and nudged so every play lines up its own colonnade.
  const lanes: number[] = [];
  for (let i = 0; i < count; i += 1) lanes.push(count > 1 ? ((i / (count - 1)) * 2 - 1) * depth : 0);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const swap = lanes[i]!;
    lanes[i] = lanes[j]!;
    lanes[j] = swap;
  }
  const laneStep = count > 1 ? (2 * depth) / (count - 1) : 0;
  const laneAt = lanes.map((lane) => Math.max(-depth, Math.min(depth, lane + fx.rand.range(-0.3, 0.3) * laneStep)));

  // Fade in near the left edge, fade out near the right edge, and draw nothing in the sliver around the wrap.
  const fade = (p: number): number => smooth((p - DEAD) / (EDGE - DEAD)) * smooth((1 - DEAD - p) / (EDGE - DEAD));
  // A streak grows behind a pillar as it enters and tucks away before the pillar leaves.
  const stretch = (p: number): number => smooth((p - DEAD) / 0.18) * smooth((0.975 - p) / 0.11);

  const columns: Column[] = [];
  for (let i = 0; i < count; i += 1) {
    const phase = frac((i + fx.rand.range(-0.28, 0.28)) / count);
    const lane = laneAt[i]!;
    const hc = height * fx.rand.range(0.9, 1.02);
    const tlen = trailLen * fx.rand.range(0.88, 1.06);
    const off = fx.rand.range(-0.3, 0.3);
    const yMain = hc * (MAIN_Y + fx.rand.range(-0.05, 0.05));
    const yLine = hc * (LINE_Y + fx.rand.range(-0.06, 0.06));
    const fixedX = SWEEP * 0.68 * (2 * ((i + 0.5 + off) / count) - 1);
    columns.push({
      phase,
      lane,
      height: hc,
      trail: tlen,
      off,
      yMain,
      yLine,
      body: BODY_ROLES[i % 3]!,
      shade: BODY_ROLES[(i + 1) % 3]!,
      rim: BODY_ROLES[(i + 2) % 3]!,
      colX: (u) => (calm ? fixedX : -SWEEP + 2 * SWEEP * frac(u + phase)),
      vis: (u) => (calm ? 1 : fade(frac(u + phase))),
      len: (u) => (calm ? tlen * 0.62 * (0.86 + 0.14 * Math.sin(TAU * (u + phase))) : tlen * stretch(frac(u + phase))),
    });
  }

  // ---- 1. Horizontal motion streaks trailing each pillar: streaks drawn first so the solid pillars stand over their heads.
  for (const col of columns) {
    const streak = (isMain: boolean): void => {
      const w = isMain ? trailW : trailW * LINE_W;
      const y = isMain ? col.yMain : col.yLine;
      fx.ribbon({
        name: isMain ? 'streaks' : 'streakLines',
        dur: layerDur,
        segments: RIB_SEG,
        path: (s, u): Vec3 => {
          const colX = col.colX(u);
          const tailX = Math.max(-TAIL_LIMIT, colX - col.len(u));
          return [tailX + (colX - tailX) * s, y, -col.lane];
        },
        width: w,
        taper: (s) => Math.pow(Math.max(0, s), isMain ? 2.0 : 2.5),
        color: isMain ? ['secondary', 'primary', 'core'] : ['accent', 'accent', 'core'],
        alpha: (u) => col.vis(u),
        glow: isMain ? 0.78 : 0.95,
        close: CLOSE,
      });
    };
    streak(true);
    streak(false);
  }

  // ---- 2. Upright pillars sweeping across the floor, each a turned solid at its own depth lane.
  for (const col of columns) {
    fx.mesh({
      name: 'columns',
      dur: layerDur,
      geometry,
      size: col.height,
      pos: (u) => [col.colX(u), col.lane, 0],
      alpha: (u) => col.vis(u),
      color: col.body,
      color2: col.shade,
      color3: col.rim,
      rim: 0.55,
      emissive: 0.2,
      fallback: 'none',
      close: CLOSE,
    });
  }

  // Rushing air while the pillars pass, swept away on stop.
  fx.sound('wind', { loop: true, volume: 0.32, pitch: 0.95 });
  fx.sound('whoosh', { when: 'stop', volume: 0.3, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.passing-columns',
  title: 'Passing columns',
  category: 'ambient',
  kind: 'trail',
  objects: ['columns'],
  use: 'Play while the camera or hero speeds past a colonnade: repeated upright pillars sweep across the floor, each leaving horizontal motion streaks trailing behind it. Place it on the ground centre.',
  find: {
    en: ['passing columns', 'passing pillars', 'rushing pillars', 'colonnade rush', 'motion streaks', 'speed pillars', 'pillars streaking past', 'columns sweeping by'],
    zh: ['掠过的柱子', '柱子残影', '冲刺柱列', '石柱掠过', '速度线柱子'],
  },
  events: ['buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 1],
  extent: 2.6,
  extentMax: 3.1,
  params: {
    columns: { default: 4, min: 2, max: 5, about: 'How many pillars pass through the stream, rounded to a whole number: 2 for a sparse pair, 5 for a crowded colonnade.' },
    height: { default: 2.1, min: 1.2, max: 2.8, about: 'Height of each pillar in units: 1.2 squat bollards, 2.8 tall columns.' },
    girth: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of the pillars as a share of the usual: 0.6 slender shafts, 1.6 stout pillars.' },
    passes: { default: 2, min: 1, max: 4, about: 'How many times a pillar crosses the frame each 2 s beat, rounded to a whole number: 1 a slow glide, 4 a fast rush.' },
    trailLength: { default: 1.35, min: 0.5, max: 2.4, about: 'Length of the horizontal streak trailing each pillar in units: 0.5 a short stub, 2.4 a long band across the frame.' },
    trailWidth: { default: 0.22, min: 0.08, max: 0.36, about: 'Thickness of the main streak band in units: 0.08 a thin thread, 0.36 a broad ribbon.' },
    depth: { default: 0.5, min: 0, max: 0.9, about: 'How far the pillars are staggered in depth, in units: 0 lines every pillar in one depth plane, 0.9 spreads them deep.' },
  },
  variants: {
    rush: {
      about: 'A quick rush: five slim pillars sweep past at top speed with short bright streaks.',
      params: { columns: 5, height: 1.8, girth: 0.78, passes: 4, trailLength: 1.2, trailWidth: 0.16, depth: 0.35 },
    },
    colonnade: {
      about: 'A slow grand colonnade: five tall pillars glide past with long sweeping bands.',
      params: { columns: 5, height: 2.5, girth: 1.15, passes: 1, trailLength: 2.2, trailWidth: 0.26, depth: 0.85 },
    },
    monolith: {
      about: 'Two massive monoliths pass alone, each throwing a thick bright streak band.',
      params: { columns: 2, height: 2.7, girth: 1.5, passes: 2, trailLength: 1.4, trailWidth: 0.32, depth: 0.15 },
    },
    ember: {
      about: 'Warm amber pillars with fiery streaks for a heated tunnel or a burning sprint.',
      colors: ['#ff7a1a', '#c43c08', '#ffd27a', '#fff3d6'],
      params: { columns: 4, height: 1.9, passes: 3, trailLength: 1.9, depth: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

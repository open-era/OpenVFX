import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { dampBrick, fernFrond } from '../../shapes/brick-ferns.ts';

type Param = 'width' | 'depth' | 'courses' | 'cols' | 'wet' | 'creep' | 'ferns' | 'frond' | 'curl' | 'grow' | 'spores' | 'dew' | 'haze';

/** Half-size of the masonry inside the brick quad, in uv. Shared with the shader so frond bases sit on its joints. */
const SPAN = 0.9;
/** Seconds the whole play lasts, including the wither at the end. */
const DURATION = 3;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/**
 * Snap a target spot in the brick layout to its nearest mortar joint, in the same running-bond uv layout the
 * shader draws. Returns the joint point in uv, so a frond rooted there emerges from the wet mortar.
 */
function jointPoint(tu: number, tv: number, courses: number, cols: number): Vec2 {
  const ch = (2 * SPAN) / courses;
  const bw = (2 * SPAN) / cols;
  const kh = Math.min(courses - 1, Math.max(1, Math.round((tv + SPAN) / ch)));
  const hu = Math.min(SPAN - 0.04, Math.max(-SPAN + 0.04, tu));
  const hv = -SPAN + kh * ch;
  const row = Math.min(courses - 1, Math.max(0, Math.floor((tv + SPAN) / ch)));
  const off = 0.5 * (row % 2);
  const j = Math.round((tu + SPAN) / bw + off);
  const vu = Math.min(SPAN - 0.05, Math.max(-SPAN + 0.05, -SPAN + (j - off) * bw));
  const vv = Math.min(SPAN - 0.06, Math.max(-SPAN + 0.06, tv));
  const dh = Math.hypot(tu - hu, tv - hv);
  const dv = Math.hypot(tu - vu, tv - vv);
  return dv < dh ? [vu, vv] : [hu, hv];
}

/** Shared builder for the full and reduced-motion versions so both stay in sync. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { width, depth, courses, cols, wet, creep, ferns, frond, curl, grow, spores, dew, haze } = fx.p as Record<Param, number>;
  const coursesR = Math.max(1, Math.round(courses));
  const colsR = Math.max(1, Math.round(cols));
  const k = Math.pow(fx.intensity, 0.25);
  const soft = fx.look.edge > 0.2;
  const drift = calm ? 0.42 : 1;
  const phase = fx.rand.range(0.4, 6.0);
  const dur = fx.duration;

  // Whole-play envelope: the damp face swells in, then the ferns wither with it to nothing before the end.
  const root = (u: number): number => k * smooth(u / 0.055) * (1 - smooth((u - 0.85) / 0.15));
  const spread = (u: number): number => smooth((u * dur - 0.2) / grow);
  const bed: readonly [((u: number) => number), ((u: number) => number)] = [
    (u: number) => width * root(u), (u: number) => depth * root(u),
  ];
  const surface = { courses: coursesR, cols: colsR, phase, span: SPAN };

  // ---- 1. The damp brick step lying in the ground plane, with wet mortar joints, stains and sheen.
  fx.shape(dampBrick, {
    name: 'bricks', space: 'ground', dur, size: bed,
    color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...surface, pass: 0, wet, front: 0 },
  });

  // ---- 2. Moss film creeping out of the mortar joints across the damp bricks, overtaking brick by brick.
  fx.shape(dampBrick, {
    name: 'moss', space: 'ground', dur, size: bed,
    color: 'good', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...surface, pass: 1, wet, front: (u: number) => creep * 0.23 * spread(u) },
  });

  // ---- 3. Thin damp haze hanging over the wet bricks: soft puffs drifting along the ground plane.
  if (haze >= 1) {
    fx.sprites({
      name: 'mist', space: 'ground', sprite: 'puff', at: 0.16, emit: grow * 0.45,
      count: Math.max(1, Math.round(haze * fx.intensity * 0.65)), life: [0.7, 1.1],
      from: { shape: 'box', w: width * 1.4, h: depth * 0.95, at: [0, 0] },
      speed: [0.04 * drift, 0.14 * drift], drag: 0.7, gravity: 0,
      size: [0.22, 0.4], sizeOver: keys([0, 0.35], [0.4, 1], [1, 1.35]),
      alphaOver: keys([0, 0], [0.28, 1], [0.68, 0.72], [1, 0]),
      rot: [0, TAU], spin: calm ? [-0.1, 0.1] : [-0.3, 0.3],
      color: ['accent', 'primary', 'secondary'], alpha: soft ? 0.26 : 0.55, glow: soft ? 0.1 : 0.04,
    });
  }

  // ---- 4. Tiny fern fronds rooted on the mortar joints: each uncurls from a fiddlehead, swaying gently.
  const n = Math.max(1, Math.round(ferns));
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + phase * 2.3 + fx.rand.range(-0.3, 0.3);
    const rr = Math.sqrt((i + 0.6) / n);
    const tu = Math.cos(a) * rr * 0.64;
    const tv = Math.sin(a) * rr * 0.54;
    const [ju, jv] = jointPoint(tu, tv, coursesR, colsR);
    const bx = ju * width;
    const by = jv * depth;
    const lean = Math.atan2(by, bx) + fx.rand.range(-0.55, 0.55);
    const flip = fx.rand.next() < 0.5 ? 0 : 1;
    const open = 0.7 + fx.rand.range(0, 0.3);
    const reach = fx.rand.range(0.82, 1.05);
    const rank = Math.min(1, Math.hypot(tu, tv) / 0.62);
    const start = 0.14 + grow * (0.56 * rank + fx.rand.range(0, 0.05));
    const span = dur - start;
    if (span > 0.2) {
      const time = (u: number): number => start + u * span;
      const unfurl = (u: number): number => ease.outCubic(clamp01((time(u) - start) / open));
      const env = (u: number): number => root(time(u) / dur) * (0.78 + 0.22 * unfurl(u)) * reach;
      const sway = (u: number): number => (calm ? 0 : 0.07 * Math.sin(time(u) * 2.6 + i * 1.9) * unfurl(u));
      fx.shape(fernFrond, {
        name: 'ferns', space: 'ground', at: start, dur: span,
        pos: [bx, by], rot: (u: number) => lean + sway(u),
        size: (u: number) => frond * env(u),
        color: 'good', color2: 'secondary', color3: 'accent', glow: 0,
        p: { unfurl, curl, leaf: 1, phase: i * 1.7 + phase, flip },
      });
    }
  }

  // ---- 5. Dew glints beading on the wet bricks, each a brief sparkle just above the ground plane.
  if (dew >= 1) {
    fx.field({
      name: 'dew', space: 'ground', sprite: 'mote', at: 0.1, emit: grow * 0.42,
      count: Math.max(1, Math.round(dew * fx.intensity)), life: [0.5, 0.95],
      from: { shape: 'box', w: width * 1.55, h: depth * 1.08, at: [0, 0] },
      from3d: { shape: 'box', w: width * 1.55, h: depth * 1.08, d: 0.03, at: [0, 0, 0.05] },
      speed: [0, 0.02], drag: 1,
      size: [0.028, 0.056], sizeOver: keys([0, 0], [0.25, 1], [0.8, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.62], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  // ---- 6. Spores lifting off the fronds into the air above the bricks, drifting in 3D on the ground normal.
  if (spores >= 1) {
    fx.field({
      name: 'spores', space: 'ground', sprite: 'mote', at: 0.32, emit: grow * 0.5,
      count: Math.max(1, Math.round(spores * fx.intensity)), life: [0.8, 1.3],
      from: { shape: 'box', w: width * 1.3, h: depth * 0.9, at: [0, 0] },
      from3d: { shape: 'box', w: width * 1.3, h: depth * 0.9, d: 0.16, at: [0, 0, 0.09] },
      speed: [0.05 * drift, 0.22 * drift], drag: 0.8, gravity: 0, gravityZ: 0.2 * drift, dragZ: 1.1,
      flow: { strength: 0.12 * drift, scale: 0.55, scroll: 0.7, z: 0.06 * drift },
      size: [0.034, 0.062], sizeOver: keys([0, 0], [0.2, 1], [0.75, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.8], [1, 0]),
      color: ['core', 'good', 'accent'], glow: 0.75,
    });
  }

  // ---- 7. Soft wet-growth audio.
  fx.sound('rise', { at: 0.16, pitch: 1.18, volume: 0.34 });
  fx.sound('drip', { at: 0.36, pitch: 1.3, volume: 0.22 });
  fx.sound('sparkle', { at: 0.62, pitch: 1.22, volume: 0.2 });
}

export default defineEffect({
  id: 'nature.brick-ferns',
  title: 'Tiny ferns on damp bricks',
  category: 'nature',
  use: 'Place on the wet brick face of a planter step or paving when tiny ferns sprout out of the mortar and creep across the damp bricks.',
  find: {
    en: ['tiny ferns overtaking damp bricks', 'ferns growing out of wet mortar', 'moss and ferns creeping over brick paving', 'damp brick step overgrown with ferns', 'brick wall fern sprouts'],
    zh: ['小蕨从湿砖缝里长出来', '蕨类爬满湿砖', '砖缝长出蕨叶', '潮湿砖面长蕨', '砖面被蕨类吞没'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  extentMax: 3.2,
  kind: 'growth',
  objects: ['bricks'],
  params: {
    width: { default: 2.1, min: 1.55, max: 2.7, about: 'Half width of the damp brick step in units.' },
    depth: { default: 1.45, min: 1.05, max: 1.8, about: 'Half depth of the damp brick step in units.' },
    courses: { default: 3, min: 2, max: 5, about: 'Number of brick courses across the step; rounded to a whole number.' },
    cols: { default: 4, min: 2, max: 6, about: 'Number of bricks along each course; rounded to a whole number.' },
    wet: { default: 0.62, min: 0.15, max: 1, about: 'How wet and dark the bricks look: 0.15 barely damp, 1 soaked with glistening mortar.' },
    creep: { default: 0.62, min: 0.22, max: 1, about: 'How far the moss film creeps out of the mortar and over the bricks.' },
    ferns: { default: 7, min: 3, max: 10, about: 'Number of fern fronds rooting on the mortar joints; rounded to a whole number.' },
    frond: { default: 0.84, min: 0.55, max: 1, about: 'Length of a fully uncurled frond in units.' },
    curl: { default: 0.55, min: 0.2, max: 1, about: 'How tightly a frond bows and its fiddlehead coils: 0.2 nearly straight, 1 strongly curled.' },
    grow: { default: 1.5, min: 1.0, max: 2.1, about: 'Seconds the fronds and moss take to spread across the bricks.' },
    spores: { default: 16, min: 0, max: 40, about: 'Number of drifting spores lifting off the fronds; 0 for none.' },
    dew: { default: 10, min: 0, max: 24, about: 'Number of brief dew glints beading on the wet bricks; 0 for none.' },
    haze: { default: 12, min: 0, max: 28, about: 'Thickness of the damp haze puffs hanging over the bricks; 0 for none.' },
  },
  variants: {
    mossy: {
      about: 'A thick mat of wet moss swallows most of the bricks, with only a few short fronds poking through.',
      colors: ['#4f9f47', '#1f4432', '#b7e36a', '#f2ffd0'],
      params: { creep: 1, ferns: 4, frond: 0.55, wet: 0.95, grow: 1.15, spores: 8, dew: 18, haze: 18 },
    },
    copper: {
      about: 'Rust-copper fronds spread fast over dry, warm brick with a scatter of drifting spores.',
      colors: ['#c97a2b', '#5e2d1f', '#ffc45e', '#fff0c4'],
      params: { ferns: 10, frond: 0.92, curl: 0.9, wet: 0.28, creep: 0.34, spores: 28, dew: 4, haze: 6 },
    },
    rainSlick: {
      about: 'Soaked blue-grey bricks with long curling fronds and thick low haze rolling across them.',
      colors: ['#3fd8ff', '#1d4b78', '#b8fff2', '#ffffff'],
      params: { wet: 1, frond: 0.98, curl: 0.95, ferns: 8, creep: 0.5, dew: 24, haze: 28, spores: 20 },
    },
    tinySprouts: {
      about: 'A swarm of very small fiddleheads peeks out along the mortar lines of a wide, wet step.',
      params: { width: 2.5, ferns: 10, frond: 0.55, curl: 0.85, creep: 0.45, spores: 12, dew: 8, haze: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

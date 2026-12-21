import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chairCloth } from '../../shapes/cloth-lift-chair.ts';

type Param = 'chairHeight' | 'cover' | 'folds' | 'billow' | 'curl' | 'lean' | 'liftTime' | 'motes' | 'glints';

// Total play in seconds: the cover settles, lifts off the chair, holds the revealed chair, then clears.
const D = 2.3;
// Seconds the cover takes to settle into place at the start.
const INTRO = 0.16;
// Seconds until the cover starts to lift.
const LIFT_AT = 0.22;
// Share of the lift at which the hem has passed the chair's seat and back for the reveal glints.
const REVEAL_SHARE = 0.62;
// Window over which the revealed chair scales away cleanly at the end.
const OUT_AT = D - 0.46;
const OUT_DUR = 0.38;

// Chair solid parts in local units (right, away, up), standing on the ground at height 0.
const BACK_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.31, 0.44], [0.31, 0.44], [0.43, 0.56], [0.53, 0.78],
  [0.517, 1.054], [0.526, 1.151], [0.503, 1.241], [0.456, 1.316], [0.385, 1.362],
  [0.352, 1.451], [0.294, 1.513], [0.222, 1.547], [0.142, 1.541], [0.076, 1.597], [0, 1.613],
  [-0.076, 1.597], [-0.142, 1.541], [-0.222, 1.547], [-0.294, 1.513], [-0.352, 1.451],
  [-0.385, 1.362], [-0.456, 1.316], [-0.503, 1.241], [-0.526, 1.151], [-0.517, 1.054],
  [-0.53, 0.78], [-0.43, 0.56],
];
const SEAT_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.40], [0.34, 0.40], [0.44, 0.44], [0.46, 0.48], [0.43, 0.52], [0.46, 0.55], [0.40, 0.585], [0, 0.60],
];
const LEG_PROFILE: readonly (readonly [number, number])[] = [
  [0.048, 0], [0.062, 0.06], [0.048, 0.16], [0.064, 0.34], [0.052, 0.44],
];
const ARM_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.055, 0.44], [0.055, 0.44], [0.075, 0.50], [0.090, 0.66], [0.100, 0.80], [0.085, 0.87],
  [0.040, 0.905], [-0.045, 0.905], [-0.088, 0.87], [-0.102, 0.80], [-0.090, 0.66], [-0.075, 0.50],
];
// A cane lattice cross laid proud of the fan back: one horizontal band crossed by a centre rib.
const WEAVE_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.035, 0.52], [0.035, 0.52], [0.035, 1.06], [0.49, 1.06], [0.49, 1.14], [0.035, 1.14],
  [0.035, 1.48], [-0.035, 1.48], [-0.035, 1.14], [-0.49, 1.14], [-0.49, 1.06], [-0.035, 1.06],
];
const BACK = { kind: 'extrude', outline: BACK_OUTLINE, depth: 0.10, bevel: 0.02 } as const;
const WEAVE = { kind: 'extrude', outline: WEAVE_OUTLINE, depth: 0.06, bevel: 0.015 } as const;
const SEAT = { kind: 'lathe', profile: SEAT_PROFILE, segments: 14 } as const;
const LEG = { kind: 'lathe', profile: LEG_PROFILE, segments: 6 } as const;
const ARM = { kind: 'extrude', outline: ARM_OUTLINE, depth: 0.52, bevel: 0.03 } as const;

/** Both builds share one body; `calm` is the reduced-motion version: lower billow, less sideways drift, no spin. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { chairHeight, cover, folds, billow, curl, lean, liftTime, motes, glints } = fx.p;
  const S = chairHeight;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = fx.intensity;
  const b = calm ? billow * 0.35 : billow;
  const ln = calm ? lean * 0.35 : lean;
  const lt = calm ? liftTime * 1.12 : liftTime;
  const revealAt = LIFT_AT + lt * REVEAL_SHARE;
  const seedCloth = fx.rand.next();
  const seedBack = fx.rand.next();
  const progressAt = (t: number): number => ease.inOut(clamp01((t - LIFT_AT) / lt));
  // One shared scale for the chair, its cover and its shadow: settles in, then clears at the end.
  const sc = (u: number): number => {
    const t = u * D;
    const intro = 0.86 + 0.14 * ease.outCubic(clamp01(t / INTRO));
    const outro = 1 - ease.smooth(clamp01((t - OUT_AT) / OUT_DUR));
    return intro * outro;
  };
  const clothSize = (u: number): number => 1.10 * cover * S * sc(u);
  const clothY = (u: number): number => 0.82 * S * sc(u);
  const chairSize = (u: number): number => S * sc(u);

  // ---- Floor contact shadow under the chair, laid flat on the ground and clearing with the chair.
  fx.shape(disc, {
    name: 'floorShadow', space: 'ground', pos: [0, 0.08, 0.004],
    at: 0, dur: D, size: [(u) => 0.88 * S * sc(u), (u) => 0.46 * S * sc(u)],
    color: 'dark', color2: 'dark', glow: 0,
    alpha: keys([0, 0], [0.06, 0.52], [0.9, 0.52], [0.985, 0]),
    p: { radius: 0.7, hole: -1, bloom: 0 },
  });

  // ---- The woven chair: a scalloped fan back, a coiled round seat, deep side arms and four turned legs.
  // Every part is a solid mesh standing upright on the floor, so the 2D sheet shows their real silhouette.
  const chair = { name: 'chair', at: 0, dur: D, size: chairSize, variation: 0, fallback: 'none' as const };
  fx.mesh({
    ...chair, geometry: BACK, pos: [0, 0.26, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: soft ? 0.08 : 0.02,
  });
  fx.mesh({
    ...chair, geometry: WEAVE, pos: [0, 0.22, 0],
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: soft ? 0.07 : 0.02,
  });
  fx.mesh({
    ...chair, geometry: LEG, pos: [0, 0.10, 0], count: 4, rot: Math.PI / 4, radius: (u) => 0.42 * S * sc(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: soft ? 0.06 : 0.02,
  });
  fx.mesh({
    ...chair, geometry: SEAT, pos: [0, 0.10, 0],
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: soft ? 0.09 : 0.02,
  });
  fx.mesh({
    ...chair, geometry: ARM, pos: [0, 0.02, 0], count: 2, radius: (u) => 0.46 * S * sc(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: soft ? 0.07 : 0.02,
  });

  // ---- The trailing underside of the cover, a little behind the front drape so both layers separate in space.
  fx.shape(chairCloth, {
    name: 'cloth', dur: D, at: 0,
    pos: (u) => [0.02, clothY(u) + 0.015, 0.45], facing: 'upright',
    size: [(u) => clothSize(u) * 1.03, (u) => clothSize(u) * 1.03],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      progress: (u) => progressAt(Math.max(0, u * D - 0.12)),
      folds: Math.round(folds * 2) / 2, billow: b * 1.25, curl: curl * 0.8, lean: ln * 0.8,
      solid: flat ? 1 : 0, under: 1, seed: seedBack,
    },
  });

  // ---- The front of the cover: a draped sheet whose hem lifts, billows and drifts aside to uncover the chair.
  fx.shape(chairCloth, {
    name: 'cloth', dur: D, at: 0,
    pos: (u) => [0, clothY(u), 0.53], facing: 'upright',
    size: [clothSize, clothSize],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.06 : 0,
    rot: (u) => (calm ? 0 : -0.07 * Math.sin(Math.PI * progressAt(u * D))),
    p: {
      progress: (u) => progressAt(u * D),
      folds: Math.round(folds * 2) / 2, billow: b, curl, lean: ln,
      solid: flat ? 1 : 0, under: 0, seed: seedCloth,
    },
  });

  // ---- Dust motes shaken loose around the chair in space as the cover lifts.
  const dustCount = Math.max(4, Math.round(motes * n));
  if (dustCount >= 1) {
    fx.field({
      name: 'dust', sprite: 'mote', at: 0.20, emit: Math.max(0.25, Math.min(1.05, lt * 0.9)),
      count: dustCount, life: [0.5, 0.95],
      from3d: { shape: 'box', at: [0, 0.78 * S, 0], w: 1.2 * S, h: 1.4 * S, d: 0.7 },
      dir: Math.PI / 2, spread: 1.35, tilt: calm ? 0.15 : 0.35,
      speed: [0.10, 0.55], gravity: -0.34, drag: 1.15,
      flow: { strength: calm ? 0.06 : 0.16, scale: 0.45, scroll: 0.5, z: 0.08 },
      size: [0.032, 0.075], sizeOver: keys([0, 0.55], [0.18, 1], [1, 0.45]),
      alphaOver: soft ? keys([0, 0], [0.1, 1], [0.62, 0.92], [1, 0]) : keys([0, 0.25], [0.1, 1], [0.62, 1], [1, 0.3]),
      spin: calm ? 0 : [-1.4, 1.4],
      color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.25,
    });
  }

  // ---- Low dust puffs kicking out along the floor as the hem drags clear of the chair base.
  const puffCount = Math.max(3, Math.round(motes * 0.45 * n));
  if (puffCount >= 1) {
    fx.field({
      name: 'dust', sprite: 'puff', at: 0.18, emit: Math.max(0.25, Math.min(1.0, lt * 0.82)),
      count: puffCount, life: [0.45, 0.82],
      from3d: { shape: 'box', at: [0, 0.15 * S, 0.02], w: 0.95 * S, h: 0.26 * S, d: 0.62 },
      dir: Math.PI / 2, spread: 1.7, tilt: 0.45,
      speed: [0.12, 0.5], gravity: -0.12, drag: 1.8,
      flow: { strength: 0.1, scale: 0.5, scroll: 0.3 },
      size: [0.09, 0.2], sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
      alphaOver: soft ? keys([0, 0], [0.12, 0.6], [1, 0]) : keys([0, 0.3], [0.12, 1], [0.75, 1], [1, 0]),
      color: ['secondary', 'primary'], glow: soft ? 0.1 : 0,
    });
  }

  // ---- Warm glints sparkle across the wicker the moment the cover clears it.
  const gleamCount = Math.max(2, Math.round(glints * n));
  if (gleamCount >= 1) {
    fx.field({
      name: 'gleam', sprite: 'spark', at: revealAt, count: gleamCount,
      life: [0.34, 0.6],
      from3d: { shape: 'sphere', at: [0, 0.86 * S, 0.12], r: 0.66 * S },
      speed: [0.14, 0.62], drag: 2.6,
      size: [0.032, 0.07], aspect: [1.3, 2.4],
      sizeOver: keys([0, 0.4], [0.22, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.15, 0.95], [0.7, 0.8], [1, 0]),
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.4,
    });
  }

  fx.feel({ at: revealAt, shake: calm ? 0 : 0.035, zoom: calm ? 0 : 0.015 });
  fx.signal('revealed', revealAt);
  fx.sound('whoosh', { at: LIFT_AT, volume: 0.7 });
  fx.sound('sparkle', { at: revealAt, volume: 0.65 });
}

export default defineEffect({
  id: 'ambient.cloth-lift-woven-chair',
  title: 'Cloth lift woven chair',
  category: 'ambient',
  use: 'Place over a covered chair prop when a dust cover is whipped off to reveal the woven wicker chair beneath.',
  find: {
    en: ['cloth lifting reveals woven chair', 'dust cover whipped off wicker chair', 'unveil woven wicker chair', 'sheet pulled off cane chair', 'chair cover lifts to show wicker', 'uncover woven rattan seat'],
    zh: ['掀开布罩露出藤椅', '布料掀起露出编织椅', '揭开椅子罩布', '掀布露出藤编椅'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: D,
  extent: 1.15,
  extentMax: 1.58,
  center: [0, 0.86],
  kind: 'peel',
  objects: ['chair'],
  params: {
    chairHeight: { default: 1.0, min: 0.82, max: 1.18, about: 'Scale of the woven chair and its cover; higher makes a taller seat and a higher lift.' },
    cover: { default: 0.98, min: 0.90, max: 1.10, about: 'Size of the dust cover draped over the chair.' },
    folds: { default: 5.5, min: 3, max: 8.5, about: 'Number of vertical pleats across the cover.' },
    billow: { default: 0.6, min: 0.2, max: 1, about: 'How strongly the lifting hem bows and flutters: low stays flat, high billows wide.' },
    curl: { default: 0.65, min: 0.15, max: 1, about: 'Thickness and highlight of the rolled hem as the cover whips off.' },
    lean: { default: 0.26, min: 0, max: 0.55, about: 'How far the lifted cover drifts sideways while rising: 0 lifts straight up.' },
    liftTime: { default: 1.05, min: 0.65, max: 1.4, about: 'Seconds the cover takes to lift clear of the chair.' },
    motes: { default: 22, min: 6, max: 44, about: 'How many dust motes and puffs the lifting cover shakes loose.' },
    glints: { default: 10, min: 3, max: 20, about: 'How many warm glints sparkle across the chair as it is revealed.' },
  },
  variants: {
    linen: {
      about: 'A pale linen cover flaps off quickly with crisp pleats over a low cream-toned wicker chair.',
      colors: ['#efe7d2', '#b9a887', '#d8b56c', '#fff9ea'],
      params: { liftTime: 0.78, billow: 0.88, folds: 6.5, cover: 0.94, lean: 0.34, motes: 16, glints: 8 },
    },
    velvet: {
      about: 'A heavy plum velvet cover drags up slowly with deep folds and a thick rolled hem.',
      colors: ['#7a2b52', '#2c1330', '#e0a94f', '#fbe9c0'],
      params: { liftTime: 1.3, billow: 0.28, folds: 7.5, curl: 0.92, lean: 0.14, motes: 30, glints: 6 },
      speed: 0.92,
    },
    rattan: {
      about: 'A tall golden rattan chair revealed by a wide, breezy whip of honey cloth and many glints.',
      colors: ['#d79a4a', '#6b431d', '#f7dc98', '#fff6d8'],
      params: { chairHeight: 1.14, cover: 1.06, liftTime: 0.8, billow: 0.9, curl: 0.55, lean: 0.42, folds: 5, motes: 34, glints: 16 },
    },
    parlour: {
      about: 'A compact parlour chair under a moss green cover that lifts slowly and gently straight up.',
      colors: ['#4f7a63', '#1e3a2c', '#e6c77a', '#fbf3da'],
      params: { chairHeight: 0.88, cover: 0.92, liftTime: 1.2, billow: 0.45, curl: 0.8, lean: 0.18, folds: 4.5, motes: 24, glints: 14 },
      speed: 0.95,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

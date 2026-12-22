import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { paperPennantRip } from '../../shapes/paper-pennant-rip.ts';

type Param = 'size' | 'ripTime' | 'split' | 'jag' | 'gap' | 'flutter' | 'scraps' | 'scrapSize';

const Y_TOP = 0.86;
const Y_TIP = -0.9;
const HALF_W = 0.68;
const DURATION = 1.72;
/** Lengthwise fold of the hanging paper: the two halves hinge on the cut, their outer edges curling forward. */
const FOLD_YAW = 0.4;
const FOLD_S = Math.sin(FOLD_YAW);
const FOLD_C = Math.cos(FOLD_YAW);

/** Continuous triangle wave matching the shader's `zig`. */
const zig = (v: number): number => 2 * Math.abs(v - Math.floor(v) - 0.5) - 1;
const sstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function build(fx: Fx<Param>) {
  const { size, ripTime, split, jag, gap, flutter, scraps, scrapSize } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const k = size;
  const fl = flutter * (calm ? 0.22 : 1);
  const phase = fx.rand.angle();
  const d = DURATION;

  // The cut line in the shape's own coordinates; it always stays left of centre and
  // leaves the left edge in the lower part of the pennant.
  const wander = 0.02 + 0.3 * jag;
  const cutAt = (y: number): number => -split + wander * Math.sin(2.4 * y + phase)
    + jag * (0.78 * zig((y + 1) * 2.6 + phase) + 0.22 * zig((y + 1) * 5.3 + phase * 1.73 + 0.3));

  let yExit = Y_TIP;
  let exited = false;
  for (let i = 1; i <= 240; i += 1) {
    const y = Y_TOP - (Y_TOP - Y_TIP) * (i / 240);
    const half = HALF_W * (y - Y_TIP) / (Y_TOP - Y_TIP);
    if (!exited && cutAt(y) <= -half) {
      yExit = y;
      exited = true;
    }
  }

  const ripStart = 0.1;
  const ripEnd = ripStart + ripTime;
  const leftStart = ripEnd + 0.03;
  const leftFall = 0.68;
  const rightStart = ripEnd + 0.14;
  const rightFall = 0.64;

  const front = (u: number): number => {
    const t = clamp01((u * d - ripStart) / ripTime);
    return 0.95 + (yExit - 0.95) * ease.inOut(t);
  };
  const fallL = (u: number): number => clamp01((u * d - leftStart) / leftFall);
  const fallR = (u: number): number => clamp01((u * d - rightStart) / rightFall);

  // Shared sway while the sheet is whole; the pieces swing independently once loose.
  const hangSway = (t: number): number => 0.38 * Math.sin(t * 2.9);
  const bendAt = (t: number, y: number): number => {
    const hang = Math.min(1.2, Math.max(0, (Y_TOP - y) / (Y_TOP - Y_TIP)));
    return hangSway(t) * 0.115 * hang * Math.sin(2.7 * y + phase * 2);
  };
  const swayR = (u: number): number => {
    const f = fallR(u);
    return hangSway(u * d) * (1 - f) + fl * 1.1 * Math.sin(f * 7.4 + phase + 1.3) * f;
  };
  const foldL = (u: number): number => clamp01(0.85 * fl * fallL(u));
  const foldR = (u: number): number => clamp01(0.85 * fl * fallR(u));
  const alphaL = (u: number): number => 1 - ease.smooth(clamp01((fallL(u) - 0.76) / 0.24));
  const alphaR = (u: number): number => 1 - ease.smooth(clamp01((fallR(u) - 0.76) / 0.24));

  // The sliver swings off its top hinge as the rip runs down, then flutters loose.
  const pivotX = -0.42;
  const pivotY = 0.8;
  // Depth of each piece: the right flag sits behind the cut, the sliver in front of it,
  // and the two peel apart toward and away from the viewer as they flutter loose.
  const zRight = (u: number): number => {
    const f = fallR(u);
    return k * (FOLD_S * split - 0.24 * ease.out(f)
      + 0.14 * fl * Math.sin(f * 7.2 + phase + 1.5) * f);
  };
  const zLeft = (u: number): number => {
    const t = u * d;
    const peel = ease.inOut(clamp01((t - (ripStart + 0.1 * ripTime)) / (ripTime * 0.9)));
    const f = fallL(u);
    return k * (-FOLD_S * split + 0.16 * peel + 0.30 * ease.out(f)
      + 0.17 * fl * Math.sin(f * 8.2 + phase) * f);
  };
  const leftPose = (u: number): { pos: Vec3; rot: number } => {
    const t = u * d;
    const peel = ease.inOut(clamp01((t - (ripStart + 0.1 * ripTime)) / (ripTime * 0.9)));
    const f = fallL(u);
    const ef = ease.out(f);
    const swing = fl * (0.62 * f + 0.4 * Math.sin(f * 8.6 + phase + 0.6) * f);
    const hang = 0.05 * Math.sin(t * 2.6 + 0.2) * (1 - f);
    const ang = -peel * (0.2 + 0.26 * fl) + swing + hang;
    const c = Math.cos(ang), s = Math.sin(ang);
    const px = pivotX * k, py = pivotY * k;
    const rotX = px - (c * px - s * py);
    const rotY = py - (s * px + c * py);
    const driftX = k * (-0.58 * ef + 0.16 * fl * Math.sin(f * 8.2 + phase) * f);
    const driftY = k * (-1.16 * (0.32 * f + 0.68 * f * f));
    return { pos: [rotX + driftX, rotY + driftY, zLeft(u)], rot: ang };
  };
  const swayL = (u: number): number => {
    const f = fallL(u);
    return hangSway(u * d) * (1 - f) + fl * 1.1 * Math.sin(f * 8.2 + phase) * f;
  };

  // The remaining pennant, then the narrow sliver torn from its left edge.
  fx.shape(paperPennantRip, {
    name: 'flag',
    dur: d,
    size: k,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    facing: [-FOLD_S, 0, FOLD_C],
    alpha: alphaR,
    rot: (u) => {
      const f = fallR(u);
      return -fl * (0.55 * f + 0.38 * Math.sin(f * 8 + phase + 2.1) * f)
        + 0.04 * Math.sin(u * d * 2.4 + 0.7) * (1 - f);
    },
    pos: (u): Vec3 => {
      const f = fallR(u);
      return [
        k * (0.32 * ease.out(f) + 0.14 * fl * Math.sin(f * 7.2 + phase + 1.5) * f),
        k * (-1.12 * (0.3 * f + 0.7 * f * f)),
        zRight(u),
      ];
    },
    p: { side: 1, front, offset: split, jag, gap, phase, sway: swayR, fold: foldR },
  });
  fx.shape(paperPennantRip, {
    name: 'flag',
    dur: d,
    size: k,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    facing: [FOLD_S, 0, FOLD_C],
    alpha: alphaL,
    rot: (u) => leftPose(u).rot,
    pos: (u): Vec3 => leftPose(u).pos,
    p: { side: -1, front, offset: split, jag, gap, phase, sway: swayL, fold: foldL },
  });

  // Bright torn line riding the rip front down the cut.
  const ribbonDur = Math.max(0.1, ripTime);
  const headAt = (u: number): number => {
    const t = ripStart + u * ribbonDur;
    const tt = clamp01((t - ripStart) / ripTime);
    return clamp01((Y_TOP - (0.95 + (yExit - 0.95) * ease.inOut(tt))) / (Y_TOP - yExit));
  };
  const tailAt = (u: number): number => clamp01((headAt(u) - 0.4) / 0.6);
  const ripW = 0.075 * k;
  fx.ribbon({
    name: 'rip',
    at: ripStart,
    dur: ribbonDur,
    segments: 26,
    head: (u) => headAt(u),
    tail: (u) => tailAt(u),
    width: (u) => ripW * clamp01((headAt(u) - tailAt(u)) / 0.12),
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    path: (s, u): Vec3 => {
      const t = ripStart + u * ribbonDur;
      const y = Y_TOP + (yExit - Y_TOP) * s;
      const gapAt = gap * sstep(0, 0.3, front(u) - y);
      const x = cutAt(y) + gapAt + bendAt(t, y);
      // Ride the tear where the two angled halves meet in depth, a hair toward the viewer.
      const zR = zRight(u) + k * FOLD_S * x;
      const zL = zLeft(u) - k * FOLD_S * (cutAt(y) - gapAt + bendAt(t, y));
      return [k * x, k * y, 0.5 * (zR + zL) + 0.035 * k];
    },
    color: 'core',
    glow: 0.5,
  });

  // Paper chips torn off along the rip, fluttering down on the air.
  fx.sprites({
    name: 'scraps',
    sprite: 'shard',
    at: ripStart,
    emit: ripTime,
    count: Math.max(1, Math.round(scraps * fx.intensity)),
    from: { shape: 'box', w: 1.1 * k, h: 1.5 * k, at: [0, -0.02 * k] },
    depthOffset: (p) => k * (-0.12 + (p.r[3] - 0.5) * 0.48 + 0.15 * Math.sin(p.age * 2.8 + p.r[0] * 6.283185) * p.u),
    dir: -Math.PI / 2,
    spread: 1.9,
    speed: [0.3 * k, 1.15 * k],
    gravity: 1.55 * k,
    drag: 2.5,
    wobble: { amp: 0.14 * k, freq: 2.8 },
    life: [0.5, 0.85],
    size: [scrapSize * 0.55, scrapSize * 1.25],
    aspect: [1.0, 2.1],
    spin: [-4.2, 4.2],
    color: ['accent', 'core', 'primary', 'secondary'],
    sizeOver: (u) => 1 - 0.35 * u * u,
    alphaOver: (u) => 1 - u * u * u,
    glow: 0.05,
  });
  // Fine paper lint shaken loose by the tear.
  fx.sprites({
    name: 'fibers',
    sprite: 'mote',
    at: ripStart,
    emit: ripTime,
    count: Math.max(1, Math.round(scraps * 1.5 * fx.intensity)),
    from: { shape: 'box', w: 1.0 * k, h: 1.45 * k },
    depthOffset: (p) => k * (-0.10 + (p.r[3] - 0.5) * 0.5 + 0.12 * Math.sin(p.age * 3.1 + p.r[1] * 6.283185) * p.u),
    dir: -Math.PI / 2,
    spread: 2.2,
    speed: [0.18 * k, 0.85 * k],
    gravity: 1.05 * k,
    drag: 3.0,
    wobble: { amp: 0.1 * k, freq: 3.1 },
    life: [0.42, 0.75],
    size: [0.032 * k, 0.062 * k],
    aspect: [1.1, 2.0],
    spin: [-5, 5],
    color: ['core', 'accent', 'primary', 'secondary'],
    sizeOver: (u) => 1 - 0.4 * u * u,
    alphaOver: (u) => 1 - u * u * u,
    glow: 0.1,
  });

  fx.sound('slash', { at: ripStart + 0.02, volume: 0.24, pitch: 1.45 });
  fx.sound('hiss', { at: ripStart + ripTime * 0.5, volume: 0.14, pitch: 1.5 });
  fx.sound('whoosh', { at: ripEnd + 0.05, volume: 0.18, pitch: 1.25 });
  fx.feel({ at: ripEnd, shake: 0.08, zoom: 0.015 });
}

export default defineEffect({
  id: 'destruction.paper-pennant-rip',
  title: 'Paper pennant rip',
  category: 'destruction',
  use: 'Place over a hanging paper flag or pennant as a jagged rip splits it unevenly down its length.',
  find: {
    en: ['jagged rip down paper flag', 'paper flag tearing', 'pennant splitting unevenly', 'paper pennant torn off', 'ripped paper banner'],
    zh: ['纸旗锯齿状撕裂', '纸三角旗撕裂飘落', '纸旗裂开', '撕裂的纸旗', '纸旗被撕下'],
  },
  events: ['attack.slash', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  center: [0, -0.5],
  extent: 2.15,
  extentMax: 2.65,
  kind: 'strips',
  objects: ['flag'],
  params: {
    size: { default: 1, min: 0.8, max: 1.28, about: 'Size of the paper flag and how far the torn pieces fall.' },
    ripTime: { default: 0.5, min: 0.34, max: 0.72, about: 'Seconds for the jagged rip to run down the sheet.' },
    split: { default: 0.33, min: 0.3, max: 0.46, about: 'How far left of centre the rip runs, leaving a narrower or wider strip.' },
    jag: { default: 0.14, min: 0.06, max: 0.18, about: 'Depth of the zigzag teeth along the torn edge.' },
    gap: { default: 0.09, min: 0.04, max: 0.14, about: 'How far the torn edges pull apart as the rip opens.' },
    flutter: { default: 0.9, min: 0.2, max: 1.5, about: 'How strongly the loose paper flutters and tumbles while falling.' },
    scraps: { default: 20, min: 5, max: 30, about: 'Number of paper chips torn loose and fluttering down.' },
    scrapSize: { default: 0.095, min: 0.06, max: 0.14, about: 'Size of the torn paper chips.' },
  },
  variants: {
    fast: { about: 'A hurried rip that whips the torn paper apart and tumbles it quickly down.', speed: 1.15, params: { ripTime: 0.36, flutter: 1.45, gap: 0.13 } },
    slow: { about: 'A lazy tear whose loose paper drifts and flutters gently down.', speed: 0.86, params: { ripTime: 0.72, flutter: 0.28, gap: 0.04 } },
    confetti: { about: 'A wide rip that sheds a bright shower of large paper chips.', colors: ['#ff4d6d', '#ffd23f', '#2ec4b6', '#ffffff'], params: { scraps: 30, scrapSize: 0.14, gap: 0.135, flutter: 1.25 } },
    sliver: { about: 'A deep zigzag tear that strips off a thin ragged sliver from the side.', colors: ['#8d99ae', '#2b2d42', '#ef233c', '#edf2f7'], params: { split: 0.46, jag: 0.18, gap: 0.1 } },
  },
  build,
  reduced: build,
});

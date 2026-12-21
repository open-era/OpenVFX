import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { eyePool, pixelBandEye } from '../../shapes/pixel-band-eye.ts';

type Params = 'bands' | 'columns' | 'span' | 'arch' | 'iris' | 'pupil' | 'gap' | 'blinks' | 'crumbs';

/** 2.4 s: 36 held drawings in toon (15 fps); the pixel theme's last drawing falls before the shrink ends. */
const DURATION = 2.4;
/** Normal-motion timeline, seconds. */
const T_OPEN0 = 0.10;
const T_OPEN1 = 0.62;
const T_BLINK0 = 0.86;
const T_BLINK1 = 1.94;
const T_SHUT0 = 2.02;
const T_SHUT1 = 2.16;
const T_SEAM0 = 2.22;
const T_SHRINK1 = 2.32;
/** Reduced-motion timeline: one slow blink, no quick flutter. */
const C_OPEN0 = 0.12;
const C_OPEN1 = 0.90;
const C_CLOSE0 = 1.18;
const C_CLOSE1 = 1.46;
const C_SHUT1 = 1.60;
const C_REOPEN1 = 1.92;
const C_SHUT0 = 2.04;
const C_END = 2.18;
const C_SEAM0 = 2.22;
const C_SHRINK1 = 2.34;

interface Blink {
  /** Start of the closing bands, and when the seam alone shows. */
  close: number;
  shut: number;
  /** End of the reopen. */
  open: number;
}

interface Beat {
  /** Eyelid opening 0..1 at time t in seconds; whole rows are taken inside the shape. */
  open: (t: number) => number;
  /** Blink starts, in order. */
  blinks: readonly Blink[];
  /** When the lids finally close, and when the seam begins to shrink away. */
  shutStart: number;
  shutEnd: number;
  seamEnd: number;
  shrinkEnd: number;
}

/** Shared timeline for the normal and reduced-motion build, so the bands, crumbs and sounds stay in step. */
function makeBeat(fx: Fx<Params>, calm: boolean): Beat {
  const jitter = (fx.rand.next() - 0.5) * 0.04;
  const ramp = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
  if (calm) {
    const open = (t: number): number => {
      if (t < C_OPEN0) return 0;
      if (t < C_OPEN1) return ease.out(ramp(t, C_OPEN0, C_OPEN1));
      if (t < C_CLOSE0) return 1;
      if (t < C_CLOSE1) return 1 - ease.inOut(ramp(t, C_CLOSE0, C_CLOSE1));
      if (t < C_SHUT1) return 0;
      if (t < C_REOPEN1) return ease.out(ramp(t, C_SHUT1, C_REOPEN1));
      if (t < C_SHUT0) return 1;
      if (t < C_END) return 1 - ease.inOut(ramp(t, C_SHUT0, C_END));
      return 0;
    };
    return {
      open,
      blinks: [{ close: C_CLOSE0, shut: C_CLOSE1, open: C_REOPEN1 }],
      shutStart: C_SHUT0,
      shutEnd: C_END,
      seamEnd: C_SEAM0,
      shrinkEnd: C_SHRINK1,
    };
  }
  const n = Math.max(0, Math.round(fx.p.blinks));
  const slot = (T_BLINK1 - T_BLINK0) / Math.max(1, n);
  const closeT = Math.min(0.10, slot * 0.24);
  const shutT = Math.min(0.12, slot * 0.3);
  const openT = Math.min(0.20, slot * 0.44);
  const blinks: Blink[] = [];
  for (let i = 0; i < n; i += 1) {
    const b0 = T_BLINK0 + jitter + i * slot;
    blinks.push({ close: b0, shut: b0 + closeT, open: b0 + closeT + shutT + openT });
  }
  const open = (t: number): number => {
    if (t < T_OPEN0) return 0;
    if (t < T_OPEN1) return ease.out(ramp(t, T_OPEN0, T_OPEN1));
    let o = 1;
    for (const b of blinks) {
      const shut = b.shut;
      const reopen = b.open - openT;
      if (t >= b.close && t < shut) o = 1 - (t - b.close) / closeT;
      else if (t >= shut && t < reopen) o = 0;
      else if (t >= reopen && t < b.open) o = ease.out((t - reopen) / openT);
    }
    if (t >= T_SHUT0) o = Math.min(o, 1 - ramp(t, T_SHUT0, T_SHUT1));
    return clamp01(o);
  };
  return { open, blinks, shutStart: T_SHUT0, shutEnd: T_SHUT1, seamEnd: T_SEAM0, shrinkEnd: T_SHRINK1 };
}

/** One play, normal or reduced motion: a single pixel-band eye that opens, blinks and shuts row by row. */
function eyeBlink(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.span * k;
  const A = fx.p.arch * k;
  const cols = Math.max(3, Math.round(fx.p.columns));
  const rows = Math.max(3, 2 * Math.round((fx.p.bands - 1) / 2) + 1);
  const irisR = fx.p.iris * A;
  const pupilR = fx.p.pupil * irisR;
  const gap = fx.p.gap;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2 ? fx.look.edge : 0;
  const cw = (2 * S) / cols;
  const ch = (2 * A) / rows;
  const cell = Math.min(cw, ch);
  const quadW = S + 2 * cell;
  const quadH = A + 2 * cell;

  const beat = makeBeat(fx, calm);
  const openCurve = (u: number): number => beat.open(u * DURATION);
  const shrinkCurve = (u: number): number => 1 - ease.smooth(clamp01(((u * DURATION) - beat.seamEnd) / (beat.shrinkEnd - beat.seamEnd)));

  // The gaze wanders a little from play to play and while the eye stays open.
  const gazeX0 = fx.rand.range(-0.13, 0.13) * S;
  const gazeY0 = fx.rand.range(-0.07, 0.07) * A;
  const gazePhase = fx.rand.next();
  const sway = (calm ? 0.035 : 0.07) * S;
  const gazeX = (u: number): number => (gazeX0 + sway * Math.sin(TAU * (u * 0.55 + gazePhase))) * shrinkCurve(u);
  const gazeY = (u: number): number => gazeY0 * shrinkCurve(u);

  const spanCurve = (u: number): number => S * shrinkCurve(u);
  const archCurve = (u: number): number => A * shrinkCurve(u);
  const irisCurve = (u: number): number => irisR * shrinkCurve(u);
  const pupilCurve = (u: number): number => pupilR * shrinkCurve(u);
  const size: [((u: number) => number), ((u: number) => number)] = [
    (u) => quadW * shrinkCurve(u),
    (u) => quadH * shrinkCurve(u),
  ];
  const common = {
    cols, rows, gap, open: openCurve, soft,
    span: spanCurve, arch: archCurve, iris: irisCurve, pupil: pupilCurve,
    gazeX, gazeY,
  };

  // Wide, flat pool of the eye's light on the floor under it; a crisp shadow ellipse in the flat themes.
  const poolR = 0.36 * S;
  const poolY = -(A + 0.46 * k);
  fx.shape(eyePool, {
    name: 'ground', space: 'ground', dur: DURATION,
    pos: [0, poolY],
    size: [u => 2.1 * poolR * shrinkCurve(u), u => 0.8 * poolR * shrinkCurve(u)],
    color: 'secondary', color2: 'primary',
    glow: soft > 0 ? 0.35 : 0,
    p: { power: openCurve, soft },
  });

  // Sclera matrix: chunky pixel blocks, their outer corners and the rows under the lids in shade.
  fx.shape(pixelBandEye, {
    name: 'eye', size, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft > 0 ? 0.55 : 0.05,
    p: { ...common, layer: 0 },
  });

  // Iris, pupil and glint, cut by the same lid bands.
  fx.shape(pixelBandEye, {
    name: 'iris', size, dur: DURATION,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: soft > 0 ? 0.65 : 0.06,
    p: { ...common, layer: 1 },
  });

  // Bright lid rim: the outermost open rows, which step in and out a band at a time; the closed seam at rest.
  fx.shape(pixelBandEye, {
    name: 'rim', size, dur: DURATION,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft > 0 ? 0.85 : 0.08,
    p: { ...common, layer: 2 },
  });

  // Light from the iris, for hosts that have lighting.
  fx.light({
    name: 'eye', dur: DURATION, color: 'primary',
    intensity: (u) => (0.25 + 0.75 * openCurve(u)) * shrinkCurve(u),
    radius: 2.6 * k,
  });

  // Pixel flecks knocked loose as the bands shut; they fall in three dimensions from the eye's plane.
  const crumbCount = Math.max(0, Math.round(fx.p.crumbs));
  const shed = (at: number, count: number, life: [number, number], speed: number, small: boolean): void => {
    if (count <= 0) return;
    const sz = small ? 0.8 : 1;
    fx.sprites({
      name: 'crumbs', sprite: 'mote', at,
      count: Math.max(1, Math.round(count * fx.intensity)),
      life,
      from: { shape: 'box', w: 1.5 * S, h: 1.0 * A, at: [0, 0.05 * A] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.05 * A, 0], r: 0.55 * S }, tilt: 0.45, dragZ: 1.2, flowZ: 0.04 },
      dir: -Math.PI / 2, spread: 1.6,
      speed: [0.25 * speed * k, 1.05 * speed * k],
      gravity: 2.6, drag: 1.15,
      size: [0.05 * sz * k, 0.11 * sz * k],
      sizeOver: keys([0, 0.18], [0.22, 1], [0.8, 0.75], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.42),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft > 0 ? 0.9 : 0.06,
    });
  };

  // Opening sweep, a tick on each blink and a lower click as the eye finally shuts.
  fx.sound('shimmer', { at: calm ? C_OPEN0 : T_OPEN0, pitch: 1.12, volume: 0.2 });
  if (calm) {
    shed(C_CLOSE0, Math.max(1, Math.round(crumbCount * 0.4)), [0.45, 0.68], 0.55, false);
    shed(C_SHUT0, Math.max(1, Math.round(crumbCount * 0.25)), [0.10, 0.18], 0.5, true);
    fx.sound('tick', { at: C_CLOSE0, pitch: 0.8, volume: 0.14 });
  } else {
    for (let i = 0; i < beat.blinks.length; i += 1) {
      const b = beat.blinks[i]!;
      shed(b.close, crumbCount, [0.30, 0.56], 1, false);
      fx.sound('tick', { at: b.close, pitch: 1.08 + 0.06 * i, volume: 0.14 });
    }
    shed(beat.shutStart, Math.max(1, Math.round(crumbCount * 0.6)), [0.12, 0.26], 0.8, true);
  }
  fx.sound('click', { at: beat.shutStart, pitch: 0.82, volume: 0.22 });
}

export default defineEffect({
  id: 'light.pixel-band-blink',
  title: 'Pixel-band eye blink',
  category: 'light',
  use: 'Place over a single watchful eye when it opens and shuts in chunky horizontal bands of pixels.',
  find: {
    en: ['eye blinking in pixel bands', 'pixel band eye blink', 'single eye opening and shutting in bands', 'blocky pixel eye blink', 'banded eyelid shutter', 'pixel grid eye'],
    zh: ['像素条带眼睛眨眼', '像素眼开合', '单眼像素闪烁', '像素块眼睛', '条带眼睑开合'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: DURATION, extent: 1.9, extentMax: 2.5,
  kind: 'lamprow', objects: [],
  params: {
    bands: { default: 9, min: 5, max: 13, about: 'Pixel bands from top to bottom of the open eye.' },
    columns: { default: 17, min: 11, max: 25, about: 'Pixel blocks across the eye.' },
    span: { default: 1.5, min: 1.0, max: 2.0, about: 'Half width of the eye in game units.' },
    arch: { default: 0.8, min: 0.5, max: 1.15, about: 'Half height of the open eye in game units.' },
    iris: { default: 0.62, min: 0.34, max: 0.72, about: 'Iris radius as a share of the eye half height.' },
    pupil: { default: 0.58, min: 0.32, max: 0.68, about: 'Pupil size as a share of the iris.' },
    gap: { default: 0.16, min: 0.04, max: 0.34, about: 'Space left between pixel blocks, as a share of a block.' },
    blinks: { default: 2, min: 0, max: 3, about: 'Quick blinks while the eye is open; 0 for none.' },
    crumbs: { default: 12, min: 0, max: 32, about: 'Pixel flecks shaken loose as the bands shut; 0 for none.' },
  },
  variants: {
    sleepy: { about: 'A low, heavy amber eye opens slowly and gives one blink before settling.', speed: 0.78,
      colors: ['#ffb24d', '#7a3527', '#ffe0a8'], params: { arch: 0.55, span: 1.4, iris: 0.62, pupil: 0.54, blinks: 1, crumbs: 6 } },
    alert: { about: 'A tall bright cyan eye snaps open and blinks three times quickly.', speed: 1.15,
      colors: ['#5fe8ff', '#13506e', '#e6fdff'], params: { arch: 0.98, span: 1.7, iris: 0.46, pupil: 0.32, blinks: 3, bands: 11, columns: 19, gap: 0.12 } },
    shutter: { about: 'Chunky magenta blocks with wide gaps open and blink without shedding any flakes.', params: { bands: 5, columns: 11, gap: 0.3, crumbs: 0, iris: 0.6, pupil: 0.42 } },
    terminal: { about: 'A dense green dot-matrix eye opens and blinks like a terminal readout.', colors: ['#57ef8c', '#0f5a39', '#d4ffdf'], params: { bands: 13, columns: 25, gap: 0.26, crumbs: 18, iris: 0.5, pupil: 0.5 } },
  },
  build(fx) {
    eyeBlink(fx, false);
  },
  reduced(fx) {
    eyeBlink(fx, true);
  },
});

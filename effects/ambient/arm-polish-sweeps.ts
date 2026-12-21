import { clamp01, defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { glassPane, polishCloth, sleeve } from '../../shapes/arm-polish-sweeps.ts';

type Controls = 'size' | 'sweeps' | 'arc' | 'cloth' | 'paneHeight' | 'film' | 'trail' | 'glints';

/** Seconds per rhythm: one upper sweep and one lower sweep of the cloth. */
const PERIOD = 2;
const RELEASE = 0.6;
/** The pane quad's half-width and half-height in units; the pane's own shape sets its height inside it. */
const PANE_W = 1.36;
const PANE_H = 1.06;
/** Shoulder pivot, just off the right of the pane, and the two arm bone lengths. */
const SHOULDER: Vec2 = [1.32, -0.50];
const UPPER = 1.25;
const FORE = 1.02;
/** Half the width of the figure-eight the cloth walks on the glass, and its centre height. */
const SWEEP_X = 0.68;
const SWEEP_Y = 0.04;
/** Half-thickness of the upper sleeve and the forearm, in units. */
const UPPER_T = 0.24;
const FORE_T = 0.21;
/** The sleeve shape's round caps and soft edge need room inside the quad; the quad adds this much half-height. */
const CAP_ROOM = 1.35;

interface Pose {
  contact: Vec2;
  elbow: Vec2;
  wrist: Vec2;
  upperRot: number;
  foreRot: number;
  upperLen: number;
  foreLen: number;
}

/** Scene space for one moment of the loop: where the cloth presses and how the arm reaches it. */
function poseAt(phase: number, size: number, sweeps: number, arc: number, cloth: number, calm: boolean): Pose {
  const t = ((phase % 1) + 1) % 1;
  const ax = SWEEP_X * (calm ? 0.26 : 1);
  const ay = arc * (calm ? 0.22 : 1);
  const waves = calm ? 1 : sweeps;
  const cx = size * ax * Math.sin(TAU * waves * t);
  const cy = size * (SWEEP_Y + ay * Math.sin(TAU * t));
  const sx = SHOULDER[0] * size;
  const sy = SHOULDER[1] * size;
  const l1 = UPPER * size;
  const l2 = FORE * size;
  const dx = cx - sx;
  const dy = cy - sy;
  const raw = Math.hypot(dx, dy) || 1e-4;
  const reach = Math.max(Math.abs(l1 - l2) + 0.02 * size, Math.min(l1 + l2 - 0.012 * size, raw));
  const base = Math.atan2(dy, dx);
  const cosA = clamp01((l1 * l1 + reach * reach - l2 * l2) / (2 * l1 * reach)) * 2 - 1;
  const a = Math.acos(cosA);
  const axx = sx + l1 * Math.cos(base + a);
  const axy = sy + l1 * Math.sin(base + a);
  const bxx = sx + l1 * Math.cos(base - a);
  const bxy = sy + l1 * Math.sin(base - a);
  // The elbow hangs below the line from the shoulder to the cloth.
  const elbow: Vec2 = axy <= bxy ? [axx, axy] : [bxx, bxy];
  const ux = dx / raw;
  const uy = dy / raw;
  const hand: Vec2 = [sx + ux * reach, sy + uy * reach];
  const fx = hand[0] - elbow[0];
  const fy = hand[1] - elbow[1];
  const flen = Math.hypot(fx, fy) || 1e-4;
  const wrist: Vec2 = [hand[0] - (fx / flen) * cloth * 0.42, hand[1] - (fy / flen) * cloth * 0.42];
  const contact: Vec2 = [cx, cy];
  return {
    contact,
    elbow,
    wrist,
    upperRot: Math.atan2(elbow[1] - sy, elbow[0] - sx),
    foreRot: Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]),
    upperLen: Math.hypot(elbow[0] - sx, elbow[1] - sy),
    foreLen: Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]),
  };
}

function polish(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const size = p.size;
  const sweeps = Math.max(1, Math.round(p.sweeps));
  const arc = p.arc;
  const cloth = p.cloth * size;
  const trail = p.trail;
  const phase0 = fx.rand.range(0, 1);
  const salt = fx.rand.range(0, 1);
  const flat = fx.look.solid > 0;
  const glints = Math.max(2, Math.round(p.glints * fx.intensity * (calm ? 0.55 : 1)));
  const pose = (u: number): Pose => poseAt(u + phase0, size, sweeps, arc, cloth, calm);
  const contact = (phase: number): Vec2 => {
    const poseNow = poseAt(phase + phase0, size, sweeps, arc, cloth, calm);
    return poseNow.contact;
  };
  // Flat styles clear cleanly by shrinking shut over the first third of the release.
  const closeCurve = (u: number): number => Math.max(0, 1 - u / 0.34);

  fx.shape(glassPane, {
    name: 'pane', dur: PERIOD,
    size: [PANE_W * size, PANE_H * size],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
    p: { height: p.paneHeight, film: p.film, salt },
    close: { size: closeCurve },
  });

  // The polished swath trailing behind the cloth across the pane.
  fx.ribbon({
    name: 'gleam', dur: PERIOD, segments: 30,
    path: (s: number, u: number): Vec2 => contact(u - (1 - s) * trail),
    head: 1, tail: 0,
    width: cloth * 1.45,
    taper: (s: number): number => 0.06 + 0.94 * Math.pow(s, 1.3),
    color: ['primary', 'accent', 'core'],
    alpha: 1,
    glow: flat ? 0 : 0.45,
    close: { size: closeCurve, alpha: closeCurve },
  });

  // Polish glints shaken off the pane into the air in front of the glass.
  fx.field({
    name: 'glints', sprite: 'mote',
    rate: glints,
    life: 0.5,
    from: { shape: 'box', w: 1.9 * size, h: 1.05 * size, at: [0, 0.04 * size] },
    from3d: { shape: 'box', w: 1.9 * size, h: 1.05 * size, d: 0.5 * size, at: [0, 0.04 * size, 0.12 * size] },
    tilt: 0.95, speed: [0.06, 0.38],
    gravity: 0.45, gravityZ: 0.5, drag: 1.9, dragZ: 1.5,
    size: [0.07 * size, 0.17 * size],
    aspect: [1, 1.6],
    rot: [0, Math.PI],
    spin: [-2, 2],
    sizeOver: keys([0, 0.25], [0.18, 1], [0.7, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: closeCurve },
  });

  // Upper arm, from the shoulder to the elbow.
  fx.shape(sleeve, {
    name: 'arm', dur: PERIOD,
    pos: (u: number): Vec2 => {
      const q = pose(u);
      return [(SHOULDER[0] * size + q.elbow[0]) / 2, (SHOULDER[1] * size + q.elbow[1]) / 2];
    },
    rot: (u: number): number => pose(u).upperRot,
    size: [(u: number): number => pose(u).upperLen / 2 + CAP_ROOM * UPPER_T * size, UPPER_T * size],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.06,
    p: { r0: 0.9, r1: 0.8, cuff: 0, fold: 1, salt },
    close: { size: closeCurve },
  });

  // Forearm, from the elbow to the wrist under the cloth.
  fx.shape(sleeve, {
    name: 'arm', dur: PERIOD,
    pos: (u: number): Vec2 => {
      const q = pose(u);
      return [(q.elbow[0] + q.wrist[0]) / 2, (q.elbow[1] + q.wrist[1]) / 2];
    },
    rot: (u: number): number => pose(u).foreRot,
    size: [(u: number): number => pose(u).foreLen / 2 + CAP_ROOM * FORE_T * size, FORE_T * size],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.06,
    p: { r0: 0.88, r1: 0.74, cuff: 0.52, fold: 0.8, salt },
    close: { size: closeCurve },
  });

  // The bunched cloth pressed against the glass.
  fx.shape(polishCloth, {
    name: 'cloth', dur: PERIOD,
    pos: (u: number): Vec2 => pose(u).contact,
    rot: (u: number): number => pose(u).foreRot + 0.42,
    size: cloth,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.18,
    p: { salt, fold: (u: number): number => 0.16 * Math.sin(TAU * sweeps * u + salt * 6) },
    close: { size: closeCurve },
  });

  fx.sound('sweep', { loop: true, volume: 0.16, pitch: 0.86 });
  fx.sound('sweep', { at: 0.16, volume: 0.24, pitch: 1.12 });
  fx.sound('sweep', { at: 1.06, volume: 0.22, pitch: 0.98 });
  fx.sound('sparkle', { at: 0.62, volume: 0.16, pitch: 1.2 });
}

export default defineEffect({
  id: 'ambient.arm-polish-sweeps',
  title: 'Arm polishing glass',
  category: 'ambient',
  use: 'Place a misted window or mirror here when an arm reaches in to buff the glass in rhythmic sweeps, leaving a gleaming wiped swath.',
  find: {
    en: ['rhythmic arm sweeps polishing glass', 'arm polishing a window', 'buffing glass in arcs', 'sleeve wiping pane', 'polishing mirror with a cloth', 'window cleaning arm', 'gleaming wipe swath'],
    zh: ['有节奏地挥臂擦玻璃', '手臂擦玻璃', '抹布擦亮玻璃', '擦亮镜子', '擦窗'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.63,
  extentMax: 2.35,
  center: [0.3, -0.16],
  kind: 'sweep',
  objects: ['pane', 'arm', 'cloth'],
  params: {
    size: { default: 1, min: 0.78, max: 1.25, about: 'Scale of the pane, the arm and the sweep across it.' },
    sweeps: { default: 2, min: 1, max: 4, about: 'Arched sweeps the cloth makes each cycle, rounded to a whole number.' },
    arc: { default: 0.36, min: 0.18, max: 0.5, about: 'Half-height in units of the loops the cloth sweeps up and down the glass.' },
    cloth: { default: 0.36, min: 0.24, max: 0.48, about: 'Half-size of the bunched cloth and the width of the polished swath.' },
    paneHeight: { default: 0.86, min: 0.68, max: 0.94, about: 'Height of the pane relative to its width.' },
    film: { default: 0.72, min: 0.2, max: 1, about: 'How thick the cloudy smudge film on the glass is; 0.2 is barely hazy.' },
    trail: { default: 0.24, min: 0.12, max: 0.42, about: 'Share of the sweep the polished gleam keeps behind the cloth.' },
    glints: { default: 22, min: 6, max: 44, about: 'Bright glints shaken off the glass each second; 6 is a sparse shimmer.' },
  },
  variants: {
    brisk: {
      about: 'Fast tight figure-eight buffing with a small cloth and lots of sparks.',
      speed: 1.45,
      params: { sweeps: 4, arc: 0.3, cloth: 0.3, trail: 0.15, glints: 36, film: 0.62 },
    },
    deepBuff: {
      about: 'Slow heavy diagonal passes with a wide cloth through thick grime.',
      speed: 0.75,
      params: { sweeps: 1, arc: 0.48, cloth: 0.46, trail: 0.4, glints: 12, film: 0.95 },
    },
    sunlit: {
      about: 'An amber-sleeved arm buffs a sun-warmed pane with a golden gleam.',
      colors: ['#ffe6a4', '#a46a2c', '#ff9a3c', '#fff7dc'],
      params: { film: 0.5, glints: 42, trail: 0.3, arc: 0.34 },
    },
    squeakyDry: {
      about: 'A dry crisp buff on almost bare glass with no wet gleam behind the cloth.',
      parts: { gleam: { off: true } },
      params: { film: 0.26, cloth: 0.34, arc: 0.4, glints: 26 },
    },
  },
  build(fx) { polish(fx, false); },
  reduced(fx) { polish(fx, true); },
});

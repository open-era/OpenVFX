import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  pantographArms,
  pantographJoints,
  pantographSheen,
  pantographWindowLight,
} from '../../shapes/tech-map-pantograph-copier.ts';

type Params =
  | 'armLength'
  | 'barWidth'
  | 'swingSpan'
  | 'sheenStrength'
  | 'jointPlay'
  | 'glintSize'
  | 'traceWidth'
  | 'flecks';

// Two seconds: an exact multiple of 1/3 s (30 drawings in toon at 15 fps, 24 in pixel at 12 fps).
const PERIOD = 2;
// Opening unfold duration; the standing cycle begins here seamlessly.
const OPEN = 0.28;
// Closing release duration after stop().
const RELEASE = 0.45;
// Base half-width of a brass bar in UV units (at barWidth = 1).
const BASE_BAR_W = 0.052;

/** Smooth periodic swing curve: slowly sweeps right (0 -> 1 over 0..0.58), eases back (0.58..0.84), holds still (0.84..1). */
function swingCurve(u: number): number {
  if (u < 0.58) return 0.5 - 0.5 * Math.cos((Math.PI * u) / 0.58);
  if (u < 0.84) return 0.5 + 0.5 * Math.cos((Math.PI * (u - 0.58)) / 0.26);
  return 0;
}

/** Exact TypeScript mirror of `pantoPose` in shapes/tech-map-pantograph-copier.ts, scaled to effect units. */
function poseAt(
  swing: number,
  span: number,
  play: number,
  fold: number,
  quad: number,
): { a: Vec2; b: Vec2; c: Vec2; d: Vec2; e: Vec2; f: Vec2 } {
  const fAmt = Math.max(0, Math.min(1, fold));
  const s = swing * (1 - fAmt);
  const playFlex = Math.sin(Math.max(0, Math.min(1, s)) * Math.PI) * 0.09 * play;
  const a1 = 1.14 - 0.34 * span * s - 0.08 * (play - 1) * (0.35 + 0.65 * s) + fAmt * 0.42;
  const a2 = -0.82 + 0.38 * span * s + 0.16 * (play - 1) * (0.45 + 0.55 * s) + playFlex - fAmt * 0.62;
  const l1 = 0.84 * (1 - 0.14 * fAmt);
  const l2 = 0.84 * (1 - 0.14 * fAmt);
  const ax = -0.68 + 0.12 * fAmt;
  const ay = -0.28;
  const bx = ax + l1 * Math.cos(a1);
  const by = ay + l1 * Math.sin(a1);
  const cx = bx + l2 * Math.cos(a2);
  const cy = by + l2 * Math.sin(a2);
  const dx = ax + (bx - ax) * 0.52;
  const dy = ay + (by - ay) * 0.52;
  const fx = bx + (cx - bx) * 0.52;
  const fy = by + (cy - by) * 0.52;
  const ex = dx + (fx - bx);
  const ey = dy + (fy - by);
  return {
    a: [ax * quad, ay * quad],
    b: [bx * quad, by * quad],
    c: [cx * quad, cy * quad],
    d: [dx * quad, dy * quad],
    e: [ex * quad, ey * quad],
    f: [fx * quad, fy * quad],
  };
}

/** Shared builder for full motion and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.armLength;
  const k = Math.sqrt(fx.intensity);
  const quad = L * 1.56;
  const span = fx.p.swingSpan;
  const play = fx.p.jointPlay;
  const sheen = fx.p.sheenStrength;
  const glint = fx.p.glintSize * (calm ? 0.55 : 1);
  const barW = BASE_BAR_W * fx.p.barWidth * (fx.look.solid > 0 ? 1.12 : 1);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;

  // Per-part recolour handling: if a game recolours only `sheen` or `joints` with one colour,
  // paint its main feature with `primary` so that exact colour shows cleanly.
  const sheenMain = fx.recoloured('sheen', true) ? 'primary' : 'core';
  const jointMain = fx.recoloured('joints', true) ? 'primary' : 'accent';

  // Motion curves across one standing 2 s period. In calm (reduced-motion) mode the frame holds
  // a poised mid-swing stance with a slow, gentle breath of light instead of sweeping rapidly.
  const swing = calm ? () => 0.45 : swingCurve;
  const sheenWave = calm
    ? (u: number): number => 0.46 + 0.08 * Math.sin(u * TAU)
    : keys([0, -0.15], [0.08, 0.0], [0.64, 1.08], [0.76, 1.25], [1, 1.25]);
  const sweepOn = calm
    ? () => 0.42
    : keys([0, 0], [0.07, 1], [0.62, 1], [0.74, 0], [1, 0]);
  const jointPhase = calm
    ? () => 0.36
    : (u: number): number => u;

  // Closing curves over the release (e in 0..1): the pantograph folds and shrinks shut cleanly
  // well before the release ends, leaving zero hairline or pixel ghosts in any theme.
  const closeSize = keys([0, 1], [0.12, 1.02], [0.54, 0], [1, 0]);
  const closeBarW = keys([0, 1], [0.16, 1], [0.48, 0], [1, 0]);
  const closeOpen = keys([0, 1], [0.45, 0], [1, 0]);
  const closeSoftAlpha = flat ? undefined : keys([0, 1], [0.3, 0.85], [0.52, 0], [1, 0]);

  const scaleF = L / 1.1;
  const spreadZ = fx.rand.range(0.85, 1.15);
  const zSheet = -0.22 * scaleF;
  const zCopyC = -0.1 * scaleF;
  const zCopyE = -0.06 * scaleF;
  const zInner = 0.02 * scaleF;
  const zOuter = 0.08 * scaleF;
  const zInnerSheen = 0.036 * scaleF;
  const zOuterSheen = 0.096 * scaleF;
  const zJoints = 0.13 * scaleF;

  // ---- 1. Window light & drafting-sheet scale marks (behind the pantograph)
  fx.shape(pantographWindowLight, {
    name: 'windowLight',
    loop: false,
    dur: OPEN,
    facing: 'upright',
    pos: [0, 0, zSheet],
    size: quad * 1.02,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.45,
    alpha: flat ? 1 : fade(0.3, 0),
    p: { swing: 0, sheen, solid, open: ramp(0.15, 1, ease.outCubic) },
    close: { size: closeSize, ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}), p: { open: closeOpen } },
  });
  fx.shape(pantographWindowLight, {
    name: 'windowLight',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zSheet],
    size: quad * 1.02,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.45,
    p: { swing, sheen, solid, open: 1 },
    close: { size: closeSize, ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}), p: { open: closeOpen } },
  });

  // ---- 2. Scaled copy line traced by the copying nib C and tracer pivot E
  if (fx.p.traceWidth > 0) {
    const ribbonW = 0.076 * fx.p.traceWidth * scaleF * (flat ? 1.25 : 1);
    const traceHead = calm ? 1 : keys([0, 0.06], [0.06, 0.12], [0.58, 1], [0.84, 1], [1, 1]);
    const traceTail = calm ? 0 : keys([0, 0], [0.64, 0], [0.86, 0.96], [0.92, 1], [1, 1]);
    const traceWidthCurve = calm
      ? () => ribbonW * 0.88
      : (u: number): number => ribbonW * keys([0, 0], [0.06, 1], [0.64, 1], [0.86, 0.15], [0.92, 0], [1, 0])(u);

    // Primary scaled copy arc swept by nib C as the arm swings right.
    fx.ribbon({
      name: 'copyLine',
      at: OPEN,
      path: (s) => { const [px, py] = poseAt(s, span, play, 0, quad).c; return [px, py, zCopyC]; },
      head: traceHead,
      tail: traceTail,
      width: traceWidthCurve,
      taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI * 0.85 + 0.15),
      color: ['secondary', 'accent', 'core'],
      alpha: flat ? 1 : 0.95,
      glow: flat ? 0.12 : 0.78,
      segments: 20,
      close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 1], [0.34, 0]) },
    });

    // Companion half-scale tracer arc at inner pivot E showing the pantograph's 2:1 copy ratio.
    fx.ribbon({
      name: 'copyLine',
      at: OPEN,
      path: (s) => { const [px, py] = poseAt(s, span, play, 0, quad).e; return [px, py, zCopyE]; },
      head: traceHead,
      tail: traceTail,
      width: (u) => traceWidthCurve(u) * 0.7,
      taper: (s) => 0.45 + 0.55 * s,
      color: ['secondary', 'accent'],
      alpha: flat ? 1 : 0.84,
      glow: flat ? 0.05 : 0.48,
      segments: 14,
      close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 1], [0.34, 0]) },
    });
  }

  // ---- 3. Four articulated brass bars (unfold on opening, layered inner & outer planes on standing cycle)
  const introSize = (u: number): number => quad * (0.28 + 0.72 * ease.outBack(u));
  const introFold = ramp(1, 0, ease.outCubic);
  const shapeClose = {
    size: closeSize,
    ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}),
    p: { barW: closeBarW },
  };

  fx.shape(pantographArms, {
    name: 'arms',
    loop: false,
    dur: OPEN,
    facing: 'upright',
    pos: [0, 0, zOuter],
    size: introSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.25,
    p: { swing: 0, span, play, barW, sheen, solid, fold: introFold, part: 0 },
    close: shapeClose,
  });
  fx.shape(pantographArms, {
    name: 'arms',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zInner],
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.18,
    p: { swing, span, play, barW, sheen, solid, fold: 0, part: 1 },
    close: shapeClose,
  });
  fx.shape(pantographArms, {
    name: 'arms',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zOuter],
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.25,
    p: { swing, span, play, barW, sheen, solid, fold: 0, part: 2 },
    close: shapeClose,
  });

  // ---- 4. Running bright sheen line along each bar plane, settling back to a dull gleam
  fx.shape(pantographSheen, {
    name: 'sheen',
    loop: false,
    dur: OPEN,
    facing: 'upright',
    pos: [0, 0, zOuterSheen],
    size: introSize,
    color: sheenMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.1 : 0.9,
    p: { swing: 0, span, play, barW, sheen, wave: ramp(0, 0.35), sweepOn: ramp(0, 0.5), solid, fold: introFold, part: 0 },
    close: shapeClose,
  });
  fx.shape(pantographSheen, {
    name: 'sheen',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zInnerSheen],
    size: quad,
    color: sheenMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.1 : 0.72,
    p: { swing, span, play, barW, sheen, wave: sheenWave, sweepOn, solid, fold: 0, part: 1 },
    close: shapeClose,
  });
  fx.shape(pantographSheen, {
    name: 'sheen',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zOuterSheen],
    size: quad,
    color: sheenMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.1 : 0.9,
    p: { swing, span, play, barW, sheen, wave: sheenWave, sweepOn, solid, fold: 0, part: 2 },
    close: shapeClose,
  });
  fx.light({
    name: 'sheen',
    at: OPEN,
    color: 'accent',
    intensity: calm
      ? () => 0.45 * sheen
      : (u) => (0.25 + 0.95 * sweepOn(u) * Math.sin(Math.min(1, u / 0.72) * Math.PI)) * sheen,
    radius: quad * 2.2,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- 5. Six brass pivot joints that glint in sequence across the rightward swing
  fx.shape(pantographJoints, {
    name: 'joints',
    loop: false,
    dur: OPEN,
    facing: 'upright',
    pos: [0, 0, zJoints],
    size: introSize,
    color: jointMain,
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0.08 : 0.8,
    p: { swing: 0, span, play, barW, sheen, glint, phase: 0.14, solid, fold: introFold },
    close: shapeClose,
  });
  fx.shape(pantographJoints, {
    name: 'joints',
    at: OPEN,
    facing: 'upright',
    pos: [0, 0, zJoints],
    size: quad,
    color: jointMain,
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0.08 : 0.8,
    p: { swing, span, play, barW, sheen, glint, phase: jointPhase, solid, fold: 0 },
    close: shapeClose,
  });

  // ---- 6. Warm light flecks & brass dust falling from the glinting linkage (real gravity & wind)
  if (fx.p.flecks > 0) {
    const midPose = poseAt(0.5, span, play, 0, quad);
    // Longest life 0.5 s divides PERIOD (2 s) cleanly for exact seamless loops.
    fx.sprites({
      name: 'glints',
      at: OPEN,
      sprite: 'flare',
      rate: fx.p.flecks * fx.intensity * (calm ? 0.45 : 1),
      life: [0.28, 0.5],
      depthOffset: (p) => zJoints + (p.r[3]! - 0.35) * spreadZ * (0.28 + p.u * 0.9),
      from: { shape: 'line', from: midPose.a, to: midPose.c },
      dir: Math.PI * 0.28,
      spread: Math.PI * 0.85,
      speed: [0.35 * scaleF, 1.05 * scaleF],
      gravity: 2.1,
      drag: 1.6,
      size: [0.055 * scaleF * glint, 0.095 * scaleF * glint],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.2], [0.18, 1], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.1, 0.35) }),
      spin: calm || pix ? 0 : [-4, 4],
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.2 : 0.95,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Closing puff of settling metallic flecks when the pantograph folds away on stop().
    fx.sprites({
      name: 'glints',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(3, Math.round(fx.p.flecks * 0.9 * k)),
      life: [0.14, 0.25],
      depthOffset: (p) => zJoints + (p.r[3]! - 0.35) * spreadZ * (0.28 + p.u * 0.9),
      from: { shape: 'line', from: midPose.a, to: midPose.c },
      dir: Math.PI * 0.4,
      spread: Math.PI * 1.1,
      speed: [0.5 * scaleF, 1.5 * scaleF],
      gravity: 2.6,
      drag: 2.4,
      size: [0.05 * scaleF, 0.08 * scaleF],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: fall(0.25),
      ...(flat ? {} : { alphaOver: fall(0.4) }),
      color: ['accent', 'secondary', 'primary'],
      glow: flat ? 0.1 : 0.85,
    });
  }

  // ---- Sound & camera feel
  fx.sound('sweep', { volume: 0.55, pitch: 0.92 });
  fx.sound('sparkle', { at: OPEN + 0.32, volume: 0.48, pitch: 1.12 });
  fx.sound('pop', { when: 'stop', volume: 0.52, pitch: 0.85 });
  if (!calm) {
    fx.feel({ zoom: 0.012, shake: 0.025 });
    fx.feel({ when: 'stop', shake: 0.03 });
  }
}

export default defineEffect({
  id: 'tech.map-pantograph-copier',
  title: 'Map Pantograph Copier',
  category: 'tech',
  kind: 'glints',
  objects: ['arms', 'joints'],
  use: 'An active drafting or map-copying mechanism: four brass pantograph bars unfold, swing rightward catching window light with sequential joint glints and a running sheen line, then fold away when stopped.',
  find: {
    en: [
      'pantograph',
      'map copier',
      'drafting arm',
      'brass linkage',
      'cartography',
      'mechanical arm',
      'tracing frame',
      'sheen',
      'glint',
    ],
    zh: ['缩放仪', '地图复制器', '黄铜连杆', '绘图机械臂', '制图仪器', '关节反光', '金属光泽'],
  },
  events: ['ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.0,
  // At armLength 1.75 the quad half-size reaches 2.73 and falling flecks reach about 3.25 units.
  extentMax: 3.3,
  source: 'map-pantograph-copier/pantograph-brass-arm-flex',
  params: {
    armLength: {
      default: 1.1,
      min: 0.65,
      max: 1.75,
      about: 'Length scale of the four brass pantograph arms in units; 1.1 frames a drafting instrument cleanly.',
    },
    barWidth: {
      default: 1,
      min: 0.55,
      max: 1.7,
      about: 'Thickness of the brass bars and pivot collars; 0.55 draws slender rods, 1.7 heavy bars.',
    },
    swingSpan: {
      default: 1,
      min: 0.35,
      max: 1.55,
      about: 'How far to the right the pantograph linkage swings across its cycle.',
    },
    sheenStrength: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Brightness and prominence of the running window-light line along the bars and joint glints.',
    },
    jointPlay: {
      default: 1,
      min: 0.1,
      max: 2,
      about: 'Mechanical flex and parallelogram scissor play at the hinges during the rightward swing.',
    },
    glintSize: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Size of the sequential four-point star glints flashing on each pivot joint.',
    },
    traceWidth: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Width of the scaled copy arc traced by the copying nib and tracer pivot; 0 for none.',
    },
    flecks: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Warm light flecks and brass dust motes falling from the glinting joints per second; 0 for none.',
    },
  },
  variants: {
    antiqueBrass: {
      about: 'Warm aged brass rods with a rich golden sheen, wider bars and loose heirloom joint play.',
      colors: ['#d49b38', '#8c5319', '#ffe27a'],
      params: { barWidth: 1.45, sheenStrength: 1.45, jointPlay: 1.6, flecks: 14 },
    },
    blueprint: {
      about: 'Crisp cyan-and-cobalt technical linkage with tight hinges and a bold scaled copy line for map overlays.',
      colors: ['#38d8ff', '#2a56e8', '#e8ffff'],
      params: { barWidth: 0.72, swingSpan: 1.35, jointPlay: 0.25, traceWidth: 1.65, glintSize: 1.3 },
      speed: 1.25,
    },
    compact: {
      about: 'A smaller, slower pocket pantograph with a soft dull gleam and no falling flecks for subtle UI markers.',
      params: { armLength: 0.75, swingSpan: 0.6, sheenStrength: 0.6, flecks: 0 },
      speed: 0.7,
      volume: 0.6,
      shake: 0,
    },
    clockwork: {
      about: 'Wide-swinging copper-and-ember linkage with bold joint glints and lively sparks for a busy workshop.',
      colors: ['#ff7a33', '#b83227', '#ffdf6b'],
      params: { armLength: 1.4, swingSpan: 1.45, glintSize: 1.6, sheenStrength: 1.6, flecks: 18 },
      speed: 1.35,
      pitch: 1.15,
    },
    steelFrameTrace: {
      about: 'A blue-white line of light runs along the bars of a hinged steel frame.',
      colors: ['#52667d', '#162438', '#8197aa'],
      glow: 0.5,
      parts: {
        windowLight: { off: true },
        sheen: { colors: ['#ecffff', '#4dbbff', '#86eaff'] },
        joints: { colors: ['#64788c', '#172433', '#8295a8'] },
      },
      params: {
        armLength: 1.3, barWidth: 1.32, swingSpan: 0.35, jointPlay: 0.45,
        sheenStrength: 1.65, glintSize: 0.55, traceWidth: 0, flecks: 0,
      },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { flexingPlank } from '../../shapes/flexing-plank.ts';

type Key = 'span' | 'depth' | 'thickness' | 'sag' | 'gap' | 'slant' | 'grain' | 'peak';

// 3D staging. The plank is a real solid: two extruded halves pinned at the board's ends that swing down about
// their pivots as the load bends the middle, with the painted wood-grain face standing upright in front of them
// and the cast shadow laid on the floor below. The whole drawing is lifted by LIFT effect units and the effect
// centre by the same amount, so the flat 2D projection stays exactly where it was while the 3D play sits above
// the floor. In flat hosts the solid halves project to thin bars that stay inside the opaque painted board.
const LIFT = 1.15;
const LEAN = 0.075;         // the painted board's baseline upward slope to the right (shader units per unit x)
const SQ = Math.sqrt(0.75); // flat hosts project solid heights at cos 30 degrees
const REACH = 0.684;        // half length of each solid half, so the two meet at the middle while their corners stay inside
const INSET = 0.006;        // corner margin from the painted board's two front ends
const K_SLOPE = 1.3;        // chord slope of the painted bend over each half
const OFF = 0;              // extra lift of the solid centreline above the painted edge middle
const THICK_FACTOR = 0.5;   // solid thickness as a share of the painted edge
const X_LEFT = -0.775;      // left front corner of the painted board (uv x)
const X_RIGHT = 0.665;      // right front corner of the painted board (uv x)
// In a flat host a mesh's ground position projects its height and away components: screen y = 0.5 y + 0.866 z.
const POS = [0, LIFT * (2 - 2 * SQ), LIFT] as const;

function halfSolid(lz: number, sign: 1 | -1, len: number, thick: number, width: number): { kind: 'extrude'; outline: Vec2[]; depth: number; bevel: number } {
  const lo = lz - thick / 2;
  const hi = lz + thick / 2;
  const x0 = sign > 0 ? 0 : -len;
  const x1 = sign > 0 ? len : 0;
  return { kind: 'extrude', outline: [[x0, lo], [x1, lo], [x1, hi], [x0, hi]], depth: width, bevel: Math.min(0.006, thick * 0.08) };
}

function build(fx: Fx<Key>) {
  const { span, depth, thickness, sag, gap, slant, grain, peak } = fx.p as Record<Key, number>;
  const size = (u: number) => span * Math.sqrt(fx.intensity) * ease.outCubic(clamp01(u / 0.13))
    * ease.smooth(clamp01((0.96 - u) / 0.15));
  const bend = (u: number) => {
    const load = ease.smooth(clamp01((u - 0.1) / (peak - 0.1)));
    const release = clamp01((u - peak - 0.07) / (0.84 - peak));
    if (fx.reduced) return sag * (0.44 + 0.23 * load * (1 - ease.smooth(release)));
    // A short spring back past straight, then a smaller downward deflection.
    return sag * load * Math.cos(release * 6.7) * (1 - release) ** 2;
  };
  const wood = { bend, depth, thickness, gap, slant, grain, knot: fx.rand.range(-0.53, -0.16), phase: fx.rand.angle() };
  const tint = fx.recoloured('shadow');

  // The solid halves follow the chord of the painted bend on each side of the middle; both meet at the centre
  // for the whole play and their outer ends stay pinned to the painted board's two front corners.
  const tanLeft = (u: number) => (K_SLOPE * bend(u) - LEAN) / SQ;
  const tanRight = (u: number) => -(K_SLOPE * bend(u) + LEAN) / SQ;
  const tiltLeft = (u: number) => Math.atan(tanLeft(u));
  const tiltRight = (u: number) => Math.atan(tanRight(u));
  const lzLeft = (0.236 - 0.39 * thickness) / SQ + OFF;   // midline of the sawn front edge
  const lzRight = lzLeft + REACH * (2 * LEAN) / SQ;
  const thick = THICK_FACTOR * thickness;
  const width = 1.5 * depth;
  const solidLeft = halfSolid(lzLeft, 1, REACH, thick, width);
  const solidRight = halfSolid(lzRight, -1, REACH, thick, width);
  // A half is stretched by 1/cos(tilt) so its horizontal reach stays REACH and its two ends stay on the board.
  const scaleLeft = (u: number) => size(u) / Math.cos(tiltLeft(u));
  const scaleRight = (u: number) => size(u) / Math.cos(tiltRight(u));
  // Keep the tilted end corners inside the painted board's two front corners as well.
  const radiusLeft = (u: number) => size(u) * (X_LEFT + INSET + 0.5 * thick * Math.abs(tanLeft(u)) - lzLeft * tanLeft(u));
  const radiusRight = (u: number) => size(u) * (X_RIGHT - INSET - 0.5 * thick * Math.abs(tanRight(u)) - lzRight * tanRight(u));
  // The upright painted face stands just in front of the solid's widest point.
  const zFace = -POS[1] + span * Math.sqrt(fx.intensity) * width * 0.5 + 0.06;

  fx.shape(flexingPlank, {
    name: 'shadow', space: 'ground', pos: [0, LIFT, 0.01], size, dur: fx.duration, glow: 0,
    color: tint ? 'primary' : 'dark', color2: 'secondary', color3: 'accent',
    p: { ...wood, layer: 0, tint: tint ? 1 : 0 },
  });
  for (const [geometry, scale, radius, tilt] of [
    [solidLeft, scaleLeft, radiusLeft, tiltLeft],
    [solidRight, scaleRight, radiusRight, tiltRight],
  ] as const) {
    fx.mesh({
      name: 'plank', dur: fx.duration, geometry, size: scale, pos: [...POS], radius, rot: 0, tilt,
      variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
      color: 'dark', color2: 'secondary', color3: 'primary', rim: 0.85, emissive: 0, fallback: 'none',
    });
  }
  fx.shape(flexingPlank, {
    name: 'cutEdge', pos: [0, LIFT, zFace], facing: 'upright', size, dur: fx.duration, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', p: { ...wood, layer: 1 },
  });
  fx.shape(flexingPlank, {
    name: 'face', pos: [0, LIFT, zFace + 0.004], facing: 'upright', size, dur: fx.duration, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', p: { ...wood, layer: 2 },
  });
  fx.sound('hit', { at: fx.duration * peak, volume: 0.21, pitch: 0.57 });
}

export default defineEffect({
  id: 'shadow.flexing-plank', category: 'shadow', title: 'Flexing plank and shifting shadow',
  kind: 'shadow', objects: ['face', 'cutEdge'],
  use: 'Place below the middle of a wooden board when a load bends it and draws its shadow closer.',
  find: {
    en: ['wooden board bending shadow shift', 'flexing plank shadow', 'sagging floorboard', 'bowing timber', 'wood spring back'],
    zh: ['木板弯曲阴影移动', '木板受压下弯', '木板回弹', '地板弯曲投影'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.2, extent: 2.4, extentMax: 3.2, center: [0, LIFT],
  params: {
    span: { default: 2.4, min: 1.55, max: 3.2, about: 'Half size of the board and its projected shadow in scene units.' },
    depth: { default: 0.21, min: 0.13, max: 0.28, about: 'Width of the visible top surface relative to the span.' },
    thickness: { default: 0.11, min: 0.07, max: 0.16, about: 'Thickness of the sawn front edge.' },
    sag: { default: 0.42, min: 0.15, max: 0.54, about: 'Maximum dip of the middle between the two fixed ends.' },
    gap: { default: 0.48, min: 0.34, max: 0.57, about: 'Separation of the board and its shadow before loading.' },
    slant: { default: 0.13, min: -0.09, max: 0.19, about: 'Sideways throw of the shadow from the overhead light.' },
    grain: { default: 5, min: 3, max: 9, about: 'Number of growth lines crossing the width of the board.' },
    peak: { default: 0.44, min: 0.29, max: 0.6, about: 'Fraction of the play when pressure reaches its peak.' },
  },
  variants: {
    underPressure: { about: 'A thin oak board bends deeply and holds the weight before springing back.',
      colors: ['#d08b48', '#65341e', '#ffd58d'], params: { sag: 0.54, thickness: 0.075, peak: 0.56, gap: 0.38 }, speed: 0.8 },
    sleeper: { about: 'A thick dark sleeper gives only a little under a sudden impact.',
      colors: ['#915739', '#41232a', '#d79363'], params: { depth: 0.28, thickness: 0.16, grain: 8, sag: 0.17, peak: 0.3 }, speed: 1.3 },
    footbridge: { about: 'A narrow sunbleached walkway plank casts a long shadow to the left.',
      colors: ['#dbc9a3', '#665856', '#fff1c6'], params: { depth: 0.14, grain: 3, gap: 0.57, slant: -0.09, sag: 0.33 } },
  },
  build, reduced: build,
});

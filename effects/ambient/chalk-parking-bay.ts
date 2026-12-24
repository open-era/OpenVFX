import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { parkingBayGuide, parkingBayLines } from '../../shapes/chalk-parking-bay.ts';

type Params =
  | 'bayLength'
  | 'bayWidth'
  | 'width'
  | 'speed'
  | 'dashStitch'
  | 'roughness'
  | 'glowHead'
  | 'persist'
  | 'guideSwing'
  | 'dust'
  | 'liftHeight';

const DURATION = 3.0;
const QUAD = 2.15;
const LINE_W = 0.16;
const GUIDE_W = 0.12;
const CURB_H = 0.15;
const CURB_D = 0.24;
const CURB_END = 0.22;
const CURB_GAP = 0.04;

/** A low kerbstone bar: a chamfered block cut from a flat side profile. */
function curbOutline(halfLen: number, height: number): readonly (readonly [number, number])[] {
  const cham = 0.045;
  const shoulder = height * 0.72;
  return [
    [-halfLen, 0],
    [halfLen, 0],
    [halfLen, shoulder],
    [halfLen - cham, height],
    [-halfLen + cham, height],
    [-halfLen, shoulder],
  ];
}

/** Shared builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    bayLength,
    bayWidth,
    width: widthScale,
    speed,
    dashStitch,
    roughness,
    glowHead,
    persist,
    guideSwing,
    dust,
    liftHeight,
  } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmLift = calm ? 0.5 : 1;

  // Ground layout, in design units: the bay runs along x in front of a kerb on its +y side.
  const hL = bayLength * 0.5;
  const hW = bayWidth * 0.5;
  const lineW = LINE_W * widthScale;
  const guideW = GUIDE_W * widthScale;

  // The swing-in guide is two tangent arcs and a straight tail with an arrowhead.
  const swing = clamp01(guideSwing);
  const laneOut = 0.16 + 0.34 * swing;
  const endY = hW * 0.16;
  const startX = hL + 0.06;
  const startY = -(hW + laneOut);
  const rArc = (hW + laneOut + endY) * 0.5;
  const c1x = startX;
  const c1y = startY + rArc;
  const tieY = endY;
  const tailX = -hL * 0.55;
  const arrow = 0.2;

  // Timing: bay stroke, guide stroke, hold, then clean clear before DURATION.
  const bayStart = 0.05;
  const bayDur = Math.min(1.45, Math.max(0.5, 1.15 / speed));
  const bayEnd = bayStart + bayDur;
  const gStart = bayStart + bayDur * 0.5;
  const guideDur = Math.min(1.15, Math.max(0.38, 0.9 / speed));
  const guideEnd = gStart + guideDur;
  const drawEnd = Math.max(bayEnd, guideEnd);
  const holdEnd = drawEnd + 0.16 + 0.34 * persist;
  const fadeEnd = Math.min(DURATION - 0.1, holdEnd + 0.55);
  const fadeSpan = Math.max(0.12, fadeEnd - holdEnd);
  const holdFrac = clamp01(holdEnd / fadeEnd);

  const liftK = liftHeight * calmLift * k;

  const baySweep = (u: number): number => {
    const p = clamp01((u * fadeEnd - bayStart) / bayDur);
    return calm ? p : ease.smooth(p);
  };
  const guideSweep = (u: number): number => {
    const p = clamp01((u * fadeEnd - gStart) / guideDur);
    return calm ? p : ease.smooth(p);
  };
  const headBay = (u: number): number => {
    const t = u * fadeEnd;
    const on = clamp01((t - bayStart) / 0.06);
    const off = clamp01(1 - (t - bayEnd) / 0.16);
    return glowHead * Math.min(on, off) * (calm ? 0.65 : 1);
  };
  const headGuide = (u: number): number => {
    const t = u * fadeEnd;
    const on = clamp01((t - gStart) / 0.06);
    const off = clamp01(1 - (t - guideEnd) / 0.2);
    return glowHead * Math.min(on, off) * (calm ? 0.65 : 1);
  };
  const alphaFade = keys([0, 1], [holdFrac, 1], [1, 0]);
  const erodeCurb = (u: number): number => clamp01((u * fadeEnd - holdEnd) / fadeSpan);

  // 1. Kerbstone along the curb side of the bay: a real solid block standing on the ground.
  const curbHalf = hL + CURB_END;
  const curbY = hW + CURB_GAP + CURB_D * 0.5;
  fx.mesh({
    name: 'curb',
    geometry: { kind: 'extrude', outline: curbOutline(curbHalf, CURB_H), depth: CURB_D, bevel: 0.012 },
    size: k,
    pos: [0, curbY * k, 0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.45,
    emissive: 0.18,
    dur: fadeEnd,
    erode: erodeCurb,
    fallback: 'none',
  });

  // 2. The chalk bay outline on the ground, drawn in one continuous stroke.
  fx.shape(parkingBayLines, {
    name: 'bayLines',
    space: 'ground',
    dur: fadeEnd,
    size: QUAD * k,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.34 + 0.34 * glowHead : 0.05,
    alpha: alphaFade,
    p: {
      quad: QUAD,
      hL,
      hW,
      width: lineW,
      sweep: baySweep,
      grain: roughness,
      head: headBay,
      shoulder: 0.5 + 0.25 * roughness,
    },
  });

  // 3. The dashed swing-in guide on the ground, ending in an arrowhead.
  fx.shape(parkingBayGuide, {
    name: 'guideArc',
    space: 'ground',
    dur: fadeEnd,
    size: QUAD * k,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.38 + 0.3 * glowHead : 0.06,
    alpha: alphaFade,
    p: {
      quad: QUAD,
      width: guideW,
      sweep: guideSweep,
      dash: dashStitch,
      grain: roughness,
      head: headGuide,
      shoulder: 0.45,
      c1x,
      c1y,
      r1: rArc,
      r2: rArc,
      tailX,
      arrow,
    },
  });

  // 4. Chalk dust specks lifting off each fresh stroke and settling back, in ground space so they
  //    rise in height off the floor in 3D and lie along the lines in the 2D projection.
  const dustN = Math.max(1, Math.round(dust * fx.intensity));
  const dustBase = {
    space: 'ground' as const,
    sprite: 'mote' as const,
    life: [0.5, 0.94] as const,
    tilt: 0.95,
    speed: [0.15 * liftK, 0.6 * liftK] as const,
    gravityZ: -0.55 * calmLift,
    drag: 0.8,
    dragZ: 1.05,
    size: [0.022 * k, 0.07 * k] as const,
    sizeOver: keys([0, 0.18], [0.12, 1], [0.72, 0.8], [1, 0]),
    alphaOver: fade(0.06, 0.45),
    color: ['core', 'primary', 'secondary'] as const,
    glow: soft ? 0.55 : 0.14,
    flow: { strength: 0.2 * k, scale: 0.55 * k, scroll: 0.6, z: 0.06 * liftHeight * calmLift },
  };
  const gTop = Math.max(tieY + 0.2, 0);
  const emitters = [
    { share: 0.15, at: bayStart, emit: bayDur * 0.36, cx: -hL, cy: 0, w: 0.14, h: 2 * hW },
    { share: 0.3, at: bayStart + bayDur * 0.26, emit: bayDur * 0.5, cx: 0, cy: -hW, w: 2 * hL, h: 0.14 },
    { share: 0.15, at: bayStart + bayDur * 0.64, emit: bayDur * 0.36, cx: hL, cy: 0, w: 0.14, h: 2 * hW },
    {
      share: 0.4,
      at: gStart,
      emit: guideDur * 0.94,
      cx: (tailX - 0.1 + startX + 0.1) * 0.5,
      cy: (startY - 0.12 + gTop) * 0.5,
      w: startX + 0.1 - (tailX - 0.1),
      h: gTop - (startY - 0.12),
    },
  ];
  for (const e of emitters) {
    const cx = e.cx * k;
    const cy = e.cy * k;
    const w = e.w * k;
    const h = e.h * k;
    fx.field({
      ...dustBase,
      name: 'chalkDust',
      at: e.at,
      emit: Math.max(0.05, e.emit),
      count: Math.max(1, Math.round(dustN * e.share)),
      from: { shape: 'box', w, h, at: [cx, cy] },
      from3d: { shape: 'box', at: [cx, cy, 0.028 * k], w, h, d: 0.045 * k },
    });
  }

  // 5. Soft chalk powder puffs lifting off the made bay and drifting thin.
  const puffScale = flat ? 0.5 : 1;
  fx.field({
    name: 'chalkPuff',
    space: 'ground',
    sprite: 'puff',
    at: bayStart,
    emit: Math.max(0.05, bayDur * 0.94),
    count: Math.max(2, Math.round(dustN * (flat ? 0.055 : 0.09))),
    life: [0.55, 0.94],
    from: { shape: 'box', w: 2 * hL * k, h: 2 * hW * k, at: [0, 0] },
    from3d: { shape: 'box', at: [0, 0, 0.05 * k], w: 2 * hL * k, h: 2 * hW * k, d: 0.07 * k },
    tilt: 0.9,
    speed: [0.06 * liftK, 0.26 * liftK],
    gravityZ: -0.34 * calmLift,
    drag: 1,
    dragZ: 1.15,
    size: [0.06 * k * puffScale, 0.15 * k * puffScale],
    sizeOver: keys([0, 0.2], [0.14, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fade(0.1, 0.5),
    color: ['primary', 'accent', 'secondary'],
    glow: soft ? 0.22 : 0.04,
    flow: { strength: 0.16 * k, scale: 0.7 * k, scroll: 0.5, z: 0.05 * liftHeight * calmLift },
  });

  fx.sound('sweep', { at: bayStart, pitch: 1.12, volume: 0.42 });
  fx.sound('sweep', { at: gStart, pitch: 1.34, volume: 0.3 });
  fx.sound('tick', { at: guideEnd, pitch: 1.25, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.chalk-parking-bay',
  title: 'Chalk parking bay',
  category: 'ambient',
  use: 'Lay a hand-drawn chalk outline of a parallel parking bay on the ground, traced in one stroke with a dashed swing-in guide and lifting chalk dust; place it on a roadway or a driving yard.',
  find: {
    en: ['chalk parking bay', 'parallel parking space', 'parking bay chalk lines', 'chalk traces parking space', 'parking maneuver guide'],
    zh: ['粉笔停车位', '侧方停车粉笔线', '停车位粉笔痕迹'],
  },
  events: ['level.start', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.5,
  peakAgeSec: 1.9,
  kind: 'trace',
  objects: ['curb'],
  params: {
    bayLength: { default: 2.6, min: 2.0, max: 3.4, about: 'Length of the parking bay along the curb, in units.' },
    bayWidth: { default: 1.3, min: 1.0, max: 1.7, about: 'Width of the bay out from the curb, in units.' },
    width: { default: 1, min: 0.55, max: 1.9, about: 'Thickness of the chalk lines: 0.55 is a fine line, 1.9 is a bold band.' },
    speed: { default: 1, min: 0.5, max: 2.2, about: 'How fast the chalk strokes sweep out the bay and its guide.' },
    dashStitch: { default: 0.55, min: 0, max: 1, about: 'Breaks the guide arc into dashes: 0 draws it solid, 1 crisp short stitches.' },
    roughness: { default: 0.55, min: 0.05, max: 1, about: 'Hand-drawn chalk tooth: 0.05 sleek and smooth, 1 rough with dry gaps.' },
    glowHead: { default: 0.45, min: 0, max: 1, about: 'Brightness of the glowing chalk tip: 0 dry matte chalk, 1 a bright beacon tip.' },
    persist: { default: 1, min: 0.35, max: 1.5, about: 'How long the finished chalk bay lingers before it clears: 0.35 clears briskly, 1.5 lingers.' },
    guideSwing: { default: 0.6, min: 0, max: 1, about: 'How far the swing-in guide arc bows out into the lane: 0 hugs the bay, 1 swings wide.' },
    dust: { default: 240, min: 60, max: 420, about: 'Chalk dust specks lifting off the fresh strokes: 60 a light puff, 420 a thick cloud.' },
    liftHeight: { default: 1, min: 0.35, max: 1.8, about: 'How high the chalk dust lifts off the ground before settling.' },
  },
  variants: {
    compact: {
      about: 'A narrow single-bay marking in pale fresh chalk with a short guide swing and light dust.',
      params: { bayLength: 2.05, bayWidth: 1.05, width: 0.8, guideSwing: 0.15, dust: 120, persist: 0.7, glowHead: 0.3 },
      colors: ['#f4f1e4', '#b8b4a2', '#ffffff'],
    },
    streetPaint: {
      about: 'A long, bold painted bay in vivid colors drawn quickly with a bright glowing tip and a tight solid guide.',
      params: { bayLength: 3.25, bayWidth: 1.55, width: 1.65, speed: 1.8, dashStitch: 0.12, glowHead: 0.9, dust: 170, liftHeight: 0.8 },
      colors: ['#3cf0ff', '#ff4fd8', '#fff36b'],
    },
    heavyDust: {
      about: 'A wide, slow bay drawn with a sweeping dashed guide, matte chalk and a thick cloud of lifting dust.',
      params: { bayWidth: 1.62, guideSwing: 1, dashStitch: 0.85, speed: 0.68, dust: 400, liftHeight: 1.55, persist: 1.35, glowHead: 0.12, roughness: 0.78 },
      colors: ['#e9d9b8', '#9a8a6a', '#fff2c8'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

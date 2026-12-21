import { bump, clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { shrinkSleeve, wireLead } from '../../shapes/tech-heat-shrink-tube-shrink.ts';

type Param =
  | 'sleeveLength'
  | 'slideSpeed'
  | 'leadGauge'
  | 'shrinkRatio'
  | 'highlightGlow'
  | 'heatMotes'
  | 'glints'
  | 'wireLength';

const UP = Math.PI / 2;
const DURATION = 1.2;

/** Horizontal sleeve center position as it slides from the loose left wire end and stops just short of the copper. */
function sleeveX(startX: number, stopX: number, slideEndU: number, u: number): number {
  if (u >= slideEndU) return stopX;
  return startX + (stopX - startX) * ease.outCubic(clamp01(u / Math.max(0.05, slideEndU)));
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function buildTubeShrink(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const sleeveLen = fx.p.sleeveLength * k;
  const slideSpd = fx.p.slideSpeed;
  const gauge = fx.p.leadGauge * k;
  const ratio = fx.p.shrinkRatio;
  const glowAmt = fx.p.highlightGlow;
  const wireHalf = fx.p.wireLength * k;
  const phase = fx.rand.range(-0.35, 0.35);
  // Lift the assembly clear of the floor plane (z = 0 in three.js).
  const baseY = 0.52 * gauge;

  // Slide stops crisply at slideEndSec (faster at high slideSpeed), then thermal shrink wave tightens the sleeve.
  const slideDur = clamp01(0.40 / Math.max(0.45, slideSpd));
  const slideEndU = clamp01(slideDur / 1.04);
  const stopX = 0.08 * wireHalf;
  const startX = calm ? stopX - 0.36 * wireHalf : -0.68 * wireHalf;

  // ---- 1. Stripped horizontal wire lead with bare copper strands on the right (lathe cylinder + detailed face).
  const wireDur = 1.04;
  const wireAlpha = flat ? 1 : keys([0, 0.4], [0.10, 0.96], [0.80, 0.92], [0.98, 0]);
  const wireGaugeCurve = (u: number): number => {
    if (flat && u > 0.83) return 0;
    const enter = 0.58 + 0.42 * ease.outCubic(clamp01(u / 0.10));
    const close = flat ? 1 : keys([0, 1], [0.80, 0.96], [0.98, 0.25], [1, 0])(u);
    return clamp01(0.24 * fx.p.leadGauge * enter * close);
  };
  const wireSizeX = wireHalf * 1.12;
  const jacketR = Math.max(0.05, 0.24 * fx.p.leadGauge * 0.72 * k);
  const copperR = jacketR * 0.6;
  const wireProfile: readonly Vec2[] = [
    [0, -0.86 * wireSizeX],
    [jacketR, -0.86 * wireSizeX],
    [jacketR, 0.34 * wireSizeX],
    [copperR, 0.35 * wireSizeX],
    [copperR, 0.84 * wireSizeX],
    [0, 0.84 * wireSizeX],
  ];
  fx.mesh({
    name: 'wireLead', at: 0, dur: wireDur, pos: [0, 0, baseY], tilt: Math.PI / 2, variation: 0, rot: 0,
    geometry: { kind: 'lathe', profile: wireProfile, segments: 14 },
    size: (u) => {
      if (flat && u > 0.83) return 0;
      return (0.58 + 0.42 * ease.outCubic(clamp01(u / 0.1))) * (flat ? 1 : keys([0, 1], [0.8, 0.96], [0.98, 0.25], [1, 0])(u));
    },
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.4], [0.1, 0.9], [0.8, 0.86], [0.98, 0]),
    rim: 0.72, emissive: soft ? 0.28 : 0.1,
    fallback: 'none',
  });
  fx.shape(wireLead, {
    name: 'wireLead',
    at: 0,
    dur: wireDur,
    facing: 'upright',
    pos: [0, baseY, jacketR * 0.98],
    size: [wireSizeX, 0.72 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: wireAlpha,
    p: {
      gauge: wireGaugeCurve,
      split: 0.34,
      sheen: ramp(0, 1, ease.inOut),
    },
  });

  // ---- 2. Warm bench-light thermal glow behind the shrinking sleeve (soft themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'heatGlow',
      at: slideDur * 0.5,
      dur: Math.min(0.86, DURATION - 0.1 - slideDur * 0.5),
      facing: 'upright',
      pos: [stopX, baseY, -0.35 * gauge],
      size: [sleeveLen * 1.15, 0.85 * gauge],
      color: 'secondary',
      color2: 'accent',
      glow: 0.65,
      alpha: (u) => keys([0, 0], [0.28, 0.44 * glowAmt], [0.68, 0.34 * glowAmt], [0.96, 0])(u),
      p: { radius: 0.86, power: 1.85 },
    });
  }

  // ---- 3. Sliding & heat-shrinking tubing sleeve (translucent lathe barrel, shrinking collar ring & detailed wave face).
  const sleeveDur = 1.04;
  const sleeveQuadW = sleeveLen * 0.92;
  const sleeveQuadH = (0.68 + 0.18 * ratio) * gauge;
  const looseHalf = Math.min(0.62, (0.36 + 0.14 * ratio) * (flat ? 1.04 : 1));
  const tightHalf = Math.max(0.18, 0.25);

  const shrinkCurve = (u: number): number => {
    const startShrink = Math.min(0.62, slideEndU + 0.04);
    const span = Math.max(0.22, 0.76 - startShrink);
    return ease.inOut(clamp01((u - startShrink) / span));
  };
  const sleeveScaleCurve = (u: number): number => {
    if (flat && u > 0.83) return 0;
    const close = flat ? 1 : keys([0, 1], [0.80, 0.96], [0.98, 0.3], [1, 0])(u);
    return 0.66 * close;
  };
  const halfSleeveWorld = sleeveQuadW * 0.65;
  const barrelR = Math.max(0.08, (looseHalf * 0.56 + tightHalf * 0.44) * sleeveQuadH);
  const sleeveProfile: readonly Vec2[] = [
    [0, -halfSleeveWorld],
    [barrelR * 1.08, -halfSleeveWorld],
    [barrelR * 1.08, -halfSleeveWorld * 0.88],
    [barrelR, -halfSleeveWorld * 0.84],
    [barrelR, halfSleeveWorld * 0.84],
    [barrelR * 1.08, halfSleeveWorld * 0.88],
    [barrelR * 1.08, halfSleeveWorld],
    [0, halfSleeveWorld],
  ];
  fx.mesh({
    name: 'sleeve', at: 0, dur: sleeveDur, pos: [0, 0, baseY],
    radius: (u) => sleeveX(startX, stopX, slideEndU, u),
    tilt: Math.PI / 2, variation: 0, rot: 0,
    geometry: { kind: 'lathe', profile: sleeveProfile, segments: 16 },
    size: (u) => (flat && u > 0.83 ? 0 : flat ? 1 : keys([0, 1], [0.8, 0.96], [0.98, 0.3], [1, 0])(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.32], [0.1, 0.52], [0.8, 0.46], [0.98, 0]),
    rim: 0.9, emissive: soft ? 0.38 * clamp01(glowAmt * 0.7 + 0.3) : 0.1,
    fallback: 'none',
  });
  // Solid 3D shrink collar riding the leading edge during slide and contracting back across the sleeve as it shrinks.
  fx.mesh({
    name: 'sleeve', at: 0, dur: sleeveDur, pos: [0, 0, baseY],
    radius: (u) => {
      const cx = sleeveX(startX, stopX, slideEndU, u);
      const shrunk = shrinkCurve(u);
      return cx + (u < slideEndU ? halfSleeveWorld : halfSleeveWorld * (1 - 2 * shrunk));
    },
    tilt: Math.PI / 2, variation: 0, rot: 0,
    geometry: 'ring3',
    size: (u) => {
      if (flat && u > 0.83) return 0;
      const shrunk = shrinkCurve(u);
      const close = flat ? 1 : keys([0, 1], [0.8, 0.96], [0.98, 0.2], [1, 0])(u);
      return (looseHalf * (1 - 0.38 * shrunk) + 0.04) * sleeveQuadH * close;
    },
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: flat ? 1 : keys([0, 0.4], [0.12, 0.92], [0.8, 0.82], [0.98, 0]),
    erode: flat ? keys([0, 0], [0.8, 0], [0.92, 1]) : 0,
    rim: 0.9, emissive: soft ? 0.78 : 0.2,
    fallback: 'none',
  });
  fx.shape(shrinkSleeve, {
    name: 'sleeve',
    at: 0,
    dur: sleeveDur,
    facing: 'upright',
    pos: (u) => [sleeveX(startX, stopX, slideEndU, u), baseY, 0],
    size: [sleeveQuadW, sleeveQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.62 * glowAmt : 0,
    alpha: flat ? 1 : keys([0, 0.45], [0.10, 0.96], [0.80, 0.94], [0.98, 0]),
    p: {
      halfLen: sleeveScaleCurve,
      looseH: looseHalf,
      tightH: tightHalf,
      shrink: shrinkCurve,
      glowAmt,
    },
  });

  // ---- 4. Traveling 3D bench-light highlight ring wrapping 360° around the shrinking sleeve.
  const ringW = (0.075 + 0.04 * glowAmt) * k * (flat ? Math.min(1.2, Math.sqrt(fx.look.chunk)) : 1);
  fx.ribbon({
    name: 'highlightRing',
    at: 0.02,
    dur: 0.94,
    segments: 21,
    path: (s, u): Vec3 => {
      const cx = sleeveX(startX, stopX, slideEndU, u);
      const shrunk = shrinkCurve(u);
      // During slide, rides the leading right edge; during shrink, sweeps back along the tube with the waist wave.
      const localX = u < slideEndU ? halfSleeveWorld : halfSleeveWorld * (1 - 2 * shrunk);
      const radY = (looseHalf * (1 - 0.35 * shrunk) + 0.06) * sleeveQuadH;
      const theta = s * TAU + phase;
      // Cosine bow along x keeps the 2D tangent strictly nonzero everywhere around the circle.
      return [cx + localX + 0.12 * gauge * Math.cos(theta), baseY + radY * Math.sin(theta), radY * Math.cos(theta)];
    },
    head: keys([0, 0.2], [0.12, 1], [0.86, 1], [1, 1]),
    tail: keys([0, 0], [0.78, 0], [1, 1]),
    width: keys([0, ringW * 0.4], [0.16, ringW], [0.78, ringW * 0.85], [1, 0]),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: flat ? 1 : keys([0, 0.3], [0.14, 0.96], [0.8, 0.78], [1, 0]),
    glow: soft ? 0.92 : 0,
  });

  // ---- 5. Buoyant warm air shimmer motes lifting off the shrinking sleeve under real negative gravity.
  const moteTotal = fx.p.heatMotes * n;
  if (moteTotal >= 0.5) {
    const moteSizeOver = flat
      ? keys([0, 0.48], [0.18, 1], [0.68, 0.75], [0.80, 0.46], [0.82, 0])
      : bump(0.26);
    const moteAlphaOver = flat ? fade(0, 0) : fade(0.10, 0.40);

    fx.sprites({
      name: 'heatMotes',
      sprite: 'mote',
      at: Math.min(0.42, slideDur * 0.72),
      emit: 0.28,
      count: moteTotal,
      life: [0.28, 0.40],
      from: { shape: 'box', w: sleeveLen * 0.95, h: 0.32 * gauge, at: [stopX, baseY + 0.16 * gauge] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.9 * gauge + p.u * 0.4),
      dir: UP,
      spread: 0.9,
      speed: [0.55 * k, 1.35 * k],
      gravity: -3.2 * k,
      drag: 1.25,
      wobble: { amp: calm ? 0.04 : 0.14, freq: 2.8 },
      size: [0.065 * k, 0.11 * k],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['accent', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- 6. Crisp bench-lamp glints & insulation flecks popping at the copper shoulder stop and seal lock.
  const glintTotal = fx.p.glints * n;
  if (glintTotal >= 0.5) {
    const glintSizeOver = flat ? keys([0, 0.5], [0.18, 1], [0.68, 0.54], [0.72, 0]) : bump(0.24);
    const glintAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.40);
    const gScale = 0.72 + 0.32 * glowAmt;

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: Math.min(0.48, slideDur * 0.85),
      emit: 0.24,
      count: glintTotal,
      life: [0.24, 0.38],
      from: { shape: 'line', from: [stopX - halfSleeveWorld * 0.4, baseY], to: [stopX + halfSleeveWorld + 0.15 * k, baseY] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.85 * gauge + p.u * 0.35),
      speed: calm ? [0.6 * k, 1.3 * k] : [1.2 * k, 2.5 * k],
      drag: 3.2,
      gravity: 2.6 * k,
      size: [0.095 * gScale * k, 0.17 * gScale * k],
      rot: pix ? 0 : [0, 1.5],
      spin: pix ? 0 : [-2.2, 2.2],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 0.94,
    });
  }

  // ---- 7. Dynamic bench light, subtle stop feel and mechanical/thermal sounds.
  fx.light({
    name: 'light',
    at: 0.02,
    dur: 1.0,
    pos: [stopX, baseY + 0.15 * gauge],
    color: 'primary',
    radius: (2.2 + sleeveLen) * k,
    intensity: keys([0, 0.35], [0.3, 1.15 * glowAmt], [0.68, 1.25 * glowAmt], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: Math.min(0.5, slideDur), shake: 0.06 });
  }

  fx.sound('whoosh', { at: 0.02, volume: 0.42, pitch: 1.25 });
  fx.sound('pop', { at: Math.min(0.5, slideDur), volume: 0.48, pitch: 1.4 });
  fx.sound('sparkle', { at: Math.min(0.75, slideDur + 0.28), volume: 0.45, pitch: 1.15 });
}

export default defineEffect({
  id: 'tech.heat-shrink-tube-shrink',
  title: 'Heat Shrink Tubing Shrink',
  category: 'tech',
  kind: 'pathpulse',
  use: 'A loose sleeve of heat-shrink tubing slides down an insulated wire lead to the copper strands and tightens along a glowing thermal ripple wave.',
  find: {
    en: ['heat shrink', 'tubing shrink', 'wire sleeve', 'cable harness', 'solder seal', 'electronics repair', 'wire lead', 'shrink wrap', 'craft seal'],
    zh: ['热缩管', '导线套管', '热缩收缩', '铜线绝缘', '电子维修', '线束封装'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.4,
  elemental: true,
  source: 'heat-shrink-tube-shrink/red-lead-sleeve-slides-on',
  params: {
    sleeveLength: { default: 1.05, min: 0.55, max: 1.65, about: 'Length of the heat-shrink tubing sleeve sliding over the wire, in units.' },
    slideSpeed: { default: 1, min: 0.45, max: 1.9, about: 'How briskly the loose tubing slides down the wire before the shrink wave tightens it.' },
    leadGauge: { default: 1, min: 0.55, max: 1.55, about: 'Thickness of the insulated wire lead and exposed copper strands.' },
    shrinkRatio: { default: 1, min: 0.4, max: 1.6, about: 'How dramatically the loose sleeve diameter contracts down onto the wire gauge.' },
    highlightGlow: { default: 1, min: 0.35, max: 1.8, about: 'Brightness and thickness of the bench-light highlight ring traveling along the sleeve.' },
    heatMotes: { default: 12, min: 0, max: 28, about: 'Warm buoyant shimmer motes rising off the tubing as it shrinks; 0 for none.' },
    glints: { default: 8, min: 0, max: 20, about: 'Crisp specular glints flashing at the copper shoulder and seal lock; 0 for none.' },
    wireLength: { default: 1.65, min: 1.05, max: 2.35, about: 'Half-length of the horizontal insulated wire lead and exposed copper strands, in units.' },
  },
  variants: {
    redLead: {
      about: 'A classic crimson bench lead with bright copper strands, warm amber highlight collar and brisk thermal shrink.',
      colors: ['#e83b3b', '#7a1620', '#ffd24a'],
      params: { sleeveLength: 1.15, slideSpeed: 1.2, highlightGlow: 1.4, glints: 12 },
    },
    heavyHarness: {
      about: 'A thick cobalt industrial cable gauge with a wide sleeve, heavy shrink contraction and dense rising heat haze.',
      colors: ['#3b8cf5', '#18346e', '#ffba3b'],
      params: { leadGauge: 1.45, sleeveLength: 1.45, shrinkRatio: 1.5, heatMotes: 24 },
    },
    coldSlip: {
      about: 'A brisk unheated sleeve slide in cool cyan-silver with rapid travel, minimal shrink and no rising heat motes.',
      colors: ['#6edcff', '#2e5578', '#e6fbff'],
      speed: 1.35,
      params: { slideSpeed: 1.75, shrinkRatio: 0.45, heatMotes: 0, glints: 6 },
    },
    solderSeal: {
      about: 'A precision emerald-gold splice seal shrinking slowly with intense bench-light glints and bright recovery glow.',
      colors: ['#3be08a', '#165e42', '#fff078'],
      speed: 0.78,
      params: { highlightGlow: 1.7, glints: 18, shrinkRatio: 1.4, heatMotes: 18 },
    },
  },
  build(fx) {
    buildTubeShrink(fx, false);
  },
  reduced(fx) {
    buildTubeShrink(fx, true);
  },
});

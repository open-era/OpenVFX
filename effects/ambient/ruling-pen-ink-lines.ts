import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  brassThumbscrew,
  ferruleSolid,
  leftNibBladeSolid,
  makeRuleSolid,
  nibTipGlint,
  rightNibBladeSolid,
  rulingPenNibs,
  screwShaftSolid,
  screwWheelSolid,
  steelRuleBlade,
} from '../../shapes/ambient-ruling-pen-ink-lines.ts';

type Params =
  | 'nibGap'
  | 'thumbscrewTurn'
  | 'penLength'
  | 'gleamWidth'
  | 'tipGlint'
  | 'ruleWidth'
  | 'screwSize'
  | 'dustCount';

const DURATION = 1.45;

function penReveal(u: number, flat: boolean): number {
  if (u < 0.13) {
    const k = ease.outCubic(u / 0.13);
    return flat && k < 0.24 ? 0 : k;
  }
  if (u < 0.80) return 1;
  if (u < 0.93) {
    const k = 1 - ease.inCubic((u - 0.80) / 0.13);
    return flat && k < 0.24 ? 0 : k;
  }
  return 0;
}

function buildPen(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const gapScale = fx.p.nibGap;
  const turnAmt = fx.p.thumbscrewTurn;
  const penLen = fx.p.penLength;
  const gleamW = fx.p.gleamWidth;
  const tipGlintSz = fx.p.tipGlint * (calm ? 0.68 : 1);
  const ruleW = fx.p.ruleWidth;
  const screwSz = fx.p.screwSize;

  // Vertical layout lifted so the bottom of the steel drafting rule sits flush on the floor (y = 0) in 3D.
  const yLift = 1.16;
  const ruleY = -1.04 + yLift;
  const ruleHalfH = 0.32;
  const ruleHalfW = (ruleW * 0.5) / 0.78;
  const bladeEdgeY = ruleY + ruleHalfH * 0.48; // exact top bevel line where nib tips meet the blade (0.274)

  // Pen quad geometry: bold macro ruling pen standing directly on the bevelled steel rule edge (uv.y = -0.76 -> bladeEdgeY).
  const penHalfH = penLen * 0.90;
  const penHalfW = Math.max(0.92, penLen * 0.62 + 0.18 * gapScale);
  const penCenterY = bladeEdgeY + 0.76 * penHalfH;

  // World Y coordinates of key ruling-pen landmarks.
  const hingeWorldY = penCenterY + 0.34 * penHalfH;
  const screwWorldY = penCenterY + 0.02 * penHalfH;
  const gleamTopY = penCenterY + 0.16 * penHalfH;
  const tipWorldY = bladeEdgeY;

  // Timing choreography (all finishes cleanly by 1.32 s so the 1.45 s once effect ends spotless).
  const turnStart = 0.14;
  const turnDur = (calm ? 0.56 : 0.48) / Math.pow(turnAmt, 0.35);
  const turnEnd = Math.min(0.78, turnStart + turnDur);

  const gleamStart = turnStart + turnDur * 0.32;
  const gleamTravelDur = calm ? 0.42 : 0.36;
  const gleamArrive = Math.min(0.98, gleamStart + gleamTravelDur);

  const openProgress = (tSec: number): number =>
    ease.inOut(clamp01((tSec - turnStart) / Math.max(0.18, turnEnd - turnStart)));

  const maxGapUv = 0.19 * gapScale;
  const arcJitter = fx.rand.range(-0.06, 0.06);
  const benchDur = 1.32;
  const openAt = (tSec: number): number => maxGapUv * openProgress(tSec);
  const nibAngleAt = (tSec: number): number => Math.atan2(openAt(tSec) * 0.44 + 0.01, 1.1);
  const ruleSolid = makeRuleSolid(Math.max(1.2, (0.78 * ruleHalfW) / ruleHalfH));
  const revealScale = (u: number): number => {
    const r = penReveal(u, flat);
    return r < 0.03 ? 0 : r;
  };
  const nibScale = (u: number): number => {
    const r = penReveal(u, flat);
    return r < 0.03 ? 0 : penHalfH * (0.28 + 0.72 * r);
  };
  const revealAlpha = flat ? 1 : fade(0.08, 0.18);

  // 1. Bevelled steel drafting rule blade resting flush on the floor where the parted nib tips meet.
  fx.mesh({
    name: 'ruleBlade',
    at: 0,
    dur: benchDur,
    pos: [0, 0, bladeEdgeY],
    size: (u) => ruleHalfH * revealScale(u),
    geometry: ruleSolid,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    emissive: 0.22,
    rim: 0.55,
    alpha: revealAlpha,
    fallback: 'none',
  });
  fx.shape(steelRuleBlade, {
    name: 'ruleBlade',
    at: 0,
    dur: benchDur,
    pos: [0, ruleY, 0],
    facing: 'upright',
    size: [ruleHalfW, ruleHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.22,
    alpha: revealAlpha,
    p: {
      reveal: (u) => penReveal(u, flat),
      glint: (u) => {
        const tSec = u * benchDur;
        if (tSec < gleamArrive - 0.10) return 0.18 * openProgress(tSec);
        const w = clamp01((tSec - (gleamArrive - 0.10)) / 0.12);
        const holdFade = 1 - clamp01((tSec - (gleamArrive + 0.18)) / 0.28);
        return Math.max(0.15 * openProgress(tSec), ease.outCubic(w) * holdFade);
      },
    },
  });

  // 2. Twin spring-steel ruling pen nib blades and upper ferrule parting smoothly as the screw turns.
  const nibDur = benchDur - 0.02;
  const nibAlpha = flat ? 1 : fade(0.08, 0.18);
  fx.mesh({
    name: 'nibs',
    at: 0.01,
    dur: nibDur,
    pos: [0, 0, hingeWorldY],
    size: nibScale,
    geometry: ferruleSolid,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.26,
    rim: 0.58,
    alpha: nibAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'nibs',
    at: 0.01,
    dur: nibDur,
    pos: [0, 0, hingeWorldY],
    size: nibScale,
    tilt: (u) => nibAngleAt(0.01 + u * nibDur),
    geometry: leftNibBladeSolid,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.32,
    rim: 0.65,
    alpha: nibAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'nibs',
    at: 0.01,
    dur: nibDur,
    pos: [0, 0, hingeWorldY],
    size: nibScale,
    tilt: (u) => -nibAngleAt(0.01 + u * nibDur),
    geometry: rightNibBladeSolid,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.32,
    rim: 0.65,
    alpha: nibAlpha,
    fallback: 'none',
  });
  fx.shape(rulingPenNibs, {
    name: 'nibs',
    at: 0.01,
    dur: nibDur,
    pos: [0, penCenterY, 0],
    facing: 'upright',
    size: [penHalfW, penHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.36,
    alpha: nibAlpha,
    p: {
      reveal: (u) => penReveal(u, flat),
      gap: (u) => openAt(0.01 + u * nibDur),
      gleamY: (u) => {
        const tSec = 0.01 + u * nibDur;
        const s = clamp01((tSec - gleamStart) / Math.max(0.15, gleamArrive - gleamStart));
        return lerp(0.28, -0.78, ease.inOut(s));
      },
      gleamOn: (u) => {
        const tSec = 0.01 + u * nibDur;
        const up = clamp01((tSec - gleamStart) / 0.08);
        const dn = 1 - clamp01((tSec - (gleamArrive + 0.16)) / 0.22);
        return up * dn;
      },
    },
  });

  // 3. Prominent knurled brass thumbscrew mounted horizontally across the nibs, visibly rotating as the gap opens.
  const screwHalfW = 0.82 * screwSz;
  const screwHalfH = 0.46 * screwSz;
  const screwDur = benchDur - 0.04;
  const screwScale = (u: number): number => {
    const r = penReveal(u, flat);
    return r < 0.03 ? 0 : screwHalfH * (0.30 + 0.70 * r);
  };
  const screwShift = (u: number): number => 0.38 * screwSz * openAt(0.02 + u * screwDur);
  fx.mesh({
    name: 'thumbscrew',
    at: 0.02,
    dur: screwDur,
    pos: [0.06 * screwSz, 0, screwWorldY],
    radius: screwShift,
    size: screwScale,
    geometry: screwShaftSolid,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    emissive: 0.34,
    rim: 0.58,
    alpha: nibAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'thumbscrew',
    at: 0.02,
    dur: screwDur,
    pos: [0.06 * screwSz, 0, screwWorldY],
    radius: screwShift,
    size: screwScale,
    geometry: screwWheelSolid,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    emissive: 0.38,
    rim: 0.62,
    alpha: nibAlpha,
    fallback: 'none',
  });
  fx.shape(brassThumbscrew, {
    name: 'thumbscrew',
    at: 0.02,
    dur: screwDur,
    pos: [0.06 * screwSz, screwWorldY, 0],
    facing: 'upright',
    size: [screwHalfW, screwHalfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.42,
    alpha: nibAlpha,
    p: {
      reveal: (u) => penReveal(u, flat),
      turn: (u) => {
        const tSec = 0.02 + u * screwDur;
        return openProgress(tSec) * turnAmt * (calm ? 0.55 : 1.0);
      },
      open: (u) => openAt(0.02 + u * screwDur),
    },
  });

  // 4. Curved turning-motion arc around the knurled brass thumbscrew wheel while the draughtsman turns it.
  const arcCenterX = 0.06 * screwSz + 0.36 * screwSz;
  const arcRadiusX = 0.34 * screwSz;
  const arcRadiusY = 0.30 * screwSz;
  const arcSpan = 1.65 + 0.45 * turnAmt;
  fx.ribbon({
    name: 'turnArc',
    at: turnStart,
    dur: turnDur,
    segments: 20,
    path: (s, u) => {
      const ang = lerp(-0.55 * arcSpan, 0.55 * arcSpan, s) + arcJitter;
      const shift = 0.38 * screwSz * openAt(turnStart + u * turnDur);
      return [
        arcCenterX + shift + Math.cos(ang) * arcRadiusX,
        screwWorldY + Math.sin(ang) * arcRadiusY,
        Math.cos(ang) * 0.30 * screwSz,
      ];
    },
    head: ramp(0.1, 1, ease.outCubic),
    tail: ramp(0, 0.96, ease.inCubic),
    width: (u) => {
      const env = u < 0.18 ? ease.out(u / 0.18) : u < 0.74 ? 1 : 1 - ease.in((u - 0.74) / 0.26);
      const w = (0.065 + 0.03 * screwSz) * env * (calm ? 0.6 : 1) * (pixel ? 1.25 : 1);
      return flat && w < 0.028 ? 0 : w;
    },
    taper: (s) => Math.sin(clamp01(s) * Math.PI),
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : fade(0.1, 0.25),
    glow: 0.85,
  });

  // 5. Sleek thin gleam of light running cleanly down the parted opening and stopping right at the steel rule blade.
  const gleamRibbonDur = Math.min(1.22 - gleamStart, gleamTravelDur + 0.26);
  const baseGleamW = (0.045 + 0.044 * gleamW * Math.min(1.25, gapScale)) * (pixel ? 1.15 : 1);
  fx.ribbon({
    name: 'gapGleam',
    at: gleamStart,
    dur: gleamRibbonDur,
    segments: 22,
    path: (s) => [0, lerp(gleamTopY, tipWorldY + 0.02, s), Math.sin(clamp01(s) * Math.PI) * 0.08],
    head: (u) => {
      const travelShare = gleamTravelDur / Math.max(0.18, gleamRibbonDur);
      return ease.inOut(clamp01(u / Math.max(0.2, travelShare)));
    },
    tail: (u) => {
      const travelShare = gleamTravelDur / Math.max(0.18, gleamRibbonDur);
      const t = clamp01((u - 0.16) / Math.max(0.25, 1 - 0.16));
      return Math.min(0.92, ease.inOut(t) * (u < travelShare ? 0.82 : 0.94));
    },
    width: (u) => {
      const env = u < 0.14 ? ease.out(u / 0.14) : u < 0.72 ? 1 : 1 - ease.in((u - 0.72) / 0.28);
      const w = baseGleamW * env * (calm ? 0.7 : 1);
      return flat && w < 0.03 ? 0 : w;
    },
    taper: (s) => 0.35 + 0.65 * Math.sin(clamp01(s) * Math.PI),
    color: ['accent', 'core', 'core'],
    alpha: flat ? 1 : fade(0.08, 0.24),
    glow: 1,
  });

  // 6. Precision starburst glint blooming right where the parted nib tips meet the bevelled steel blade.
  const glintDur = Math.min(0.42, Math.max(0.18, 1.26 - gleamArrive));
  const glintSize = (0.44 + 0.12 * gleamW) * tipGlintSz * (pixel ? 0.95 : 1) * k;
  fx.shape(nibTipGlint, {
    name: 'tipGlint',
    at: Math.max(0.1, gleamArrive - 0.04),
    dur: glintDur,
    pos: [0, tipWorldY + 0.02, 0.12],
    facing: 'camera',
    size: glintSize,
    rot: calm ? 0 : ramp(-0.08, 0.08, ease.outCubic),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 1,
    alpha: flat ? 1 : fade(0.08, 0.34),
    p: {
      open: (u) => {
        const v = u < 0.26 ? ease.outCubic(u / 0.26) : 1 - ease.in((u - 0.26) / 0.74);
        return flat && v < 0.18 ? 0 : v;
      },
      wide: 1.32,
    },
  });

  // 7. Delicate drafting-room dust motes and tiny brass specks catching the desk lamp (real gravity & wind).
  const dustTotal = fx.p.dustCount * fx.intensity * (calm ? 0.45 : 1);
  if (dustTotal >= 0.5) {
    const speckCount = Math.max(1, dustTotal * 0.55);
    const moteCount = Math.max(1, dustTotal * 0.45);
    const speckSize = flat
      ? keys([0, 0.4], [0.22, 1], [0.68, 0.55], [0.681, 0])
      : keys([0, 0.35], [0.2, 1], [1, 0]);
    const moteSize = flat
      ? keys([0, 0.5], [0.25, 1], [0.72, 0.5], [0.721, 0])
      : keys([0, 0.4], [0.25, 1], [1, 0]);

    // Microscopic brass/steel sheen specks shedding from the turning thumbscrew and settling onto the rule.
    fx.sprites({
      name: 'benchDust',
      sprite: 'spark',
      at: turnStart + 0.04,
      emit: Math.max(0.22, turnDur),
      count: speckCount,
      life: [0.30, 0.52],
      from: { shape: 'disc', r: 0.24 * screwSz, at: [arcCenterX, screwWorldY] },
      dir: -Math.PI * 0.35,
      spread: 1.9,
      speed: [0.35, 1.1],
      drag: 2.0,
      gravity: 3.4,
      size: [0.055, 0.095],
      aspect: pixel ? [1, 1.2] : [1.3, 2.2],
      sizeOver: speckSize,
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * p.u,
      glow: 0.9,
    });

    // Buoyant warm drafting-room dust motes drifting softly around the lit blades.
    fx.sprites({
      name: 'benchDust',
      sprite: 'mote',
      at: turnStart,
      emit: Math.max(0.32, gleamArrive - turnStart),
      count: moteCount,
      life: [0.34, 0.56],
      from: { shape: 'box', w: Math.min(1.4, ruleW * 0.58), h: penLen * 0.85, at: [0, (hingeWorldY + tipWorldY) * 0.5] },
      dir: Math.PI * 0.5,
      spread: 2.0,
      speed: [0.18, 0.65],
      drag: 2.4,
      gravity: -0.85,
      size: [0.06, 0.105],
      sizeOver: moteSize,
      color: ['accent', 'primary', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.15, 0.35),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4,
      glow: 0.78,
    });
  }

  // 8. Desk-lamp lighting, subtle tactile settle feel, and precision brass-click + gleam audio.
  fx.light({
    name: 'lampLight',
    at: turnStart,
    dur: Math.min(1.12, 1.28 - turnStart),
    pos: [0, (screwWorldY + tipWorldY) * 0.5],
    color: 'accent',
    intensity: (u) => 1.35 * fade(0.18, 0.32)(u),
    radius: 3.6,
  });

  if (!calm) {
    fx.feel({ at: gleamArrive, shake: 0.03, zoom: 0.015 });
  }

  // Crisp knurled brass thumbscrew ticks while turning, thin gleam sweep, and sharp tip-blade catch chime.
  fx.sound('pop', { at: turnStart + 0.04, pitch: 2.1, volume: 0.24 });
  fx.sound('pop', { at: lerp(turnStart, turnEnd, 0.62), pitch: 2.28, volume: 0.26 });
  fx.sound('sweep', { at: gleamStart, pitch: 1.28, volume: 0.28 });
  fx.sound('sparkle', { at: gleamArrive, pitch: 1.38, volume: 0.44 });
}

export default defineEffect({
  id: 'ambient.ruling-pen-ink-lines',
  title: 'Ruling Pen Ink Lines',
  category: 'ambient',
  kind: 'sweep',
  use: 'A draughtsman turns the brass thumbscrew of a ruling pen so its steel nibs part and a crisp gleam runs down to the steel rule.',
  find: {
    en: ['ruling pen', 'brass thumbscrew', 'drafting nibs', 'steel rule', 'ink lines', 'draughtsman', 'technical drawing'],
    zh: ['鸭嘴笔', '黄铜拇指螺丝', '钢笔尖', '钢尺', '绘图墨线'],
  },
  events: ['ui.ready', 'ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.95,
  center: [0, 1.16],
  source: 'ruling-pen-ink-lines/brass-nib-thumbscrew-gap',
  params: {
    nibGap: { default: 1, min: 0.45, max: 1.85, about: 'How wide the twin steel nib blades part when the thumbscrew turns.' },
    thumbscrewTurn: { default: 1, min: 0.5, max: 1.8, about: 'How far and briskly the knurled brass thumbscrew turns to part the nibs.' },
    penLength: { default: 1.35, min: 0.95, max: 1.85, about: 'Length of the ruling pen blades from upper ferrule down to the tip, in units.' },
    gleamWidth: { default: 1, min: 0.5, max: 1.8, about: 'Thickness and prominence of the light gleam running down the parted nib opening.' },
    tipGlint: { default: 1, min: 0.5, max: 1.75, about: 'Size of the precision starburst glint where the parted nib tips meet the steel blade.' },
    ruleWidth: { default: 2.3, min: 1.5, max: 3.3, about: 'Length of the bevelled steel drafting rule blade resting across the bottom, in units.' },
    screwSize: { default: 1, min: 0.65, max: 1.5, about: 'Scale of the knurled brass thumbscrew wheel and its turning arc.' },
    dustCount: { default: 12, min: 0, max: 26, about: 'How many lit brass specks and drafting-room dust motes drift around the pen; 0 for none.' },
  },
  variants: {
    antiqueBrass: {
      about: 'Warm aged brass and amber lamplight with a bold thumbscrew, wide gap, and generous steel rule.',
      colors: ['#e8c476', '#7d5220', '#ffe38f', '#fffdf0'],
      params: { nibGap: 1.45, screwSize: 1.35, gleamWidth: 1.45, ruleWidth: 3.0, dustCount: 20 },
      glow: 1.2,
    },
    blueprintSteel: {
      about: 'Crisp architectural cyan-steel palette with a tight hairline gap and sharp bright tip glint.',
      colors: ['#7cd4ff', '#274d7a', '#c9f3ff', '#ffffff'],
      params: { nibGap: 0.6, thumbscrewTurn: 1.45, gleamWidth: 0.7, tipGlint: 1.45, dustCount: 8 },
      speed: 1.15,
    },
    verdigrisDraft: {
      about: 'Patina green-brass drafting office tones with long graceful blades and a slow deliberate turn.',
      colors: ['#6be3b5', '#21594b', '#ffe078', '#ffffff'],
      params: { penLength: 1.7, thumbscrewTurn: 0.65, nibGap: 1.55, tipGlint: 1.35, dustCount: 16 },
      speed: 0.78,
    },
    hairlineMinimal: {
      about: 'A brisk, compact hairline parting with no floating dust for crisp interface cues.',
      colors: ['#ffd073', '#495266', '#98e2ff', '#ffffff'],
      params: { penLength: 1.05, nibGap: 0.7, ruleWidth: 1.65, dustCount: 0 },
      parts: { benchDust: { off: true } },
      speed: 1.35,
      volume: 0.7,
    },
  },
  build(fx) {
    buildPen(fx, false);
  },
  reduced(fx) {
    buildPen(fx, true);
  },
});

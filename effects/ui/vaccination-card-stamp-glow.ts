import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  recordBoxGrid,
  recordCardStock,
  recordRakingWave,
  recordStampSeal,
} from '../../shapes/ui-vaccination-card-stamp-glow.ts';

type Params =
  | 'size'
  | 'grainDepth'
  | 'lightAngle'
  | 'waveWidth'
  | 'waveSpeed'
  | 'stampGlow'
  | 'boxCount'
  | 'fiberGlints';

// Exact whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps) for seamless sustained looping.
const PERIOD = 2;
// Smooth settle past attack so flat themes never draw half-faded standing layers.
const OPEN = 0.26;
// Clean release when stopped.
const RELEASE = 0.55;

/** Solid scale-down close over release: brief settle then shrinks cleanly to 0 before the end. */
function shutScale(endAt: number): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
    if (e >= endAt) return 0;
    return 1.05 * (1 - ease.in((e - 0.14) / (endAt - 0.14)));
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * 1.15;
  const grain = fx.p.grainDepth;
  const angle = fx.p.lightAngle;
  const waveWidth = fx.p.waveWidth;
  const sweeps = Math.round(fx.p.waveSpeed);
  const stampGlow = fx.p.stampGlow;
  const filled = Math.round(fx.p.boxCount);
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // Per-play seeded variation so different seeds shift cotton fibre grain, wave start and stamp tilt.
  const phase = fx.rand.next();

  const introGrow = (u: number): number => 0.22 + 0.78 * ease.outBack(u);
  const introAlpha = flat ? 1 : fade(0.14, 0);

  const closeBody = flat
    ? { size: shutScale(0.76) }
    : { size: shutScale(0.76), alpha: keys([0, 1], [0.5, 1], [0.78, 0]) };
  const closeDetail = flat
    ? { size: shutScale(0.46) }
    : { size: shutScale(0.46), alpha: keys([0, 1], [0.28, 1], [0.48, 0]) };

  const cardW = 1.38 * S;
  const cardH = 0.94 * S;

  // Rear card-stock thickness rim tucked behind the bevelled front card in 3D.
  const rimCorners: readonly (readonly [number, number])[] = [
    [-1.21 * S, -0.77 * S], [1.21 * S, -0.77 * S], [1.21 * S, 0.77 * S], [-1.21 * S, 0.77 * S],
  ];
  fx.ribbon({
    name: 'cardStock',
    at: OPEN,
    segments: 24,
    taper: () => 1,
    color: ['secondary', 'secondary'],
    glow: 0,
    width: 0.075 * S,
    alpha: flat ? 1 : 0.9,
    close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.28, 1], [0.42, 0]) },
    path: (s) => {
      const idx = Math.min(3, Math.floor(s * 4));
      const f = s * 4 - idx;
      const [ax, ay] = rimCorners[idx]!, [bx, by] = rimCorners[(idx + 1) % 4]!;
      return [ax + (bx - ax) * f, ay + (by - ay) * f, -0.095 * S];
    },
  });

  // ---- 1. Cream paper record card with fibrous grain ridges catching low raking light (`cardStock`)
  const cardP = { grain, angle, waveWidth, sweeps, phase, calm: calmFlag, solid };

  fx.shape(recordCardStock, {
    name: 'cardStock',
    facing: 'upright',
    pos: [0, 0, -0.025 * S],
    loop: false,
    dur: OPEN,
    size: [(u) => cardW * introGrow(u), (u) => cardH * introGrow(u)],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.22,
    alpha: introAlpha,
    p: { ...cardP, calm: 1 },
    close: closeBody,
  });
  fx.shape(recordCardStock, {
    name: 'cardStock',
    facing: 'upright',
    pos: [0, 0, -0.025 * S],
    at: OPEN,
    size: [cardW, cardH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.22,
    p: cardP,
    close: closeBody,
  });

  // ---- 2. Printed archival header rule, 2x3 dated box grid & verified check ticks (`boxGrid`)
  const gridP = { filled, angle, waveWidth, sweeps, phase, calm: calmFlag, solid };

  fx.shape(recordBoxGrid, {
    name: 'boxGrid',
    facing: 'upright',
    pos: [0, 0, 0.004 * S],
    loop: false,
    dur: OPEN,
    size: [(u) => cardW * introGrow(u), (u) => cardH * introGrow(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.16,
    alpha: introAlpha,
    p: { ...gridP, calm: 1 },
    close: closeBody,
  });
  fx.shape(recordBoxGrid, {
    name: 'boxGrid',
    facing: 'upright',
    pos: [0, 0, 0.004 * S],
    at: OPEN,
    size: [cardW, cardH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.16,
    p: gridP,
    close: closeBody,
  });

  // ---- 3. Circular pressed ink stamp seal & calm breathing outer ring (`stampSeal`)
  // Shares the card quad centre [0, 0] so the stamp stays 100% locked onto the card through open and close.
  const stampPos = [0.66 * S, -0.05 * S] as const;
  const stampP = { glow: stampGlow, sweeps, phase, calm: calmFlag, solid };

  fx.shape(recordStampSeal, {
    name: 'stampSeal',
    facing: 'upright',
    pos: [0, 0, 0.024 * S],
    loop: false,
    dur: OPEN,
    size: [(u) => cardW * introGrow(u), (u) => cardH * introGrow(u)],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    alpha: introAlpha,
    p: { ...stampP, calm: 1 },
    close: closeBody,
  });
  fx.shape(recordStampSeal, {
    name: 'stampSeal',
    facing: 'upright',
    pos: [0, 0, 0.024 * S],
    at: OPEN,
    size: [cardW, cardH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    p: stampP,
    close: closeBody,
  });

  // ---- 4. Slow sliding raking sheen wave across the fibrous card surface (`rakingWave`)
  const waveCore: Role = fx.recoloured('rakingWave', true) ? 'primary' : 'core';
  const waveP = { grain, angle, waveWidth, sweeps, phase, calm: calmFlag, solid };

  fx.shape(recordRakingWave, {
    name: 'rakingWave',
    facing: 'upright',
    pos: [0, 0, 0.036 * S],
    at: OPEN,
    size: [cardW, cardH],
    color: 'accent',
    color2: waveCore,
    color3: 'primary',
    glow: flat ? 0.10 : 0.52,
    p: waveP,
    close: closeDetail,
  });

  // Soft sliding desk light following the raking wave across the card.
  fx.light({
    name: 'rakingWave',
    at: OPEN * 0.5,
    pos: [0.2 * S, 0.05 * S],
    color: 'accent',
    intensity: (u) => {
      const w = calm ? 0.7 : 0.55 + 0.55 * (0.5 + 0.5 * Math.sin(u * sweeps * TAU + phase * TAU));
      return w * (0.55 + 0.35 * waveWidth);
    },
    radius: (2.0 + 0.7 * waveWidth) * S,
    close: { alpha: keys([0, 1], [0.46, 0]) },
  });

  // ---- 5. Cut-edge bevel glint ribbon & stamp rim glint ribbon (`edgeGlint`)
  // Closes solidly with both size and alpha reaching 0 before release ends.
  const ribbonClose = {
    size: keys([0, 1], [0.4, 0]),
    alpha: keys([0, 1], [0.35, 1], [0.42, 0]),
  };
  const glintCore: Role = fx.recoloured('edgeGlint', true) ? 'primary' : 'core';
  const cosA = Math.cos(angle);

  // Sliding bevel highlight along the card's top cut edge synced to the raking wave.
  fx.ribbon({
    name: 'edgeGlint',
    at: OPEN * 0.7,
    path: (s, u) => {
      const sweepU = calm ? 0.5 : (u * sweeps + phase * 0.45) % 1;
      const center = (-0.95 + 1.9 * sweepU) * (cosA >= 0 ? 1 : -1);
      const span = 0.45 + 0.25 * waveWidth;
      const x = Math.max(-1.16, Math.min(1.16, center + (s - 0.5) * span)) * S;
      return [x, 0.80 * S, 0.044 * S];
    },
    width: (0.038 + 0.022 * waveWidth) * S * (flat ? 1.2 : 1.0),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', glintCore, 'primary'],
    alpha: 0.92,
    glow: 0.85,
    segments: 14,
    close: ribbonClose,
  });

  // Subtle sheen arc sliding around the upper rim of the circular ink stamp.
  fx.ribbon({
    name: 'edgeGlint',
    at: OPEN * 0.7,
    path: (s, u) => {
      const spin = calm ? 0.9 : (u * sweeps + phase) * TAU;
      const a = spin + (s - 0.5) * 1.45;
      const r = (0.37 + 0.022 * (stampGlow - 1)) * S;
      return [stampPos[0] + Math.cos(a) * r, stampPos[1] + Math.sin(a) * r, 0.052 * S];
    },
    width: (0.028 + 0.018 * stampGlow) * S * (flat ? 1.2 : 1.0),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', glintCore, 'accent'],
    alpha: 0.88,
    glow: 0.85,
    segments: 14,
    close: ribbonClose,
  });

  // ---- 6. Fine illuminated paper-fibre glints & lint specks drifting off the card (`fiberGlints`)
  // Max life 1.0 s divides PERIOD = 2 s cleanly so the stream loops seamlessly.
  const glintRate = fx.p.fiberGlints * fx.intensity;
  const glintClose = { size: keys([0, 1], [0.35, 0]) };
  const glintSizeOver = pix ? keys([0, 0.35], [0.2, 1], [0.7, 0.8], [1, 0]) : fall(0.35);
  const glintAlphaOver = pix ? undefined : fade(0.14, 0.36);

  if (fx.p.fiberGlints > 0) {
    // Buoyant warm desk-lamp fibre glints rising gently off the card face (negative gravity).
    fx.sprites({
      name: 'fiberGlints',
      at: OPEN * 0.5,
      sprite: 'mote',
      rate: (calm ? 0.4 : 0.58) * glintRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: 2.1 * S, h: 1.2 * S, at: [0, 0] },
      depthOffset: (pt) => 0.08 * S + (pt.r[3]! - 0.5) * 0.65 * S,
      dir: Math.PI * 0.5 - angle * 0.35,
      spread: 0.75,
      speed: calm ? [0.16 * S, 0.32 * S] : [0.28 * S, 0.62 * S],
      gravity: -1.65 * S,
      drag: 1.0,
      size: [0.048 * S, 0.082 * S],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      wobble: calm ? undefined : { amp: 0.05 * S, freq: 1.3 },
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: glintClose,
    });

    // Fine paper lint & dust flecks drifting downward across the card edge (positive gravity for floor bounce).
    fx.sprites({
      name: 'fiberGlints',
      at: OPEN * 0.6,
      sprite: 'spark',
      rate: (calm ? 0.25 : 0.42) * glintRate,
      life: [0.48, 1.0],
      from: { shape: 'box', w: 2.0 * S, h: 1.1 * S, at: [0.05 * S, 0.1 * S] },
      depthOffset: (pt) => 0.08 * S + (pt.r[3]! - 0.5) * 0.65 * S,
      dir: angle * 0.3,
      spread: 0.9,
      speed: calm ? [0.14 * S, 0.28 * S] : [0.24 * S, 0.54 * S],
      gravity: 2.35 * S,
      drag: 1.2,
      size: [0.046 * S, 0.076 * S],
      aspect: pix ? [1, 1.4] : [1.4, 2.2],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['accent', 'primary', 'core'],
      glow: 0.8,
      close: glintClose,
    });

    // Gentle paper-dust lift on settle and stamp gleam puff on close (ends well before release finishes).
    fx.sprites({
      name: 'fiberGlints',
      loop: false,
      at: 0.08,
      sprite: 'flare',
      count: Math.max(3, Math.round(fx.p.fiberGlints * 0.35 * k)),
      life: [0.3, 0.55],
      from: { shape: 'ring', r: 0.36 * S, at: stampPos },
      depthOffset: (pt) => 0.08 * S + (pt.r[3]! - 0.5) * 0.45 * S,
      speed: calm ? [0.25 * S, 0.5 * S] : [0.45 * S, 0.95 * S],
      gravity: -1.4 * S,
      drag: 2.0,
      size: [0.058 * S, 0.095 * S],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent'],
      glow: 0.95,
    });

    fx.sprites({
      name: 'fiberGlints',
      when: 'stop',
      at: 0.01,
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.fiberGlints * 0.45 * k)),
      life: [0.16, 0.28],
      from: { shape: 'ring', r: 0.38 * S, at: stampPos },
      depthOffset: (pt) => 0.08 * S + (pt.r[3]! - 0.5) * 0.45 * S,
      speed: calm ? [0.35 * S, 0.7 * S] : [0.75 * S, 1.45 * S],
      gravity: -1.8 * S,
      drag: 1.8,
      size: [0.052 * S, 0.084 * S],
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- Audio & subtle tactile camera feel
  fx.sound('pop', { at: 0.05, pitch: 1.35, volume: 0.4 });
  fx.sound('sparkle', { loop: true, pitch: 1.05 + sweeps * 0.08, volume: 0.26 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.25, volume: 0.42 });

  if (!calm) {
    fx.feel({ at: 0.06, zoom: 0.008 });
    fx.feel({ when: 'stop', shake: 0.02 });
  }
}

export default defineEffect({
  id: 'ui.vaccination-card-stamp-glow',
  title: 'Vaccination Card Stamp Glow',
  category: 'ui',
  kind: 'sweep',
  objects: ['cardStock', 'boxGrid', 'stampSeal'],
  source: 'vaccination-card-stamp-glow/record-card-fiber-shimmer',
  use: 'Display on a UI record plaque, desk inspection panel or verification card: low raking light slides across a fibrous cream record card, catching tiny grain ridges in slow waves around its printed boxes and glowing ink stamp until stopped.',
  find: {
    en: [
      'vaccination card stamp glow',
      'record card',
      'fiber shimmer',
      'paper grain',
      'ink stamp',
      'raking light',
      'card stock',
      'dated boxes',
      'archival card',
    ],
    zh: ['接种卡印章微光', '记录卡', '纸纤维微光', '纸纹斜光', '印章光晕', '档案卡'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.0,
  // At size 1.5 (S = 1.725) and fiberGlints 28, card and drifting glints stay cleanly within 3.15 units.
  extentMax: 3.15,
  params: {
    size: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Overall scale of the record card assembly in units; 1.0 fits a crisp UI or desk plaque.',
    },
    grainDepth: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Relief depth and contrast of the cotton paper fibres and tiny surface ridges catching the light.',
    },
    lightAngle: {
      default: 0.55,
      min: -1.2,
      max: 1.2,
      about: 'Angle of the low raking light sliding across the card grain, in radians.',
    },
    waveWidth: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Width and brightness of the sliding raking light wave sweeping across the paper fibres.',
    },
    waveSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Sweeps of the raking light wave across the card per 2 s loop; rounded to a whole number.',
    },
    stampGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.9,
      about: 'Size and brilliance of the circular ink stamp seal and its breathing outer ring.',
    },
    boxCount: {
      default: 4,
      min: 1,
      max: 6,
      about: 'Number of dated record boxes marked as filled with check ticks on the printed grid; rounded to a whole number.',
    },
    fiberGlints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine illuminated fibre glints and lint specks drifting off the card per second; 0 for none.',
    },
  },
  variants: {
    archivalCream: {
      about: 'Warm cream cotton card stock with deep fibrous grain, sepia printed grid and a calm emerald verification stamp.',
      colors: ['#f4ead5', '#6b5b47', '#2eb872'],
      params: { grainDepth: 1.65, lightAngle: 0.42, stampGlow: 1.35, boxCount: 5 },
    },
    clinicFresh: {
      about: 'Crisp pale-blue clinic card with a vivid cyan ink stamp, wide bright raking sheen and all six boxes completed.',
      colors: ['#e3f2fd', '#3b5998', '#00bcd4'],
      params: { grainDepth: 0.8, lightAngle: -0.65, waveWidth: 1.5, stampGlow: 1.6, boxCount: 6, fiberGlints: 20 },
    },
    amberDrawer: {
      about: 'Aged ochre record card warmed by a low desk lamp with heavy tooth grain, double waves and a crimson seal.',
      colors: ['#e8c574', '#5e3c23', '#e84a5f'],
      params: { grainDepth: 1.9, lightAngle: 0.95, waveSpeed: 2, stampGlow: 1.25, boxCount: 3, fiberGlints: 16 },
      speed: 0.8,
    },
    plainCard: {
      about: 'A clean understated record card reference with no floating glints or edge ribbons, showing only the card, boxes and stamp.',
      colors: ['#dce5d5', '#4b5d52', '#ff8c42'],
      params: { grainDepth: 1.1, boxCount: 2, stampGlow: 0.85, fiberGlints: 0 },
      parts: { fiberGlints: { off: true }, edgeGlint: { off: true } },
      volume: 0.5,
      shake: 0,
    },
    purpleInkBloom: {
      about: 'A vivid purple ink stamp blooming with a wide luminous violet halo across dark plum-tinted paper.',
      colors: ['#322640', '#6d3b9e', '#c04dff'],
      glow: 1.45,
      params: { grainDepth: 1.25, waveWidth: 1.45, waveSpeed: 2, stampGlow: 1.9, fiberGlints: 18 },
      parts: { boxGrid: { off: true } },
    },
    glowingInkCircle: {
      about: 'A glint travels around a glowing blue ink circle stamped on unlined kraft paper.',
      colors: ['#ab8967', '#705037', '#114aff'],
      glow: 1.15,
      params: { grainDepth: 0.65, stampGlow: 1.75, fiberGlints: 0 },
      parts: { boxGrid: { off: true }, rakingWave: { off: true } },
    },
    goldStampInlay: {
      about: 'A glowing gold stamp inlay set into a dark slate plaque with warm metallic sheen and fine gold glints.',
      colors: ['#26232b', '#7a5c1e', '#ffd24d'],
      glow: 1.4,
      params: { grainDepth: 1.5, lightAngle: 0.35, waveWidth: 1.35, stampGlow: 1.85, fiberGlints: 20 },
      parts: { boxGrid: { off: true } },
    },
    faintStampPulse: {
      about: 'A faint, softly centred ink stamp breathing a slow rhythmic glow alone in the frame, with the card, box grid, sweep and glare hidden for a quiet pause.',
      colors: ['#f5ecd8', '#9a8258', '#ffd27a'],
      intensity: 0.45,
      opacity: 0.5,
      glow: 1.5,
      speed: 0.75,
      params: { grainDepth: 0.6, waveWidth: 0.8, waveSpeed: 1, stampGlow: 1.65, boxCount: 1, fiberGlints: 0 },
      parts: {
        cardStock: { off: true },
        boxGrid: { off: true },
        rakingWave: { off: true },
        edgeGlint: { off: true },
        fiberGlints: { off: true },
        stampSeal: { offset: [-0.759, 0.0575] },
      },
      volume: 0.2,
      shake: 0,
      zoom: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

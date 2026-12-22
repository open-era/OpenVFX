import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { auditFootprint, auditStepStamp, auditTileGrid } from '../../shapes/trail-audit-trail-footprints.ts';

type Params =
  | 'trailReach'
  | 'printSpacing'
  | 'glowHold'
  | 'printSize'
  | 'strideWidth'
  | 'tileDensity'
  | 'traceWidth'
  | 'logSparks';

const DURATION = 2.2;
const T_START = 0.08;
const T_END = 1.98;
const SPAN = T_END - T_START;
const UP = Math.PI / 2;

/** Both standard and reduced-motion versions share one builder so timing and parts never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const reach = fx.p.trailReach;
  const halfSpan = reach * 0.5;
  const spacing = fx.p.printSpacing;
  const hold = fx.p.glowHold;
  const printSize = fx.p.printSize;
  const stride = fx.p.strideWidth;
  const cols = Math.round(fx.p.tileDensity);

  // Up to 6 footprints keeps draw items within the 16-item budget at every reach and spacing.
  const count = Math.min(6, Math.max(3, Math.floor(reach / spacing) + 1));
  const printLife = SPAN * hold;
  const walkWindow = SPAN - printLife;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // ---- Pale square-tile data-world grid mat unfolding ahead of steps and clearing tile-by-tile behind them
  const gridAt = 0.02;
  const gridDur = 2.02;
  const gridW = halfSpan + 0.66 * printSize;
  const gridH = stride * 0.5 + 0.66 * printSize;
  const spanUv = halfSpan / Math.max(gridW, 0.1);
  const headStartU = (T_START - gridAt) / gridDur;
  const headEndU = (T_START + walkWindow - gridAt) / gridDur;
  const tailStartU = (T_START + printLife * 0.9 - gridAt) / gridDur;
  const tailEndU = (T_END + 0.04 - gridAt) / gridDur;

  fx.shape(auditTileGrid, {
    name: 'tileGrid',
    space: 'ground',
    at: gridAt,
    dur: gridDur,
    size: [gridW, gridH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.45,
    alpha: flat ? 1 : keys([0, 0], [0.06, 0.9], [0.9, 0.85], [0.99, 0]),
    p: {
      cols,
      head: (u) => lerp(-spanUv - 0.14, spanUv + 0.22, ease.outCubic(clamp01((u - headStartU) / Math.max(0.05, headEndU - headStartU)))),
      tail: (u) => (u <= tailStartU ? -1.35 : lerp(-spanUv - 0.28, spanUv + 0.36, ease.inOut(clamp01((u - tailStartU) / Math.max(0.05, tailEndU - tailStartU))))),
      line: pix ? 0.022 : flat ? 0.055 : 0.03,
      reveal: flat ? keys([0, 0], [0.05, 1], [0.92, 1], [0.97, 0]) : keys([0, 0.25], [0.08, 1], [0.92, 1], [0.99, 0.08]),
    },
  });

  // ---- Connecting audit-log ledger thread sweeping from the first logged print toward the walker
  const headFrac = walkWindow / SPAN;
  const tailFrac = (printLife * 0.78) / SPAN;

  fx.ribbon({
    name: 'ledgerTrace',
    space: 'ground',
    at: T_START,
    dur: SPAN,
    path: (s) => [
      lerp(-halfSpan, halfSpan, s),
      Math.cos(s * (count - 1) * Math.PI) * stride * 0.28,
    ],
    head: (u) => ease.outCubic(clamp01(u / Math.max(0.05, headFrac))),
    tail: (u) => (u <= tailFrac ? 0 : ease.inOut(clamp01((u - tailFrac) / Math.max(0.05, 0.95 - tailFrac)))),
    width: (u) => fx.p.traceWidth * (pix ? 1.55 : flat ? 1.25 : 1) * (u > 0.9 ? clamp01((0.96 - u) / 0.06) : 1),
    taper: (s) => 0.55 + 0.45 * Math.sin(s * Math.PI),
    color: ['accent', 'accent', 'secondary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.92], [0.88, 0.88], [0.96, 0]),
    glow: 0.8,
    segments: 28,
  });

  // ---- Sequential glowing footprints, tile-lock step stamps, and step-logged data sparks
  const totalSparks = fx.p.logSparks > 0 ? Math.max(count, Math.round(fx.p.logSparks * fx.intensity * (calm ? 0.35 : 1))) : 0;
  const sparkSize = pix ? keys([0, 0.4], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.76, 0.72], [1, 0]);
  const sparkAlpha = pix ? undefined : fade(0.08, 0.32);

  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const tOn = T_START + frac * walkWindow;
    const sx = lerp(-halfSpan, halfSpan, frac);
    const side = i % 2 === 0 ? 1 : -1;
    const sy = side * stride * 0.5;
    const rot = side * 0.08;

    // Footprint body: lights up on log, holds for the beat, then dims in order from start toward walker
    const footShrink = flat
      ? calm
        ? keys([0, 0.65], [0.12, 1], [0.76, 1], [0.93, 0])
        : keys([0, 0.32], [0.1, 1.07], [0.18, 1], [0.76, 1], [0.93, 0])
      : calm
        ? keys([0, 0.96], [0.14, 1], [0.78, 1], [1, 0.92])
        : keys([0, 0.62], [0.1, 1.08], [0.18, 1], [0.76, 1], [1, 0.74]);

    fx.shape(auditFootprint, {
      name: 'footprints',
      space: 'ground',
      at: tOn,
      dur: printLife,
      pos: [sx, sy],
      rot,
      size: [0.62 * printSize, 0.44 * printSize],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.94,
      alpha: flat ? 1 : keys([0, 0], [0.09, 1], [0.72, 0.94], [0.95, 0]),
      p: {
        side,
        glow: calm ? keys([0, 0.8], [0.22, 0.72], [0.7, 0.66], [1, 0.12]) : keys([0, 1], [0.22, 0.84], [0.7, 0.74], [1, 0.12]),
        shrink: footShrink,
      },
    });

    // Geometric tile-lock corner brackets and timestamp beacon dot snapping onto each logged step
    const pulseDur = Math.min(printLife * 0.96, 0.88);
    fx.shape(auditStepStamp, {
      name: 'stepPulse',
      space: 'ground',
      at: tOn,
      dur: pulseDur,
      pos: [sx, sy],
      size: [0.68 * printSize, 0.54 * printSize],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.9,
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.96], [0.68, 0.8], [0.95, 0]),
      p: {
        radius: calm ? 0.74 : ramp(0.48, 0.82, ease.outCubic),
        width: flat ? keys([0, 0.18], [0.24, 0.16], [0.76, 0.1], [0.93, 0]) : ramp(0.14, 0.055, ease.out),
        bracket: 0.58,
        dot: flat ? keys([0, 0.19], [0.74, 0.16], [0.92, 0]) : ramp(0.17, 0.085),
      },
    });

    // Luminous data sparks hopping off each tile as the step logs and arcing back under real gravity
    if (totalSparks > 0) {
      const stepCount = Math.floor(totalSparks / count) + (i < totalSparks % count ? 1 : 0);
      if (stepCount > 0) {
        const maxLife = Math.min(0.44, Math.max(0.22, T_END - tOn - 0.04));
        const minLife = Math.max(0.18, maxLife * 0.6);
        fx.sprites({
          name: 'logMotes',
          sprite: calm ? 'mote' : 'spark',
          at: tOn,
          count: stepCount,
          emit: 0.03,
          life: [minLife, maxLife],
          from: { shape: 'disc', r: 0.16 * printSize, at: [sx, sy] },
          dir: UP,
          spread: calm ? 0.3 : 0.95,
          speed: calm ? [0.25, 0.45] : [1.05, 1.75],
          gravity: calm ? 0.6 : 3.6,
          drag: 0.75,
          size: [0.065, 0.1],
          aspect: calm ? 1 : [1.4, 2.2],
          sizeOver: sparkSize,
          alphaOver: sparkAlpha,
          color: ['core', 'accent', 'accent'],
          glow: 0.95,
        });
      }
    }
  }

  // ---- Ambient ground light following the active footprint log
  fx.light({
    name: 'stepLight',
    at: T_START,
    dur: SPAN,
    color: 'primary',
    intensity: keys([0, 0], [0.16, 0.95], [0.72, 0.85], [0.95, 0]),
    radius: halfSpan + 1.8,
  });

  // ---- Audio & subtle tactile pulse
  fx.sound('sparkle', { at: T_START, pitch: 1.05, volume: 0.35 });
  const clickSteps = Math.min(count, 4);
  for (let c = 0; c < clickSteps; c += 1) {
    const f = clickSteps > 1 ? c / (clickSteps - 1) : 0;
    fx.sound('pop', { at: T_START + f * walkWindow, pitch: 0.92 + 0.32 * f, volume: 0.3 });
  }
  fx.sound('sweep', { at: T_START + printLife * 0.78, pitch: 0.9, volume: 0.28 });

  if (!calm) {
    fx.feel({ at: T_START, shake: 0.05 });
  }
}

export default defineEffect({
  id: 'trail.audit-trail-footprints',
  title: 'Audit Trail Footprints',
  category: 'trail',
  kind: 'lamprow',
  objects: ['tileGrid'],
  source: 'audit-trail-footprints/quillgrid-footprint-sequence',
  use: 'A row of glowing footprints appears one by one across a pale data-world tile grid, holds for a beat, and dims in order from the oldest step toward the walker.',
  find: {
    en: ['audit trail', 'footprints', 'step log', 'data grid', 'glowing footprints', 'tracking trail', 'breadcrumb steps', 'avatar tracks'],
    zh: ['审计足迹', '发光脚印', '数据网格足迹', '步伐轨迹', '日志脚印', '追踪轨迹'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.8,
  elemental: true,
  params: {
    trailReach: { default: 3.3, min: 2.0, max: 4.8, about: 'Total length of the footprint row across the tile grid, in units.' },
    printSpacing: { default: 0.78, min: 0.52, max: 1.2, about: 'Distance between consecutive logged footprints, in units; tighter spacing logs more steps.' },
    glowHold: { default: 0.5, min: 0.26, max: 0.72, about: 'Share of the trail span each lit footprint holds before dimming from the start toward the walker.' },
    printSize: { default: 1.0, min: 0.65, max: 1.45, about: 'Scale of each glowing footprint mark and its tile-lock stamp.' },
    strideWidth: { default: 0.42, min: 0.16, max: 0.68, about: 'Side-to-side separation between alternating left and right footprints, in units.' },
    tileDensity: { default: 8, min: 4, max: 14, about: 'Number of tiles across the pale floor grid; rounded to a whole number.' },
    traceWidth: { default: 0.07, min: 0.025, max: 0.16, about: 'Width of the glowing audit-log ribbon linking the logged steps, in units.' },
    logSparks: { default: 16, min: 0, max: 36, about: 'Total data sparks kicked up across the logged steps; 0 for none.' },
  },
  variants: {
    greyChalk: {
      about: 'Each step scatters a little chalk dust and leaves a pale grey footprint that slowly fades.',
      colors: ['#a8a8a6', '#878785', '#999997', '#b2b2af'],
      blend: 'normal',
      glow: 0,
      speed: 0.76,
      params: { trailReach: 3.8, printSpacing: 0.92, printSize: 1.2, strideWidth: 0.59, glowHold: 0.62, logSparks: 30 },
      parts: { tileGrid: { off: true }, ledgerTrace: { off: true }, stepPulse: { off: true }, stepLight: { off: true }, logMotes: { size: 0.55 } },
    },
    snowTracks: {
      about: 'Blue shadows mark each step in the snow and fade away behind the walker.',
      colors: ['#7fa6c9', '#cde4f3', '#eaf8ff', '#53769a'],
      blend: 'normal',
      glow: 0,
      speed: 0.68,
      params: { trailReach: 4.1, printSize: 1.18, printSpacing: 0.98, strideWidth: 0.56, glowHold: 0.56, logSparks: 20 },
      parts: { tileGrid: { off: true }, ledgerTrace: { off: true }, stepPulse: { off: true }, stepLight: { off: true }, logMotes: { size: 0.62 } },
    },
    duneTracks: {
      about: 'Soft ochre footprints fade one by one across sand.',
      colors: ['#a78356', '#ad8758', '#805f40', '#795738'],
      blend: 'normal',
      glow: 0,
      speed: 0.78,
      params: { trailReach: 3.7, printSize: 1.22, printSpacing: 0.94, strideWidth: 0.58, glowHold: 0.56, logSparks: 0 },
      parts: { tileGrid: { off: true }, ledgerTrace: { off: true }, stepPulse: { off: true }, stepLight: { off: true } },
    },
    forensic: {
      about: 'A golden forensic scan with a fine tile grid, a wide bright ledger trace, tightly logged steps and a long hold.',
      colors: ['#ffb830', '#2e86ab', '#ffe88a'],
      params: { tileDensity: 12, glowHold: 0.64, traceWidth: 0.13, printSpacing: 0.56 },
    },
    stealth: {
      about: 'A quiet violet breach trail with bold soles, a quick dimming chase, and no step-lock brackets or sparks.',
      colors: ['#8b3dff', '#4b1f99', '#e0aaff'],
      params: { glowHold: 0.36, printSize: 1.15, traceWidth: 0.06, logSparks: 0 },
      parts: { stepPulse: { off: true } },
    },
    sprint: {
      about: 'A fast, long-striding dash across a wide reach with larger footprints and extra sparks.',
      colors: ['#00f5d4', '#0077b6', '#fee440'],
      speed: 1.35,
      params: { trailReach: 4.5, printSpacing: 1.05, printSize: 1.25, logSparks: 30 },
    },
    compact: {
      about: 'A short, calm local audit trail with snugger steps, narrow gait and bold coarse floor tiles.',
      speed: 0.78,
      params: { trailReach: 2.4, printSize: 0.88, strideWidth: 0.22, tileDensity: 5 },
    },
    inkBleed: {
      about: 'Dark blue-black ink footprints alternate across a page and fade one by one, with no glow, tile grid, brackets, trace or light.',
      colors: ['#2d475f', '#3c5b77', '#1c2f42', '#2b4a66'],
      blend: 'normal',
      glow: 0,
      speed: 0.72,
      params: { trailReach: 3.9, printSpacing: 0.78, printSize: 1.22, strideWidth: 0.54, glowHold: 0.56, logSparks: 18 },
      parts: { tileGrid: { off: true }, ledgerTrace: { off: true }, stepPulse: { off: true }, stepLight: { off: true }, logMotes: { size: 0.6 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

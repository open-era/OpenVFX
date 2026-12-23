import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  perspectiveLampVeil,
  perspectiveThreadGrid,
  perspectiveWoodFrame,
} from '../../shapes/ambient-perspective-drawing-frames.ts';

type FrameParams =
  | 'threadTension'
  | 'threadCount'
  | 'sagDepth'
  | 'frameSize'
  | 'draftStrength'
  | 'lampSheen'
  | 'threadThickness'
  | 'dustRate';

/** 2 s period is an exact whole number of steps at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
const ATTACK = 0.14;
const RELEASE = 0.55;
const FRAME_OUTER = 0.88;

/** Clean solid close over release: brief breath out, then brisk shrink to 0 by e = 0.58 so flat & soft themes never ghost. */
function closeScale(e: number): number {
  if (e < 0.1) return 1 + 0.04 * ease.out(e / 0.1);
  if (e >= 0.58) return 0;
  return 1.04 * (1 - ease.in((e - 0.1) / 0.48));
}

function buildFrame(fx: Fx<FrameParams>, calm: boolean): void {
  const { threadTension, sagDepth, frameSize, draftStrength, lampSheen, threadThickness, dustRate } = fx.p;
  const threadCount = Math.max(2, Math.min(7, Math.round(fx.p.threadCount)));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const k = Math.sqrt(fx.intensity);
  const quad = (frameSize / FRAME_OUTER) * k;
  const railW = 0.125 * (flat ? Math.min(1.22, 0.85 + 0.22 * chunk) : 1);
  const inner = FRAME_OUTER - railW;
  const innerUnits = inner * quad;
  // Integer hum cycles per 2 s period so U=0 and U=1 align identically for a seamless loop.
  const humCycles = Math.max(2, Math.round(2 + threadTension * 2.5));
  // Subtle seeded tilt keeps every seed visually distinct while reading cleanly as a level studio frame.
  const frameTilt = (fx.rand.next() - 0.5) * 0.07;
  const draftSide = fx.rand.sign();

  // Thread width scales cleanly with chunk and threadThickness so threads stay crisp across neon, toon & pixel.
  const baseLineW = (pixel ? 0.036 : flat ? 0.032 : 0.026) * threadThickness;
  const lampBandW = (0.28 + 0.18 * lampSheen) * (flat ? 0.8 : 1);

  const woodParams = {
    outer: FRAME_OUTER,
    rail: railW,
    threads: threadCount,
    lamp: lampSheen,
    glow: soft ? 0.45 : 0,
  };
  const gridParams = {
    inner: inner + 0.01,
    threads: threadCount,
    width: baseLineW,
    sag: sagDepth,
    tension: threadTension,
    draft: draftStrength,
    lamp: lampSheen,
    humCycles,
    calm: calm ? 1 : 0,
    glow: soft ? 0.65 : 0,
  };
  const lampParams = {
    inner: inner - 0.01,
    width: lampBandW,
    strength: lampSheen * (soft ? 0.88 : 1),
    calm: calm ? 1 : 0,
    glow: soft ? 0.6 : 0,
  };

  // Closing behaviours: frame and threads stay solid and vanish cleanly together by e = 0.56 (no ghosts or hairlines).
  const frameClose = {
    size: (e: number) => (closeScale(e) < 0.26 ? 0 : closeScale(e)),
    alpha: soft ? keys([0, 1], [0.4, 1], [0.56, 0]) : 1,
    p: { rail: keys([0, 1], [0.46, 0.95], [0.56, 0]) },
  };
  const gridClose = {
    size: (e: number) => (closeScale(e) < 0.26 ? 0 : closeScale(e)),
    alpha: soft ? keys([0, 1], [0.4, 1], [0.56, 0]) : 1,
    p: { width: keys([0, 1], [0.46, 1.05], [0.56, 0]) },
  };
  const lampClose = {
    size: closeScale,
    alpha: keys([0, 1], [0.42, 0]),
    p: { width: keys([0, 1], [0.44, 0]) },
  };
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // ---- Opening (flat themes grow solid open so attack never draws a half-faded grey frame)
  if (flat) {
    const grow = (u: number): number => 0.3 + 0.7 * ease.outBack(u);
    fx.shape(perspectiveLampVeil, {
      name: 'lampSweep',
      loop: false,
      dur: ATTACK,
      size: (u) => quad * grow(u),
      rot: frameTilt,
      color: 'accent',
      color2: 'primary',
      color3: hot('lampSweep'),
      glow: 0.1,
      p: lampParams,
      close: lampClose,
    });
    fx.shape(perspectiveThreadGrid, {
      name: 'threadGrid',
      loop: false,
      dur: ATTACK,
      size: (u) => quad * grow(u),
      rot: frameTilt,
      color: 'primary',
      color2: 'accent',
      color3: hot('threadGrid'),
      glow: 0.15,
      p: { ...gridParams, draft: 0 },
      close: gridClose,
    });
    fx.shape(perspectiveWoodFrame, {
      name: 'woodenFrame',
      loop: false,
      dur: ATTACK,
      size: (u) => quad * grow(u),
      rot: frameTilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0.1,
      p: woodParams,
      close: frameClose,
    });
  }

  const loopAt = flat ? ATTACK : 0;

  // 1. Raking studio lamplight shaft crossing the interior of the frame.
  fx.shape(perspectiveLampVeil, {
    name: 'lampSweep',
    at: loopAt,
    size: quad,
    rot: frameTilt,
    color: 'accent',
    color2: 'primary',
    color3: hot('lampSweep'),
    alpha: soft ? (u) => 0.78 + 0.22 * pulse(1)(u) : 1,
    glow: soft ? 0.65 : 0.1,
    p: lampParams,
    close: lampClose,
  });

  // 2. Taut linen thread grid catching lamplight, sagging gently and trembling when the studio draft passes.
  fx.shape(perspectiveThreadGrid, {
    name: 'threadGrid',
    at: loopAt,
    size: quad,
    rot: frameTilt,
    color: 'primary',
    color2: 'accent',
    color3: hot('threadGrid'),
    glow: soft ? 0.72 : 0.15,
    p: gridParams,
    close: gridClose,
  });

  // 3. Square wooden studio frame with mitered corners and evenly spaced brass thread pins.
  fx.shape(perspectiveWoodFrame, {
    name: 'woodenFrame',
    at: loopAt,
    size: quad,
    rot: frameTilt,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0.1,
    p: woodParams,
    close: frameClose,
  });

  // 4. Two delicate studio draft wisps gliding across the frame right as the threads tremble (0 at u=0 and u=1).
  const ribbonCount = calm ? 1 : 2;
  const draftW = (0.045 + 0.055 * draftStrength) * Math.sqrt(frameSize / 1.35) * k;
  const draftWidthCurve = keys([0, 0], [0.1, 0], [0.28, draftW], [0.58, draftW * 0.85], [0.76, 0], [1, 0]);
  const draftHead = keys([0, 0], [0.08, 0], [0.64, 1], [1, 1]);
  const draftTail = keys([0, 0], [0.24, 0], [0.8, 1], [1, 1]);
  const ribSpan = innerUnits * 1.18;
  for (let i = 0; i < ribbonCount; i += 1) {
    const yBase = (i === 0 ? 0.26 : -0.24) * innerUnits;
    const phase = i * 1.9 + fx.rand.next() * 1.4;
    fx.ribbon({
      name: 'draftRibbons',
      at: loopAt,
      head: draftHead,
      tail: draftTail,
      width: draftWidthCurve,
      taper: (s) => Math.sin(s * Math.PI),
      color: own('draftRibbons') ? ['secondary', 'primary'] : soft ? ['accent', 'core', 'accent'] : ['accent', 'primary'],
      alpha: fall(0.85),
      glow: soft ? 0.78 : 0.15,
      segments: 20,
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
      path: (s, u) => {
        const x = (s * 2 - 1) * ribSpan * draftSide;
        const wave = (calm ? 0.04 : 0.12 * (0.65 + 0.35 * draftStrength)) * innerUnits;
        const y = yBase + Math.sin(s * TAU * 1.25 - u * TAU * 2 + phase) * wave;
        // Apply frame tilt cleanly so the draft wisps track the frame orientation.
        const c = Math.cos(frameTilt);
        const sn = Math.sin(frameTilt);
        return [x * c - y * sn, x * sn + y * c];
      },
    });
  }

  // 5. Fine sunlit studio dust motes floating inside and around the frame (life 1.0 divides 2.0 s cleanly).
  const dustAmt = dustRate * (calm ? 0.45 : 1) * fx.intensity;
  const riseSize = pixel ? keys([0, 0.3], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0.15]);
  fx.sprites({
    name: 'studioDust',
    sprite: 'mote',
    rate: dustAmt,
    life: [0.65, 1],
    from: { shape: 'box', w: innerUnits * 2.05, h: innerUnits * 1.95 },
    dir: draftSide > 0 ? 0.28 : Math.PI - 0.28,
    spread: 1.25,
    speed: [0.22 * (0.6 + 0.4 * draftStrength), 0.75 * (0.6 + 0.55 * draftStrength)],
    drag: 0.9,
    // Gentle warm lamplight buoyancy (real negative gravity: gravity: 0 visibly halts the upward drift).
    gravity: -0.55,
    wobble: calm ? undefined : { amp: 0.09, freq: 1.6 },
    size: pixel ? [0.052, 0.076] : [0.054, 0.094],
    sizeOver: riseSize,
    alphaOver: pixel ? undefined : fade(0.16, 0.35),
    color: own('studioDust') ? ['primary', 'secondary'] : soft ? ['core', 'primary', 'accent'] : ['primary', 'accent'],
    glow: soft ? 0.75 : 0.1,
    close: shrinkOut,
  });

  // 6. Small lamplight glints catching the vibrating linen crossings (life 0.5 divides 2.0 s cleanly).
  const glintRate = (4 + 4.5 * lampSheen) * (calm ? 0.4 : 1) * fx.intensity;
  fx.sprites({
    name: 'threadGlints',
    sprite: 'flare',
    rate: glintRate,
    life: [0.32, 0.5],
    from: { shape: 'box', w: innerUnits * 1.65, h: innerUnits * 1.65 },
    speed: [0.08, 0.28],
    drag: 2.2,
    gravity: -0.25,
    spin: calm || pixel ? 0 : [-1.8, 1.8],
    size: pixel ? [0.07, 0.1] : [0.085, 0.145],
    sizeOver: bump(0.35),
    alphaOver: pixel ? undefined : bump(0.35),
    color: own('threadGlints') ? ['primary', 'secondary'] : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary'],
    glow: soft ? 0.9 : 0.15,
    close: shrinkOut,
  });

  // Warm studio lamp light pool breathing gently over the frame.
  fx.light({
    name: 'light',
    at: loopAt,
    color: 'primary',
    intensity: (u) => (0.45 + 0.3 * pulse(1)(u)) * lampSheen,
    radius: frameSize * 2.2,
    close: { alpha: fall(0) },
  });

  // Settling ending puff on stop(): brief shimmer of dust motes finishing cleanly well before RELEASE ends.
  const stopDustCount = Math.max(4, Math.round(dustRate * 0.45 * (calm ? 0.5 : 1) * fx.intensity));
  fx.sprites({
    name: 'studioDust',
    when: 'stop',
    sprite: 'mote',
    count: stopDustCount,
    emit: 0.08,
    life: [0.18, 0.3],
    from: { shape: 'box', w: innerUnits * 1.8, h: innerUnits * 1.8 },
    dir: Math.PI * 0.5,
    spread: 1.5,
    speed: [0.45, 1.35],
    drag: 2.2,
    gravity: -0.6,
    size: pixel ? [0.052, 0.076] : [0.055, 0.09],
    sizeOver: keys([0, 0.7], [0.4, 1], [1, 0]),
    alphaOver: pixel ? undefined : fade(0.08, 0.35),
    color: own('studioDust') ? ['primary', 'secondary'] : ['core', 'primary'],
    glow: soft ? 0.75 : 0.1,
  });

  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.03, zoom: 0.01 });
  }

  // Studio ambience audio: wooden frame set-down, quiet taut-thread hum (looping until stop), and settling sparkle.
  fx.sound('sweep', { at: 0.02, pitch: 1.05, volume: 0.45 });
  fx.sound('charge', { at: 0.1, loop: true, pitch: 0.75 + 0.22 * threadTension, volume: 0.24 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.08, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.perspective-drawing-frames',
  title: 'Perspective Drawing Frames',
  category: 'ambient',
  kind: 'strips',
  objects: ['woodenFrame'],
  use: 'A wooden perspective frame with taut linen threads catches warm studio lamplight and trembles gently whenever a draft passes; place over a studio bench, target sight or drafting scene.',
  find: {
    en: ['perspective frame', 'thread grid', 'drawing frame', 'linen threads', 'drafting grid', 'sight frame', 'studio lamp', 'alberti veil'],
    zh: ['透视画框', '网格线框', '亚麻线网', '画室灯影', '构图方框', '透视网格'],
  },
  events: ['ambient.dust', 'ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.1,
  extentMax: 3.1,
  elemental: true,
  source: 'perspective-drawing-frames/taut-thread-grid-hum',
  params: {
    threadTension: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Tautness of the linen threads: lower values sway wider and slower in a draft, higher values hum rapidly and snap straight.',
    },
    threadCount: {
      default: 4,
      min: 2,
      max: 7,
      about: 'How many linen threads run across each axis of the square frame; rounded to a whole number.',
    },
    sagDepth: {
      default: 0.35,
      min: 0.05,
      max: 1,
      about: 'How deeply the horizontal linen threads sag between the wooden rails under their own weight.',
    },
    frameSize: {
      default: 1.35,
      min: 0.85,
      max: 2.1,
      about: 'Half-size of the square wooden perspective frame in units.',
    },
    draftStrength: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Strength of the studio draft sweeping across the linen grid and driving the wind wisps.',
    },
    lampSheen: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Brightness and width of the diagonal studio lamplight catching the frame and crossing threads.',
    },
    threadThickness: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'Thickness of the stretched linen grid threads, from fine filaments to bold sight cords.',
    },
    dustRate: {
      default: 14,
      min: 4,
      max: 34,
      about: 'Sunlit studio dust motes drifting across the frame each second.',
    },
  },
  variants: {
    amberStudio: {
      about: 'Warm candlelit oak workshop frame with golden-cream linen threads and abundant drifting dust.',
      colors: ['#f5d27a', '#8c5326', '#ff9d42', '#fff9e6'],
      params: { threadCount: 5, lampSheen: 1.5, dustRate: 26 },
    },
    blueprintGrid: {
      about: 'Crisp cyan architectural sight frame: seven taut straight threads per side with minimal sag and no dust.',
      colors: ['#5ce1ff', '#1d568f', '#b8f4ff', '#ffffff'],
      params: { threadCount: 7, threadTension: 1.85, sagDepth: 0.08, threadThickness: 0.72, draftStrength: 0.4 },
      parts: { studioDust: { off: true } },
    },
    draftyLoft: {
      about: 'A gusty garret studio: slack sagging cords swept by a strong draft with bold wind wisps and swirling dust.',
      colors: ['#b5d4c2', '#4c6358', '#8ad1e8', '#f2fff8'],
      speed: 1.25,
      params: { threadCount: 3, threadTension: 0.4, sagDepth: 0.92, draftStrength: 1.9, dustRate: 30 },
    },
    gildedVelum: {
      about: 'Ornate Renaissance study veil: large bold corded frame catching bright diagonal lamplight with no wind wisps.',
      colors: ['#ffd15c', '#7a3548', '#e6638c', '#fff7d6'],
      params: { frameSize: 1.7, threadCount: 4, threadThickness: 1.6, lampSheen: 1.75 },
      parts: { draftRibbons: { off: true } },
    },
    quietStudy: {
      about: 'A compact, calm draughtsman frame with fine still threads and no lamp shaft or glints for quiet scenes.',
      colors: ['#c9bfa8', '#5c5346', '#7fa8a3', '#faf5eb'],
      speed: 0.75,
      params: { frameSize: 1, threadCount: 4, sagDepth: 0.15, draftStrength: 0.35, dustRate: 8 },
      parts: { lampSweep: { off: true }, threadGlints: { off: true } },
    },
  },
  build(fx) {
    buildFrame(fx, false);
  },
  reduced(fx) {
    buildFrame(fx, true);
  },
});

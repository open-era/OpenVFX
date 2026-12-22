import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { scoreDigits, scoreFrame } from '../../shapes/ui-new-high-score-flare.ts';

type Params =
  | 'bandSpeed'
  | 'letterGap'
  | 'hueSpan'
  | 'digits'
  | 'barWidth'
  | 'flareHeight'
  | 'sparkles'
  | 'motes';

// Two seconds: a whole number of drawings at 15 fps (toon: 30) and 12 fps (pixel: 24), so stepped loops never stutter.
const PERIOD = 2;
const OPEN = 0.22;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Swells slightly at stop, then shrinks cleanly to 0 before the release ends so flat themes never leave a ghost. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
    const t = Math.min(1, (e - 0.14) / 0.62);
    const s = 1.08 * (1 - ease.in(t));
    if (flat && s < 0.36) return 0;
    return s <= 0.01 ? 0 : s;
  };
}

/** A unit facing normal in effect axes (right, up, toward the viewer). */
function faceNormal(x: number, y: number, z: number): Vec3 {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// 3D-first: the high-score plaque is a standing record panel leaning back in space. The floor-view
// camera at 0 degrees meets its face squarely, while at 45 degrees it turns in depth. The frame and
// the raised digit plate rest on separate depth planes, the pop ring sits behind them, the border
// streaks arc out toward the viewer, and the sparkles and motes are born in volumes around the panel.
// Flat and 2D hosts ignore z and facing and draw the same x, y and size at every frame.
const FRAME_FACE = faceNormal(0, 0.174, 0.985);
const DIGIT_FACE = faceNormal(0, 0.15, 0.989);
const RING_FACE = faceNormal(0.18, 0.26, 0.949);
const FRAME_Z = -0.02;
const DIGIT_Z = 0.05;
const RING_Z = -0.34;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  // Whole sweeps per 2 s period so the sliding spectrum band wraps seamlessly with zero jump.
  const sweeps = calm ? 1 : Math.max(1, Math.round(fx.p.bandSpeed));
  const gap = fx.p.letterGap;
  const span = fx.p.hueSpan;
  const digits = Math.max(4, Math.round(fx.p.digits));
  const barW = fx.p.barWidth;
  const flareH = fx.p.flareHeight;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  const shut = closeShut(flat);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const frameSize: readonly [number, number] = [barW * 1.38 * k, 1.1 * flareH * k];
  const digitSize: readonly [number, number] = [barW * 1.14 * k, 0.78 * flareH * k];

  // ---- 1. Opening celebratory record-pop ring & closing ring
  const ringSize = Math.min(barW * 1.02, 2.2) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      loop: false,
      dur: 0.34,
      pos: [0, 0, RING_Z],
      facing: RING_FACE,
      size: ringSize,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.22, 0.94, ease.outCubic), width: ramp(0.14 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      loop: false,
      dur: 0.36,
      pos: [0, 0, RING_Z],
      facing: RING_FACE,
      size: ringSize,
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.22, 0.94, ease.outCubic), width: ramp(0.13, 0.02, ease.out), bloom: 0.7 },
    });
  }

  // ---- 2. Rounded high-score record frame with corner brackets, crown crest, and synchronised flare glint
  // Quick intro copy pops in with ease.outBack and hands off seamlessly to the standing loop at OPEN.
  const borderW = (flat ? 0.058 * Math.min(chunk, 1.45) : 0.048) / Math.max(0.7, Math.sqrt(flareH));
  const introScale = (u: number): number => 0.25 + 0.75 * ease.outBack(u);
  fx.shape(scoreFrame, {
    name: 'frame',
    loop: false,
    dur: OPEN,
    pos: [0, 0, FRAME_Z],
    facing: FRAME_FACE,
    size: [(u) => frameSize[0] * introScale(u), (u) => frameSize[1] * introScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.65,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { border: borderW, speed: 1, span, bloom: soft ? 1 : 0 },
  });
  fx.shape(scoreFrame, {
    name: 'frame',
    at: OPEN,
    pos: [0, 0, FRAME_Z],
    facing: FRAME_FACE,
    size: frameSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.65,
    p: {
      border: borderW,
      speed: sweeps,
      span,
      bloom: soft ? 1 : 0,
    },
    close: flat ? { size: shut, p: { border: (e) => 1 / Math.max(shut(e), 0.36) } } : { size: shut },
  });

  fx.light({
    name: 'frame',
    at: OPEN,
    color: 'accent',
    intensity: (u) => 0.75 + 0.25 * Math.sin(u * sweeps * TAU),
    radius: barW * 2.2 + 1,
    close: { alpha: keys([0, 1], [0.14, 1.2], [0.84, 0]) },
  });

  // ---- 3. Row of score digits washed left-to-right by a sliding band of spectrum colour
  fx.shape(scoreDigits, {
    name: 'digits',
    loop: false,
    dur: OPEN,
    pos: [0, 0, DIGIT_Z],
    facing: DIGIT_FACE,
    size: [(u) => digitSize[0] * introScale(u), (u) => digitSize[1] * introScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.85,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { digits, gap, speed: 1, span, hop: 0 },
  });
  fx.shape(scoreDigits, {
    name: 'digits',
    at: OPEN,
    pos: [0, 0, DIGIT_Z],
    facing: DIGIT_FACE,
    size: digitSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.85,
    p: {
      digits,
      gap,
      speed: sweeps,
      span,
      hop: calm ? 0 : 1,
    },
    close: { size: shut },
  });

  // ---- 4. Paired horizontal flare streaks gliding along the top and bottom borders in lockstep with bandSpeed
  const streakBaseW = (0.095 + 0.035 * chunk) * Math.min(1.2, 0.5 + 0.5 * flareH) * k;
  const streakAlpha = flat ? 1 : 0.92;
  for (const side of [-1, 1] as const) {
    const yOff = side * 0.62 * flareH * k;
    // The streak rides just off its border on the leaning plaque, bowing toward the viewer mid-span.
    const streakZ = FRAME_Z - (FRAME_FACE[1] / FRAME_FACE[2]) * yOff;
    fx.ribbon({
      name: 'sweep',
      segments: 16,
      path: (s) => [(-1.02 + 2.04 * s) * barW * k, yOff, streakZ + 0.04 * Math.sin(Math.PI * s)],
      head: (u) => {
        const p = (u * sweeps) % 1;
        return clamp01(p * 1.25);
      },
      tail: (u) => {
        const p = (u * sweeps) % 1;
        return clamp01((p - 0.25) * 1.25);
      },
      width: (u) => {
        const p = (u * sweeps) % 1;
        return streakBaseW * Math.sin(p * Math.PI);
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: streakAlpha,
      glow: 0.92,
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // ---- 5. Buoyant celebratory star flares rising off the lit score row (longest life 1 s divides PERIOD 2 s)
  const sparkRate = fx.p.sparkles * fx.intensity;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      rate: sparkRate,
      life: [0.5, 1],
      from: { shape: 'box', w: barW * 1.8, h: 0.82 * flareH },
      flight: { from3d: { shape: 'sphere', at: [0, 0.06 * flareH, 0.18], r: 0.7 * flareH } },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * p.u,
      dir: UP,
      spread: 1.4,
      speed: [0.7, 1.55],
      drag: 1.5,
      gravity: -1.7,
      size: [0.1, 0.175],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.76, 0.75], [1, 0]) : bump(0.26),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      rot: pix ? 0 : [-0.4, 0.4],
      spin: pix || calm ? 0 : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: shrinkOut,
    });
    // Crisp opening flare burst when the new high score pops in.
    fx.sprites({
      name: 'sparkles',
      loop: false,
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.sparkles * 0.55)) * fx.intensity,
      emit: 0.08,
      life: [0.28, 0.48],
      from: { shape: 'box', w: barW * 1.5, h: 0.45 * flareH },
      flight: { from3d: { shape: 'sphere', at: [0, 0.05 * flareH, 0.2], r: 0.55 * flareH } },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * p.u,
      dir: UP,
      spread: 2.2,
      speed: [1.2, 2.5],
      drag: 2.6,
      gravity: -1.5,
      size: [0.11, 0.18],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.78, 0.7], [1, 0]) : bump(0.24),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- 6. Drifting celebratory glitter motes falling gently behind the score banner (longest life 1 s divides 2 s)
  const moteRate = fx.p.motes * fx.intensity;
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1],
      from: { shape: 'box', w: barW * 1.9, h: 0.72 * flareH, at: [0, 0.38 * flareH] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.38 * flareH, -0.1], r: 0.72 * flareH } },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * p.u,
      dir: -UP,
      spread: 1.45,
      speed: [0.35, 1.0],
      drag: 1.4,
      gravity: 1.7,
      wobble: calm ? undefined : { amp: 0.15, freq: 2.4 },
      size: [0.072, 0.12],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.76, 0.8], [1, 0]) : bump(0.3),
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['secondary', 'accent', 'primary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // ---- 7. Quick celebratory closing shimmer on stop
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparkles',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(3, Math.round(fx.p.sparkles * 0.4)) * fx.intensity,
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'box', w: barW * 1.3, h: 0.45 * flareH },
      flight: { from3d: { shape: 'sphere', at: [0, 0.05 * flareH, 0.16], r: 0.5 * flareH } },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * p.u,
      dir: UP,
      spread: 2.2,
      speed: [1.0, 2.2],
      drag: 2.8,
      gravity: -1.4,
      size: [0.08, 0.13],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  fx.feel({ shake: 0.08, zoom: 0.02 });
  fx.sound('coin', { loop: false, volume: 0.7 });
  fx.sound('sparkle', { loop: true, volume: 0.32 });
  fx.sound('pop', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'ui.new-high-score-flare',
  title: 'New High Score Flare',
  category: 'ui',
  kind: 'sweep',
  objects: ['frame'],
  use: 'A new best score is celebrated on the HUD: a row of score digits lit left-to-right by a sliding spectrum colour band inside a glowing record banner until dismissed.',
  find: {
    en: ['new high score flare', 'high score', 'new record', 'score banner', 'rainbow digits', 'leaderboard celebration', 'ui flare', 'arcade score'],
    zh: ['新纪录闪光', '最高分特效', '破纪录', '彩虹数字', '得分横幅', '结算高亮'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.45,
  // At max barWidth (2.4), flareHeight (1.38), sparkles (34) and motes (26), all shapes and particles stay inside 4.0 units.
  extentMax: 4.0,
  elemental: true,
  source: 'new-high-score-flare/rainbow-letter-wheel-spin',
  params: {
    bandSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Sweeps the sliding colour band makes across the score row per 2 s loop; rounded to a whole number so the loop has no jump.',
    },
    letterGap: { default: 0.28, min: 0.1, max: 0.44, about: 'Spacing between adjacent score digit glyphs along the row, as a share of cell width.' },
    hueSpan: { default: 1, min: 0.35, max: 2, about: 'Width and colour-wheel spread of the sliding spectrum band washing across each glyph.' },
    digits: { default: 6, min: 4, max: 8, about: 'Number of luminous score glyphs sitting in the row; rounded to a whole number.' },
    barWidth: { default: 1.75, min: 1.35, max: 2.4, about: 'Half-width of the high-score flare banner and digit row in units.' },
    flareHeight: { default: 1, min: 0.62, max: 1.38, about: 'Vertical height of the score digits, record frame and glow halo.' },
    sparkles: { default: 14, min: 0, max: 34, about: 'Celebratory star flares rising off the lit score digits per second; 0 for none.' },
    motes: { default: 10, min: 0, max: 26, about: 'Drifting glitter motes falling gently behind the score banner per second; 0 for none.' },
  },
  variants: {
    arcadeRainbow: {
      about: 'A bright arcade celebration with vivid magenta, cyan and gold bands racing across seven glowing digits and abundant star flares.',
      colors: ['#ff3d9a', '#29d9ff', '#ffe44d', '#ffffff'],
      params: { bandSpeed: 3, digits: 7, hueSpan: 1.6, sparkles: 28, motes: 18 },
    },
    goldTrophy: {
      about: 'A prestigious burnished-gold record plaque with five bold digits, a stately sweep and warm celebratory sparkles.',
      colors: ['#ffbe2e', '#9c5608', '#fff099', '#ffffff'],
      params: { bandSpeed: 1, digits: 5, barWidth: 2.1, flareHeight: 1.3, sparkles: 22 },
    },
    compactHud: {
      about: 'A sleek four-digit HUD badge with tight spacing, subtle glow and no falling glitter motes.',
      params: { digits: 4, barWidth: 1.35, flareHeight: 0.72, letterGap: 0.18, motes: 0, sparkles: 6 },
    },
    roundedEdgeShimmer: {
      about: 'A pale glint sweeps across the edges of an empty rounded blue frame in a continuous loop.',
      colors: ['#2263de', '#24c9f5', '#91efff', '#f4ffff'],
      glow: 0.8,
      parts: { digits: { off: true }, ring: { off: true } },
      params: { bandSpeed: 1, hueSpan: 0.65, barWidth: 1.6, flareHeight: 1.2, sparkles: 0, motes: 0 },
    },
    hyperRecord: {
      about: 'An electrifying violet-and-mint overdrive banner sweeping four times per loop with wide spectrum bands and dense particles.',
      colors: ['#9b4dff', '#1a2a8c', '#4dffbe', '#f0ffff'],
      speed: 1.25,
      params: { bandSpeed: 4, hueSpan: 1.85, flareHeight: 1.32, sparkles: 30, motes: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { sandArmStreams, sandFigureBody, sandFootDune } from '../../shapes/earth-sand-pour-figure.ts';

type Params =
  | 'spillRate'
  | 'grainSize'
  | 'gustPull'
  | 'figureHeight'
  | 'shoulderSpan'
  | 'heapSpread'
  | 'sunSheen'
  | 'dustHaze';

// Two seconds: clean desert cadence that is a whole number of frames in stepped themes
// (30 at 15 fps toon, 24 at 12 fps pixel) and evenly divisible by particle lifetimes.
const PERIOD = 2;
const RELEASE = 0.65;
const DOWN = -Math.PI / 2;
const UP = Math.PI / 2;

/** Matches streamCenterX in shapes/earth-sand-pour-figure.ts so the sunlit sheen ribbon locks to the pouring stream. */
function streamX(side: number, t: number, span: number, gust: number): number {
  const s = clamp01(t / 0.46);
  const smooth = s * s * (3 - 2 * s);
  const armCurve = side * span * (0.58 + 0.46 * smooth);
  return armCurve + gust * 0.72 * Math.pow(t, 1.45);
}

/** Smooth close curve over release: settles to zero cleanly before the end with no lingering pixel on flat themes. */
function closeSand(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.78));
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spill = fx.p.spillRate;
  const grain = fx.p.grainSize;
  const gust = fx.p.gustPull;
  const figH = fx.p.figureHeight;
  const span = fx.p.shoulderSpan;
  const heapW = fx.p.heapSpread;
  const sheen = fx.p.sunSheen;
  const dust = fx.p.dustHaze;
  const phase = fx.rand.next();
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const shut = closeSand(flat);
  const ribbonClose = { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  const yBase = -figH * 0.44;
  const yShoulder = yBase + figH * 0.72;

  // Unified quad centred at [0, 0] across all three shapes so close(), scale and stretch stay aligned,
  // with generous margin for crosswind-shifted dune toes so nothing ever clips a quad border at max params.
  const midShift = Math.abs(gust) * 0.72;
  const quadW = Math.max(heapW, span * 1.04 + 0.42) + midShift + 0.56;
  const quadH = figH * 0.86 + 0.78;

  const sand = {
    hx: quadW,
    hy: quadH,
    figH,
    span,
    heapW,
    spill,
    grain,
    gust,
    sheen,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
    phase,
  };

  // ---- 1. Accumulating twin-cone sand dune at the figure's feet, climbing and spreading outward.
  fx.shape(sandFootDune, {
    name: 'footDune',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.28,
    p: { ...sand, width: 0.08 * Math.sqrt(chunk) },
    close: { size: shut },
  });

  // ---- 2. Standing sand-bodied desert figure with cascading shoulder & cloak grain strata.
  fx.shape(sandFigureBody, {
    name: 'sandFigure',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.34,
    p: { ...sand, width: 0.08 * Math.sqrt(chunk) },
    close: { size: shut },
  });

  // ---- 3. Twin continuous curtains of fine grains slipping off the shoulders and arms into the foot heaps.
  fx.shape(sandArmStreams, {
    name: 'armStreams',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.86,
    p: { ...sand, width: 0.08 * Math.sqrt(chunk) },
    close: { size: shut, p: { width: ramp(1, 0, ease.out) } },
  });

  // ---- 4. Sunlit sheen ribbon tracing the active windward pour from shoulder down to the heap peak.
  const sideSign = gust < -0.05 ? -1 : 1;
  const sheenWidth = (0.055 + 0.03 * Math.min(spill, 1.8)) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'spillSheen',
    path: (s, u): Vec2 => {
      const yTop = yShoulder + figH * 0.04;
      const y = yTop - s * (yTop - (yBase - 0.04));
      const flutter = calm ? 0 : Math.sin(s * 6 - (u * 2 + phase) * Math.PI * 2) * 0.03 * span;
      const x = streamX(sideSign, s, span, gust) + flutter;
      return [x, y];
    },
    width: (u) => {
      const pulse = calm ? 0.84 : 0.72 + 0.28 * Math.sin((u * 2 + phase) * Math.PI * 2);
      return sheenWidth * pulse * Math.min(1.45, 0.55 + 0.45 * sheen);
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'accent', 'primary'],
    alpha: flat ? 1 : Math.min(0.94, 0.52 + 0.32 * sheen),
    glow: 0.94,
    segments: 18,
    close: ribbonClose,
  });

  // ---- 5. Individual falling sand grains tumbling off both shoulders under real gravity and crosswind pull.
  const fallDir = DOWN + Math.atan2(gust * 0.72, 1.35);
  const grainRate = (16 + 20 * spill) * fx.intensity;
  const gSz = grain;
  fx.sprites({
    name: 'fallingGrains',
    at: 0.16,
    sprite: 'shard',
    rate: grainRate,
    life: [0.34, 0.5],
    from: { shape: 'line', from: [-span * 0.98, yShoulder - 0.04], to: [span * 0.98, yShoulder - 0.04] },
    dir: fallDir,
    spread: 0.44,
    speed: calm ? [0.25, 0.5] : [0.55 + 0.32 * spill, 1.05 + 0.48 * spill],
    gravity: calm ? 1.5 : 3.8,
    drag: 0.55,
    size: [0.052 * gSz, 0.095 * gSz],
    aspect: [1.15, 2.0],
    sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.15, 1], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.1, 0.3),
    color: ['core', 'primary', 'accent'],
    glow: 0.82,
    close: shrinkOut,
  });

  // ---- 6. Fine sunlit sand dust rising softly off the accumulating foot dune where streams impact.
  const hazeRate = dust * fx.intensity;
  const hazeDir = UP - Math.atan2(gust * 0.78, 1.2);
  const hazeSize = pix ? keys([0, 0.35], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.8, 0.85], [1, 0.15]);
  fx.sprites({
    name: 'sandHaze',
    at: 0.16,
    sprite: 'mote',
    rate: hazeRate,
    life: [0.55, 1],
    from: { shape: 'line', from: [-heapW * 0.76, yBase - 0.04], to: [heapW * 0.76, yBase - 0.04] },
    dir: hazeDir,
    spread: 0.65,
    speed: calm ? [0.1, 0.22] : [0.24, 0.56],
    gravity: calm ? -0.4 : -1.2,
    drag: 1.4,
    wobble: calm ? undefined : { amp: 0.11, freq: 1.4 },
    size: [0.068 * Math.sqrt(gSz), 0.125 * Math.sqrt(gSz)],
    sizeOver: hazeSize,
    alphaOver: pix ? undefined : fade(0.15, 0.34),
    color: ['accent', 'core', 'secondary'],
    glow: 0.76,
    close: shrinkOut,
  });

  // ---- 7. Warm raking desert sunlight pulsing gently across the pouring sand figure and foot dune.
  fx.light({
    name: 'duneLight',
    pos: [0, yBase + figH * 0.35],
    color: 'accent',
    intensity: (u) => {
      const wave = calm ? 0.65 : 0.6 + 0.4 * Math.sin((u + phase) * Math.PI * 2);
      return (0.5 + 0.45 * wave) * Math.min(1.5, 0.55 + 0.55 * sheen);
    },
    radius: Math.max(heapW, figH) * 2.1 + 1.2,
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });

  // ---- Stop settle: final brief spill of grains collapsing softly into the dune when stopped.
  fx.sprites({
    name: 'fallingGrains',
    when: 'stop',
    sprite: 'shard',
    count: Math.max(4, Math.round(9 * spill * k)),
    emit: 0.12,
    life: [0.18, 0.28],
    from: { shape: 'line', from: [-span * 0.8, yBase + figH * 0.38], to: [span * 0.8, yBase + figH * 0.38] },
    dir: fallDir,
    spread: 0.65,
    speed: [0.38, 0.82],
    gravity: 3.6,
    drag: 0.75,
    size: [0.052 * gSz, 0.095 * gSz],
    sizeOver: keys([0, 1], [0.65, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: ['primary', 'core', 'accent'],
    glow: 0.8,
  });

  // ---- Soft desert grain hiss audio & gentle tactile settle feel.
  fx.feel({ at: 0.18, shake: 0.025, zoom: 0.01 });
  fx.sound('whoosh', { at: 0.05, volume: 0.32, pitch: 0.8 });
  fx.sound('rain', { loop: true, volume: 0.2, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.26, pitch: 0.62 });
}

export default defineEffect({
  id: 'earth.sand-pour-figure',
  title: 'Sand Pour Figure',
  category: 'earth',
  kind: 'grains',
  objects: ['footDune', 'sandFigure'],
  source: 'sand-pour-figure/ashvel-shoulder-spill',
  use: 'Fine sand grains pour continuously off the shoulders and arms of a sand-bodied figure into a climbing foot dune. Place it on a desert sentinel or sand avatar and stop it when the figure settles.',
  find: {
    en: [
      'sand figure',
      'sand pour',
      'shoulder spill',
      'desert sentinel',
      'falling grains',
      'sand dune',
      'hourglass body',
      'sand avatar',
      'shifting sand',
    ],
    zh: ['沙人', '流沙人影', '肩部流沙', '沙丘堆积', '沙漠守卫', '沙粒倾泻'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.6,
  // At max params (figureHeight 2.75, shoulderSpan 1.25, heapSpread 2.35, gustPull 0.9): quadW 2.91, quadH 3.15.
  extentMax: 4.1,
  elemental: true,
  params: {
    spillRate: {
      default: 1,
      min: 0.35,
      max: 1.9,
      about: 'Speed and thickness of the twin sand curtains pouring off both shoulders and arms.',
    },
    grainSize: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Scale of the falling sand grains and textured slip beads along the pouring curtains.',
    },
    gustPull: {
      default: 0.25,
      min: -0.9,
      max: 0.9,
      about: 'Sideways desert crosswind bending the pouring streams and drifting grains; negative blows left, 0 drops straight.',
    },
    figureHeight: {
      default: 2.05,
      min: 1.55,
      max: 2.65,
      about: 'Standing height of the sand-bodied figure from foot dune to hooded crown, in units.',
    },
    shoulderSpan: {
      default: 0.85,
      min: 0.58,
      max: 1.15,
      about: 'Half-width across the sand figure shoulders and outstretched pouring arms, in units.',
    },
    heapSpread: {
      default: 1.65,
      min: 1.0,
      max: 2.35,
      about: 'Half-width and climb spread of the accumulating sand dune heap at the figure feet, in units.',
    },
    sunSheen: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness of the raking desert sunlight catching the shoulder rims, falling streams, and dune crests.',
    },
    dustHaze: {
      default: 16,
      min: 0,
      max: 34,
      about: 'Fine sunlit dust motes lifting off the foot dune where the pouring streams strike per second; 0 for none.',
    },
  },
  variants: {
    goldenOchre: {
      about: 'Warm midday desert ochre and sunlit gold sand pouring steadily into a broad dune.',
      colors: ['#e2a856', '#8d5324', '#ffe19c'],
      params: { sunSheen: 1.3, heapSpread: 1.85 },
    },
    galeSirocco: {
      about: 'Fierce red-desert crosswind whipping heavy twin streams sideways into a swirling dust veil.',
      colors: ['#e0683c', '#6e2c1b', '#ffbe78'],
      params: { gustPull: 0.85, spillRate: 1.75, dustHaze: 30, sunSheen: 1.45 },
    },
    obsidianHourglass: {
      about: 'Volcanic dark-glass sand figure with luminous silver-violet pours and coarse sparkling grains.',
      colors: ['#6b6296', '#2a243d', '#d8d0ff'],
      glow: 1.3,
      params: { grainSize: 1.6, sunSheen: 1.65, gustPull: -0.35 },
    },
    stillShrine: {
      about: 'Tall desert sentinel pouring straight down in calm air with soft sheen and no dust haze.',
      speed: 0.68,
      params: { gustPull: 0, figureHeight: 2.55, spillRate: 0.55, dustHaze: 0 },
      parts: { sandHaze: { off: true } },
    },
    compactIdol: {
      about: 'Short stout sand figurine shedding coarse bright grains rapidly into a tight foot cone.',
      params: { figureHeight: 1.6, shoulderSpan: 0.64, heapSpread: 1.15, grainSize: 1.5, spillRate: 1.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

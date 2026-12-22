import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { abilityFrame, abilityGlints, abilityPulse, abilityTrace } from '../../shapes/ui-ability-ready-pulse.ts';

type Params =
  | 'frameSize'
  | 'rimWidth'
  | 'cornerRadius'
  | 'breathCount'
  | 'glowStrength'
  | 'tracers'
  | 'glintSize'
  | 'pulseReach'
  | 'sparks';

// Two seconds: an exact whole number of frames at 15 fps (30) and 12 fps (24), and divides cleanly by 1, 2 or 3 breaths.
const PERIOD = 2;
// Seconds the opening unlock swell takes before handing off seamlessly to the standing loop.
const OPEN = 0.25;
// Seconds the closing release takes after stop().
const RELEASE = 0.55;
// Ratio of the frame half-size inside the standing quad, leaving generous room so outer glow and corner glints never clip.
const FRAME_IN_QUAD = 0.54;
const UP = Math.PI / 2;
const LIFT = 1.35;
const AWAY = (2 - Math.sqrt(3)) * LIFT;

/** Point along a closed rounded-square perimeter at s in [0, 1] (works down to cornerRadius = 0). */
function roundedSquarePt(h: number, cr: number, s: number): Vec2 {
  const r = Math.min(cr, h * 0.96);
  const seg = Math.max(0, 2 * (h - r));
  const arc = 0.5 * Math.PI * r;
  const side = seg + arc;
  const p = ((s % 1) + 1) % 1 * (4 * side);
  const q = Math.floor(p / side);
  const d = p - q * side;
  const e = h - r;
  let x = 0, y = 0;
  if (d < seg) {
    const t = d - seg * 0.5;
    x = e + r; y = t;
  } else {
    const a = ((d - seg) / Math.max(1e-6, arc)) * (Math.PI * 0.5);
    x = e + Math.cos(a) * r; y = e + Math.sin(a) * r;
  }
  if (q === 1) return [-y, x];
  if (q === 2) return [-x, -y];
  if (q === 3) return [y, -x];
  return [x, y];
}

/** Closing size multiplier over the release (0 at stop, 1 at end): a brief pop, then a crisp collapse shut. */
function closeScale(e: number): number {
  if (e < 0.16) return 1 + 0.08 * ease.out(e / 0.16);
  const t = Math.min(1, (e - 0.16) / 0.66);
  return 1.08 * (1 - ease.in(t));
}

/** Shared builder for full and reduced-motion versions so the two stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.frameSize;
  const k = Math.sqrt(fx.intensity);
  const breaths = Math.round(fx.p.breathCount);
  const tracerCount = Math.round(fx.p.tracers);
  const rimMul = fx.p.rimWidth;
  const glowStr = fx.p.glowStrength;
  const glintMul = fx.p.glintSize;
  const reach = fx.p.pulseReach;
  const sparkRate = fx.p.sparks * fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Standing quad half-size: gives ample soft-glow margin around the frame so bloom fades smoothly to zero before the quad edge.
  const pad = Math.max(0.24 + 0.1 * glowStr, 0.22 + 0.12 * glintMul);
  const frameQuad = half / FRAME_IN_QUAD + pad * 0.4;
  const hUv = half / frameQuad;
  const cUv = hUv * fx.p.cornerRadius;

  // Base rim thickness in quad uv units; chunkier on hard-edged themes so pixel borders stay solid.
  const baseW = (0.052 * rimMul * (flat ? 0.85 + 0.35 * chunk : 1)) / (frameQuad / 1.75);
  const breathCurve = pulse(breaths);
  const swellAmp = calm ? 0.18 : 0.48;
  const phase = fx.rand.next();

  // Flat themes cut the frame off cleanly before it collapses into a single pixel scrap.
  const shutFrame = flat
    ? {
        size: (e: number): number => (closeScale(e) < 0.25 ? 0 : closeScale(e)),
        p: { width: (e: number): number => 1 / Math.max(closeScale(e), 0.25) },
      }
    : { size: closeScale };

  const frameWidth = (u: number): number => baseW * (1 + swellAmp * (0.45 + 0.55 * glowStr) * breathCurve(u));
  const frameGlow = (u: number): number => (0.055 + 0.085 * glowStr) * (0.6 + 0.65 * breathCurve(u));
  const frameBevel = (u: number): number =>
    baseW * (0.4 + 0.55 * glowStr) * (0.55 + 0.65 * breathCurve(u));

  const planeZ = -AWAY;
  const frameDepth = (z: number) => [0, LIFT, planeZ + z] as Vec3;
  const rimLoopW = 0.056 * rimMul * (flat ? 1.1 : 1);
  const bezelZ = [-0.14, -0.28, -0.42] as const;

  // ---- 3D extruded bezel tunnel behind the glowing frame (batched into one ribbon item per phase).
  for (const [k, bz] of bezelZ.entries()) {
    const gain = [0.46, 0.3, 0.18][k]!;
    fx.ribbon({
      name: 'frame', loop: false, dur: OPEN, segments: 32,
      path: (s, u) => {
        const sc = 0.58 + 0.42 * ease.outBack(u);
        const [lx, ly] = roundedSquarePt(half * sc, half * fx.p.cornerRadius * sc, s);
        return [lx, LIFT + ly, planeZ + bz * sc];
      },
      width: () => rimLoopW, taper: () => 1,
      color: 'primary', glow: 0.52,
      alpha: u => gain * (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.35))) : 0),
    });
  }

  // ---- Opening (0..OPEN): the square frame snaps cleanly into ready state and hands off seamlessly at OPEN.
  const introSize = (u: number): number => frameQuad * (0.58 + 0.42 * ease.outBack(u));
  fx.shape(abilityFrame, {
    name: 'frame',
    loop: false,
    dur: OPEN,
    pos: frameDepth(0),
    facing: 'upright',
    size: introSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.78,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.35))) : 0),
    p: {
      half: hUv,
      corner: cUv,
      width: baseW,
      glow: (0.055 + 0.085 * glowStr) * 0.6,
      bevel: baseW * (0.4 + 0.55 * glowStr) * 0.55,
      hot: 0.75,
    },
  });

  for (const [k, bz] of bezelZ.entries()) {
    const gain = [0.46, 0.3, 0.18][k]!;
    fx.ribbon({
      name: 'frame', at: OPEN, segments: 32,
      path: (s, u) => {
        const hNow = half * (1 + (calm ? 0.012 : 0.032) * breathCurve(u));
        const [lx, ly] = roundedSquarePt(hNow, half * fx.p.cornerRadius, s);
        return [lx, LIFT + ly, planeZ + bz];
      },
      width: u => rimLoopW * (0.9 + 0.25 * breathCurve(u)), taper: () => 1,
      color: 'primary', glow: 0.52,
      alpha: u => gain * (0.72 + 0.28 * breathCurve(u)),
      close: { size: closeScale, alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // ---- Standing frame: luminous rounded-square rim that breathes steadily with each cycle.
  fx.shape(abilityFrame, {
    name: 'frame',
    at: OPEN,
    pos: frameDepth(0),
    facing: 'upright',
    size: frameQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.78,
    p: {
      half: (u) => hUv * (1 + (calm ? 0.012 : 0.032) * breathCurve(u)),
      corner: cUv,
      width: frameWidth,
      glow: frameGlow,
      bevel: frameBevel,
      hot: (u) => 0.65 + 0.35 * breathCurve(u),
    },
    close: shutFrame,
  });

  // ---- Luminous perimeter trace: sweeping accent comet arcs gliding along the outer rim edge.
  const traceW = baseW * (flat ? 1.15 : 1.08);
  const traceArc = Math.min(0.75, 0.36 + 0.08 * glowStr);
  fx.shape(abilityTrace, {
    name: 'trace',
    at: OPEN,
    pos: frameDepth(0.08),
    facing: 'upright',
    size: frameQuad,
    color: 'accent',
    color2: 'core',
    glow: 0.92,
    p: {
      half: (u) => hUv * (1 + (calm ? 0.012 : 0.032) * breathCurve(u)) + baseW * 0.35,
      corner: cUv,
      width: (u) => traceW * (0.85 + 0.32 * breathCurve(u)),
      count: tracerCount,
      laps: calm ? 0 : 1,
      arc: calm ? Math.min(0.72, traceArc * 1.15) : traceArc,
      phase,
      glow: 0.055 + 0.065 * glowStr,
    },
    close: { size: closeScale, p: { width: keys([0, 1], [0.55, 0]) } },
  });

  // ---- Expanding ready pulse: a crisp square echo lifting off the frame on every breath swell.
  const pulseQuad = half + reach + 0.32 + 0.08 * glowStr;
  const pulseStartUv = half / pulseQuad;
  const pulseEndUv = (half + reach) / pulseQuad;
  const pulseCornerStart = (half * fx.p.cornerRadius) / pulseQuad;
  const pulseCornerEnd = ((half + reach) * Math.min(0.45, fx.p.cornerRadius + 0.04)) / pulseQuad;
  const pulseW = (0.055 * rimMul * (0.72 + 0.45 * glowStr) * (flat ? Math.sqrt(chunk) : 1)) / (pulseQuad / 1.85);
  const breathDur = PERIOD / breaths;

  // Opening unlock pulse as the frame snaps open to full size.
  fx.shape(abilityPulse, {
    name: 'pulse',
    loop: false,
    at: OPEN * 0.55,
    dur: Math.min(0.5, breathDur * 0.72),
    pos: (u): Vec3 => [0, LIFT, planeZ - 0.1 + 0.36 * ease.outCubic(u)],
    facing: 'upright',
    size: pulseQuad,
    color: 'secondary',
    color2: 'core',
    glow: 0.85,
    alpha: flat ? 1 : keys([0, 0.88], [0.22, 0.8], [0.85, 0], [1, 0]),
    p: {
      half: ramp(pulseStartUv, pulseEndUv, ease.outCubic),
      corner: ramp(pulseCornerStart, pulseCornerEnd, ease.outCubic),
      width: flat ? keys([0, pulseW * 1.4], [0.72, 0], [1, 0]) : ramp(pulseW * 1.3, pulseW * 0.2, ease.out),
      bloom: 0.05 + 0.06 * glowStr,
    },
  });

  // Standing rhythmic ready pulses: one crisp square wave per breath (or calm subtle rim halo in reduced motion).
  fx.shape(abilityPulse, {
    name: 'pulse',
    at: OPEN,
    dur: breathDur,
    pos: (u): Vec3 => [0, LIFT, planeZ + (calm ? -0.1 : -0.12 + 0.42 * ease.outCubic(Math.min(1, u / 0.86)))],
    facing: 'upright',
    size: pulseQuad,
    color: 'secondary',
    color2: 'core',
    glow: 0.82,
    alpha: flat
      ? 1
      : calm
        ? (u) => 0.32 + 0.36 * pulse(1)(u)
        : keys([0, 0], [0.1, 0.9], [0.5, 0.58], [0.85, 0], [1, 0]),
    p: {
      half: calm
        ? (u) => pulseStartUv + (pulseEndUv - pulseStartUv) * (0.28 + 0.14 * pulse(1)(u))
        : (u) => pulseStartUv + (pulseEndUv - pulseStartUv) * ease.outCubic(Math.min(1, u / 0.86)),
      corner: calm
        ? pulseCornerStart
        : (u) => pulseCornerStart + (pulseCornerEnd - pulseCornerStart) * ease.outCubic(Math.min(1, u / 0.86)),
      width: flat
        ? calm
          ? (u) => pulseW * (0.65 + 0.35 * pulse(1)(u))
          : keys([0, 0], [0.08, pulseW * 1.35], [0.72, 0], [1, 0])
        : calm
          ? (u) => pulseW * (0.7 + 0.3 * pulse(1)(u))
          : keys([0, 0], [0.1, pulseW * 1.25], [0.86, pulseW * 0.18], [1, 0]),
      bloom: 0.045 + 0.07 * glowStr,
    },
    close: { size: closeScale, p: { width: keys([0, 1], [0.42, 0]) } },
  });

  // ---- Four-corner star glints and architectural corner brackets.
  const starBase = glintMul > 0 ? (0.22 * glintMul * (flat ? 0.95 + 0.25 * chunk : 1)) / (frameQuad / 1.75) : 0;
  const brkLen = glintMul > 0 ? hUv * Math.min(0.48, 0.25 + 0.11 * glintMul) : 0;
  const brkW = glintMul > 0 ? baseW * 0.85 : 0;

  fx.shape(abilityGlints, {
    name: 'glints',
    at: OPEN,
    pos: frameDepth(0.16),
    facing: 'upright',
    size: frameQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.95,
    p: {
      half: (u) => hUv * (1 + (calm ? 0.012 : 0.032) * breathCurve(u)),
      corner: cUv,
      star: starBase,
      bracket: brkLen,
      width: brkW,
      flare: (u) => (calm ? 0.78 + 0.2 * breathCurve(u) : 0.62 + 0.72 * breathCurve(u)),
      stagger: calm ? 0 : 0.85,
      laps: calm ? 0 : 1,
      phase,
    },
    close: {
      size: closeScale,
      p: { star: keys([0, 1], [0.5, 0]), width: keys([0, 1], [0.55, 0]) },
    },
  });

  // ---- Tinderbox ready sparks: emitted strictly along the four outer frame edges so the icon face stays completely clear.
  // Longest life (0.5 s) divides the 2 s period evenly so the stream closes seamlessly.
  const sparkSizeOver = pix ? keys([0, 0.55], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.15, 1], [1, 0.15]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.35);
  const edgeR = half * 1.04;
  const edges: readonly { from: Vec2; to: Vec2; dir: number }[] = [
    { from: [-edgeR, LIFT + edgeR], to: [edgeR, LIFT + edgeR], dir: UP },
    { from: [edgeR, LIFT - edgeR], to: [edgeR, LIFT + edgeR], dir: 0 },
    { from: [-edgeR, LIFT - edgeR], to: [edgeR, LIFT - edgeR], dir: -UP },
    { from: [-edgeR, LIFT - edgeR], to: [-edgeR, LIFT + edgeR], dir: Math.PI },
  ];

  // Opening unlock spark shimmer from the outer corners/perimeter.
  fx.sprites({
    name: 'sparks',
    loop: false,
    sprite: 'spark',
    count: fx.p.sparks > 0 ? Math.max(4, Math.round(fx.p.sparks * 0.55 * k)) : 0,
    emit: 0.08,
    life: [0.22, 0.34],
    from: { shape: 'ring', r: half * 1.12, at: [0, LIFT] },
    speed: [0.85, 1.65],
    gravity: -1.4,
    drag: 2.2,
    size: [0.055, 0.09],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'secondary'],
    glow: 0.95,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.52,
  });

  // Standing ember sparks lifting off each of the four outer edges with real buoyant gravity.
  for (const edge of edges) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate * 0.25,
      life: [0.3, 0.5],
      from: { shape: 'line', from: edge.from, to: edge.to },
      dir: edge.dir,
      spread: 0.75,
      speed: calm ? [0.22, 0.5] : [0.4, 0.95],
      gravity: -1.65,
      drag: 1.5,
      size: [0.055, 0.09],
      aspect: [1.6, 2.8],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'secondary'],
      glow: 0.95,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.52,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  }

  // ---- Dynamic lighting for lit 2D/3D hosts.
  fx.light({
    name: 'light',
    at: OPEN,
    color: 'primary',
    intensity: (u) => (0.45 + 0.55 * glowStr) * (0.65 + 0.45 * breathCurve(u)),
    radius: (half + reach) * 2.4,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Stop acknowledgement: a quick outward activation wave and spark lift when the ability is fired.
  fx.shape(abilityPulse, {
    name: 'pulse',
    when: 'stop',
    dur: RELEASE * 0.62,
    pos: (u): Vec3 => [0, LIFT, planeZ - 0.1 + 0.42 * ease.outCubic(u)],
    facing: 'upright',
    size: pulseQuad,
    color: 'secondary',
    color2: 'core',
    glow: 0.9,
    alpha: flat ? 1 : keys([0, 0.92], [0.65, 0.28], [0.92, 0], [1, 0]),
    p: {
      half: ramp(pulseStartUv, pulseEndUv, ease.outCubic),
      corner: ramp(pulseCornerStart, pulseCornerEnd, ease.outCubic),
      width: flat ? keys([0, pulseW * 1.4], [0.68, 0], [1, 0]) : ramp(pulseW * 1.35, pulseW * 0.15, ease.out),
      bloom: 0.06 + 0.06 * glowStr,
    },
  });

  fx.sprites({
    name: 'sparks',
    when: 'stop',
    sprite: 'spark',
    count: fx.p.sparks > 0 ? Math.max(4, Math.round(fx.p.sparks * 0.45 * k)) : 0,
    emit: 0.08,
    life: [0.18, 0.28],
    from: { shape: 'ring', r: half * 1.1, at: [0, LIFT] },
    speed: [1.0, 1.85],
    gravity: -1.5,
    drag: 2.0,
    size: [0.055, 0.085],
    aspect: [1.8, 3.0],
    rot: 'velocity',
    sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: ['core', 'accent', 'secondary'],
    glow: 0.95,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.52,
  });

  // ---- Tactile UI feel and audio cues.
  fx.feel({ zoom: 0.035 });
  fx.sound('sparkle', { volume: 0.65 });
  fx.sound('charge', { loop: true, volume: 0.22 });
  fx.sound('pop', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'ui.ability-ready-pulse',
  title: 'Ability Ready Pulse',
  category: 'ui',
  kind: 'rim',
  objects: ['frame'],
  use: 'An ability slot is off cooldown and ready to activate: place it centred on the square ability icon and stop it when the ability is used.',
  find: {
    en: ['ability ready', 'cooldown ready', 'skill ready', 'icon glow', 'ui pulse', 'frame breath', 'hotbar ready', 'ultimate ready'],
    zh: ['技能就绪', '冷却完成', '图标呼吸光', '技能框脉冲', '界面提示'],
  },
  events: ['ui.ready'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  center: [0, LIFT],
  extent: 2.0,
  extentMax: 3.5,
  elemental: true,
  source: 'ability-ready-pulse/tinderbox-rim-breath',
  params: {
    frameSize: {
      default: 0.9,
      min: 0.45,
      max: 1.5,
      about: 'Half-size of the square ability frame in units; 0.9 frames a standard ability icon.',
    },
    rimWidth: {
      default: 1.0,
      min: 0.45,
      max: 2.2,
      about: 'Thickness of the glowing rim border as a share of the standard width; 0.45 is a fine line, 2.2 a bold frame.',
    },
    cornerRadius: {
      default: 0.16,
      min: 0,
      max: 0.45,
      about: 'Roundness of the frame corners as a share of the frame half-size; 0 gives crisp right-angle corners.',
    },
    breathCount: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of breathing swells and ready pulses per 2 s loop; rounded to a whole number so the loop never jumps.',
    },
    glowStrength: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'Strength and outer reach of the breathing frame glow, bevel emphasis and ready-pulse light.',
    },
    tracers: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Luminous trace arcs gliding along the outer edge of the frame; rounded to a whole number.',
    },
    glintSize: {
      default: 1.0,
      min: 0,
      max: 2.0,
      about: 'Size of the four-point corner star glints and corner brackets; 0 for none.',
    },
    pulseReach: {
      default: 0.45,
      min: 0.15,
      max: 0.9,
      about: 'How far outside the frame each expanding square ready-pulse wave travels, in units.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Ember sparks lifting off the frame perimeter per second; 0 for none.',
    },
  },
  variants: {
    ultimate: {
      about: 'A golden-amber ultimate-ready frame with rapid double breaths, four sweeping traces, bold corner glints and rising embers.',
      colors: ['#ffb830', '#ff5a1f', '#fff0a8'],
      params: { breathCount: 2, tracers: 4, rimWidth: 1.5, glintSize: 1.7, glowStrength: 1.6, pulseReach: 0.75, sparks: 28 },
    },
    minimal: {
      about: 'A crisp, understated cooldown frame for dense hotbars: thin border, tight square corners, short pulse and no sparks.',
      colors: ['#56d8ff', '#2b7de9', '#c8f4ff'],
      params: { rimWidth: 0.55, cornerRadius: 0.04, glowStrength: 0.55, pulseReach: 0.2, tracers: 1, glintSize: 0.65, sparks: 0 },
    },
    arcane: {
      about: 'A mystical violet-magenta ready frame with softly rounded corners, slow wide glow and bright corner stars.',
      colors: ['#c75bff', '#5b2dff', '#ff7ae5'],
      speed: 0.75,
      params: { cornerRadius: 0.36, glowStrength: 1.7, glintSize: 1.6, tracers: 2, rimWidth: 1.25 },
    },
    alert: {
      about: 'An urgent crimson-orange readiness border with rapid triple breaths, sharp square corners and bold wide pulses.',
      colors: ['#ff3b30', '#ff9500', '#ffe066'],
      params: { breathCount: 3, cornerRadius: 0, rimWidth: 1.65, pulseReach: 0.68, sparks: 20 },
    },
    rapid: {
      about: 'A quick electric-green ready frame whose border pulses at a fast, insistent rhythm, for a button that should feel faster.',
      colors: ['#5dffb0', '#00c896', '#eafff5'],
      speed: 1.7,
      params: { breathCount: 3, rimWidth: 1.2, pulseReach: 0.5, glowStrength: 1.2, sparks: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

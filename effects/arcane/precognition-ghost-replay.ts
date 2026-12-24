import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { precogCandleFlame, precogGhostDouble, precogSeerOutline } from '../../shapes/arcane-precognition-ghost-replay.ts';

type Params =
  | 'ghostOpacity'
  | 'leadSeconds'
  | 'shimmerRate'
  | 'figureScale'
  | 'gestureReach'
  | 'gutterDepth'
  | 'echoCount'
  | 'motes';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel),
// and evenly divisible by the particle maximum lives (1 s and 0.5 s).
const PERIOD = 2;
const RELEASE = 0.6;
const UP = Math.PI / 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Matches precogPhase in shapes/arcane-precognition-ghost-replay.ts. */
function precogPhase(u: number): number {
  return (u + 0.42) % 1;
}

/** Matches precogAdvance in shapes/arcane-precognition-ghost-replay.ts. */
function precogAdvance(u: number, calm: boolean): number {
  if (calm) return 0.82;
  const uc = precogPhase(u);
  return smoothstep(0.06, 0.28, uc) * (1 - smoothstep(0.66, 0.94, uc));
}

/** Matches precogGesture in shapes/arcane-precognition-ghost-replay.ts. */
function precogGesture(u: number, calm: boolean): number {
  if (calm) return 0.62;
  const uc = precogPhase(u);
  return smoothstep(0.18, 0.46, uc) * (1 - smoothstep(0.62, 0.88, uc));
}

/** Smooth close curve over release: vanishes cleanly before the end with no lingering speck on flat themes. */
function closeFigure(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.78));
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const opacity = fx.p.ghostOpacity;
  const lead = 1.32 * fx.p.leadSeconds;
  const shimmer = Math.round(fx.p.shimmerRate);
  const scale = fx.p.figureScale;
  const reach = fx.p.gestureReach;
  const gutter = fx.p.gutterDepth;
  const echoes = Math.round(fx.p.echoCount);
  const phase = fx.rand.next();
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const shut = closeFigure(flat);
  const ribbonClose = { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.24, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // Shared quad centred at [0, 0] across all three shapes so close(), scale and stretch stay 100% aligned,
  // with generous margin so halos never clip a quad border even at max parameters.
  const quadW = Math.max(0.52 * lead + 0.68 * scale, 0.48 * lead + (0.56 + 0.50 * reach) * scale) + 0.40;
  const quadH = 1.04 * scale + 0.36;
  const anchorX = -0.52 * lead;

  const stage = {
    hx: quadW,
    hy: quadH,
    scale,
    lead,
    reach,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
    phase,
  };

  // ---- 1. Seated seer outline and floor vigil ring at the anchor.
  fx.shape(precogSeerOutline, {
    name: 'seerOutline',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.32,
    p: { ...stage, rim: 0.046 * Math.sqrt(chunk) },
    close: { size: shut, p: { lead: ramp(1, 0, ease.out) } },
  });

  // ---- 2. Astral phase threads bridging the seer outline and her projected future copy.
  const threadWidth = 0.058 * scale * Math.sqrt(chunk);
  for (let i = 0; i < 2; i += 1) {
    const yOff = i === 0 ? 0.34 : -0.18;
    const arch = i === 0 ? 0.14 : -0.09;
    fx.ribbon({
      name: 'phaseThreads',
      path: (s, u): Vec2 => {
        const adv = precogAdvance(u, calm);
        const x = anchorX + lead * adv * s;
        const y = 0.04 + yOff * scale + arch * scale * Math.sin(s * Math.PI) * adv + 0.04 * scale * Math.sin(s * Math.PI * 2 + u * TAU * (calm ? 0 : 1));
        return [x, y];
      },
      width: (u) => {
        const adv = precogAdvance(u, calm);
        return threadWidth * (0.15 + 0.85 * adv) * (0.55 + 0.45 * opacity);
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? 1 : (u) => 0.2 + 0.65 * precogAdvance(u, calm) * opacity,
      glow: 0.85,
      segments: 16,
      close: ribbonClose,
    });
  }

  // ---- 3. Translucent future double stepping ahead, repeating the gesture, and melting back.
  fx.shape(precogGhostDouble, {
    name: 'futureDouble',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.9,
    p: {
      ...stage,
      opacity,
      shimmer,
      echoes,
      width: 0.046 * Math.sqrt(chunk),
    },
    close: { size: shut, p: { lead: ramp(1, 0, ease.out) } },
  });

  // ---- 4. Luminous predicted gesture arc swept boldly ahead of the future copy's outstretched hand.
  const arcWidth = (0.105 + 0.04 * opacity) * scale * Math.sqrt(chunk);
  fx.ribbon({
    name: 'gestureArc',
    path: (s, u): Vec2 => {
      const adv = precogAdvance(u, calm);
      const gest = precogGesture(u, calm);
      const gx = anchorX + lead * adv;
      const gy = 0.04 + 0.06 * adv;
      // Wide sweeping crescent ahead of the gesturing hand.
      const ang = -0.82 + s * 1.9;
      const rad = (0.42 + 0.26 * reach) * scale;
      const x = gx + (0.28 + 0.16 * gest) * scale + Math.cos(ang) * rad * 0.72;
      const y = gy + 0.16 * scale + Math.sin(ang) * rad * 0.86;
      return [x, y];
    },
    head: calm ? 0.94 : (u) => clamp01((precogPhase(u) - 0.14) / 0.34),
    tail: calm ? 0.06 : (u) => clamp01((precogPhase(u) - 0.56) / 0.34),
    width: (u) => arcWidth * (calm ? 0.85 : 0.25 + 0.75 * precogGesture(u, calm)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : (u) => (calm ? 0.85 : 0.95 * smoothstep(0.14, 0.3, precogPhase(u)) * (1 - smoothstep(0.68, 0.9, precogPhase(u)))),
    glow: 0.95,
    segments: 20,
    close: ribbonClose,
  });

  // ---- 5. Dim-chapel tallow candle whose flame gutters each cycle to trigger the vision.
  fx.shape(precogCandleFlame, {
    name: 'candleFlame',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.92,
    p: {
      ...stage,
      gutter,
      width: 0.135 * Math.sqrt(Math.min(chunk, 1.6)),
    },
    close: { size: shut, p: { lead: ramp(1, 0, ease.out) } },
  });

  // ---- 6. Buoyant tallow smoke & astral motes drifting upward from the guttering candle and future copy.
  const moteRate = fx.p.motes * 0.6 * fx.intensity;
  const moteSize = pix ? keys([0, 0.35], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.78, 0.85], [1, 0.15]);
  const moteAlpha = pix ? undefined : fade(0.14, 0.32);
  fx.sprites({
    name: 'tallowMotes',
    sprite: 'mote',
    rate: moteRate,
    life: [0.55, 1],
    from: { shape: 'line', from: [0.02 * lead, -0.42 * scale], to: [0.52 * lead, 0.26 * scale] },
    dir: UP,
    spread: 0.38,
    speed: calm ? [0.06, 0.14] : [0.18, 0.42],
    gravity: calm ? -0.45 : -1.5,
    drag: 1.5,
    wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
    size: [0.055 * scale, 0.105 * scale],
    sizeOver: moteSize,
    alphaOver: moteAlpha,
    color: ['core', 'accent', 'primary'],
    glow: 0.88,
    close: shrinkOut,
  });

  // ---- 7. Fine precognitive dust peeling off the future double and settling gently downward.
  const dustRate = fx.p.motes * 0.4 * fx.intensity;
  fx.sprites({
    name: 'timeDust',
    sprite: 'shard',
    rate: dustRate,
    life: [0.3, 0.5],
    from: { shape: 'box', w: 0.9 * lead, h: 0.65 * scale, at: [0.18 * lead, 0.16 * scale] },
    dir: UP,
    spread: 1.2,
    speed: calm ? [0.1, 0.24] : [0.25, 0.62],
    gravity: calm ? 0.9 : 2.3,
    drag: 1.2,
    size: [0.048 * scale, 0.085 * scale],
    aspect: [1.1, 1.7],
    sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.15, 1], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.1, 0.32),
    color: ['accent', 'secondary', 'primary'],
    glow: 0.65,
    close: shrinkOut,
  });

  // ---- 8. Guttering chapel candle & astral foresight light.
  fx.light({
    name: 'chapelLight',
    pos: [0.05 * lead, -0.15 * scale],
    color: 'accent',
    intensity: (u) => {
      if (calm) return 0.75;
      const uc = precogPhase(u);
      const dip = Math.exp(-(((uc - 0.08) / 0.06) ** 2));
      const flare = Math.exp(-(((uc - 0.34) / 0.18) ** 2));
      return Math.max(0.25, 0.75 - 0.45 * gutter * dip + 0.4 * gutter * flare);
    },
    radius: (lead + 1.8 * scale) * 1.8,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- Stop settle: brief rising wisp from the candle wick that ends well before RELEASE.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'tallowMotes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(2, Math.round(fx.p.motes * 0.3 * k)),
      emit: 0.1,
      life: [0.16, 0.24],
      from: { shape: 'point', at: [0.02 * lead, -0.42 * scale] },
      dir: UP,
      spread: 0.45,
      speed: [0.25, 0.55],
      gravity: -1.2,
      drag: 1.5,
      size: [0.05 * scale, 0.085 * scale],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent'],
      glow: 0.85,
    });
  }

  // ---- Subtle psychic pulse feel & chapel soundscape.
  fx.feel({ at: 0.16, shake: 0.035, zoom: 0.015 });
  fx.sound('portal', { loop: true, volume: 0.22, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.22, volume: 0.34, pitch: 1.05 });
  fx.sound('whoosh', { when: 'stop', volume: 0.3, pitch: 0.85 });
}

export default defineEffect({
  id: 'arcane.precognition-ghost-replay',
  title: 'Precognition Ghost Replay',
  category: 'arcane',
  kind: 'echo',
  objects: ['seerOutline', 'futureDouble'],
  source: 'precognition-ghost-replay/vesper-tallow-double',
  use: 'A translucent precognitive double steps ahead of a seated seer whenever the chapel candle gutters, repeats her coming gesture, and melts back into her outline. Place it on a seer or telegraphing boss and stop it when foresight ends.',
  find: {
    en: [
      'precognition',
      'ghost replay',
      'future copy',
      'afterimage',
      'seer double',
      'foresight',
      'time echo',
      'tallow candle',
      'clairvoyance',
    ],
    zh: ['预知', '幽灵重放', '未来虚影', '先知残影', '预言', '烛火重影'],
  },
  events: ['buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.3,
  // At leadSeconds 1.8 (lead 2.38), figureScale 1.45, gestureReach 1.6: quadW reaches ~3.52 units, quadH ~1.87 units.
  extentMax: 3.7,
  elemental: true,
  params: {
    ghostOpacity: {
      default: 0.72,
      min: 0.3,
      max: 1,
      about: 'Opacity and spectral presence of the translucent future copy standing ahead of the seer.',
    },
    leadSeconds: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'How far ahead in time and distance the future double projects from the seer outline.',
    },
    shimmerRate: {
      default: 3,
      min: 1,
      max: 6,
      about: 'Spectral shimmer waves rippling through the future double per 2 s cycle; rounded to a whole number.',
    },
    figureScale: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Overall height and scale of the seer silhouette, her future double, and the chapel candle.',
    },
    gestureReach: {
      default: 1,
      min: 0.45,
      max: 1.6,
      about: 'Reach and sweep width of the precognitive hand gesture and foresight arc traced by the double.',
    },
    gutterDepth: {
      default: 0.75,
      min: 0.2,
      max: 1,
      about: 'How deeply the tallow candle flame gutters and flares each cycle to trigger the ghost replay.',
    },
    echoCount: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of trailing afterimage silhouettes bridging the seer and her future copy; rounded to a whole number.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 40,
      about: 'Rising tallow smoke motes and settling precognitive dust specks per second; 0 for none.',
    },
  },
  variants: {
    vesperTallow: {
      about: 'Warm chapel candlelight with a pale silver-blue future copy projecting far ahead of the seer.',
      colors: ['#8fd8ff', '#2c4678', '#ffbd55'],
      params: { ghostOpacity: 0.65, leadSeconds: 1.35, gutterDepth: 0.9 },
    },
    astralOmen: {
      about: 'Vivid violet-cyan psychic foresight with rapid shimmer waves, a wide gesture arc, and three trailing echoes.',
      colors: ['#c46bff', '#3b1c7a', '#52f7ff'],
      glow: 1.3,
      params: { ghostOpacity: 0.95, shimmerRate: 5, gestureReach: 1.45, echoCount: 3, motes: 32 },
    },
    bloodProphecy: {
      about: 'An urgent crimson combat telegraph: brisk replay pace, bold future copy, and a sharp short-lead gesture.',
      colors: ['#ff3d5a', '#6b1128', '#ffcf6e'],
      speed: 1.35,
      params: { ghostOpacity: 0.95, leadSeconds: 0.7, gestureReach: 1.35, gutterDepth: 1 },
    },
    silentVigil: {
      about: 'A slow, hushed chapel meditation: soft low-opacity double, slow shimmer, steady candle, and no floating motes.',
      colors: ['#9cd6d0', '#2b4d52', '#e8f5d8'],
      speed: 0.65,
      params: { ghostOpacity: 0.4, shimmerRate: 1, gutterDepth: 0.3, motes: 0 },
    },
    compact: {
      about: 'A small sprite-scale precognition echo for tight rooms: compact silhouette, short lead, and one echo.',
      params: { figureScale: 0.65, leadSeconds: 0.55, gestureReach: 0.65, echoCount: 1, motes: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

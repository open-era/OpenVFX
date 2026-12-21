// Overhead cabin seatbelt sign chime: left and right halves of the amber backlit bezel snap on in turn,
// locking the buckle glyph shut as a warm ceiling-panel light stripe settles and two cabin chime rings radiate.
import { defineEffect, ease, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { seatbeltGlyph, seatbeltPanel } from '../../shapes/ui-seatbelt-sign-chime.ts';

type Params =
  | 'signSize'
  | 'flickSpeed'
  | 'amberWarmth'
  | 'chimeSpread'
  | 'stripeWidth'
  | 'buckleScale'
  | 'motes'
  | 'glints';

const DURATION = 1.15;
const EXIT_U = 0.89;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = !flat && fx.look.backdrop === 'light' ? 1 : 0;

  const { signSize, flickSpeed, amberWarmth, chimeSpread, stripeWidth, buckleScale } = fx.p as Record<Params, number>;
  const mount = 1.45;
  const gap = signSize * fx.rand.range(0.12, 0.16);
  const moteCount = Math.round(fx.p.motes * fx.intensity * (calm ? 0.5 : 1));
  const glintCount = Math.round(fx.p.glints * fx.intensity * (calm ? 0.45 : 1));

  // Normalized timestamps for the two sequential half-sign ignitions.
  const leftU = 0.08;
  const rightU = clamp(leftU + 0.16 / flickSpeed, 0.16, 0.35);
  const leftT = leftU * DURATION;
  const rightT = rightU * DURATION;

  // Illumination curve for one half: snaps briskly on with brief incandescent settle (no strobe dip), holds steady.
  const halfIgnition = (u: number, startU: number): number => {
    if (u < startU) return 0;
    const dt = u - startU;
    if (calm) return ease.outCubic(clamp(dt / 0.10, 0, 1));
    if (dt < 0.04) return lerp(0, 1.18, ease.out(dt / 0.04));
    if (dt < 0.12) return lerp(1.18, 1.0, ease.outCubic((dt - 0.04) / 0.08));
    return 1.0;
  };

  // Overall bezel entry pop (0..0.06), steady hold (0.06..0.74), and clean shrink-out (0.74..EXIT_U).
  const bodyScale = (u: number): number => {
    if (u < 0.06) return calm ? ease.out(u / 0.06) : ease.outBack(u / 0.06) * 0.96;
    if (u < 0.74) return 1.0;
    if (u < EXIT_U) return 1 - ease.in((u - 0.74) / (EXIT_U - 0.74));
    return 0;
  };

  // 1. Two staggered cabin-chime acoustic rings drawn behind the overhead sign housing.
  const ringShape = flat ? solidRing : ring;
  const chimeTimes = [
    { at: leftT, dur: clamp(0.42 / Math.sqrt(flickSpeed), 0.28, 0.52), scale: 0.92, col: 'accent' as const },
    { at: rightT, dur: 0.48, scale: 1.14, col: 'accent' as const },
  ];
  for (const c of chimeTimes) {
    const ringEnd = Math.min(c.dur, DURATION * EXIT_U - c.at);
    if (ringEnd > 0.08) {
      fx.shape(ringShape, {
        name: 'chimeRings', facing: 'upright', pos: u => [0, mount, -gap - u * signSize * 0.35],
        at: c.at,
        dur: ringEnd,
        size: (u) => {
          if (u >= 0.96) return 0;
          const baseR = signSize * 0.60;
          const reachR = signSize * (0.68 + 0.52 * chimeSpread) * c.scale;
          return lerp(baseR, reachR, ease.outCubic(u));
        },
        color: c.col,
        color2: 'core',
        color3: 'secondary',
        alpha: (u) => {
          if (u >= 0.95) return 0;
          if (flat) return 1;
          return (1 - ease.in(u)) * (0.78 + 0.14 * Math.min(amberWarmth, 1.5));
        },
        glow: flat ? 0 : 0.75 * clamp(amberWarmth, 0.5, 1.5),
        p: flat
          ? {
              width: (u) => (u >= 0.94 ? 0 : lerp(0.18, 0.03, ease.out(u))),
              inner: 0.0,
            }
          : {
              width: (u) => (u >= 0.94 ? 0 : lerp(0.15, 0.03, ease.out(u))),
              soft: 0.45,
            },
      });
    }
  }

  // 2. Ceiling light stripe: hero wide warm light bar cast across the overhead ceiling panel above the sign,
  // brightest above the centre and tapering symmetrically to both ends, plus a slim under-lip bounce stripe below.
  const ceilingHalfLen = signSize * (0.78 + 0.36 * stripeWidth);
  const ceilingW = signSize * (0.14 + 0.08 * stripeWidth) * clamp(0.75 + 0.25 * amberWarmth, 0.72, 1.38);
  const stripeBands = [
    {
      y: signSize * 0.50,
      halfLen: ceilingHalfLen,
      w: ceilingW,
      arch: signSize * 0.055,
      alphaMax: 0.90,
      colors: ['secondary', 'primary', 'core', 'primary', 'secondary'] as const,
    },
    {
      y: -signSize * 0.44,
      halfLen: ceilingHalfLen * 0.72,
      w: ceilingW * 0.46,
      arch: -signSize * 0.024,
      alphaMax: 0.62,
      colors: ['secondary', 'primary', 'secondary'] as const,
    },
  ];

  for (const band of stripeBands) {
    fx.ribbon({
      name: 'ceilingStripe',
      at: leftT,
      dur: DURATION * EXIT_U - leftT,
      segments: 22,
      path: (s, u) => {
        const x = lerp(-band.halfLen, band.halfLen, s);
        const curveY = Math.sin(s * Math.PI) * band.arch;
        const breathe = (1 - Math.abs(s - 0.5) * 2) * 0.015 * Math.sin(u * Math.PI);
        return [x, mount + band.y + curveY + breathe, gap - signSize * 0.24 * (2 * s - 1) ** 2];
      },
      tail: 0,
      head: (u) => {
        // Left half illuminates first, then right half sweeps across to form the full steady ceiling stripe.
        const globalU = lerp(leftU, EXIT_U, u);
        const lOn = clamp(halfIgnition(globalU, leftU), 0, 1);
        const rOn = clamp(halfIgnition(globalU, rightU), 0, 1);
        return clamp(0.06 + 0.48 * lOn + 0.46 * rOn, 0.06, 1.0);
      },
      width: (u) => {
        if (u >= 0.95) return 0;
        const envIn = ease.outCubic(clamp(u / 0.16, 0, 1));
        const envOut = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.17) : 1;
        return band.w * envIn * envOut;
      },
      taper: (s) => Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.52),
      color: [...band.colors],
      alpha: (u) => {
        if (u >= 0.95) return 0;
        if (flat) return 1;
        const envOut = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.17) : 1;
        return clamp((band.alphaMax * (0.76 + 0.18 * amberWarmth)) * envOut, 0, 0.96);
      },
      glow: flat ? 0 : 0.95 * clamp(amberWarmth, 0.45, 1.7),
    });
  }

  // 3. Overhead cabin sign panel bezel + two-half backlit bar + warm cabin wash light.
  const outline = Array.from({ length: 20 }, (_, i): [number, number] => {
    const corner = Math.floor(i / 5), a = (corner + i % 5 / 4) * Math.PI / 2;
    return [(corner === 0 || corner === 3 ? 0.69 : -0.69) + 0.11 * Math.cos(a),
      (corner < 2 ? 0.26 : -0.26) + 0.11 * Math.sin(a)];
  });
  fx.mesh({ name: 'panel', dur: DURATION * EXIT_U, pos: [0, 0, mount],
    geometry: { kind: 'extrude', outline, depth: 2 * gap / (1.12 * signSize), bevel: 0.035 },
    size: u => signSize * 1.12 * bodyScale(u * EXIT_U), color: 'secondary', color2: 'primary',
    color3: 'core', emissive: 0.04, rim: 0.18, fallback: 'none' });
  fx.shape(seatbeltPanel, {
    name: 'panel', facing: 'upright', pos: u => [0, mount, gap * bodyScale(u * EXIT_U)],
    at: 0,
    dur: DURATION * EXIT_U,
    size: signSize * 1.12,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => (u >= 0.97 ? 0 : 1),
    glow: flat ? 0 : 0.85 * clamp(amberWarmth, 0.4, 1.65),
    p: {
      leftLit: (u) => halfIgnition(u * EXIT_U, leftU),
      rightLit: (u) => halfIgnition(u * EXIT_U, rightU),
      warmth: amberWarmth,
      scale: (u) => bodyScale(u * EXIT_U),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  if (!flat) {
    fx.light({
      name: 'panel', pos: [0, mount],
      at: leftT,
      dur: DURATION * EXIT_U - leftT,
      color: 'primary',
      radius: signSize * (1.15 + 0.35 * amberWarmth),
      intensity: (u) => {
        if (u >= 0.95) return 0;
        const globalU = lerp(leftU, EXIT_U, u);
        const lit = 0.45 * halfIgnition(globalU, leftU) + 0.55 * halfIgnition(globalU, rightU);
        const envOut = u > 0.76 ? 1 - ease.in((u - 0.76) / 0.19) : 1;
        return lit * envOut * (0.85 + 0.55 * amberWarmth);
      },
    });
  }

  // 4. Illuminated two-piece seatbelt buckle glyph clicking shut in exact lockstep with the bezel.
  fx.shape(seatbeltGlyph, {
    name: 'buckle', facing: 'upright',
    pos: u => [0, mount, gap * 1.08 * bodyScale(lerp(leftU * 0.9, EXIT_U, u))],
    at: leftT * 0.9,
    dur: DURATION * EXIT_U - leftT * 0.9,
    size: signSize * 1.07 * buckleScale,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => (u >= 0.97 ? 0 : 1),
    glow: flat ? 0 : 0.88 * clamp(amberWarmth, 0.5, 1.5),
    p: {
      leftLit: (u) => {
        const globalU = lerp(leftU * 0.9, EXIT_U, u);
        return halfIgnition(globalU, leftU);
      },
      rightLit: (u) => {
        const globalU = lerp(leftU * 0.9, EXIT_U, u);
        return halfIgnition(globalU, rightU);
      },
      latch: (u) => {
        const globalU = lerp(leftU * 0.9, EXIT_U, u);
        if (globalU < rightU) return 0;
        return ease.outBack(clamp((globalU - rightU) / 0.10, 0, 1));
      },
      scale: (u) => {
        const globalU = lerp(leftU * 0.9, EXIT_U, u);
        return bodyScale(globalU);
      },
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  // 5. Warm backlit cabin dust motes rising gently upward toward the ceiling panel (0 for none).
  if (moteCount > 0) {
    const mSize = signSize * 0.08 * clamp(0.75 + 0.2 * amberWarmth, 0.7, 1.25);
    fx.sprites({
      name: 'motes',
      at: leftT,
      emit: DURATION * 0.36,
      count: moteCount,
      from: { shape: 'box', w: signSize * 1.55, h: signSize * 0.35, at: [0, mount + signSize * 0.36] },
      depthOffset: p => gap + signSize * (p.r[3] - 0.5) * (0.2 + p.u * 0.55),
      life: [0.28, 0.44],
      speed: [0.18, 0.48],
      dir: Math.PI * 0.5,
      spread: Math.PI * 0.55,
      gravity: -0.85,
      drag: 1.9,
      size: [mSize * 0.7, mSize * 1.15],
      sizeOver: (u) => (u < 0.2 ? ease.out(u / 0.2) : 1 - ease.in((u - 0.2) / 0.8)),
      sprite: 'mote',
      color: ['primary', 'core'],
      alpha: flat ? 1 : 0.85,
      alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
      glow: flat ? 0 : 0.75,
    });
  }

  // 6. Crisp latch-click sparks & star glints popping outward from the bezel perimeter so the buckle stays clear (0 for none).
  if (glintCount > 0) {
    const gSize = signSize * 0.105 * buckleScale;
    const flares = Math.max(1, Math.round(glintCount * 0.45));
    const sparks = Math.max(0, glintCount - flares);
    fx.sprites({
      name: 'glints',
      at: rightT,
      emit: 0.02,
      count: flares,
      from: { shape: 'ring', r: signSize * 0.58, at: [0, mount] },
      depthOffset: p => gap * (1 + p.r[3] * p.u),
      life: [0.22, 0.38],
      speed: [0.65 * signSize, 1.35 * signSize],
      gravity: 2.0,
      drag: 3.4,
      size: [gSize * 0.7, gSize * 1.1],
      sizeOver: (u) => 1 - ease.in(u),
      sprite: 'flare',
      color: ['accent', 'core'],
      alpha: flat ? 1 : 0.92,
      alphaOver: flat || pix ? 1 : (u) => 1 - ease.in(u),
      glow: flat ? 0 : 0.88,
    });
    if (sparks > 0) {
      fx.sprites({
        name: 'glints',
        at: rightT,
        emit: 0.02,
        count: sparks,
        from: { shape: 'ring', r: signSize * 0.55, at: [0, mount] },
        depthOffset: p => gap + signSize * (p.r[3] - 0.5) * p.u,
        life: [0.20, 0.35],
        speed: [0.8 * signSize, 1.55 * signSize],
        gravity: 2.3,
        drag: 3.0,
        size: [gSize * 0.5, gSize * 0.9],
        sizeOver: (u) => 1 - ease.in(u),
        aspect: [1.6, 2.5],
        rot: 'velocity',
        sprite: 'spark',
        color: ['accent', 'core'],
        alpha: flat ? 1 : 0.9,
        alphaOver: flat || pix ? 1 : (u) => 1 - ease.in(u),
        glow: flat ? 0 : 0.85,
      });
    }
  }

  // Two-tone cabin chime (high ping on left half, warm fifth below on right half) + subtle latch click.
  fx.sound('sparkle', { at: leftT, pitch: 1.28, volume: 0.65 });
  fx.sound('sparkle', { at: rightT, pitch: 0.96, volume: 0.8 });
  fx.sound('pop', { at: rightT + 0.015, pitch: 1.4, volume: 0.35 });

  if (!calm) {
    fx.feel({ at: rightT, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'ui.seatbelt-sign-chime',
  title: 'Seatbelt Sign Chime',
  category: 'ui', kind: 'lamprow', center: [0, 1.45],
  use: 'An overhead cabin seatbelt sign snaps on left half then right, clicking the buckle shut and casting a warm stripe across the ceiling panel.',
  find: {
    en: ['seatbelt sign', 'cabin chime', 'fasten seatbelt', 'aircraft indicator', 'amber sign', 'overhead sign', 'buckle alert'],
    zh: ['安全带提示灯', '客舱提示音', '系好安全带', '机舱指示灯', '琥珀色提示'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 3.1,
  elemental: true,
  source: 'seatbelt-sign-chime/seatbelt-sign-amber-flick',
  params: {
    signSize: {
      default: 1.35,
      min: 0.8,
      max: 1.75,
      about: 'Overall size of the overhead seatbelt sign housing and its warm ceiling glow.',
    },
    flickSpeed: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'How quickly the left and right halves snap on in turn before settling steady.',
    },
    amberWarmth: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Brightness and warm spill of the backlit sign bar and ceiling light stripes.',
    },
    chimeSpread: {
      default: 1,
      min: 0.5,
      max: 1.55,
      about: 'How wide the two staggered cabin chime rings expand around the sign.',
    },
    stripeWidth: {
      default: 1,
      min: 0.4,
      max: 1.65,
      about: 'Reach and thickness of the warm light stripes thrown across the ceiling panel.',
    },
    buckleScale: {
      default: 1,
      min: 0.65,
      max: 1.35,
      about: 'Size of the illuminated two-piece seatbelt buckle icon inside the bezel.',
    },
    motes: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm cabin dust motes drifting upward through the ceiling glow (0 for none).',
    },
    glints: {
      default: 12,
      min: 0,
      max: 24,
      about: 'Crisp sparks and star glints bursting when the buckle clicks shut (0 for none).',
    },
  },
  variants: {
    nightCabin: {
      about: 'Dim red-eye cabin glow with deep amber warmth, wider ceiling wash, and softer chime rings.',
      colors: ['#ff8a1e', '#592308', '#ffd25a', '#fff4cc'],
      params: { flickSpeed: 0.72, amberWarmth: 1.55, stripeWidth: 1.38, chimeSpread: 0.72, glints: 6 },
    },
    turbulenceAlert: {
      about: 'Urgent fast-snapping cabin alert in bold crimson-amber with wide ringing chime waves and dense glints.',
      colors: ['#ff4a1c', '#7a1208', '#ffcf33', '#ffffff'],
      params: { signSize: 1.52, flickSpeed: 1.72, amberWarmth: 1.65, chimeSpread: 1.42, glints: 22, motes: 16 },
    },
    crewCall: {
      about: 'Cool cabin-blue attendant call indicator with compact housing and a larger crisp buckle icon.',
      colors: ['#24b8ff', '#0b3668', '#7cf5ff', '#eefaff'],
      params: { signSize: 1.05, flickSpeed: 1.35, stripeWidth: 0.75, buckleScale: 1.22, amberWarmth: 0.9, motes: 6 },
    },
    silentSign: {
      about: 'Visual-only overhead indicator with a steady ceiling stripe, muted chimes, and no floating motes.',
      params: { signSize: 1.2, amberWarmth: 1.2, stripeWidth: 1.25, motes: 0, glints: 0 },
      parts: { chimeRings: { off: true } },
      volume: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

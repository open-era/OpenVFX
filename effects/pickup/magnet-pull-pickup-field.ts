import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bobbinHoop, magnetCore } from '../../shapes/pickup-magnet-pull-pickup-field.ts';

type Param =
  | 'ringCount'
  | 'ringWidth'
  | 'reach'
  | 'poles'
  | 'pullArcs'
  | 'arcCurl'
  | 'filings'
  | 'snapSparks';

/** Total effect duration in seconds. */
const DURATION = 0.78;
/** Moment in seconds when the curving attraction streams snap home into the centre. */
const SNAP_AT = 0.34;
/** Quad margin so expanding hoops + soft halos never clip the quad edge. */
const QUAD_MARGIN = 1.24;

/** Build the expanding magnetic bobbin hoops, inward pull arcs and ferrous filings. `calm` is reduced motion. */
function buildMagnetField(fx: Fx<Param>, calm: boolean): void {
  const ringCount = Math.round(fx.p.ringCount);
  const ringW = fx.p.ringWidth;
  const reach = fx.p.reach;
  const poles = Math.round(fx.p.poles);
  const arcCount = Math.round(fx.p.pullArcs);
  const curl = fx.p.arcCurl;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-part recolour helper: when a game recolours a single part, paint its bright core in `primary`
  // so that part clearly takes the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const baseAngle = fx.rand.angle();
  const hoopQuad = reach * k * QUAD_MARGIN;
  // Target outer radius inside the quad (~0.75 keeps halo completely off the quad border).
  const maxUvR = 0.74;

  // ---- 1. Concentric magnetic bobbin hoops blooming outward around the player's feet (space: 'ground').
  const hoopDur = 0.46;
  const hoopStagger = ringCount > 1 ? 0.085 : 0;
  for (let i = 0; i < ringCount; i += 1) {
    const at = i * hoopStagger;
    const isEven = i % 2 === 0;
    const widthScale = (1 - 0.1 * i) * (flat ? Math.max(1, chunk * 0.75) : 1);
    const startW = Math.min(0.19, ringW * widthScale);
    const rotDir = i % 2 === 0 ? 1 : -1;
    fx.shape(bobbinHoop, {
      name: 'hoopRings',
      space: 'ground',
      at,
      dur: hoopDur,
      size: hoopQuad,
      color: isEven ? 'primary' : 'secondary',
      color2: hot('hoopRings'),
      color3: own('hoopRings') ? 'secondary' : 'accent',
      alpha: flat ? 1 : fall(0.25, ease.out),
      glow: 0.85,
      p: {
        radius: ramp(0.14, maxUvR, ease.outCubic),
        width: flat ? ramp(startW, 0, ease.out) : ramp(startW, startW * 0.14, ease.out),
        poles,
        spin: calm ? baseAngle : ramp(baseAngle, baseAngle + rotDir * 0.9, ease.out),
        bloom: soft ? 0.85 : 0,
      },
    });
  }

  // Soft floor field bloom beneath the player as the first hoop wakes.
  if (soft) {
    fx.shape(glow, {
      name: 'hoopRings',
      space: 'ground',
      at: 0,
      dur: 0.44,
      size: reach * 0.76 * k,
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0.25], [0.22, 0.6], [1, 0]),
      glow: 0.9,
      p: { power: 1.75 },
    });
  }

  // ---- 2. Bipolar magnetic core emblem snapping open at the player's feet and pulsing on snap-in.
  const coreDur = 0.48;
  const coreSize = (u: number): number => {
    const env = keys([0, 0.25], [0.16, 1.0], [0.65, 0.95], [0.78, 1.12], [1, 0])(u);
    return (0.48 + 0.16 * reach) * k * env;
  };
  fx.shape(magnetCore, {
    name: 'magnetCore',
    space: 'ground',
    at: 0,
    dur: coreDur,
    size: coreSize,
    rot: calm ? baseAngle : ramp(baseAngle, baseAngle + 1.1, ease.outCubic),
    color: 'primary',
    color2: hot('magnetCore'),
    color3: own('magnetCore') ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.9], [0.78, 1], [1, 0]),
    glow: 0.88,
    p: {
      open: keys([0, 0.22], [0.25, 0.5], [0.72, 0.42], [1, 0.16]),
      thick: flat ? 0.15 : 0.13,
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 3. Curving magnetic attraction ribbons drawing inward from the reach border to the centre.
  const arcDur = 0.38;
  const arcWidth = Math.max(0.072, ringW * 1.38) * k;
  const arcWCurve = keys([0, arcWidth * 0.85], [0.35, arcWidth], [0.74, arcWidth * 0.45], [0.94, 0]);
  const arcHead = calm ? ramp(0.1, 1, ease.outCubic) : ramp(0, 1, ease.outCubic);
  const arcTail = keys([0, 0], [0.26, 0], [1, 1]);
  const arcTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.5;
  for (let i = 0; i < arcCount; i += 1) {
    const startAng = baseAngle + (i / arcCount) * TAU;
    const arcAt = 0.06 + (i % 2) * 0.04;
    const ribbonPaint: readonly Role[] = own('pullArcs')
      ? ['secondary', 'primary', 'primary']
      : i % 2 === 0
        ? ['secondary', 'secondary', hot('pullArcs')]
        : ['accent', 'accent', hot('pullArcs')];
    const arcPath = (s: number, u: number): Vec2 => {
      // s = 0 starts at outer reach border, s = 1 snaps straight into the player centre (0, 0).
      const r = reach * k * 0.9 * (1 - ease.in(s)) * (1 - 0.06 * u);
      const twist = calm ? 0.25 * curl : curl;
      const a = startAng + twist * s * (1 + 0.18 * u);
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    fx.ribbon({
      name: 'pullArcs',
      at: arcAt,
      dur: arcDur,
      path: arcPath,
      head: arcHead,
      tail: arcTail,
      width: arcWCurve,
      taper: arcTaper,
      color: ribbonPaint,
      alpha: flat ? 1 : fall(0.5, ease.out),
      glow: 0.88,
      segments: 22,
    });
  }

  // ---- 4. Ferrous filings & attracted pickup glints pulled smoothly inward from the reach perimeter.
  const filingCount = Math.round(fx.p.filings * n);
  const filingPaint: readonly Role[] = own('filings')
    ? ['primary', 'secondary']
    : [hot('filings'), 'accent', 'primary'];
  const filingSize: readonly [number, number] = [0.065 * Math.sqrt(k), 0.115 * Math.sqrt(k)];
  const filingSizeOver = pix
    ? keys([0, 0.45], [0.16, 1], [0.76, 0.85], [1, 0])
    : keys([0, 0.3], [0.18, 1], [0.78, 0.8], [1, 0]);
  const filingAlpha = pix ? undefined : fade(0.1, 0.22);

  fx.sprites({
    name: 'filings',
    sprite: 'mote',
    at: 0.04,
    emit: 0.14,
    count: filingCount,
    life: [0.36, 0.56],
    from: { shape: 'ring', r: reach * 0.88 * k },
    speed: 0,
    orbit: calm ? 0 : [1.4 * curl, 2.8 * curl],
    pull: { to: [0, 0], over: (u) => u ** 1.55 },
    gravity: -0.65,
    size: filingSize,
    sizeOver: filingSizeOver,
    alphaOver: filingAlpha,
    color: filingPaint,
    glow: 0.9,
  });

  // ---- 5. Clasp sparks popping from the centre when the inward magnetic pull snaps home (real positive gravity).
  if (fx.p.snapSparks >= 1) {
    const sparkCount = Math.round(fx.p.snapSparks * n);
    const sparkPaint: readonly Role[] = own('snapSparks')
      ? ['primary', 'secondary']
      : flat
        ? ['primary', 'secondary', 'secondary']
        : [hot('snapSparks'), 'primary', 'secondary'];
    fx.sprites({
      name: 'snapSparks',
      sprite: 'spark',
      at: SNAP_AT,
      emit: 0.035,
      count: sparkCount,
      life: [0.18, 0.35],
      from: { shape: 'disc', r: 0.16 * k },
      spread: TAU,
      speed: calm ? [1.2 * k, 2.6 * k] : [2.2 * k, 5.0 * k],
      gravity: 5.2,
      drag: 3.4,
      size: [0.055, 0.095],
      aspect: pix ? [1, 1.2] : [2.2, 4.0],
      sizeOver: keys([0, 0.5], [0.15, 1], [0.72, 0.65], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: sparkPaint,
      glow: 0.92,
    });
  }

  // ---- 6. Dynamic light, feel and sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.55,
    color: 'primary',
    intensity: keys([0, 0.9], [0.18, 1.35], [0.64, 1.45], [1, 0]),
    radius: reach * 2.2 + 1.0,
  });

  fx.feel({ at: 0.02, shake: 0.14, zoom: 0.025 });
  fx.feel({ at: SNAP_AT, shake: 0.12, hitstop: 24 });
  fx.sound('coin', { at: 0, pitch: 1.04, volume: 0.82 });
  fx.sound('charge', { at: 0.05, pitch: 1.15, volume: 0.65 });
  fx.sound('sparkle', { at: SNAP_AT, pitch: 1.24, volume: 0.55 });
}

export default defineEffect({
  id: 'pickup.magnet-pull-pickup-field',
  title: 'Magnet Pull Pickup Field',
  category: 'pickup',
  kind: 'rings',
  objects: [],
  source: 'magnet-pull-pickup-field/bobbin-hoop-first-ring',
  use: 'A magnetic pickup field blooms outward from the player as a magnet power-up is collected, drawing ferrous glints and attraction arcs inward to snap home. Place at the player.',
  find: {
    en: ['magnet pickup', 'magnet pull', 'pickup field', 'coin magnet', 'bobbin hoop', 'magnetic ring', 'attraction field', 'powerup magnet'],
    zh: ['磁铁拾取', '磁力吸附', '拾取力场', '吸金光环', '磁力光圈', '磁吸范围'],
  },
  events: ['pickup.powerup', 'pickup.item', 'pickup.coin'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  // At max reach (3.0) the outer bobbin hoop quad (3.0 x 1.24 = 3.72) stays inside 3.8 units.
  extentMax: 3.8,
  elemental: true,
  params: {
    ringCount: { default: 3, min: 1, max: 5, about: 'Number of concentric magnetic bobbin hoops blooming outward; rounded to a whole number.' },
    ringWidth: { default: 0.09, min: 0.04, max: 0.18, about: 'Thickness of each magnetic hoop: 0.04 a fine copper wire, 0.18 a bold field band.' },
    reach: { default: 1.85, min: 1.0, max: 3.0, about: 'Outer pickup field radius in units where the hoops dissolve.' },
    poles: { default: 4, min: 2, max: 8, about: 'Bright magnetic pole nodes spaced around each hoop rim; rounded to a whole number.' },
    pullArcs: { default: 4, min: 2, max: 8, about: 'Curving magnetic attraction ribbons drawing inward from the field edge; rounded to a whole number.' },
    arcCurl: { default: 0.65, min: 0.15, max: 1.4, about: 'How strongly the inward attraction ribbons spiral as they pull toward the centre.' },
    filings: { default: 18, min: 4, max: 38, about: 'Ferrous filings and attracted pickup glints pulled inward from the reach perimeter.' },
    snapSparks: { default: 14, min: 0, max: 32, about: 'Clasp sparks popping from the centre when the pull arcs snap home; 0 for none.' },
  },
  variants: {
    copperCoil: {
      about: 'A classic warm copper-and-brass bobbin field with four bold hoops, golden filings and crisp clasp sparks.',
      colors: ['#eb8238', '#7d2f14', '#ffd166', '#fff7df'],
      params: { ringCount: 4, ringWidth: 0.12, filings: 26, snapSparks: 20 },
    },
    polarSurge: {
      about: 'A high-voltage cyan-and-magenta electromagnet surge: fast wide reach, six spiralling attraction arcs and six pole nodes.',
      colors: ['#38d9ff', '#2a38a8', '#ff6be6', '#ffffff'],
      speed: 1.3,
      params: { reach: 2.55, pullArcs: 6, arcCurl: 1.15, poles: 6 },
    },
    emeraldDraw: {
      about: 'A serene jade treasure draw: slow wide reach with tightly curled arcs, dense filings and no central core emblem.',
      colors: ['#2ee89a', '#146b4c', '#b6ff5e', '#f2ffdc'],
      speed: 0.78,
      params: { ringCount: 2, arcCurl: 1.3, filings: 34, reach: 2.25 },
      parts: { magnetCore: { off: true } },
    },
    overdrivePulse: {
      about: 'A heavy crimson-gold vacuum pulse: five thick hoops, eight rapid attraction streams, strong shake and no snap sparks.',
      colors: ['#ff4757', '#7a1228', '#ffbe3b', '#fff5d6'],
      shake: 1.8,
      params: { ringCount: 5, ringWidth: 0.16, pullArcs: 8, poles: 8, snapSparks: 0 },
    },
  },
  build(fx) {
    buildMagnetField(fx, false);
  },
  reduced(fx) {
    buildMagnetField(fx, true);
  },
});

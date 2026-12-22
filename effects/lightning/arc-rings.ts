import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Param = 'ringCount' | 'ringRadius' | 'ringWidth' | 'arcs' | 'arcReach' | 'jag' | 'sparks' | 'sparkSpeed';

/** Total play length in seconds. */
const DURATION = 0.68;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;
  const glowAmt = flat ? 0 : lightBg ? 0.52 : 1;

  // ---- 1. Origin ignition core: crisp electric starburst, soft glow in glowing themes, and point light.
  const coreR = (0.48 + 0.16 * R) * k;
  const coreRot = fx.rand.angle();
  if (soft) {
    fx.shape(glow, {
      name: 'core',
      dur: 0.26,
      size: ramp(coreR * 0.85, coreR * 1.55, ease.outCubic),
      color: 'primary',
      color2: 'core',
      alpha: calm
        ? keys([0, 0.35], [0.2, 0.6], [0.65, 0.28], [1, 0])
        : keys([0, 0.82], [0.15, 0.88], [0.55, 0.34], [1, 0]),
      glow: glowAmt * 0.88,
      p: { radius: 0.92, power: 1.85 },
    });
    fx.shape(burst, {
      name: 'core',
      dur: 0.18,
      size: ramp(coreR * 0.62, coreR * 1.15, ease.outExpo),
      rot: coreRot,
      color: 'primary',
      color2: 'core',
      alpha: calm ? keys([0, 0.45], [0.2, 0.82], [1, 0]) : fall(0.36),
      glow: glowAmt * 0.92,
      p: { spikes: 9, sharp: 2.3, inner: ramp(0.32, 0.12), jitter: calm ? 0.2 : 0.52 },
    });
  } else {
    fx.shape(burst, {
      name: 'core',
      dur: 0.19,
      size: keys([0, coreR * 0.68], [0.24, coreR * 1.12], [0.68, coreR * 0.55], [1, 0]),
      rot: coreRot,
      color: 'primary',
      color2: 'core',
      alpha: 1,
      glow: 0,
      p: { spikes: 8, sharp: 2.1, inner: 0.26, jitter: calm ? 0.2 : 0.45 },
    });
  }
  fx.light({
    name: 'core',
    dur: 0.28,
    color: 'primary',
    intensity: calm ? keys([0, 0], [0.16, 1.3], [1, 0]) : keys([0, 2.3], [0.2, 1.5], [1, 0]),
    radius: R * 2.2,
  });

  // ---- 2. Staggered expanding fading rings rippling outward from the discharge point.
  const ringCount = Math.max(2, Math.min(5, Math.round(fx.p.ringCount)));
  const staggerSpan = ringCount > 1 ? 0.2 : 0;
  const ringRoles: readonly [Role, Role][] = [
    ['primary', 'core'],
    ['secondary', 'primary'],
    ['accent', 'secondary'],
    ['primary', 'accent'],
    ['secondary', 'accent'],
  ];

  for (let i = 0; i < ringCount; i += 1) {
    const frac = ringCount > 1 ? i / (ringCount - 1) : 0;
    const at = 0.01 + frac * staggerSpan;
    const dur = Math.min(DURATION - 0.05 - at, 0.42 - i * 0.016);
    const ringScale = 1 - i * 0.055;
    const quadSize = (R * ringScale * k) / 0.88;
    const startW = Math.min(0.22, fx.p.ringWidth * (1 - i * 0.06) * (flat ? Math.min(1.16, chunk * 0.78) : 1));
    const roles = ringRoles[i % ringRoles.length]!;
    const peakAlpha = (calm ? 0.8 : lightBg ? 0.96 : 0.94) * (1 - i * 0.07);

    fx.shape(ring, {
      name: 'rings',
      at,
      dur,
      size: quadSize,
      color: roles[0],
      color2: roles[1],
      alpha: flat
        ? (u) => (u >= 0.84 ? 0 : 1)
        : keys([0, 0.28], [0.12, peakAlpha], [0.55, peakAlpha * 0.56], [0.85, peakAlpha * 0.14], [1, 0]),
      glow: glowAmt * 0.84,
      p: {
        radius: ramp(0.12, 0.88, ease.outCubic),
        width: flat
          ? keys([0, startW * 0.88], [0.16, startW], [0.58, startW * 0.56], [0.82, Math.max(0.036, startW * 0.34)], [0.85, 0], [1, 0])
          : keys([0, startW * 0.88], [0.14, startW], [0.64, startW * 0.42], [1, startW * 0.14]),
        bloom: flat ? 0 : lightBg ? 0.5 : 0.9,
      },
    });
  }

  // ---- 3. Jagged electric arcs snapping outward and curving across the expanding rings.
  const arcCount = Math.max(2, Math.min(9, Math.round(fx.p.arcs)));
  const reach = fx.p.arcReach * k;
  const jag = fx.p.jag * (calm ? 0.5 : 1);
  const baseArcW = (0.09 + 0.024 * k) * (soft ? 1.15 : pixel ? 1.28 : chunk * 0.94);
  const baseAngle = fx.rand.angle();

  for (let i = 0; i < arcCount; i += 1) {
    const slot = (i + 0.5) / arcCount;
    const angle = baseAngle + slot * TAU + fx.rand.range(-0.22, 0.22);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const tx = -sa;
    const ty = ca;
    const isBridge = i % 2 === 1;
    const wave = i % 3;
    const at = 0.01 + wave * 0.08 + fx.rand.range(0, 0.025);
    const dur = Math.min(DURATION - 0.1 - at, calm ? 0.28 : fx.rand.range(0.22, 0.3));
    const rScale = fx.rand.range(0.82, 1.02);
    const bowSign = fx.rand.sign();
    const bowAmt = (isBridge ? fx.rand.range(0.3, 0.5) : fx.rand.range(0.14, 0.28)) * bowSign;
    const k1 = fx.rand.range(-1, 1);
    const k2 = fx.rand.range(-1, 1);
    const k3 = fx.rand.range(-1, 1);
    const k4 = fx.rand.range(-1, 1);
    const widthCurve = keys([0, 0.32], [0.14, 1], [0.7, 0.78], [0.95, 0], [1, 0]);
    const headCurve = ramp(0.16, 1, ease.outExpo);
    const tailCurve = keys([0, 0], [0.48, 0.1], [0.92, 0.92], [1, 1]);
    const bw = baseArcW * (isBridge ? 0.94 : 1.08);

    const path = (s: number, u: number): Vec2 => {
      const grow = 0.4 + 0.6 * ease.outCubic(clamp01(u * 1.45));
      const len = reach * rScale * grow;
      const flip = !calm && u > 0.48 ? -1 : 1;

      let jagOff = 0;
      if (s > 0.04 && s < 0.98) {
        const seg = s * 4;
        if (seg < 1) jagOff = k1 * seg;
        else if (seg < 2) jagOff = k1 + (k2 - k1) * (seg - 1);
        else if (seg < 3) jagOff = k2 + (k3 - k2) * (seg - 2);
        else jagOff = k3 + (k4 * 0.45 - k3) * (seg - 3);
      }

      const bow = Math.sin(s * Math.PI) * len * bowAmt;
      const side = bow + jagOff * jag * flip * (0.4 + 0.6 * Math.sin(s * Math.PI));
      const dist = (0.1 + 0.9 * s) * len;
      return [ca * dist + tx * side, sa * dist + ty * side];
    };

    const colors: Role[] = i % 2 === 0 ? ['core', 'accent', 'primary'] : ['accent', 'core', 'secondary'];
    fx.ribbon({
      name: 'arcs',
      at,
      dur,
      path,
      segments: 8,
      head: headCurve,
      tail: tailCurve,
      width: (u) => bw * widthCurve(u),
      taper: (s) => 0.38 + 0.74 * Math.sin(s * Math.PI),
      color: colors,
      alpha: 1,
      glow: glowAmt * 0.95,
    });
  }

  // ---- 4. Ballistic arcing sparks shooting outward through and beyond the rings under real gravity.
  const topSpeed = fx.p.sparkSpeed;
  const sparkCount = Math.max(4, Math.round(fx.p.sparks * n));
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: 0.01,
    count: Math.round(sparkCount * 0.65),
    emit: 0.1,
    life: [0.28, 0.46],
    from: { shape: 'disc', r: 0.14 },
    dir: Math.PI * 0.5,
    spread: 4.5,
    speed: [topSpeed * 0.56, topSpeed],
    drag: 2.05,
    gravity: calm ? 7.5 : 13.5,
    size: soft ? [0.078, 0.132] : pixel ? [0.068, 0.106] : [0.078, 0.122],
    aspect: soft ? [3.0, 5.2] : pixel ? [1.45, 2.1] : [2.1, 3.5],
    rot: 'velocity',
    sizeOver: flat
      ? keys([0, 0.8], [0.14, 1.12], [0.7, 0.78], [1, 0])
      : keys([0, 0.72], [0.12, 1.15], [0.64, 0.8], [1, 0.12]),
    alphaOver: flat ? undefined : fade(0.04, 0.32),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: glowAmt,
  });
  // Secondary follow-up spark volley bursting off the expanding ring front.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: 0.09,
    count: Math.max(2, Math.round(sparkCount * 0.35)),
    emit: 0.1,
    life: [0.22, 0.4],
    from: { shape: 'ring', r: R * 0.45 },
    dir: Math.PI * 0.5,
    spread: 5.0,
    speed: [topSpeed * 0.38, topSpeed * 0.68],
    drag: 2.05,
    gravity: calm ? 7.0 : 12.5,
    size: soft ? [0.068, 0.114] : pixel ? [0.062, 0.096] : [0.07, 0.108],
    aspect: soft ? [2.6, 4.5] : pixel ? [1.4, 1.95] : [1.9, 3.1],
    rot: 'velocity',
    sizeOver: flat
      ? keys([0, 0.8], [0.16, 1.08], [0.7, 0.72], [1, 0])
      : keys([0, 0.7], [0.14, 1.1], [0.64, 0.76], [1, 0.12]),
    alphaOver: flat ? undefined : fade(0.04, 0.34),
    color: ['accent', 'primary', 'secondary'],
    glow: glowAmt,
  });

  // ---- 5. Lingering crackle motes drifting around the fading ring perimeter.
  const moteCount = Math.max(5, Math.round(fx.p.sparks * 0.36 * n));
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.06,
    count: moteCount,
    emit: 0.12,
    life: [0.24, 0.42],
    from: { shape: 'ring', r: R * 0.62 },
    speed: [0.7, 1.9],
    drag: 2.5,
    gravity: -1.8,
    size: soft ? [0.074, 0.12] : pixel ? [0.064, 0.1] : [0.076, 0.118],
    sizeOver: flat
      ? keys([0, 0.64], [0.22, 1], [0.72, 0.66], [1, 0])
      : keys([0, 0.38], [0.2, 1], [0.7, 0.76], [1, 0.1]),
    alphaOver: flat ? undefined : fade(0.1, 0.38),
    color: ['accent', 'secondary', 'primary'],
    glow: glowAmt * 0.88,
  });

  // ---- 6. Audio and tactile feedback.
  fx.sound('zap', { volume: 0.75, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.06, volume: 0.48, pitch: 1.25 });
  if (!calm) {
    fx.feel({ shake: 0.14, hitstop: 30 });
  }
}

export default defineEffect({
  id: 'lightning.arc-rings',
  title: 'Arcing spark rings',
  category: 'lightning',
  use: 'An electrical discharge where jagged sparks arc outward through a cascade of expanding, fading concentric rings: place it at the point of impact, overload or spell burst.',
  find: {
    en: [
      'arcing sparks with fading rings',
      'arcing sparks',
      'fading rings',
      'spark rings',
      'electric rings',
      'arc discharge',
      'lightning pulse',
      'shockwave sparks',
      'spark coil burst',
    ],
    zh: ['电弧火花与消散光环', '电弧光环', '火花波纹', '放电环', '雷电脉冲', '电火花扩散环'],
  },
  events: ['spell.lightning', 'strike.lightning', 'hit.heavy', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  // Covers ringRadius 2.55, ringWidth 0.18, arcReach 2.45 with jag 0.45, and sparkSpeed 10.8.
  extentMax: 3.65,
  elemental: true,
  kind: 'rings',
  objects: [],
  params: {
    ringCount: { default: 3, min: 2, max: 5, about: 'Number of concentric fading rings that ripple outward; rounded to a whole number.' },
    ringRadius: { default: 1.72, min: 0.85, max: 2.55, about: 'Maximum outer radius reached by the expanding fading rings, in units.' },
    ringWidth: { default: 0.095, min: 0.045, max: 0.18, about: 'Starting band thickness of each ring relative to its radius.' },
    arcs: { default: 5, min: 2, max: 9, about: 'Number of jagged electric arcs snapping outward across the rings; rounded to a whole number.' },
    arcReach: { default: 1.75, min: 0.85, max: 2.45, about: 'How far the arcing electric filaments reach from the centre, in units.' },
    jag: { default: 0.24, min: 0.06, max: 0.45, about: 'Jagged kink offset of the electric arcs: 0.06 smooth curves, 0.45 wild zigzags.' },
    sparks: { default: 26, min: 8, max: 46, about: 'Number of ballistic sparks launched to arc outward under gravity.' },
    sparkSpeed: { default: 7.8, min: 3.8, max: 10.8, about: 'Launch speed of the arcing sparks in units per second; faster sparks fly higher and wider.' },
  },
  variants: {
    tesla: {
      about: 'High-voltage cyan-violet coil discharge: five rapid rings, eight jagged long-reach arcs and dense crackling sparks.',
      colors: ['#63e6ff', '#5b4bff', '#f5ff8a', '#ffffff'],
      params: { ringCount: 5, ringRadius: 2.15, arcs: 8, arcReach: 2.1, jag: 0.38, sparks: 38 },
    },
    emberPulse: {
      about: 'Warm golden-amber forge pulse: two wide, thick slow-fading rings with gentle arcs and a heavy shower of sparks.',
      colors: ['#ffbe3b', '#ff5412', '#fff0a6'],
      speed: 0.85,
      params: { ringCount: 2, ringRadius: 2.0, ringWidth: 0.16, arcs: 3, jag: 0.1, sparks: 42, sparkSpeed: 8.6 },
    },
    microZap: {
      about: 'Tight close-range short circuit in electric lime: compact fast-fading rings, stubby arcs and snappy sparks with no lingering motes.',
      colors: ['#9eff5e', '#1fa65a', '#e8ff9e'],
      scale: 0.72,
      speed: 1.25,
      params: { ringCount: 3, ringRadius: 1.15, ringWidth: 0.13, arcs: 4, arcReach: 1.05, sparks: 14, sparkSpeed: 4.8 },
      parts: { motes: { off: true } },
    },
    palePunch: {
      about: 'A tight ring of pale ivory sparks snaps outward on impact and fades into silver flecks.',
      colors: ['#fff1cd', '#c3d6ef', '#fffbe8', '#ffffff'],
      speed: 1.4,
      gravity: 0.18,
      density: 2.4,
      glow: 0.65,
      params: { ringRadius: 1.85, sparks: 46, sparkSpeed: 9.4 },
      parts: {
        arcs: { off: true }, core: { off: true }, rings: { off: true },
        sparks: { size: 0.62 }, motes: { size: 1.55 },
      },
    },
    arcaneRipple: {
      about: 'Mystical magenta-violet ripple with no central flash: four delicate wide rings, sweeping arcs and buoyant low-gravity sparks.',
      colors: ['#f05cff', '#6e2bff', '#80f5ff'],
      gravity: 0.25,
      params: { ringCount: 4, ringRadius: 2.25, ringWidth: 0.065, arcs: 6, arcReach: 2.1, jag: 0.14, sparks: 28, sparkSpeed: 5.8 },
      parts: { core: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

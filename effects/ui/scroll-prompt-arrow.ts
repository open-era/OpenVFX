import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { scrollChevron, scrollHalo, scrollLanding, scrollRail } from '../../shapes/scroll-prompt-arrow.ts';

type Params =
  | 'arrowSize'
  | 'hopHeight'
  | 'bounces'
  | 'squash'
  | 'tilt'
  | 'echoCount'
  | 'echoSpread'
  | 'railReach'
  | 'railWidth'
  | 'haloSize'
  | 'pulseReach'
  | 'sparkCount';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel),
// and one, two or three bounce cycles fit it cleanly.
const PERIOD = 2;
const RELEASE = 0.5;
// Chevron extents in its own uv box: lowest tip, highest cap.
const TIP = 0.63;
const TOP = 0.61;

/** Shared builder for the full bounce and the calm reduced-motion hover (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(p.bounces));
  const cycle = PERIOD / count;
  const s = p.arrowSize * k * fx.rand.range(0.95, 1.05);
  const hop = p.hopHeight * k;
  const sq = p.squash * fx.rand.range(0.85, 1.15);
  const tilt = p.tilt;
  const lean = fx.rand.sign();
  const leanAmp = fx.rand.range(0.65, 1.0);
  const echoN = Math.max(1, Math.min(3, Math.round(p.echoCount)));
  const spread = p.echoSpread * k;
  const railTop = p.railReach * k;
  const railHalfW = p.railWidth * 0.5 * k;
  const haloR = p.haloSize * k;
  const pulseR = p.pulseReach * k;
  const wavePhase = fx.rand.range(0, 1);
  const haloPhase = fx.rand.range(-0.06, 0.06);
  const soft = fx.look.edge > 0.2;
  const glow = soft ? 1 : 0.15;

  // One bounce cycle: u = 0 and 1 at touchdown, 0.5 at the apex.
  const hopFrac = (u: number): number => (calm ? 0.3 + 0.06 * Math.sin(TAU * (u + wavePhase)) : 4 * u * (1 - u));
  const touch = (u: number): number => (calm ? 0 : Math.exp(-((Math.min(u, 1 - u) / 0.14) ** 2)));
  const apex = (u: number): number =>
    calm ? 0.35 + 0.2 * Math.sin(TAU * (u + wavePhase)) : Math.exp(-(((u - 0.5) / 0.14) ** 2));
  const sy = (u: number): number => 1 + sq * (0.24 * apex(u) - 0.34 * touch(u));
  const sx = (u: number): number => 1 + sq * (0.4 * touch(u) - 0.16 * apex(u));
  const arrowY = (u: number): number => TIP * s * sy(u) + hop * hopFrac(u);
  const sway = (u: number): number => (calm ? 0.02 * k * lean * Math.sin(TAU * (u + wavePhase)) : 0.05 * k * lean * Math.sin(TAU * u));
  const rotAt = (u: number): number =>
    calm ? tilt * 0.18 * lean * leanAmp * Math.sin(TAU * (u + wavePhase)) : tilt * lean * leanAmp * Math.sin(TAU * u);

  // Every standing part collapses inside its own box and shrinks shut over the release, so flat themes leave
  // no ghost or checker and nothing is clipped by a quad edge.
  const close = {
    size: keys([0, 1], [0.3, 1], [0.62, 0]),
    p: { fit: keys([0, 1], [0.35, 1], [0.62, 0.02]) },
  };

  // ---- 1. Soft glow pool behind the arrow, pulsing brighter as it touches down.
  const haloPulse = (u: number): number =>
    calm ? 0.45 + 0.12 * Math.sin(TAU * (u + wavePhase)) : 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(TAU * (u + haloPhase)));
  fx.shape(scrollHalo, {
    name: 'halo',
    dur: cycle,
    pos: (u) => [0, arrowY(u)],
    size: haloR,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: soft ? 0.55 : 0.12,
    close,
    p: { fit: 1, pulse: haloPulse },
  });

  // ---- 2. Glowing scroll rail behind the arrow: a slim vertical track with a hot centre line and ticks.
  const railGlow = railHalfW * 1.6;
  const railHalfH = railTop / 2 + railGlow + 0.03 * k;
  const railQuadW = Math.max(railHalfW * 1.55 + 0.02 * k, railHalfW + railGlow + 0.03 * k);
  fx.shape(scrollRail, {
    name: 'scrollRail',
    pos: [0, railTop / 2],
    size: [railQuadW, railHalfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.5 : 0.12,
    close,
    p: {
      top: railTop,
      w: railHalfW,
      ticks: 3,
      pulse: (u) => (calm ? 0.45 + 0.12 * Math.sin(TAU * (u + wavePhase)) : 0.3 + 0.7 * apex(u)),
      fit: 1,
      glow: 0.65,
    },
  });

  // ---- 3. Ghost chevrons above the arrow, lit by a pulse that runs down from the top one to the arrow.
  const topApex = TIP * s * (1 - 0.34 * sq) + hop + TOP * s * (1 + 0.24 * sq);
  const e0 = s * 0.44;
  const echoBase = topApex + 0.1 * k + TIP * e0;
  const waveEcho = (u: number, i: number): number => {
    if (calm) return 0.5 + 0.2 * Math.sin(TAU * (u + wavePhase + 0.1 * i));
    const phase = 0.3 + 0.18 * (echoN - 1 - i);
    const c = 0.5 + 0.5 * Math.cos(TAU * (u - phase));
    return c * c;
  };
  for (let i = 0; i < echoN; i += 1) {
    const e = s * (0.44 - 0.085 * i);
    const cy = echoBase + i * spread;
    fx.shape(scrollChevron, {
      name: 'echoes',
      dur: cycle,
      pos: [0, cy],
      size: [e, e],
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: soft ? 0.55 : 0.15,
      close,
      p: {
        fit: 1,
        band: 0.78 - 0.06 * i,
        heat: (u) => 0.16 + 0.55 * waveEcho(u, i),
        glow: 0.75,
      },
    });
  }

  // ---- 4. The bouncing chevron arrow itself: squashes at touchdown, stretches at the apex, leans slightly.
  fx.shape(scrollChevron, {
    name: 'arrow',
    dur: cycle,
    pos: (u) => [sway(u), arrowY(u)],
    size: [(u) => s * sx(u), (u) => s * sy(u)],
    rot: rotAt,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: glow * 0.8,
    close,
    p: {
      fit: 1,
      band: 1,
      heat: (u) => 0.35 + 0.65 * (calm ? 0.5 + 0.3 * Math.sin(TAU * (u + wavePhase)) : apex(u)),
      glow: 0.9,
    },
  });

  // ---- 5. Elliptical landing pulse at the touchdown point, spreading and thinning every bounce.
  const pulseProgress = (u: number): number => (calm ? 1 : Math.min(1, u / 0.7));
  const pulseRad = (u: number): number =>
    calm ? 0.54 + 0.04 * Math.sin(TAU * (u + wavePhase)) : 0.18 + 0.7 * ease.outCubic(pulseProgress(u));
  const pulseThick = (u: number): number => {
    if (calm) return 0.12;
    const x = 1 - pulseProgress(u);
    return 0.34 * x ** 1.1;
  };
  const pulseFlash = (u: number): number => {
    if (calm) return 0.35;
    const x = Math.max(0, 1 - u / 0.42);
    return x ** 1.6;
  };
  fx.shape(scrollLanding, {
    name: 'landing',
    dur: cycle,
    pos: [0, 0],
    size: [pulseR, pulseR * 0.45],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.65 : 0.15,
    close,
    p: { rad: pulseRad, thick: pulseThick, flash: pulseFlash, bloom: 1, fit: 1 },
  });

  // ---- 6. Glowing motes lifting off the landing line, a steady stream stirred up by the bounce.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: p.sparkCount * 1.4 * fx.intensity,
    life: [0.3, 0.5],
    from: { shape: 'line', from: [-0.34 * s, 0.05 * k], to: [0.34 * s, 0.05 * k] },
    dir: Math.PI / 2,
    spread: calm ? 0.7 : 1.05,
    speed: calm ? [0.28 * k, 0.6 * k] : [1.0 * k, 2.3 * k],
    gravity: calm ? 0.25 : 1.9,
    drag: calm ? 2.2 : 1.3,
    size: [0.055 * k, 0.115 * k],
    sizeOver: (t) => 1 - 0.55 * t * t,
    alphaOver: (t) => (1 - t) ** 1.4,
    rot: [0, TAU],
    spin: [-2.5, 2.5],
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.3, 1], [0.62, 0]) },
  });

  // One soft UI tick per touchdown; the reduced version keeps the same sounds, just quieter.
  for (let i = 0; i < count; i += 1) {
    fx.sound('tick', { at: i * cycle, pitch: 1.2 + 0.12 * i, volume: calm ? 0.1 : 0.16 });
  }
}

export default defineEffect({
  id: 'ui.scroll-prompt-arrow',
  title: 'Scroll prompt arrow',
  category: 'ui',
  use: 'Place at the bottom edge of a scrollable list, shop, inventory or dialogue panel to prompt the player to scroll down with a glowing bouncing chevron arrow.',
  find: {
    en: ['glowing scroll arrow bouncing', 'scroll prompt arrow', 'scroll down indicator', 'bouncing scroll chevron', 'scroll hint arrow'],
    zh: ['发光滚动提示箭头', '向下滚动箭头', '滚动提示箭头弹跳', '滚动指示箭头', '弹跳滚动箭头'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.9],
  extent: 1.5,
  // At every parameter's top: three echoes stack well above a tall arrow and its halo reaches down past touchdown.
  extentMax: 2.78,
  kind: 'hud',
  objects: [],
  params: {
    arrowSize: { default: 0.6, min: 0.42, max: 0.78, about: 'Half-size of the glowing chevron arrow in units.' },
    hopHeight: { default: 0.62, min: 0.25, max: 0.95, about: 'How high the arrow rises off its landing point on each bounce.' },
    bounces: { default: 2, min: 1, max: 3, about: 'Bounces the arrow makes in one two-second loop.' },
    squash: { default: 0.2, min: 0, max: 0.36, about: 'Squash at touchdown and stretch at the apex; 0 keeps the arrow rigid.' },
    tilt: { default: 0.09, min: 0, max: 0.22, about: 'Sideways lean in radians as the arrow rises and falls; 0 stays upright.' },
    echoCount: { default: 2, min: 1, max: 3, about: 'Number of ghost chevrons stacked above the arrow.' },
    echoSpread: { default: 0.46, min: 0.34, max: 0.64, about: 'Vertical spacing between the ghost chevrons above the arrow.' },
    railReach: { default: 1.6, min: 1.0, max: 2.2, about: 'Height the glowing scroll rail rises behind the arrow.' },
    railWidth: { default: 0.12, min: 0.07, max: 0.2, about: 'Full width of the scroll rail in units.' },
    haloSize: { default: 0.9, min: 0.62, max: 1.4, about: 'Reach of the glow halo behind the arrow in units.' },
    pulseReach: { default: 0.92, min: 0.55, max: 1.35, about: 'Half-width the landing pulse spreads across the ground.' },
    sparkCount: { default: 9, min: 3, max: 18, about: 'Glowing motes rising off the landing line per second.' },
  },
  variants: {
    mini: {
      about: 'A compact single-bounce prompt with a small arrow, one echo and a short rail for tight panels.',
      params: { arrowSize: 0.44, hopHeight: 0.34, bounces: 1, squash: 0.14, tilt: 0.05, echoCount: 1, echoSpread: 0.36, railReach: 1.05, railWidth: 0.08, haloSize: 0.68, pulseReach: 0.6, sparkCount: 4 },
    },
    urgent: {
      about: 'A hot amber triple bounce with a tall arrow, wide halo and big landing pulses for an urgent prompt.',
      colors: ['#ff6a1a', '#c22a12', '#ffd84a'],
      params: { arrowSize: 0.7, hopHeight: 0.86, bounces: 3, squash: 0.3, tilt: 0.16, echoCount: 3, echoSpread: 0.52, railReach: 1.9, railWidth: 0.16, haloSize: 1.1, pulseReach: 1.15, sparkCount: 16 },
    },
    gentle: {
      about: 'A slow cyan single bounce with no ghost chevrons and a broad calm halo for a quiet interface.',
      colors: ['#38e6ff', '#1b57ff', '#b8fbff'],
      parts: { echoes: { off: true } },
      params: { arrowSize: 0.64, hopHeight: 0.38, bounces: 1, squash: 0.08, tilt: 0, echoCount: 1, echoSpread: 0.34, railReach: 1.4, railWidth: 0.1, haloSize: 1.2, pulseReach: 0.8, sparkCount: 5 },
    },
    ghost: {
      about: 'A pale violet arrow with three wide ghost chevrons and a small halo, with no motes, for a spectral hint.',
      colors: ['#b98cff', '#5b2ea8', '#ffe8ff'],
      parts: { motes: { off: true } },
      params: { arrowSize: 0.55, hopHeight: 0.72, bounces: 2, squash: 0.24, tilt: 0.12, echoCount: 3, echoSpread: 0.58, railReach: 2.0, railWidth: 0.14, haloSize: 0.72, pulseReach: 0.68, sparkCount: 3 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});

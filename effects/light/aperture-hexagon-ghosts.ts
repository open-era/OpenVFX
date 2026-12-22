import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { apertureLamp, hexGhost } from '../../shapes/light-aperture-hexagon-ghosts.ts';

type Params =
  | 'stepGap'
  | 'ghostFade'
  | 'sourceBrightness'
  | 'blades'
  | 'ghostSize'
  | 'axisAngle'
  | 'ringHollow'
  | 'dustRate';

/** Two seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel) for seamless stepping. */
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Shrink curve over the release (0 at stop, 1 at end), cascading cleanly by stair index so stairs vanish one by one. */
function closeStair(delay: number, span: number, flat: boolean): (e: number) => number {
  return (e) => {
    const x = clamp01((e - delay) / Math.max(0.08, span));
    if (x <= 0) return 1;
    if (x >= 1) return 0;
    const s = 1 - ease.in(x);
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const gap = fx.p.stepGap;
  const fadeSlope = fx.p.ghostFade;
  const brightParam = fx.p.sourceBrightness;
  const blades = Math.round(fx.p.blades);
  const gSize = fx.p.ghostSize * k;
  const angle = fx.p.axisAngle + (fx.rand.next() - 0.5) * 0.14;
  const hollow = fx.p.ringHollow;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const along = (dist: number): Vec2 => [cosA * dist, sinA * dist];

  // Centre the 5-step reflection staircase cleanly across the origin from upper corner to far corner.
  const lampDist = -2.25 * gap;
  const endDist = 2.45 * gap;
  // Distribute the optical axis from behind the source lamp forward toward the viewer so the flare steps through 3D space.
  const zAt = (dist: number): number =>
    lerp(-0.85, 0.95, clamp01((dist - lampDist) / Math.max(0.1, endDist - lampDist))) * k;
  const along3 = (dist: number): [number, number, number] => [cosA * dist, sinA * dist, zAt(dist)];

  /** Effective lamp brightness combining parameter, live reactive input, and a seamless passing-car dim wave. */
  const levelAt = (u: number): number => {
    const live = clamp01(fx.input('brightness', 1));
    const passingDim = calm ? 0 : 0.52 * pulse(1)(u);
    return clamp01((brightParam * live * (1 - passingDim)) / 1.6) * 1.6;
  };

  /** Extra downward sink along the optical axis when the lamp dims (stairs sink one by one toward the far corner). */
  const sinkAt = (u: number, idx: number): number => {
    const live = clamp01(fx.input('brightness', 1));
    const passingDim = calm ? 0 : 0.52 * pulse(1)(u);
    const dim = clamp01(1 - live * (1 - passingDim));
    return dim * (0.12 + 0.1 * idx) * gap;
  };

  // ---- 1. Optical glass diagonal reflection streak connecting the lamp through the ghost staircase.
  const streakWidth = (0.095 + 0.025 * fx.look.chunk) * (0.65 + 0.35 * brightParam) * k;
  const streakAlpha = flat ? 0.9 : 0.52;
  fx.ribbon({
    name: 'axisStreak',
    loop: false,
    dur: OPEN,
    segments: 14,
    path: (s) => along3(lerp(lampDist, endDist, s)),
    tail: 0,
    head: (u) => ease.outCubic(u),
    width: streakWidth,
    taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['core', 'primary', 'secondary'],
    alpha: (u) => (u < 1 ? streakAlpha : 0),
    glow: 0.7,
  });
  fx.ribbon({
    name: 'axisStreak',
    at: OPEN,
    segments: 14,
    path: (s, u) => along3(lerp(lampDist, endDist + sinkAt(u, 4), s)),
    tail: 0,
    head: 1,
    width: (u) => streakWidth * (0.55 + 0.45 * clamp01(levelAt(u) / 1.2)),
    taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['core', 'primary', 'secondary'],
    alpha: streakAlpha,
    glow: 0.7,
    close: { size: closeStair(0.0, 0.5, flat), alpha: keys([0, 1], [0.46, 1], [0.52, 0]) },
  });

  // ---- 2. Stepped staircase of 5 polygonal aperture diaphragm ghosts (smaller & paler toward the far corner).
  const stairSpec: readonly {
    part: 'nearGhosts' | 'midGhost' | 'farGhosts';
    sizeMul: number;
    c0: Role;
    c1: Role;
    c2: Role;
    spinOff: number;
  }[] = [
    { part: 'nearGhosts', sizeMul: 0.98, c0: 'primary', c1: 'core', c2: 'accent', spinOff: 0.0 },
    { part: 'nearGhosts', sizeMul: 0.84, c0: 'secondary', c1: 'primary', c2: 'core', spinOff: 0.14 },
    { part: 'midGhost', sizeMul: 0.69, c0: 'accent', c1: 'core', c2: 'primary', spinOff: 0.28 },
    { part: 'farGhosts', sizeMul: 0.56, c0: 'secondary', c1: 'accent', c2: 'core', spinOff: 0.42 },
    { part: 'farGhosts', sizeMul: 0.44, c0: 'secondary', c1: 'primary', c2: 'core', spinOff: 0.56 },
  ];

  for (let idx = 0; idx < stairSpec.length; idx += 1) {
    const st = stairSpec[idx]!;
    const frac = idx / (stairSpec.length - 1);
    const baseDist = lampDist + (idx + 0.92) * gap;
    // ghostFade makes successive stairs progressively smaller, thinner and paler toward the far corner.
    const fadeFactor = Math.max(0.24, 1 - frac * fadeSlope * 0.76);
    const standQuad = st.sizeMul * gSize * (0.7 + 0.3 * fadeFactor) * (0.78 + 0.22 * clamp01(brightParam / 1.3));
    const standAlpha = flat ? 1 : clamp01((0.92 - frac * fadeSlope * 0.56) * (0.68 + 0.32 * clamp01(brightParam / 1.2)));
    const rimW = (0.11 + 0.03 * fx.look.chunk) * (0.68 + 0.32 * fadeFactor);
    const introDelay = idx * 0.03;
    const introDur = Math.max(0.12, OPEN - introDelay);

    // Opening copy: steps open in sequence along the staircase, landing exactly at the standing state at OPEN.
    fx.shape(hexGhost, {
      name: st.part,
      loop: false,
      at: introDelay,
      dur: introDur,
      pos: along3(baseDist),
      size: (u) => standQuad * (0.24 + 0.76 * ease.outBack(u)),
      color: st.c0,
      color2: st.c1,
      color3: st.c2,
      alpha: (u) => (u < 1 ? standAlpha : 0),
      glow: 0.72 - frac * 0.14,
      p: {
        blades,
        radius: 0.74,
        width: rimW,
        hollow,
        spin: angle + st.spinOff,
      },
    });

    // Standing reactive staircase ghost: dims, shifts toward the far corner on lamp dip, and cascades shut on stop().
    fx.shape(hexGhost, {
      name: st.part,
      at: OPEN,
      pos: (u) => along3(baseDist + sinkAt(u, idx)),
      size: (u) => {
        const lvl = clamp01(levelAt(u) / 1.15);
        // Far stairs react more strongly to lamp dimming so they sink and narrow in cascade order.
        const dimShrink = 1 - (1 - lvl) * (0.18 + 0.28 * frac);
        return standQuad * dimShrink;
      },
      color: st.c0,
      color2: st.c1,
      color3: st.c2,
      alpha: flat
        ? 1
        : (u) => {
            const lvl = clamp01(levelAt(u) / 1.15);
            return standAlpha * (0.45 + 0.55 * lvl);
          },
      glow: 0.72 - frac * 0.14,
      p: {
        blades,
        radius: 0.74,
        width: (u) => rimW * (0.68 + 0.32 * clamp01(levelAt(u) / 1.15)),
        hollow,
        spin: (u) => angle + st.spinOff + (calm ? 0 : 0.08 * Math.sin(u * TAU)),
      },
      // Cascade shut one by one toward the far corner on stop().
      close: { size: closeStair(idx * 0.09, 0.42, flat) },
    });
  }

  // ---- 3. Corner streetlamp diffraction source (apertureLamp) + warm lamp light.
  const lampQuad = (0.86 + 0.24 * brightParam) * gSize;
  fx.shape(apertureLamp, {
    name: 'lamp',
    loop: false,
    dur: OPEN,
    pos: along3(lampDist),
    size: (u) => lampQuad * (0.34 + 0.66 * ease.outBack(u)),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: (u) => (u < 1 ? 1 : 0),
    glow: 0.92,
    p: { blades, bright: brightParam, spin: angle },
  });
  fx.shape(apertureLamp, {
    name: 'lamp',
    at: OPEN,
    pos: along3(lampDist),
    size: (u) => lampQuad * (0.76 + 0.24 * clamp01(levelAt(u) / 1.1)),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.92,
    p: {
      blades,
      bright: (u) => Math.max(0.25, levelAt(u)),
      spin: (u) => angle + (calm ? 0 : 0.06 * Math.sin(u * TAU)),
    },
    close: { size: closeStair(0, 0.44, flat) },
  });
  fx.light({
    name: 'lamp',
    at: OPEN,
    pos: along(lampDist),
    color: 'primary',
    intensity: (u) => 1.35 * clamp01(levelAt(u) / 1.1),
    radius: 3.6 * k,
    close: { alpha: keys([0, 1], [0.74, 0]) },
  });

  // ---- 4. Buoyant optical dust glints drifting lazily across the diagonal beam (life divides PERIOD = 2 cleanly).
  if (fx.p.dustRate >= 0.5) {
    fx.sprites({
      name: 'lensDust',
      sprite: 'mote',
      rate: fx.p.dustRate * fx.intensity,
      life: [0.55, 1.0],
      from: { shape: 'line', from: along(lampDist * 0.85), to: along(endDist * 0.85) },
      dir: UP,
      spread: 2.2,
      speed: [0.18, 0.48],
      gravity: -0.65,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.2 },
      size: [0.06 * k, 0.11 * k],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.3),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.65 * k,
      color: ['core', 'accent', 'secondary'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Subtle lens-optics audio: quiet shimmer on open, warm low hum while held, crisp shutter click on stop().
  fx.sound('sparkle', { pitch: 0.9 + 0.15 * brightParam, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 0.75 + 0.12 * brightParam, volume: 0.28 });
  fx.sound('pop', { when: 'stop', pitch: 1.15, volume: 0.45 });
}

export default defineEffect({
  id: 'light.aperture-hexagon-ghosts',
  title: 'Aperture Hexagon Ghosts',
  category: 'light',
  kind: 'echo',
  objects: ['lamp'],
  source: 'aperture-hexagon-ghosts/diaphragm-ghost-stair',
  use: 'A reactive diagonal staircase of polygonal lens-aperture ghosts descending from a corner light source, dimming and sinking toward the far corner as brightness drops. Place over the focal point or streetlamp glare axis.',
  find: {
    en: ['lens flare', 'hexagon ghosts', 'aperture bokeh', 'diaphragm flare', 'streetlamp glare', 'optical ghosts', 'camera flare'],
    zh: ['光圈重影', '六边形光斑', '镜头眩光', '路灯反光', '光圈散景', '光学鬼影'],
  },
  events: ['ambient.dust', 'objective', 'ui.target'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.55,
  // At max params: stepGap 0.85 + ghostSize 1.55 + sourceBrightness 1.6 + buoyant dust lift under elements.
  extentMax: 4.5,
  elemental: true,
  params: {
    stepGap: {
      default: 0.6, min: 0.3, max: 0.85,
      about: 'Spacing in units between each stepped hexagonal ghost along the optical diagonal.',
    },
    ghostFade: {
      default: 0.55, min: 0.15, max: 0.85,
      about: 'How steeply each successive hexagonal ghost dims and narrows toward the far corner.',
    },
    sourceBrightness: {
      default: 1.0, min: 0.45, max: 1.6,
      about: 'Brightness and bloom scale of the corner lamp source and its reflected ghost stairs.',
    },
    blades: {
      default: 6, min: 5, max: 8,
      about: 'Number of diaphragm blades (5 pentagon to 8 octagon); rounded to a whole number.',
    },
    ghostSize: {
      default: 1.0, min: 0.55, max: 1.55,
      about: 'Size multiplier for the stepped polygonal lens reflections and corner lamp.',
    },
    axisAngle: {
      default: -0.58, min: -1.2, max: 1.2,
      about: 'Tilt angle in radians of the optical reflection staircase across the lens.',
    },
    ringHollow: {
      default: 0.55, min: 0.15, max: 0.85,
      about: 'How hollow each hexagonal ghost appears: 0.15 solid coated bokeh, 0.85 crisp luminous rim.',
    },
    dustRate: {
      default: 10, min: 0, max: 28,
      about: 'Drifting optical dust glints sparkling along the beam per second; 0 for none.',
    },
  },
  variants: {
    sodiumStreet: {
      about: 'A warm amber sodium streetlamp at night with golden solid hexagonal bokeh and slow breathing.',
      colors: ['#ffb83d', '#c45b1a', '#ffe88a', '#ffffff'],
      speed: 0.8,
      params: { sourceBrightness: 1.25, ringHollow: 0.28, ghostFade: 0.45, dustRate: 16 },
    },
    cinemaAnamorphic: {
      about: 'A wide cyan-and-indigo cinema lens flare: eight-blade octagon ghosts stretched along a shallow diagonal.',
      colors: ['#3de6ff', '#2a46b8', '#a66bff', '#ffffff'],
      params: { blades: 8, axisAngle: -0.22, stepGap: 0.72, ringHollow: 0.76, ghostSize: 1.15 },
    },
    pentagonVintage: {
      about: 'A compact five-blade vintage prime lens with emerald and rose pentagons, tight spacing and no dust or streak.',
      colors: ['#4be8a8', '#336b73', '#ff70b8', '#ffffff'],
      params: { blades: 5, stepGap: 0.38, ghostSize: 0.84, ringHollow: 0.65, dustRate: 0 },
      parts: { axisStreak: { off: true } },
    },
    flankedHex: {
      about: 'A single bright hexagon slides back and forth along a thin flare with two tiny glints on either side.',
      colors: ['#fff6c4', '#c5faff', '#51dfff', '#ffffff'],
      speed: 1.35,
      glow: 1.4,
      params: { axisAngle: 0, stepGap: 0.85, ghostFade: 0.15, ghostSize: 1.1, sourceBrightness: 1.6, ringHollow: 0.35, dustRate: 0 },
      parts: { lamp: { off: true }, nearGhosts: { size: 0.15 }, farGhosts: { size: 0.32 } },
    },
    dimmedPassing: {
      about: 'A softly dimmed corner lamp as traffic passes: steep falloff, compact subtle ghosts and no far stairs.',
      volume: 0.4,
      params: { sourceBrightness: 0.62, ghostFade: 0.8, ghostSize: 0.78, dustRate: 5 },
      parts: { farGhosts: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

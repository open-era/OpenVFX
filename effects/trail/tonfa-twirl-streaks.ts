import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { tonfaBaton, tonfaCrescentBand } from '../../shapes/trail-tonfa-twirl-streaks.ts';

type Params =
  | 'trailLength'
  | 'spinRate'
  | 'glowCore'
  | 'batonRadius'
  | 'bandWidth'
  | 'tilt'
  | 'innerTrail'
  | 'sparks';

// Two seconds: an exact whole number of frames at 15 fps (toon: 30) and 12 fps (pixel: 24).
const PERIOD = 2;
// Seconds for the tonfa to flick up into full steady twirl.
const OPEN = 0.26;
// Seconds for the baton and hanging crescent band to collapse cleanly after stop().
const RELEASE = 0.52;
// Long baton tip reach inside its quad, leaving clean margin for glow and ink outline.
const DISC = 0.74;
// Starting math angle at loop u = 0 (slight diagonal right-up for an energetic opening silhouette).
const START_ANG = 0.45;

/** Clean closing curve over the release: slight catch-flare then crisp shrink to 0 well before the release ends. */
function closeTwirl(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  const x = Math.min(1, (e - 0.14) / 0.68);
  const s = 1.06 * (1 - x * x);
  return s < 0.06 ? 0 : s;
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.batonRadius;
  const quad = R / DISC;
  const yScale = 1 - fx.p.tilt;
  const k = Math.sqrt(fx.intensity);
  const turns = Math.max(1, Math.round(fx.p.spinRate));
  const core = fx.p.glowCore;
  const bw = fx.p.bandWidth;
  const spanRad = fx.p.trailLength * TAU;
  const innerW = fx.p.innerTrail;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Keep baton shaft clearly recoloured when 'baton' alone is recoloured, else rich secondary wood/lacquer.
  const batonShaft: Role = fx.recoloured('baton', true) ? 'primary' : 'secondary';
  const openAlpha = flat ? 1 : ramp(0.65, 1, ease.out);
  const shrinkSparks = { size: keys([0, 1], [0.35, 0]) };

  // Clockwise spin: math angle decreases by TAU * turns each 2 s loop.
  // In reduced motion (`calm`), the tonfa rocks gently across a small calm arc while the crescent band breathes softly.
  const loopAngle = (u: number): number =>
    calm ? START_ANG + 0.35 * Math.sin(TAU * u) : START_ANG - TAU * turns * u;

  // Opening flick-up arrives at START_ANG at u = 1 with exact matching angular velocity for a seamless handoff.
  const openAngle = (u: number): number =>
    calm
      ? START_ANG - 0.32 * (1 - ease.outCubic(u))
      : START_ANG - TAU * turns * (u - 1) * (OPEN / PERIOD) + 0.45 * (1 - u) * (1 - u);

  const openQuadX = (u: number): number => quad * (0.52 + 0.48 * ease.outBack(u));
  const openQuadY = (u: number): number => openQuadX(u) * yScale;
  const bandWBase = Math.max(0.21 * bw, pix ? 0.15 : 0);
  const batonW = Math.max(0.056 * Math.sqrt(chunk) * (0.85 + 0.15 * bw), pix ? 0.062 : 0);

  // ---- Opening flick-up (0..OPEN)
  fx.shape(tonfaCrescentBand, {
    name: 'glowBand', loop: false, dur: OPEN, size: [openQuadX, openQuadY],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.72 : 0.05, alpha: openAlpha,
    p: {
      radius: DISC * 0.96,
      width: (u) => bandWBase * (0.45 + 0.55 * ease.outCubic(u)),
      angle: openAngle,
      span: (u) => spanRad * (0.4 + 0.6 * ease.outCubic(u)),
      core: (u) => core * (0.55 + 0.45 * ease.out(u)),
      dir: 1,
      bloom: soft ? 1 : 0,
    },
  });

  fx.shape(tonfaBaton, {
    name: 'baton', loop: false, dur: OPEN, size: [openQuadX, openQuadY],
    color: batonShaft, color2: 'accent', color3: 'core',
    glow: soft ? 0.45 : 0, alpha: openAlpha,
    p: { length: DISC, pommel: DISC * 0.38, width: batonW, angle: openAngle, core },
  });

  // ---- Standing looping twirl (at: OPEN, repeating every PERIOD = 2s)
  // 1. Thickening layered crescent band (`glowBand`)
  fx.shape(tonfaCrescentBand, {
    name: 'glowBand', at: OPEN, size: [quad, quad * yScale],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.78 : 0.05,
    p: {
      radius: DISC * 0.96,
      width: (u) => bandWBase * (0.94 + 0.08 * Math.sin(TAU * turns * u)),
      angle: loopAngle,
      span: spanRad,
      core: (u) => core * (calm ? 0.65 + 0.25 * Math.sin(TAU * u) : 0.92 + 0.14 * Math.sin(TAU * turns * u)),
      dir: 1,
      bloom: soft ? 1 : 0,
    },
    close: { size: closeTwirl },
  });

  // 2. Outer pale crescent streak ribbon trailing the spinning long tonfa tip (`outerArc`)
  const outerR = R * 0.95;
  const outerSpan = calm ? Math.min(spanRad, 2.2) : spanRad * 0.88;
  fx.ribbon({
    name: 'outerArc', at: OPEN, segments: 28,
    path: (s, u) => {
      const head = loopAngle(u);
      const a = calm ? head + (s - 0.5) * outerSpan : head + (1 - s) * outerSpan;
      return [Math.cos(a) * outerR, Math.sin(a) * outerR * yScale];
    },
    width: R * (0.16 + 0.11 * bw) * (flat ? 0.78 : 0.95),
    taper: calm ? (s) => Math.sin(s * Math.PI) : (s) => Math.pow(s, 1.2) * (1 - 0.12 * s * s),
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 0.92 : 0.78,
    glow: soft ? 0.88 : 0.1,
    close: { size: closeTwirl, alpha: keys([0, 1], [0.55, 0]) },
  });

  // 3. Inner counter-crescent ribbon trailing the short pommel end (`innerArc`)
  if (innerW > 0.01) {
    const innerR = R * 0.40;
    const innerSpan = outerSpan * 0.72;
    fx.ribbon({
      name: 'innerArc', at: OPEN, segments: 20,
      path: (s, u) => {
        const head = loopAngle(u) + Math.PI;
        const a = calm ? head + (s - 0.5) * innerSpan : head + (1 - s) * innerSpan;
        return [Math.cos(a) * innerR, Math.sin(a) * innerR * yScale];
      },
      width: R * 0.11 * innerW * Math.sqrt(bw) * (flat ? 0.82 : 0.95),
      taper: calm ? (s) => Math.sin(s * Math.PI) : (s) => s * s,
      color: ['accent', 'primary', 'core'],
      alpha: flat ? 0.92 : 0.74,
      glow: soft ? 0.82 : 0.08,
      close: { size: closeTwirl, alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // 4. The spinning asymmetric side-handle tonfa baton (`baton`)
  fx.shape(tonfaBaton, {
    name: 'baton', at: OPEN, size: [quad, quad * yScale],
    color: batonShaft, color2: 'accent', color3: 'core',
    glow: soft ? 0.5 : 0,
    p: { length: DISC, pommel: DISC * 0.38, width: batonW, angle: loopAngle, core },
    close: { size: closeTwirl },
  });

  // 5. Friction sparks & air motes shed off the spinning tonfa (`sparks`) — real gravity/wind/floor!
  // Max life 0.5 s divides PERIOD = 2 s evenly so the looping stream has zero seam.
  const sparkRate = fx.p.sparks * k;
  const sparkSizeOver = pix ? keys([0, 0.55], [0.16, 1], [0.75, 0.8], [1, 0]) : fall(0.25);
  const sparkAlphaOver = pix ? undefined : fade(0.06, 0.38);

  // Opening flick spark spray.
  fx.sprites({
    name: 'sparks', loop: false, at: 0.05, sprite: 'spark', count: fx.p.sparks * 0.45 * k, emit: 0.08,
    life: [0.24, 0.38], from: { shape: 'ring', r: R * 0.9 },
    speed: [0.8 + 0.35 * R, 1.5 + 0.52 * R], gravity: 4.5, drag: 2.2,
    size: [0.05, 0.085], aspect: [2.2, 3.6], rot: 'velocity',
    sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // Continuous looping spark stream shed from the whirling arc.
  fx.sprites({
    name: 'sparks', at: OPEN, sprite: 'spark', rate: sparkRate,
    life: [0.3, 0.5], from: { shape: 'ring', r: R * 0.92 },
    speed: [0.6 + 0.25 * R, 1.2 + 0.42 * R],
    orbit: calm ? 0 : [-TAU * turns * 0.35, -TAU * turns * 0.15],
    gravity: 4.2, drag: 1.9,
    size: [0.05, 0.085], aspect: [2.0, 3.4], rot: 'velocity',
    sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'primary'], glow: 1,
    close: shrinkSparks,
  });

  // Closing catch-spin fling when stopped.
  fx.sprites({
    name: 'sparks', when: 'stop', sprite: 'spark', count: fx.p.sparks * 0.55 * k, emit: 0.06,
    life: [0.2, 0.32], from: { shape: 'ring', r: R * 0.85 },
    speed: [0.9 + 0.3 * R, 1.6 + 0.5 * R], gravity: 4.8, drag: 2.2,
    size: [0.05, 0.08], aspect: [2.2, 3.4], rot: 'velocity',
    sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.28),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // 6. Dynamic ambient glow light (`light`)
  fx.light({
    name: 'light', at: OPEN, color: 'primary',
    intensity: (u) => (0.55 + 0.35 * core) * (0.85 + 0.15 * Math.cos(TAU * turns * u)),
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // Timed sounds & subtle feel.
  fx.feel({ at: 0, zoom: 0.015 });
  fx.sound('whoosh', { at: 0, volume: 0.55, pitch: 1.15 });
  fx.sound('sweep', { at: OPEN, loop: true, volume: 0.32, pitch: 0.95 + 0.12 * turns });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 1.3 });
}

export default defineEffect({
  id: 'trail.tonfa-twirl-streaks',
  title: 'Tonfa Twirl Streaks',
  category: 'trail',
  kind: 'trail',
  objects: ['baton'],
  use: 'A short side-handle tonfa spins continuously around the grip hand, layering pale luminous crescents into a glowing whirling band.',
  find: {
    en: ['tonfa twirl', 'baton spin trail', 'crescent arc loop', 'weapon spin', 'martial arts twirl', 'glowing baton streak'],
    zh: ['拐棍回旋轨迹', '双拐旋转光弧', '短棍旋风残影', '武术转棍拖尾'],
  },
  events: ['graze', 'buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  // At batonRadius 2.0, tilt 0, max bandWidth and sparks, furthest reach is ~3.25 units.
  extentMax: 3.5,
  elemental: true,
  params: {
    trailLength: {
      default: 0.62, min: 0.22, max: 0.92,
      about: 'Arc length of the hanging crescent trail as a share of a full circle; 0.22 is a quick flick, 0.92 nearly closes the ring.',
    },
    spinRate: {
      default: 2, min: 1, max: 4,
      about: 'Full twirls the tonfa makes per 2 s cycle; rounded to a whole number so the loop never jumps.',
    },
    glowCore: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Core brightness and glowing build-up of the repeated crescent passes.',
    },
    batonRadius: {
      default: 1.2, min: 0.65, max: 2.0,
      about: 'Outer sweep radius of the tonfa long arm in units; 1.2 matches a handheld baton.',
    },
    bandWidth: {
      default: 1.0, min: 0.45, max: 1.85,
      about: 'Thickness of the glowing crescent band and outer trail ribbon.',
    },
    tilt: {
      default: 0.22, min: 0, max: 0.52,
      about: 'Perspective foreshortening of the spin plane; 0 is face-on circular, 0.52 is an angled horizontal whirl.',
    },
    innerTrail: {
      default: 1.0, min: 0, max: 1.8,
      about: 'Width of the short pommel counter-crescent ribbon inside the main arc; 0 for none.',
    },
    sparks: {
      default: 14, min: 0, max: 32,
      about: 'Friction sparks and air motes shed off the spinning tip per second; 0 for none.',
    },
  },
  variants: {
    rapidBlur: {
      about: 'A blistering four-turn whirl: near-full glowing cyan ring, thick blazing core and dense spark spray.',
      colors: ['#4be8ff', '#1b47a8', '#e6ffff'],
      params: { spinRate: 4, trailLength: 0.88, glowCore: 1.7, bandWidth: 1.45, sparks: 28 },
    },
    emberSpin: {
      about: 'A fiery festival-stage baton twirl: tilted wide flame arc, blazing orange-gold band and rich spark trail.',
      colors: ['#ff7b1c', '#7a190a', '#ffe259'],
      params: { batonRadius: 1.55, tilt: 0.44, trailLength: 0.76, glowCore: 1.5, sparks: 26 },
    },
    jadeKata: {
      about: 'A slow deliberate training-hall twirl: upright circular emerald crescent, slim graceful band and gentle motes.',
      colors: ['#3ce89e', '#114d43', '#c8ffe6'],
      params: { spinRate: 1, tilt: 0, trailLength: 0.46, bandWidth: 0.75, sparks: 8 },
    },
    shadowBaton: {
      about: 'A clean silent stealth spin: compact dark-violet baton arc with no inner counter-trail or spark spray.',
      colors: ['#8b5cf6', '#2b1452', '#e2d4ff'],
      params: { batonRadius: 0.9, trailLength: 0.42, glowCore: 0.5, innerTrail: 0, sparks: 0 },
    },
    refractionBand: {
      about: 'A translucent prismatic refraction band sweeping over a dark metallic spinning baton with separated cyan, magenta and gold spectral fringes.',
      colors: ['#38e8ff', '#6d28d9', '#e8f9ff'],
      glow: 0.85,
      params: {
        trailLength: 0.84,
        spinRate: 2,
        glowCore: 0.82,
        batonRadius: 1.32,
        bandWidth: 1.78,
        tilt: 0.18,
        innerTrail: 1.65,
        sparks: 0,
      },
      parts: {
        baton: { colors: ['#2b3648', '#1e293b', '#cbd5e1'] },
        glowBand: { colors: ['#38e8ff', '#7c3aed', '#e0f7ff'], blend: 'screen' },
        outerArc: { colors: ['#38e8ff', '#ff2ebd', '#facc15'], blend: 'screen', size: 1.12, rotation: 0.05 },
        innerArc: { colors: ['#34f5c5', '#38bdf8', '#f472b6'], blend: 'screen', size: 1.35 },
      },
    },
    flaringFringe: {
      about: 'A parade baton twirl wrapped in a wide flaring tassel fringe: blazing gold-orange sweep, thick glowing band and long streaming strands.',
      colors: ['#ff9a1f', '#c2185b', '#fff0b8'],
      params: {
        trailLength: 0.84,
        spinRate: 3,
        glowCore: 1.35,
        batonRadius: 1.35,
        bandWidth: 1.5,
        tilt: 0.28,
        innerTrail: 1.75,
        sparks: 20,
      },
      parts: {
        baton: { colors: ['#f4d9a0', '#8a4b1f', '#fff7e0'] },
        glowBand: { colors: ['#ff9a1f', '#d81b60', '#ffe9a8'], blend: 'screen', size: 1.0 },
        outerArc: { colors: ['#ff7a00', '#ffd23f', '#fff9e0'], blend: 'screen', size: 1.4, rotation: 0.1 },
        innerArc: { colors: ['#ff3d81', '#ffb347', '#fff2cc'], blend: 'screen', size: 1.6 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

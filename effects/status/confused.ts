import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { questionGlyph, swirlGlyph } from '../../shapes/confused.ts';

type Params = 'count' | 'wobble' | 'radius' | 'height' | 'markSize' | 'spiralSize' | 'trails' | 'motes';

const UP = Math.PI / 2;
/** Three-second loop: a whole number of drawings in toon (45 at 15 fps) and pixel (36 at 12 fps). */
const PERIOD = 3;
/** Seconds the fly-apart ending takes after stop(). */
const RELEASE = 0.55;

/** Smooth flip pulse in 0..1: flips cleanly from 0 to 1, holds inverted, then rights itself before wrapping. */
function flipPulse(u: number, start: number): number {
  const x = ((u - start) % 1 + 1) % 1;
  if (x >= 0.42) return 0;
  if (x < 0.11) return ease.inOut(x / 0.11);
  if (x <= 0.31) return 1;
  return ease.inOut((0.42 - x) / 0.11);
}

/**
 * Uneven, crossing tilted orbit path for orbiting shape `i` of `n`.
 * Speeds up and slows down via periodic harmonics and crosses neighbour paths via opposing tilts and radial wobble.
 */
function orbitPoint(
  u: number, i: number, n: number, R: number, headY: number, wobble: number, calm: boolean, seedPhase: number,
): Vec2 {
  const dir = i % 2 === 0 ? 1 : -1;
  const baseAng = (i / n + seedPhase) * TAU;
  const w = calm ? wobble * 0.25 : wobble;
  // Speed up and slow down unevenly while returning to the exact same angle at u = 1 (seamless loop).
  const speedMod = calm ? 0 : 0.44 * w * Math.sin(TAU * u + i * 2.1) + 0.18 * w * Math.sin(2 * TAU * u - i * 1.3);
  const theta = baseAng + (calm ? 0.35 * Math.sin(TAU * u + i * 1.7) : dir * TAU * u + speedMod);
  // Uneven radial and vertical wandering so shapes cross over and under one another.
  const rx = R * (1 + 0.20 * w * Math.sin(2 * TAU * u + i * 1.9));
  const ry = R * (0.38 + 0.14 * w * Math.cos(TAU * u + i * 2.4));
  const lx = rx * Math.cos(theta);
  const ly = ry * Math.sin(theta);
  // Opposing tilts create crossed figure-orbit paths around the head.
  const tilt = (i % 2 === 0 ? 0.26 : -0.24) * Math.min(1.3, 0.55 + 0.55 * w);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const bob = 0.18 * w * Math.sin(2 * TAU * u + i * 2.5);
  return [lx * ct - ly * st, headY + lx * st + ly * ct + bob];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.count);
  const wobble = fx.p.wobble;
  const R = fx.p.radius;
  const headY = fx.p.height;
  const markSize = fx.p.markSize;
  const spiralSize = fx.p.spiralSize;
  const trailW = fx.p.trails;
  const moteRate = fx.p.motes * fx.intensity;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const seedPhase = fx.rand.next();
  const spiralPhase = fx.rand.next();
  const stopAngle0 = fx.rand.angle();

  // ---- Crooked crossing ribbon trails tracing the two opposing tilted wandering tracks.
  if (trailW > 0.01) {
    const baseW = (flat ? 0.092 : 0.088) * trailW;
    const ribbonTaper = (s: number): number => Math.sin(s * Math.PI) ** 0.72;
    for (let tIdx = 0; tIdx < 2; tIdx += 1) {
      const dir = tIdx === 0 ? 1 : -1;
      const tilt = (tIdx === 0 ? 0.26 : -0.24) * Math.min(1.3, 0.55 + 0.55 * (calm ? wobble * 0.25 : wobble));
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const w = calm ? wobble * 0.25 : wobble;
      const offset = seedPhase + tIdx * 0.5;
      fx.ribbon({
        name: 'trails',
        segments: 28,
        path: (s, u) => {
          const phase = offset + (calm ? s * 0.72 : dir * (u + s * 0.72));
          const ang = phase * TAU;
          const rx = R * (0.94 + 0.11 * w * Math.sin(ang * 2 + tIdx * 1.8));
          const ry = R * (0.36 + 0.09 * w * Math.cos(ang + tIdx * 2.1));
          const lx = rx * Math.cos(ang);
          const ly = ry * Math.sin(ang);
          const bob = 0.09 * w * Math.sin(ang * 2 + tIdx * 2.4);
          return [lx * ct - ly * st, headY + lx * st + ly * ct + bob];
        },
        width: (u) => baseW * (0.86 + 0.14 * Math.sin(u * TAU + tIdx * 2.2)),
        taper: ribbonTaper,
        color: tIdx === 0 ? ['secondary', 'primary'] : 'accent',
        alpha: flat ? 1 : 0.78,
        glow: flat ? 0 : 0.8,
        close: { size: keys([0, 1], [0.16, 0]), alpha: keys([0, 1], [0.16, 1], [0.22, 0]) },
      });
    }
  }

  // ---- Lazy overhead spiral turning slowly above the orbiting shapes.
  if (spiralSize > 0.01) {
    const spY = headY + Math.max(0.56, R * 0.62) + spiralSize * 0.24;
    const sw = calm ? wobble * 0.2 : wobble;
    fx.shape(swirlGlyph, {
      name: 'spiral',
      pos: (u) => [
        0.10 * sw * Math.sin(TAU * u + seedPhase * TAU),
        spY + 0.07 * sw * Math.cos(TAU * u + seedPhase * TAU),
      ],
      size: (u) => spiralSize * (0.94 + 0.06 * Math.sin(TAU * u)),
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: flat ? 0 : 0.85,
      p: { scale: 0.85, turns: 1.85, thick: flat ? 0.12 : 0.105, spin: calm ? 0 : 1, phase: spiralPhase, bloom: 1 },
      close: { size: keys([0, 1], [0.04, 0]), alpha: flat ? 1 : keys([0, 1], [0.04, 0]) },
    });
    // Overhead spiral pops upward and shrinks away on stop.
    fx.shape(swirlGlyph, {
      name: 'spiral',
      when: 'stop',
      at: 0.015,
      dur: RELEASE * 0.82,
      pos: (u) => [0, spY + 0.44 * ease.outCubic(u)],
      size: (u) => spiralSize * keys([0, 1], [0.18, 1.12], [0.80, 0])(u),
      rot: (u) => (calm ? 0 : 1.4 * ease.out(u)),
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: flat ? 0 : 0.85,
      alpha: flat ? 1 : keys([0, 1], [0.65, 1], [1, 0]),
      p: { scale: 0.85, turns: 1.85, thick: flat ? 0.12 : 0.105, spin: 0, phase: spiralPhase, bloom: 1 },
    });
  }

  // ---- Orbiting question-mark and swirl shapes wobbling round the head on uneven crossing paths.
  // Alternates `?` (marks) and dizzy swirl (swirls) so both parts are always present across count 2..5.
  for (let i = 0; i < count; i += 1) {
    const isMark = i % 2 === 0;
    const pos = (u: number): Vec2 => orbitPoint(u, i, count, R, headY, wobble, calm, seedPhase);
    // Perspective depth cue: shapes passing the front grow slightly larger, back slightly smaller.
    const size = (u: number): number => {
      const p = pos(u);
      const depth = 1 + 0.14 * Math.sin(((u + i / count + seedPhase) * TAU));
      return markSize * (isMark ? 1.06 : 0.96) * depth * (0.96 + 0.04 * Math.cos(p[0] * 2));
    };
    const tiltWobble = (u: number): number => (calm ? 0.1 : 0.28 * Math.min(1.4, wobble)) * Math.sin(TAU * u + i * 2.3);
    if (isMark) {
      const flipStart = ((0.18 + i * 0.27 + seedPhase * 0.2) % 0.56) + 0.02;
      const flip = calm ? 0 : (u: number): number => flipPulse(u, flipStart);
      fx.shape(questionGlyph, {
        name: 'marks',
        pos,
        size,
        rot: tiltWobble,
        color: 'primary',
        color2: 'core',
        color3: 'accent',
        glow: flat ? 0 : 0.9,
        p: { scale: 0.85, thick: flat ? 0.14 : 0.145, flip, bloom: 1 },
        close: { size: keys([0, 1], [0.04, 0]), alpha: flat ? 1 : keys([0, 1], [0.04, 0]) },
      });
    } else {
      fx.shape(swirlGlyph, {
        name: 'swirls',
        pos,
        size,
        rot: tiltWobble,
        color: 'accent',
        color2: 'primary',
        color3: 'core',
        glow: flat ? 0 : 0.88,
        p: { scale: 0.85, turns: 1.55, thick: flat ? 0.12 : 0.11, spin: calm ? 0 : -1, phase: (seedPhase + i * 0.31) % 1, bloom: 1 },
        close: { size: keys([0, 1], [0.04, 0]), alpha: flat ? 1 : keys([0, 1], [0.04, 0]) },
      });
    }
  }

  // ---- Fly-apart ending on stop: question marks and swirls fling outward and tumble away cleanly.
  const flyCount = Math.min(count, 4);
  for (let i = 0; i < flyCount; i += 1) {
    const isMark = i % 2 === 0;
    const ang = stopAngle0 + (i / flyCount) * TAU + (i % 2 === 0 ? 0.2 : -0.15);
    const sx = Math.cos(ang);
    const sy = Math.sin(ang);
    const r0 = R * 0.78;
    const r1 = R * 1.48;
    const flyPos = (u: number): Vec2 => {
      const dist = r0 + (r1 - r0) * ease.outCubic(u);
      return [sx * dist, headY + sy * dist * 0.65 + 0.24 * Math.sin(u * Math.PI)];
    };
    const flySize = (u: number): number => markSize * (isMark ? 1.06 : 0.94) * keys([0, 1], [0.2, 1.08], [0.80, 0])(u);
    const flyRot = (u: number): number => (calm ? 0.4 : 2.6) * (i % 2 === 0 ? 1 : -1) * ease.out(u);
    if (isMark) {
      fx.shape(questionGlyph, {
        name: 'marks',
        when: 'stop',
        at: 0.015,
        dur: RELEASE * 0.82,
        pos: flyPos,
        size: flySize,
        rot: flyRot,
        color: 'primary',
        color2: 'core',
        color3: 'accent',
        glow: flat ? 0 : 0.9,
        alpha: flat ? 1 : keys([0, 1], [0.65, 1], [1, 0]),
        p: { scale: 0.85, thick: flat ? 0.14 : 0.145, flip: calm ? 0 : 0.5, bloom: 1 },
      });
    } else {
      fx.shape(swirlGlyph, {
        name: 'swirls',
        when: 'stop',
        at: 0.015,
        dur: RELEASE * 0.82,
        pos: flyPos,
        size: flySize,
        rot: flyRot,
        color: 'accent',
        color2: 'primary',
        color3: 'core',
        glow: flat ? 0 : 0.88,
        alpha: flat ? 1 : keys([0, 1], [0.65, 1], [1, 0]),
        p: { scale: 0.85, turns: 1.55, thick: flat ? 0.12 : 0.11, spin: 0, phase: (seedPhase + i * 0.31) % 1, bloom: 1 },
      });
    }
  }

  // ---- Dizzy drifting motes around the head + fly-apart sparks on stop.
  // Longest mote life (1.5 s) divides PERIOD (3 s) cleanly so the loop has zero seam.
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.8, 1.5],
      from: { shape: 'ring', r: R * 0.85, at: [0, headY] },
      dir: UP,
      spread: 2.0,
      speed: calm ? [0.06, 0.14] : [0.12, 0.32],
      gravity: -0.35,
      drag: 1.8,
      size: [0.055, 0.095],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.8, 0.85], [1, 0]) : keys([0, 0.15], [0.16, 1], [0.82, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.16, 0.32),
      wobble: { amp: calm ? 0.05 : 0.18 * Math.min(1.4, wobble), freq: 1.4 },
      color: 'accent',
      glow: flat ? 0 : 0.9,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
    // Fly-apart dizzy scatter sparks with real downward gravity when confusion wears off.
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.motes * 0.9 * k)),
      emit: 0.05,
      life: [0.18, 0.30],
      from: { shape: 'ring', r: R * 0.75, at: [0, headY] },
      speed: [1.1, 2.2],
      gravity: 2.4,
      drag: 2.2,
      size: [0.045, 0.075],
      aspect: [1.6, 2.6],
      rot: 'velocity',
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.95,
    });
  }

  // ---- Soft dizzy light hovering above the head.
  fx.light({
    name: 'light',
    pos: [0, headY + 0.25],
    color: 'primary',
    intensity: (u) => (0.55 + 0.25 * Math.sin(u * TAU * 2)) * fx.intensity,
    radius: R * 2.4 + 0.6,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- Playful subtle dizzy camera nudge on onset (stripped automatically in reduced motion).
  fx.feel({ at: 0.02, shake: 0.05 * Math.min(1.4, wobble) });

  // ---- Audio: dreamy dizzy sparkle chime, soft ambient loop, and a pop as shapes fly apart on stop.
  fx.sound('sparkle', { at: 0, volume: 0.45, pitch: 0.92 });
  fx.sound('charge', { loop: true, volume: 0.14, pitch: 0.78 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 1.15 });
}

export default defineEffect({
  id: 'status.confused',
  title: 'Confused',
  category: 'status',
  kind: 'orbit',
  objects: [],
  use: 'A character is confused and may act erratically; place at their head and stop it when the confusion clears so the marks fly apart.',
  find: {
    en: ['confused', 'confusion', 'dizzy', 'bewildered', 'question marks', 'disoriented', 'confuse debuff', 'muddled'],
    zh: ['混乱', '迷惑', '晕头转向', '问号', '混乱状态', '迷糊'],
  },
  events: ['debuff.confuse'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.9,
  center: [0, 0.6],
  // At radius 1.45, markSize 0.64 and fly-apart reach 1.45 x 1.48 + 0.64 ~ 2.79; overhead spiral at height 1.25 reaches ~2.9.
  extentMax: 3.5,
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of question-mark and swirl shapes wobbling round the head; rounded to a whole number.' },
    wobble: { default: 1, min: 0.1, max: 1.8, about: 'How unevenly the orbit tilts, speeds up, slows down and bobs: 0.1 is a slight weave, 1.8 a wild stagger.' },
    radius: { default: 0.88, min: 0.45, max: 1.45, about: 'Horizontal reach of the wandering orbit around the head, in units.' },
    height: { default: 0.45, min: -0.2, max: 1.25, about: 'Height of the wandering orbit above the origin, in units.' },
    markSize: { default: 0.44, min: 0.24, max: 0.64, about: 'Size of the orbiting question-mark and swirl shapes, in units.' },
    spiralSize: { default: 0.50, min: 0, max: 0.78, about: 'Size of the lazy spiral turning above the orbiting shapes; 0 for none.' },
    trails: { default: 1, min: 0, max: 1.8, about: 'Thickness of the crooked orbit ribbons tracing the wandering path; 0 for none.' },
    motes: { default: 8, min: 0, max: 24, about: 'Small dizzy motes drifting out of the orbit per second and sparks scattering on stop; 0 for none.' },
  },
  variants: {
    hypnotic: {
      about: 'A trance-like violet haze: oversized overhead spiral, thick dreamy ribbons and slow swaying marks.',
      colors: ['#c06cff', '#4b1c8c', '#ff9ef5'],
      params: { spiralSize: 0.76, trails: 1.6, wobble: 0.65, motes: 16 },
      speed: 0.75,
    },
    frenzy: {
      about: 'Severe dizzy chaos: five fast wildly wobbling marks and swirls with lively sparks flying off.',
      colors: ['#ff5c38', '#9c1428', '#ffe047'],
      params: { count: 5, wobble: 1.7, radius: 1.15, motes: 20 },
      speed: 1.3,
    },
    mild: {
      about: 'Light bewilderment: two gently bobbing marks on a soft weave, with no overhead spiral or trails.',
      params: { count: 2, wobble: 0.35, markSize: 0.50, spiralSize: 0, trails: 0, motes: 6 },
    },
    psychedelic: {
      about: 'A vivid mind-bending swirl: electric lime, magenta and cyan shapes wide above the head with dense trails.',
      colors: ['#39ff88', '#d926ff', '#4ceeff'],
      params: { count: 4, radius: 1.2, trails: 1.5, spiralSize: 0.66, motes: 18 },
    },
    comic: {
      about: 'Classic cartoon daze: chunky oversized golden question marks bobbing low with crisp trails and no motes.',
      colors: ['#ffd93d', '#c45b00', '#ff6b9d'],
      params: { count: 3, markSize: 0.58, height: 0.25, wobble: 1.2, motes: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

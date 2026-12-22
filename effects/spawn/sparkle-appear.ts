import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { starGlint } from '../../shapes/spawn-sparkle-appear.ts';

type Param = 'stars' | 'radius' | 'glintSize' | 'ringSize' | 'shower' | 'swirl' | 'drift' | 'starSize';

// Extra quad margin around the opening ring and star glint so their soft halos never clip at the quad border.
const RING_ROOM = 1.35;
const GLINT_ROOM = 1.25;
const DURATION = 0.9;
const FLASH_AT = 0.24;

/** Gentle twinkle shimmer on falling sparkles without touching position or colour. */
const twinkle = (p: Particle): void => {
  p.size *= 0.72 + 0.28 * Math.sin(p.age * 24 + p.r[0] * TAU);
};

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the converging stars glide straight in without spinning, the four-point glint blooms softly
 * in place without rotation, and the falling sparkle shower is gentler and slower.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const R = fx.p.radius;
  const starSz = fx.p.starSize;
  const soft = fx.look.edge > 0.2;
  // Soft themes draw exact sizes while flat themes enlarge small marks via chunk; scale soft stars up so both match.
  const softBoost = soft ? 1.45 : 1;
  const starCount = Math.max(2, Math.round(fx.p.stars * n));

  // Signal the exact moment the converging stars meet and the glint flashes so a game can pop the subject in.
  fx.signal('appeared', FLASH_AT);

  // ---- 1. Converging spinning stars: gather from ~radius around the origin into (0, 0) in 0.25 s.
  fx.sprites({
    name: 'stars',
    sprite: 'flare',
    count: starCount,
    emit: 0.015,
    life: [0.22, 0.25],
    from: { shape: 'ring', r: R },
    speed: 0,
    orbit: calm ? 0 : fx.p.swirl,
    pull: { to: [0, 0], over: (u) => ease.in(u) },
    rot: [0, TAU],
    spin: calm ? 0 : [5.5, 9.5],
    size: [0.105 * starSz * softBoost, 0.155 * starSz * softBoost],
    sizeOver: keys([0, 0.65], [0.22, 1], [0.82, 0.95], [1, 0.2]),
    alphaOver: fade(0.06, 0.08),
    color: ['core', 'accent', 'accent'],
    glow: 0.95,
  });

  // ---- 2. Four-point glint flash where the stars meet at 0.24 s.
  if (soft) {
    fx.shape(glow, {
      name: 'glint',
      at: 0.05,
      dur: 0.2,
      size: ramp(0.24 * k, 0.72 * k, ease.in),
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.7, 0.5], [1, 0]),
      glow: 1,
      p: { power: 1.7 },
    });
    fx.shape(glow, {
      name: 'glint',
      at: FLASH_AT - 0.02,
      dur: 0.34,
      size: ramp(0.45 * fx.p.glintSize * k, 1.05 * fx.p.glintSize * k, ease.outCubic),
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0], [0.16, 0.85], [0.55, 0.35], [1, 0]),
      glow: 1,
      p: { power: 1.65 },
    });
  }

  fx.shape(starGlint, {
    name: 'glint',
    at: FLASH_AT - 0.02,
    dur: calm ? 0.32 : 0.3,
    size: (u) => fx.p.glintSize * k * GLINT_ROOM * keys([0, 0.16], [0.22, 1.04], [0.54, 0.88], [0.92, 0])(u),
    rot: calm ? 0 : ramp(-0.18, 0.22, ease.outCubic),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: soft ? keys([0, 0.45], [0.15, 1], [0.68, 0.85], [1, 0]) : keys([0, 1], [0.88, 1], [0.96, 0]),
    glow: soft ? 1 : 0.25,
    p: {
      reach: 0.84 / GLINT_ROOM,
      pinch: soft ? 0.14 : 0.19,
      sub: 0.26,
      core: 0.15,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Soft ring opening from the glint flash.
  // Flat themes keep a plump filled band inside their ink outline and snap width to 0 at the end (zero ghost).
  fx.shape(ring, {
    name: 'ring',
    at: FLASH_AT,
    dur: 0.32,
    size: fx.p.ringSize * k * RING_ROOM,
    color: 'secondary',
    color2: 'primary',
    alpha: soft
      ? keys([0, 0], [0.16, 0.82], [0.62, 0.42], [1, 0])
      : keys([0, 1], [0.86, 1], [0.96, 0]),
    glow: soft ? 0.85 : 0.2,
    p: {
      radius: ramp(0.14 / RING_ROOM, 0.86 / RING_ROOM, ease.outCubic),
      width: soft
        ? keys([0, 0.17 / RING_ROOM], [0.42, 0.1 / RING_ROOM], [0.84, 0.03 / RING_ROOM], [1, 0])
        : keys([0, 0.22 / RING_ROOM], [0.52, 0.17 / RING_ROOM], [0.84, 0.14 / RING_ROOM], [0.95, 0]),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 4. Shower of sparkles drifting outward and downward under real gravity, fading cleanly by 0.9 s.
  fx.sprites({
    name: 'sparkles',
    sprite: 'flare',
    at: FLASH_AT + 0.01,
    count: Math.max(2, Math.round(fx.p.shower * n)),
    emit: 0.07,
    life: [0.4, 0.52],
    from: { shape: 'ring', r: 0.22 },
    dir: Math.PI / 2,
    spread: 5.2,
    speed: calm ? [1.1, 2.1] : [2.0, 3.8],
    drag: 2.1,
    gravity: fx.p.drift,
    size: [0.095 * starSz * softBoost, 0.155 * starSz * softBoost],
    sizeOver: keys([0, 0.4], [0.15, 1], [0.72, 0.85], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-5.5, 5.5],
    alphaOver: fade(0.05, 0.3),
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
    each: calm ? undefined : twinkle,
  });

  // ---- 5. Delicate fairy-dust motes drifting gently outward and down with the sparkle shower.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: FLASH_AT + 0.02,
    count: Math.max(3, Math.round(fx.p.shower * 0.7 * n)),
    emit: 0.08,
    life: [0.36, 0.48],
    from: { shape: 'disc', r: 0.26 },
    spread: TAU,
    speed: calm ? [0.8, 1.6] : [1.4, 3.0],
    drag: 2.0,
    gravity: fx.p.drift * 0.75,
    wobble: { amp: 0.1, freq: 2.2 },
    size: [0.068 * starSz * softBoost, 0.115 * starSz * softBoost],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.78], [1, 0]),
    alphaOver: fade(0.06, 0.32),
    color: ['core', 'accent', 'accent'],
    glow: 1,
  });

  // ---- 6. Light, subtle feel, and light rising chime.
  fx.light({
    name: 'light',
    at: 0.08,
    dur: 0.58,
    color: 'primary',
    intensity: keys([0, 0], [0.26, 1.75], [0.58, 0.75], [1, 0]),
    radius: 3.2 * Math.max(0.8, R),
  });
  if (!calm) fx.feel({ at: FLASH_AT, zoom: 0.018 });
  fx.sound('rise', { pitch: 1.32, volume: 0.45 });
  fx.sound('sparkle', { at: FLASH_AT, pitch: 1.22, volume: 0.78 });
  fx.sound('coin', { at: FLASH_AT + 0.02, pitch: 1.48, volume: 0.32 });
}

export default defineEffect({
  id: 'spawn.sparkle-appear',
  title: 'Sparkle appear',
  category: 'spawn',
  kind: 'glints',
  objects: [],
  use: 'An item, fairy or friendly thing appears with a twinkle. Play it where the subject spawns and reveal the subject on the "appeared" signal at 0.24 s.',
  find: {
    en: ['sparkle appear', 'twinkle spawn', 'fairy appear', 'item spawn', 'magic appear', 'glint', 'shimmer spawn', 'summon twinkle'],
    zh: ['星光出现', '闪烁出场', '精灵出现', '道具生成', '星芒', '闪光出现'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, -0.1],
  // At ringSize 2.2 (x 1.35 = 2.97), glintSize 2.1 (x 1.25 = 2.63), radius 2.0, drift 6.5 (drop ~ -2.8).
  extentMax: 3.4,
  elemental: true,
  params: {
    stars: { default: 8, min: 4, max: 18, about: 'How many spinning stars converge on the origin; rounded to a whole number.' },
    radius: { default: 1.05, min: 0.55, max: 2.0, about: 'Radius in units around the origin that the converging stars gather from.' },
    glintSize: { default: 1.15, min: 0.5, max: 2.1, about: 'Reach of the four-point glint that flashes where the stars meet, in units.' },
    ringSize: { default: 1.25, min: 0.55, max: 2.2, about: 'Radius of the soft ring that opens from the glint flash, in units.' },
    shower: { default: 14, min: 4, max: 32, about: 'How many sparkles drift outward and down after the flash.' },
    swirl: { default: 2.4, min: -5, max: 5, about: 'How fast the converging stars orbit as they pull in, in radians per second; 0 pulls straight in.' },
    drift: { default: 3.8, min: 0.8, max: 6.5, about: 'Downward drift gravity on the falling sparkle shower, in units per second squared.' },
    starSize: { default: 1.0, min: 0.55, max: 1.8, about: 'Size multiplier for the converging stars and trailing sparkles.' },
  },
  variants: {
    fairy: {
      about: 'A rosy fairy twinkle: pastel pink and gold stars spiralling in fast and shedding a light floating shower.',
      colors: ['#ff85c8', '#a855f7', '#fff2a6'],
      params: { stars: 10, swirl: 4.2, shower: 22, drift: 1.6, starSize: 0.88 },
    },
    treasure: {
      about: 'A rare treasure reveal: a bold golden four-point glint, a wide ring and a rich cascade of falling stars.',
      colors: ['#ffd43b', '#ff922b', '#fff9db'],
      params: { glintSize: 1.75, ringSize: 1.7, shower: 24, drift: 4.8, swirl: 1.2 },
    },
    frost: {
      about: 'A crystalline ice summon: pale blue stars pulling straight in with no ring and slowly drifting diamond dust.',
      colors: ['#8ce9ff', '#3b82f6', '#f0fdff'],
      shapes: { mote: 'diamond' },
      params: { swirl: 0, drift: 1.4, stars: 8, glintSize: 1.45 },
      parts: { ring: { off: true } },
    },
    mini: {
      about: 'A small trinket twinkle: compact and quick, with five light stars and a delicate shower.',
      scale: 0.82,
      speed: 1.25,
      params: { stars: 5, radius: 0.75, glintSize: 0.92, ringSize: 0.95, shower: 9, starSize: 1.1 },
    },
    celestial: {
      about: 'A grand mythic arrival: fifteen large starlight flares swirling inward from wide around a towering glint.',
      colors: ['#a78bfa', '#38bdf8', '#fef08a'],
      params: { stars: 15, radius: 1.75, glintSize: 1.9, ringSize: 1.95, shower: 28, swirl: -3.5, starSize: 1.3 },
    },
    poolFloat: {
      about: 'A poolside ripple twinkle: cool aqua sparkles skittering low and flat around a tight ring where a float meets the water.',
      colors: ['#5eead4', '#38bdf8', '#e0f7ff'],
      stretch: [1.7, 0.55],
      scale: 0.95,
      speed: 0.95,
      density: 1.2,
      saturation: 1.15,
      glow: 0.9,
      params: { stars: 5, radius: 0.55, glintSize: 0.72, ringSize: 1.05, shower: 32, swirl: 0, drift: 0.8, starSize: 0.72 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

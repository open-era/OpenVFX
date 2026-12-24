import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { stunRing, stunStars } from '../../shapes/status-stun-status-orbit-stars.ts';

type Params =
  | 'starCount'
  | 'orbitRadius'
  | 'tiltAngle'
  | 'starSize'
  | 'turns'
  | 'squash'
  | 'trailLength'
  | 'sparkles';

/** Whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps), so every loop closes cleanly. */
const PERIOD = 2;
/** Opening lurch duration, in seconds, before the steady orbit loop takes over seamlessly. */
const OPEN = 0.35;
/** Closing duration after stop(), in seconds. */
const RELEASE = 0.55;
/** Orbit radius as a share of the shape quad half-size, leaving generous margin for large stars and neon halo. */
const ORBIT_UV = 0.56;
/** Vertical anchor of the star ring above the head origin (0, 0). */
const CROWN_Y = 0.16;

/**
 * Closing size multiplier over the release (0 at stop, 1 at the end): the ring lifts slightly as the stun breaks,
 * then pulls briskly inward to zero well before the release finishes so flat themes leave no ghost.
 */
function closeRing(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
    const x = Math.min(1, (e - 0.14) / 0.68);
    const v = 1.08 * (1 - ease.in(x));
    return flat && v < 0.24 ? 0 : v;
  };
}

/** Point on the tilted 3D-foreshortened ellipse in effect units. */
function orbitPoint(r: number, squash: number, tilt: number, angle: number): [number, number] {
  const ex = Math.cos(angle) * r;
  const ey = Math.sin(angle) * r * squash;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  return [ex * ct - ey * st, CROWN_Y + ex * st + ey * ct];
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the gilt star ring holds steady at its tilted angle without spinning or lurching,
 * while gentle dizzy glints drift softly upward.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(fx.p.starCount);
  const R = fx.p.orbitRadius;
  const tilt = fx.p.tiltAngle;
  const turns = calm ? 0 : Math.round(fx.p.turns);
  const squash = fx.p.squash;
  const trailLen = fx.p.trailLength;
  const sparkRate = fx.p.sparkles * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quad = (R / ORBIT_UV) * k;
  const starUv = Math.min(0.25, 0.165 * fx.p.starSize * (pix ? 1.08 : 1));
  const ringW = flat
    ? Math.max(0.054 * (0.78 + 0.22 * trailLen) * Math.sqrt(chunk), pix ? 0.072 : 0.054)
    : 0.042 * (0.75 + 0.25 * trailLen);
  const basePhase = fx.rand.next();
  const leanSign = tilt < 0 ? -1 : 1;

  // Single-part recolour helper: when a game recolours just one part, paint it in primary/secondary so it shows
  // cleanly as the requested colour rather than near-white core or a hue-shifted accent.
  const own = (part: string): boolean => fx.recoloured(part, true);
  // Over a light backdrop unrecoloured, keep the star highlight warm gilt rather than dark ink.
  const starHot: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'gold' : 'core';
  const shut = closeRing(flat);

  // Seamless handoff from the opening lurch (0..OPEN) into the repeating loop (at: OPEN, period: PERIOD).
  const introPhase = (u: number): number =>
    basePhase + turns * (u - 1) * (OPEN / PERIOD) - (calm ? 0 : 0.14 * (1 - u) ** 2);
  const loopPhase = (u: number): number => basePhase + turns * u;
  const introTilt = (u: number): number => tilt + (calm ? 0 : leanSign * 0.3 * (1 - u) ** 2);
  const loopTilt = (u: number): number => tilt + (calm ? 0 : 0.045 * Math.sin(u * TAU));
  const introSize = (u: number): number =>
    calm ? quad * (0.58 + 0.42 * ease.outCubic(u)) : quad * (0.28 + 0.72 * ease.outBack(u));
  const introAlpha = flat ? 1 : calm ? ramp(0.5, 1, ease.outCubic) : fade(0.14, 0);

  const ringColor: Role = own('orbitRing') ? 'primary' : 'secondary';
  const ringWakeColor: Role = own('orbitRing') ? 'secondary' : 'accent';
  const starColor2: Role = own('stars') ? 'primary' : starHot;
  const starColor3: Role = own('stars') ? 'secondary' : 'accent';
  const trailColor: readonly Role[] = own('trails')
    ? ['primary', 'secondary']
    : soft
      ? ['secondary', 'accent', 'core']
      : ['accent', 'secondary'];

  // ---- 1. Opening stun bump burst (loop: false): a crisp impact star-pop as the stun lands.
  if (!calm) {
    fx.shape(burst, {
      name: 'bumpBurst',
      loop: false,
      dur: 0.2,
      pos: [0, CROWN_Y],
      size: ramp(R * 0.35 * k, R * 0.95 * k, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'gold',
      color2: own('bumpBurst') ? 'primary' : starHot,
      alpha: flat ? 1 : fall(0.35),
      glow: 0.85,
      p: {
        spikes: 7,
        sharp: 2.0,
        inner: ramp(0.32, 0.1),
        radius: flat ? keys([0, 0.85], [0.45, 0.92], [0.92, 0]) : 0.9,
        jitter: 0.4,
      },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'bumpBurst',
      loop: false,
      dur: 0.3,
      pos: [0, CROWN_Y],
      size: [R * 1.35 * k, R * 1.35 * squash * k],
      rot: tilt,
      color: 'gold',
      color2: own('bumpBurst') ? 'secondary' : 'accent',
      glow: 0,
      p: { radius: ramp(0.25, 0.92, ease.outCubic), width: ramp(0.14 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'bumpBurst',
      loop: false,
      dur: 0.3,
      pos: [0, CROWN_Y],
      size: [R * 1.4 * k, R * 1.4 * squash * k],
      rot: tilt,
      color: 'gold',
      color2: own('bumpBurst') ? 'secondary' : 'accent',
      alpha: calm ? keys([0, 0], [0.25, 0.55], [1, 0]) : fall(0.2, ease.out),
      glow: 0.8,
      p: { radius: ramp(0.25, 0.92, ease.outCubic), width: ramp(0.14, 0.025, ease.out), bloom: 0.7 },
    });
  }

  // ---- 2. Orbit halo ring (opening + standing loop): tilted elliptical dizzy track with comet wakes.
  if (soft) {
    fx.shape(glow, {
      name: 'orbitRing',
      at: OPEN,
      pos: [0, CROWN_Y],
      size: [R * 1.25 * k, R * (0.45 + 0.7 * squash) * k],
      rot: loopTilt,
      color: ringColor,
      color2: ringWakeColor,
      glow: 0.9,
      alpha: (u) => (0.2 + 0.08 * pulse(1)(u)) * fx.look.edge,
      p: { power: 1.8 },
      close: { size: shut, alpha: keys([0, 1], [0.75, 0]) },
    });
  }
  fx.shape(stunRing, {
    name: 'orbitRing',
    loop: false,
    dur: OPEN,
    pos: [0, CROWN_Y],
    size: introSize,
    color: ringColor,
    color2: ringWakeColor,
    color3: 'core',
    glow: 0.75,
    alpha: introAlpha,
    p: {
      count,
      phase: introPhase,
      tilt: introTilt,
      squash,
      orbitR: ORBIT_UV,
      width: ringW,
      wake: 0.4 + 0.3 * trailLen,
    },
  });
  fx.shape(stunRing, {
    name: 'orbitRing',
    at: OPEN,
    pos: [0, CROWN_Y],
    size: quad,
    color: ringColor,
    color2: ringWakeColor,
    color3: 'core',
    glow: 0.75,
    p: {
      count,
      phase: loopPhase,
      tilt: loopTilt,
      squash,
      orbitR: ORBIT_UV,
      width: ringW,
      wake: 0.4 + 0.3 * trailLen,
    },
    close: flat
      ? { size: shut, p: { width: (e) => 1 / Math.max(shut(e), 0.3) } }
      : { size: shut },
  });

  // ---- 3. Sweeping comet ribbons (standing loop): two luminous ribbons locked onto the tilted 3D ellipse.
  const arcSpan = 0.55 + 0.72 * trailLen;
  const ribbonWidth = (0.075 + 0.045 * fx.p.starSize) * k;
  const dirSign = turns < 0 ? -1 : 1;
  for (let i = 0; i < 2; i += 1) {
    const offset = i * 0.5;
    fx.ribbon({
      name: 'trails',
      at: OPEN,
      segments: 18,
      width: ribbonWidth,
      taper: (s) => Math.pow(s, 1.35) * (1 - 0.15 * s),
      path: (s, u) => {
        const headAngle = (loopPhase(u) + offset) * TAU;
        const a = headAngle - dirSign * (1 - s) * arcSpan;
        return orbitPoint(R * k, squash, loopTilt(u), a);
      },
      color: trailColor,
      alpha: flat ? 0.95 : 0.85,
      glow: 0.85,
      close: { size: keys([0, 1], [0.1, 1.05], [0.55, 0]), alpha: keys([0, 1], [0.5, 1], [0.56, 0]) },
    });
  }

  // ---- 4. Orbiting gilt stars (opening + standing loop): 3 to 8 crisp 5-pointed stars with 3D depth scaling.
  fx.shape(stunStars, {
    name: 'stars',
    loop: false,
    dur: OPEN,
    pos: [0, CROWN_Y],
    size: introSize,
    color: 'gold',
    color2: starColor2,
    color3: starColor3,
    glow: 0.85,
    alpha: introAlpha,
    p: {
      count,
      phase: introPhase,
      tilt: introTilt,
      squash,
      orbitR: ORBIT_UV,
      starSize: starUv,
      wobble: calm ? 0 : 0.55,
      spin: calm ? 0 : 0.5,
    },
  });
  fx.shape(stunStars, {
    name: 'stars',
    at: OPEN,
    pos: [0, CROWN_Y],
    size: quad,
    color: 'gold',
    color2: starColor2,
    color3: starColor3,
    glow: 0.85,
    p: {
      count,
      phase: loopPhase,
      tilt: loopTilt,
      squash,
      orbitR: ORBIT_UV,
      starSize: starUv,
      wobble: calm ? 0 : 0.45,
      spin: calm ? 0 : 0.5,
    },
    close: { size: shut },
  });

  // ---- 5. Buoyant dizzy sparkles & glints: gentle upward-drifting flares and motes off the crown.
  // Longest life is 1.0 s (an exact divisor of PERIOD = 2 s) so the baked loop closes seamlessly.
  // Uses real negative gravity so a game's `gravity: 0` or `wind` / `lift` reaches them naturally.
  const sparkleColor: readonly Role[] = own('sparkles')
    ? ['primary', 'secondary']
    : soft
      ? ['core', 'accent', 'secondary']
      : ['accent', 'secondary'];
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      rate: sparkRate * 0.55,
      life: [0.5, 1.0],
      from: { shape: 'box', w: R * 1.85 * k, h: R * squash * 1.3 * k, at: [0, CROWN_Y] },
      dir: Math.PI / 2,
      spread: 0.65,
      speed: calm ? [0.35, 0.7] : [0.55, 1.15],
      gravity: calm ? -1.2 : -2.25,
      drag: 1.35,
      size: pix ? [0.068, 0.105] : [0.085, 0.142],
      sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.72, 0.8], [0.95, 0]) : bump(0.25),
      alphaOver: flat ? undefined : fade(0.12, 0.35),
      wobble: { amp: calm ? 0.03 : 0.08, freq: 1.5 },
      color: sparkleColor,
      glow: 0.9,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'sparkles',
      sprite: 'mote',
      rate: sparkRate * 0.45,
      life: [0.45, 1.0],
      from: { shape: 'box', w: R * 1.75 * k, h: R * squash * 1.1 * k, at: [0, CROWN_Y] },
      dir: Math.PI / 2,
      spread: 0.85,
      speed: calm ? [0.3, 0.6] : [0.45, 0.95],
      gravity: calm ? -1.05 : -1.9,
      drag: 1.4,
      size: [0.058, 0.098],
      sizeOver: flat ? keys([0, 0.35], [0.18, 1], [0.7, 0.75], [0.95, 0]) : bump(0.22),
      alphaOver: flat ? undefined : fade(0.1, 0.38),
      color: own('sparkles') ? ['primary', 'secondary'] : ['secondary', 'accent'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // ---- 6. Wake-up closing snap (when: 'stop'): brief clearing shimmer as the stars pull in and vanish.
  fx.sprites({
    name: 'bumpBurst',
    when: 'stop',
    sprite: 'flare',
    count: Math.max(4, count + 2) * fx.intensity,
    emit: 0.08,
    life: [0.18, 0.28],
    from: { shape: 'ring', r: R * 0.55 * k, at: [0, CROWN_Y] },
    speed: calm ? [0.7, 1.4] : [1.4, 2.6],
    drag: 3.2,
    gravity: -0.8,
    size: [0.065, 0.11],
    sizeOver: flat ? keys([0, 0.8], [0.2, 1], [0.75, 0.7], [0.95, 0]) : keys([0, 0.6], [0.22, 1], [1, 0]),
    alphaOver: flat ? undefined : fall(0.35),
    color: own('bumpBurst') ? ['primary', 'secondary'] : ['core', 'gold', 'accent'],
    glow: 0.95,
  });

  fx.light({
    name: 'orbitRing',
    pos: [0, CROWN_Y],
    color: 'gold',
    intensity: (u) => 0.75 + 0.18 * Math.sin(u * TAU),
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.15, 1.2], [0.82, 0]) },
  });

  // ---- Feel & audio
  if (!calm) {
    fx.feel({ shake: 0.14, hitstop: 30 });
  }
  fx.sound('pop', { at: 0, pitch: 1.35, volume: 0.75 });
  fx.sound('sparkle', { loop: true, pitch: 1.15, volume: 0.35 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.25, volume: 0.45 });
}

export default defineEffect({
  id: 'status.stun-status-orbit-stars',
  title: 'Stun Status Orbit Stars',
  category: 'status',
  kind: 'orbit',
  objects: [],
  use: 'A character is stunned or dazed: play it just above their head and stop it when the stun wears off.',
  find: {
    en: ['stun stars', 'dizzy stars', 'orbiting stars', 'stun status', 'dazed', 'knockout', 'star halo', 'confused'],
    zh: ['眩晕星星', '头晕星星', '眩晕状态', '眼冒金星', '环绕星星', '混乱'],
  },
  events: ['debuff.stun', 'debuff.confuse'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  center: [0, 0.2],
  // At orbitRadius 2, starSize 1.65 and squash 0.65 the star quad reaches ~3.6 units from center.
  extentMax: 3.9,
  elemental: true,
  source: 'stun-status-orbit-stars/gilt-star-ring-tilt',
  params: {
    starCount: {
      default: 5, min: 3, max: 8,
      about: 'Number of gilt stars circling above the head; rounded to a whole number.',
    },
    orbitRadius: {
      default: 1.15, min: 0.65, max: 2.0,
      about: 'Horizontal radius of the tilted star orbit in units; 1.15 rings a character\'s crown.',
    },
    tiltAngle: {
      default: 0.22, min: -0.55, max: 0.55,
      about: 'Steady tilt angle of the star ring in radians; negative leans left, positive leans right.',
    },
    starSize: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Size of each orbiting gilt star, as a share of the default star size.',
    },
    turns: {
      default: 1, min: -3, max: 3,
      about: 'Whole orbits the stars make per 2 s loop; negative turns the other way, 0 holds steady. Rounded to a whole number.',
    },
    squash: {
      default: 0.38, min: 0.22, max: 0.65,
      about: 'Vertical flatness of the tilted orbit: 0.22 is nearly edge-on, 0.65 a wide top-down circle.',
    },
    trailLength: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Length and boldness of the dizzy comet ribbons and wakes sweeping behind the stars.',
    },
    sparkles: {
      default: 14, min: 0, max: 36,
      about: 'Buoyant dizzy sparkles and motes drifting upward from the star ring per second; 0 for none.',
    },
  },
  variants: {
    concussed: {
      about: 'A heavy knockout daze: seven big gold-and-amber stars whirling twice as fast on a wide, sharply tilted orbit.',
      colors: ['#ffd23f', '#ff6b2b', '#ff3d8b', '#fffbe6'],
      params: { starCount: 7, orbitRadius: 1.5, tiltAngle: -0.45, starSize: 1.35, turns: 2, sparkles: 26 },
    },
    drowsy: {
      about: 'A slow sleepy daze: three pale lavender stars drifting lazily with long soft ribbons and no opening burst.',
      colors: ['#c8b6ff', '#6c5ce7', '#7ef9ff', '#ffffff'],
      speed: 0.65,
      params: { starCount: 3, orbitRadius: 1.0, tiltAngle: 0.32, squash: 0.5, trailLength: 1.6, sparkles: 10 },
      parts: { bumpBurst: { off: true } },
    },
    electric: {
      about: 'A crackling shock stun: six sharp cyan-yellow stars buzzing in reverse on a flat orbit with dense rising sparks.',
      colors: ['#ffe84d', '#24d8ff', '#a855ff', '#ffffff'],
      params: { starCount: 6, turns: -2, squash: 0.25, tiltAngle: 0.12, trailLength: 0.65, sparkles: 32 },
      jitter: 0.6,
    },
    mini: {
      about: 'A tight dizzy halo for a small enemy or quick stagger: compact radius, four chunky stars and a gentle tilt.',
      scale: 0.9,
      params: { starCount: 4, orbitRadius: 0.85, starSize: 1.3, tiltAngle: -0.25, squash: 0.48, trailLength: 0.9, sparkles: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

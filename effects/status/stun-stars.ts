import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { stunOrbit } from '../../shapes/stun-ring.ts';

type Param = 'stars' | 'radius' | 'height' | 'tilt' | 'starSize' | 'cant' | 'spin' | 'sparkles';

// 1 second period: one full turn per second, and an exact whole number of frames in toon (15 fps) and pixel (12 fps).
const PERIOD = 1;
const RELEASE = 0.45;
const ATTACK = 0.14;
const ROOM = 1.28;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Stun stars builder shared between normal and reduced-motion (`calm`) plays.
 * Three to five small gold stars circle overhead on a tilted ring (one turn per second),
 * each spinning on its own axis and twinkling as it passes the front, traced by a faint orbit ring.
 * When stopped they scatter outward and wink out cleanly (no flat-theme alpha ghosting).
 */
function buildStunStars(fx: Fx<Param>, calm: boolean): void {
  const starCount = Math.round(fx.p.stars);
  const R = fx.p.radius * Math.sqrt(fx.intensity);
  const H = fx.p.height;
  const tilt = fx.p.tilt;
  const cant = fx.p.cant;
  const cosC = Math.cos(cant);
  const sinC = Math.sin(cant);
  const turns = calm ? 0 : Math.round(fx.p.spin);
  const starBase = fx.p.starSize * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // Soft themes do not apply `chunk` enlargement, so lift star radius gently there for balanced read across all themes.
  const starR = starBase * (soft ? 1.2 : 1);
  // On light backdrops some themes turn `core` into a dark ink tone; keep star highlights bright gold there.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  const phase = fx.rand.next();

  // Compute one star's 3D tilted orbit point and frontness (1 in front of the head, 0 behind).
  const orbitPoint = (index: number, count: number, t: number): { x: number; y: number; z: number; ang: number; front: number } => {
    const ang = phase * TAU + (index / count) * TAU + t * TAU * turns;
    const ox = Math.cos(ang) * R;
    const oy = Math.sin(ang) * R * tilt;
    const x = ox * cosC - oy * sinC;
    const y = H + ox * sinC + oy * cosC;
    // Lower y on the tilted ellipse (-sin(ang) > 0) is the near/front side of the head.
    const front = 0.5 - 0.5 * Math.sin(ang);
    const z = -Math.sin(ang) * R * 0.55;
    return { x, y, z, ang, front };
  };

  // ---- 1. Faint tilted orbit ring tracing the stars' path ----
  const ringQuad = R * ROOM;
  fx.shape(stunOrbit, {
    name: 'orbit',
    pos: [0, H],
    size: ringQuad,
    rot: cant,
    color: 'gold',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.55 : 0.1,
    p: {
      rx: 1 / ROOM,
      tilt,
      width: (soft ? 0.024 : 0.03) * Math.min(1.25, Math.sqrt(chunk)),
      turns,
      phase,
      strength: 0.62,
    },
    // Swells slightly as the stars break free on stop, then closes cleanly early (zero ghost in flat themes).
    close: {
      size: keys([0, 1], [0.22, 1.22], [0.46, 0]),
      alpha: keys([0, 1], [0.45, 1], [0.48, 0]),
    },
  });

  // ---- 2. Dizzy golden sparkles drifting gently off the circling ring in 3D (real gravity + wind) ----
  if (fx.p.sparkles > 0) {
    fx.sprites({
      name: 'sparkles',
      sprite: 'mote',
      rate: fx.p.sparkles * n,
      life: [0.35, 0.5],
      from: { shape: 'box', w: R * 1.9, h: R * tilt * 1.6, at: [0, H] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.9 * R,
      speed: [0.25, 0.7],
      gravity: 1.9,
      drag: 1.8,
      wobble: { amp: 0.06, freq: 2.2 },
      size: [0.05, 0.085],
      sizeOver: keys([0, 0.2], [0.2, 1], [0.72, 0.85], [1, 0]),
      alphaOver: soft ? keys([0, 0], [0.12, 0.9], [0.72, 0.8], [1, 0]) : 1,
      color: ['gold', 'accent', 'secondary'],
      glow: soft ? 0.9 : 0.2,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 3. Circling spinning gold stars (standing loop, true 3D orbit around the head) ----
  const selfSpin = calm ? 0 : (turns < 0 ? -2 : 2) * TAU;
  fx.sim<{ ok: boolean }>({
    name: 'stars',
    facing: 'upright',
    init: () => ({ ok: true }),
    step() {
      // Orbit is evaluated analytically from t while standing so loops close with 0.0% seam.
    },
    draw(_state, pen, t, io) {
      if (!io.stopped) {
        const count = io.density <= 0 ? 0 : Math.min(starCount, Math.max(3, Math.round(starCount * (0.5 + 0.5 * io.density))));
        const intro = Math.min(1, t / ATTACK);
        const popScale = 0.25 + 0.75 * ease.outBack(intro);
        // Draw back stars first (front <= 0.5), then front stars so depth reads naturally.
        for (let pass = 0; pass < 2; pass += 1) {
          for (let i = 0; i < count; i += 1) {
            const pt = orbitPoint(i, count, t);
            const isFront = pt.front > 0.5;
            if ((pass === 0 && !isFront) || (pass === 1 && isFront)) {
              const breath = calm ? 0.88 + 0.18 * (0.5 + 0.5 * Math.cos(t * TAU + (i / count) * TAU)) : 0.78 + 0.34 * pt.front;
              const twinkleBoost = Math.pow(pt.front, 4) * 0.16;
              pen.mark({
                x: pt.x,
                y: pt.y,
                z: pt.z,
                size: starR * (breath + twinkleBoost) * popScale,
                sprite: 'star',
                // Stars stay predominantly gold, with deeper secondary shading on the far back star for depth and multi-colour support.
                color: pt.front < 0.22 ? 'secondary' : soft && pt.front > 0.86 ? hot : 'gold',
                alpha: 1,
                rot: t * selfSpin + (i / count) * TAU,
                glow: soft ? 0.65 + 0.35 * pt.front : 0.2,
                rand: (i + 0.37) / Math.max(1, count),
              });
            }
          }
        }
      }
    },
  });

  // ---- 4. Crisp front-pass twinkle glints flashing on the near stars ----
  fx.sim<{ ok: boolean }>({
    name: 'twinkles',
    facing: 'upright',
    init: () => ({ ok: true }),
    step() {
      // Evaluated analytically from t in lockstep with the stars.
    },
    draw(_state, pen, t, io) {
      if (!io.stopped && t > 0.04) {
        const count = io.density <= 0 ? 0 : Math.min(starCount, Math.max(3, Math.round(starCount * (0.5 + 0.5 * io.density))));
        const flareWeight = soft ? 0.92 : 0.52;
        const offset = starR * (soft ? 0.14 : 0.26);
        for (let i = 0; i < count; i += 1) {
          const pt = orbitPoint(i, count, t);
          const glint = calm
            ? Math.pow(0.5 + 0.5 * Math.cos(t * TAU + (i / count) * TAU), 5)
            : Math.pow(Math.max(0, (pt.front - 0.56) / 0.44), 2.4);
          if (glint > 0.18) {
            pen.mark({
              x: pt.x + offset,
              y: pt.y + offset,
              z: pt.z + 0.04 * R,
              size: starR * flareWeight * glint,
              sprite: 'flare',
              color: glint > 0.65 ? hot : 'accent',
              alpha: 1,
              rot: (i * 0.7) + (calm ? 0 : t * 2),
              glow: soft ? 1 : 0.3,
              rand: (i + 0.19) / Math.max(1, count),
            });
          }
        }
      }
    },
  });

  // ---- 5. Stop ending: stars scatter outward in 3D and wink out solidly (never faded by release alpha) ----
  // Using `when: 'stop'` sprites keeps stars 100% solid in pixel & toon while they shrink to a crisp wink.
  fx.sprites({
    name: 'stars',
    when: 'stop',
    sprite: 'star',
    count: starCount,
    life: [RELEASE * 0.68, RELEASE * 0.84],
    from: { shape: 'ring', r: R * 0.82, at: [0, H] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.82 + 0.85 * p.u),
    speed: calm ? [1.0 * (R / 0.72), 1.5 * (R / 0.72)] : [2.4 * (R / 0.72), 3.5 * (R / 0.72)],
    gravity: 2.6,
    drag: 2.6,
    size: [starR * 0.88, starR * 1.12],
    sizeOver: keys([0, 1], [0.22, 1.18], [0.82, 0.4], [1, 0]),
    rot: [0, TAU],
    spin: calm ? [-2, 2] : [-9, 9],
    color: [hot, 'gold', 'secondary'],
    alpha: 1,
    alphaOver: 1,
    glow: soft ? 0.95 : 0.2,
  });

  fx.sprites({
    name: 'twinkles',
    when: 'stop',
    sprite: 'flare',
    count: Math.max(3, starCount),
    life: [RELEASE * 0.36, RELEASE * 0.56],
    from: { shape: 'ring', r: R * 0.9, at: [0, H] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.9 + 0.85 * p.u),
    speed: calm ? [1.1, 1.7] : [2.5, 3.7],
    gravity: 1.5,
    drag: 2.8,
    size: [starR * (soft ? 0.6 : 0.42), starR * (soft ? 0.9 : 0.58)],
    sizeOver: keys([0, 0.4], [0.28, 1], [1, 0]),
    rot: [0, TAU],
    color: [hot, 'accent'],
    alpha: 1,
    alphaOver: 1,
    glow: soft ? 1 : 0.3,
  });

  // ---- 6. Subtle overhead golden light & gentle dizzy audio ----
  fx.light({
    name: 'light',
    pos: [0, H],
    color: 'gold',
    radius: R * 3.2 + 0.8,
    intensity: (u) => 0.55 + 0.25 * Math.cos(u * TAU * Math.max(1, Math.abs(turns))),
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  fx.sound('sparkle', { at: 0, volume: 0.45, pitch: 1.2 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 1.35 });
}

export default defineEffect({
  id: 'status.stun-stars',
  title: 'Stunned',
  category: 'status',
  kind: 'orbit',
  objects: [],
  use: 'A character is dazed or stunned: small golden stars circle above their head on a tilted orbit ring, twinkling in front, and scatter outward when stopped. Play at their centre or feet and stop when the stun wears off.',
  find: {
    en: ['stun', 'stunned', 'stun stars', 'dazed', 'dizzy', 'knockout', 'stars around head', 'concussed'],
    zh: ['眩晕', '晕眩', '冒星星', '头晕', '击晕'],
  },
  events: ['debuff.stun'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.85,
  center: [0, 1.15],
  // At max height (2.1), radius (1.35), tilt (0.62), starSize (0.4) plus release scatter, furthest reach is ~3.85 from [0, 1.15].
  extentMax: 4.2,
  elemental: false,
  params: {
    stars: { default: 4, min: 3, max: 7, about: 'Number of golden stars circling on the tilted ring; rounded to a whole number.' },
    radius: { default: 0.72, min: 0.4, max: 1.35, about: 'Horizontal radius of the tilted orbit ring above the head, in units.' },
    height: { default: 1.15, min: 0.5, max: 2.1, about: 'Height of the circling stars above the origin, in units.' },
    tilt: { default: 0.36, min: 0.18, max: 0.62, about: 'Perspective squash of the tilted ring: 0.18 is nearly edge-on, 0.62 is seen from higher above.' },
    starSize: { default: 0.24, min: 0.14, max: 0.4, about: 'Size of each circling star in units.' },
    cant: { default: 0.14, min: -0.45, max: 0.45, about: 'Sideways slant of the orbit ring in radians; negative leans the other way, 0 is level.' },
    spin: {
      default: 1, min: -2, max: 2,
      about: 'Full turns the stars circle per second; negative orbits the other way, 0 holds them still. Rounded to a whole number so the loop stays seamless.',
    },
    sparkles: { default: 10, min: 0, max: 26, about: 'Dizzy golden sparkles drifting off the stars per second; 0 leaves clean stars and ring.' },
  },
  variants: {
    knockout: {
      about: 'A heavy knockout daze: five big golden stars circling fast on a wide, slanted orbit with lively sparkles.',
      params: { stars: 5, radius: 0.98, starSize: 0.34, cant: -0.26, spin: 2, sparkles: 22 },
    },
    dazed: {
      about: 'A mild cartoon daze: three small stars circling slowly on a tight level ring with no extra sparkles.',
      speed: 0.7,
      params: { stars: 3, radius: 0.66, starSize: 0.27, cant: 0, sparkles: 0 },
    },
    sleepy: {
      about: 'A dreamy lavender daze: pale violet stars drifting lazily on a high, steeply tilted ring with no orbit line.',
      colors: ['#c7a6ff', '#6a40cc', '#f2e8ff'],
      speed: 0.65,
      params: { stars: 4, radius: 0.86, starSize: 0.36, height: 1.55, tilt: 0.52, sparkles: 16 },
      parts: { orbit: { off: true } },
    },
    shocked: {
      about: 'An electric stun: six sharp cyan-white stars whipping backward around a wide ring with crackling sparks.',
      colors: ['#5cf0ff', '#1a75ff', '#ffffff'],
      shapes: { mote: 'diamond' },
      params: { stars: 6, radius: 0.9, spin: -2, starSize: 0.22, sparkles: 24 },
    },
    birds: {
      about: 'A playful dizzy spell: four warm coral-gold diamond marks circling on a jaunty tilted ring.',
      colors: ['#ff9f43', '#d64527', '#fff2a6'],
      parts: { stars: { sprite: 'diamond' } },
      params: { stars: 4, radius: 0.85, cant: 0.32, starSize: 0.28 },
    },
  },
  build(fx) {
    buildStunStars(fx, false);
  },
  reduced(fx) {
    buildStunStars(fx, true);
  },
});

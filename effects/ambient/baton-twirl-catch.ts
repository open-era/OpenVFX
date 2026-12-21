import { defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { batonCrescent, batonRod, gripFist } from '../../shapes/ambient-baton-twirl-catch.ts';
import { burst, ring } from '../../shapes/basic.ts';

type Params =
  | 'length'
  | 'turns'
  | 'catchTime'
  | 'blurSpan'
  | 'blurWidth'
  | 'tilt'
  | 'restAngle'
  | 'sparks'
  | 'motes'
  | 'handSize'
  | 'ringSize';

// Five thirds of a second: 25 drawings at 15 fps (toon) and 20 at 12 fps (pixel).
const DURATION = 5 / 3;
// Seconds the held baton and fist take to tuck away at the end.
const EXIT = 0.28;
// Spin blur lingers this long past the catch, shrinking to nothing.
const BLUR_OUT = 0.06;

/** Shared builder for the normal and the calm (reduced-motion) play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const L = p.length * k;
  const tCatch = Math.min(p.catchTime, DURATION - 0.24);
  const tExit = DURATION - EXIT;
  const sq = Math.max(0.12, Math.cos(p.tilt));

  const exitAt = (t: number): number => {
    if (t <= tExit) return 1;
    return Math.max(0, 1 - ease.inOut(Math.min(1, (t - tExit) / EXIT)));
  };

  // The rest pose, the starting phase and the spin amount all come from the seed.
  const rest = p.restAngle + fx.rand.range(-0.07, 0.07);
  const phase = fx.rand.range(-0.32, 0.32);
  const spinLift = calm ? 0.85 + fx.rand.range(0, 0.2) : TAU * Math.max(1, Math.round(p.turns));
  const spinAt = (t: number): number => {
    const x = Math.min(1, Math.max(0, t / tCatch));
    return rest - (spinLift + phase) * (1 - ease.smooth(x));
  };
  // A small damped rock as the fist takes the stick, then dead still.
  const settleAmp = calm ? 0.035 : 0.06;
  const settleAt = (t: number): number => {
    if (t <= tCatch) return 0;
    const d = t - tCatch;
    return settleAmp * Math.exp(-13 * d) * Math.sin(23 * d);
  };
  const angleAt = (t: number): number => spinAt(t) + settleAt(t);

  // ---- Spin blur: two trailing crescents on the tilted spin plane.
  const arcDur = tCatch + BLUR_OUT;
  const arcR = L * 0.99;
  const arcAt = (u: number): { quad: number; radius: number; width: number; span: number; bloom: number } => {
    const t = u * arcDur;
    const x = Math.min(1, Math.max(0, Math.min(t, tCatch) / tCatch));
    const v = 4 * x * (1 - x);
    const out = t <= tCatch ? 1 : Math.max(0, 1 - ease.out(Math.min(1, (t - tCatch) / BLUR_OUT)));
    const ww = p.blurWidth * k * (calm ? 0.55 : 1) * Math.pow(Math.max(0, v), 0.6) * out;
    const span = p.blurSpan * (calm ? 0.5 : 1) * Math.pow(Math.max(0, v), 0.35) * out;
    const quad = arcR + ww * 0.55 + 0.14;
    return { quad, radius: arcR / quad, width: ww / quad, span, bloom: out };
  };
  fx.shape(batonCrescent, {
    name: 'spinBlur', dur: arcDur,
    size: (u) => arcAt(u).quad,
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.85,
    p: {
      angle: (u) => angleAt(Math.min(u * arcDur, tCatch)),
      squash: sq,
      radius: (u) => arcAt(u).radius,
      width: (u) => arcAt(u).width,
      span: (u) => arcAt(u).span,
      dir: 1,
      bloom: (u) => arcAt(u).bloom,
    },
  });

  // ---- The baton: spins, snaps to the rest angle at the catch, then is tucking away at the end.
  const rodR = 0.07 * k;
  const Q = L + rodR * 1.85 + 0.05;
  fx.shape(batonRod, {
    name: 'baton', dur: DURATION,
    size: (u) => Q * exitAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.2,
    p: {
      angle: (u) => angleAt(u * DURATION),
      squash: sq,
      len: L / Q,
      width: rodR / Q,
      grip: 0.2,
      knob: 1,
    },
  });

  // ---- The gloved fist, drawn over the middle of the baton; it dips a little at the catch.
  const handHalf = 0.52 * p.handSize * k;
  const dipAt = (t: number): number => {
    if (t <= tCatch) return 0;
    const d = t - tCatch;
    return -0.05 * k * Math.exp(-13 * d) * Math.sin(21 * d);
  };
  fx.shape(gripFist, {
    name: 'hand', dur: DURATION,
    size: (u) => handHalf * exitAt(u * DURATION),
    pos: (u) => [0, dipAt(u * DURATION)],
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0,
    p: { rim: 0.024 * k },
  });

  // ---- Catch flash: a star burst and a point light at the grip.
  const RS = p.ringSize * k;
  fx.shape(burst, {
    name: 'catchFlash', at: tCatch, dur: 0.2,
    size: (u) => RS * (0.45 + 0.85 * ease.outCubic(u)),
    color: 'core', color2: 'primary',
    glow: 0.9,
    alpha: fall(0.15, ease.out),
    p: { radius: 0.95, spikes: 9, sharp: 1.6, inner: 0.22, jitter: 0.5 },
  });
  fx.light({
    name: 'catchFlash', at: tCatch, dur: Math.min(0.4, DURATION - tCatch),
    color: 'primary',
    intensity: (u) => 2.4 * k * (1 - u) * (1 - u),
    radius: 2.4 * RS,
  });

  // ---- A single shock ring rippling out on the ground under the performer when the catch lands.
  fx.shape(ring, {
    name: 'floorRing', at: tCatch + 0.02, dur: Math.min(0.42, DURATION - tCatch - 0.04),
    space: 'ground',
    size: RS * 1.7,
    color: 'secondary', color2: 'primary',
    glow: 0.35,
    alpha: fall(0.3, ease.out),
    p: { radius: ramp(0.16, 0.95, ease.outCubic), width: ramp(0.11, 0.012, ease.out), bloom: 0.7 },
  });

  // ---- Sparks shed off the whirling tips while it spins (3D depth through flight.from3d).
  fx.sprites({
    name: 'sparks', at: 0.06, emit: Math.max(0.08, tCatch * 0.9),
    sprite: 'spark', count: Math.round((calm ? 5 : 13) * fx.intensity),
    life: [0.2, 0.36], from: { shape: 'ring', r: L * 0.92 },
    speed: [0.5, 1.7], drag: 2.4, gravity: 4.6,
    size: [0.032, 0.056], aspect: [1.9, 3.2], rot: 'velocity',
    sizeOver: fall(0.3), alphaOver: fade(0.04, 0.5),
    color: ['core', 'primary', 'secondary'], glow: 0.9,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: L * 0.88 }, tilt: 0.85, dragZ: 2.4 },
  });

  // ---- Spark burst thrown off at the catch.
  fx.sprites({
    name: 'sparks', at: tCatch, emit: 0.05,
    sprite: 'spark', count: Math.round(p.sparks * fx.intensity),
    life: [0.18, 0.34], from: { shape: 'ring', r: L * 0.88 },
    speed: [1.2, 2.6], drag: 5, gravity: 5.5,
    size: [0.04, 0.07], aspect: [2.0, 3.4], rot: 'velocity', velocityStretch: 0.5,
    sizeOver: fall(0.32), alphaOver: fade(0.03, 0.55),
    color: ['core', 'primary', 'accent'], glow: 1,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: L * 0.72 }, tilt: 0.9, dragZ: 2.8 },
  });

  // ---- Buoyant glints that drift up off the caught baton.
  fx.sprites({
    name: 'glints', at: tCatch + 0.02, emit: 0.1,
    sprite: 'mote', count: Math.round(p.motes * fx.intensity),
    life: [0.28, 0.46], from: { shape: 'disc', r: 0.18 * k + L * 0.08 },
    dir: Math.PI / 2, spread: 1.35, speed: [0.35, 1.2], gravity: -0.9, drag: 1.6,
    size: [0.032, 0.062], sizeOver: fall(0.45), alphaOver: fade(0.08, 0.5),
    wobble: { amp: 0.06, freq: 7 },
    color: ['core', 'accent', 'primary'], glow: 0.9,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.28 * k }, tilt: 0.5, dragZ: 1.2, flowZ: 0.35 },
  });

  // ---- Sounds, feel and the catch signal a game can listen for.
  fx.feel({ at: tCatch, shake: calm ? 0.03 : 0.07, zoom: 0.012 });
  fx.sound('whoosh', { at: calm ? 0.12 : 0.16, volume: 0.5, pitch: 1.15 });
  fx.sound('hit', { at: tCatch, volume: 0.55, pitch: 1.25 });
  fx.sound('pop', { at: tCatch, volume: 0.35, pitch: 1.4 });
  fx.signal('catch', tCatch);
}

export default defineEffect({
  id: 'ambient.baton-twirl-catch',
  title: 'Baton twirl catch',
  category: 'ambient',
  kind: 'orbit',
  objects: ['baton', 'hand'],
  use: "Play at a character's grip hand when they twirl a baton and snap it to a dead stop in their fist.",
  find: {
    en: [
      'spinning stick stops in hand',
      'baton twirl catch',
      'staff spin caught in hand',
      'twirling stick snap stop',
      'baton catch flourish',
      'rod spin stops in fist',
    ],
    zh: ['转棍停在手中', '旋棍收招', '短棍旋转后接住', '转棍定格'],
  },
  events: ['attack.melee', 'combo'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.6,
  elemental: true,
  params: {
    length: { default: 1.15, min: 0.85, max: 1.45, about: 'Half-length of the baton from the grip to either tip, in units.' },
    turns: { default: 3, min: 1, max: 5, about: 'Whole spins the baton makes before it is caught.' },
    catchTime: { default: 0.95, min: 0.5, max: 1.0, about: 'Seconds of twirling before the catch stops the stick; the rest is the still hold.' },
    blurSpan: { default: 2.1, min: 0.7, max: 2.9, about: 'Angular length in radians of the motion blur trailing each tip.' },
    blurWidth: { default: 0.34, min: 0.16, max: 0.6, about: 'Width in units of the motion blur band behind each tip.' },
    tilt: { default: 0.3, min: 0, max: 0.85, about: 'Tilt of the spin plane out of the screen in radians; 0 is face-on.' },
    restAngle: { default: 1.25, min: 0.35, max: 2.8, about: 'Angle in radians at which the caught stick rests in the hand.' },
    sparks: { default: 16, min: 6, max: 30, about: 'Sparks thrown off from the grip at the catch.' },
    motes: { default: 12, min: 4, max: 24, about: 'Glints that drift up from the caught baton.' },
    handSize: { default: 1, min: 0.75, max: 1.4, about: 'Size of the gripping fist relative to the baton.' },
    ringSize: { default: 1, min: 0.6, max: 1.45, about: 'Size of the catch flash ring and the floor ripple.' },
  },
  variants: {
    quickFlip: {
      about: 'A quick compact flip: a short baton snaps through two fast turns with a bright cyan flick.',
      colors: ['#4be8ff', '#1b4e9e', '#ffd76b', '#f0fdff'],
      params: { length: 0.95, turns: 2, catchTime: 0.72, blurSpan: 1.5, blurWidth: 0.26, sparks: 10, motes: 8 },
      speed: 1.1,
    },
    heavyStaff: {
      about: 'A long heavy staff swung slower with a wide warm blur band and a big heavy catch.',
      colors: ['#ffb347', '#8a3c12', '#ff5c2e', '#fff2c4'],
      params: { length: 1.42, turns: 2, catchTime: 1, blurSpan: 2.6, blurWidth: 0.54, sparks: 26, motes: 16, ringSize: 1.2 },
      speed: 0.85,
    },
    festival: {
      about: 'A showy baton routine with the longest smear, a hot magenta and gold palette and a dense spark burst.',
      colors: ['#ff2d95', '#5a0a6e', '#7a00ff', '#fff36b'],
      params: { turns: 5, blurSpan: 2.7, blurWidth: 0.52, sparks: 28, motes: 22, ringSize: 1.25 },
    },
    sleek: {
      about: 'A cool silver twirl with a thin sharp blur, no floor ripple and just a few quiet glints.',
      colors: ['#d7e3f4', '#4a5b78', '#9fc4ff', '#ffffff'],
      params: { turns: 4, blurSpan: 1.3, blurWidth: 0.2, motes: 6, ringSize: 0.75 },
      parts: { floorRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

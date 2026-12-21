import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { pulseFlag, stubblePatch } from '../../shapes/pulse-flag.ts';

type Params =
  | 'flagSize'
  | 'poleHeight'
  | 'wave'
  | 'stubbleCount'
  | 'stubbleHeight'
  | 'fieldRadius'
  | 'pulseReach'
  | 'pulseWidth'
  | 'chaff'
  | 'dust'
  | 'haloSize';

// Two seconds: a whole number of drawings in the stepped themes (30 at 15 fps, 24 at 12 fps), and two beats.
const PERIOD = 2;
const BEAT = 1;
const RELEASE = 0.45;

/** Release curves: everything shrinks cleanly to nothing well before the release ends (no flat-theme ghosts). */
const closeSize = keys([0, 1], [0.2, 0.95], [0.66, 0.16], [0.84, 0], [1, 0]);
const closeAlpha = keys([0, 1], [0.3, 0.72], [0.8, 0], [1, 0]);

const frac = (v: number): number => v - Math.floor(v);

/** Pulse envelope in a beat: a quick attack then a smooth fall to zero, periodic every second. */
function beatAt(t: number): number {
  const x = frac(t / BEAT);
  return x < 0.1 ? x / 0.1 : (1 - (x - 0.1) / 0.9) ** 2.2;
}

/** One expanding ground pulse ring at time t: radius fraction and width fraction of the ring quad. */
function ringAt(t: number, offset: number, reach: number, quad: number, width: number): { r: number; w: number } {
  const x = frac((t - offset) / BEAT);
  const grow = 1 - (1 - x) ** 2.4;
  const r0 = 0.2 * reach;
  const r = r0 + (reach - r0) * grow;
  const w = width * (0.5 + 0.5 * Math.min(1, x / 0.14)) * (1 - x) ** 1.15;
  return { r: r / quad, w: w / quad };
}

/** Builds the whole scene; the reduced-motion version uses the same layers with calmer particles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = !flat && fx.look.edge > 0.2;
  const calmK = calm ? 0.55 : 1;

  const flagSize = fx.p.flagSize;
  const H = fx.p.poleHeight;
  const wave = fx.p.wave;
  const stubbleCount = fx.p.stubbleCount;
  const stubbleHeight = fx.p.stubbleHeight;
  const fieldRadius = fx.p.fieldRadius;
  const pulseReach = fx.p.pulseReach;
  const pulseWidth = fx.p.pulseWidth;
  const chaff = fx.p.chaff;
  const dust = fx.p.dust;
  const haloSize = fx.p.haloSize;

  // Per-play variation (seeded): cloth phase, a breathing flutter strength and the turn of the stubble rings.
  const phase0 = fx.rand.next();
  const flutter = (0.9 + 0.2 * fx.rand.next()) * (calm ? 0.55 : 1);
  const seedAngle = fx.rand.next() * TAU;

  // Flag cloth geometry: the quad is larger than the cloth so the waving cloth never clips at its edge.
  const fW = 1.12 * flagSize;
  const fH = 0.76 * flagSize;
  const quadW = fW * 0.59;
  const quadH = fH * 0.81;
  const hoistX = 0.035;
  const flagCX = hoistX + fW * 0.5;
  const flagCY = H - 0.14 - fH * 0.5;
  const beat = (u: number): number => beatAt(u * PERIOD);

  // 1. The pole: a slim ribbon mast planted in the stubble, behind the cloth and pulses.
  fx.ribbon({
    name: 'pole',
    segments: 12,
    path: (s) => [0, s * H],
    width: 0.095,
    taper: (s) => 0.78 + 0.22 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.4 : 0.06,
    close: { size: closeSize, alpha: closeAlpha },
  });

  // 2. Halo: the pulse in the air around the flag, drawn behind the cloth so the flag stays crisp on top. A soft
  // backlight swells behind the cloth in soft styles; a crisp ring pulse rings the flag in every style; flat styles
  // get only the ring so no soft paint turns into a ghost.
  const haloBase = fH * 0.72 * haloSize;
  if (!flat) {
    fx.shape(glow, {
      name: 'halo',
      pos: [flagCX, flagCY],
      size: (u) => haloBase * (1.5 + 0.36 * beat(u)),
      color: 'accent',
      color2: 'core',
      alpha: (u) => 0.3 + 0.45 * beat(u),
      p: { radius: 0.95, power: 2.2 },
      close: { size: closeSize, alpha: closeAlpha },
    });
  }
  fx.shape(ring, {
    name: 'halo',
    pos: [flagCX, flagCY],
    size: (u) => haloBase * (1.15 + 0.5 * beat(u)),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.6 : 0.12,
    p: {
      radius: 0.72,
      width: (u) => 0.085 * (0.75 + 0.5 * beat(u)),
      bloom: soft ? 0.8 : 0,
    },
    close: { size: closeSize },
  });

  // 3. The red flag cloth: waving in space, swallowing the beat with a lighter crest and emblem flare.
  fx.shape(pulseFlag, {
    name: 'flag',
    pos: [flagCX, flagCY],
    size: [(u) => quadW * (1 + 0.035 * beat(u)), (u) => quadH * (1 + 0.035 * beat(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.06,
    p: {
      wave: () => wave * flutter,
      phase: (u) => u * 2 + phase0,
      billow: (u) => beat(u),
      cut: 0.24,
      emblem: (u) => 0.92 + 0.1 * beat(u),
      folds: 5.2,
      span: 1.18,
      tall: 1.62,
    },
    close: { size: closeSize },
  });

  // 4. The finial knob at the masthead that catches each pulse.
  fx.shape(disc, {
    name: 'pole',
    pos: [0, H + 0.04],
    size: (u) => 0.15 * (0.9 + 0.3 * beat(u)),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.75 : 0.12,
    p: { radius: 0.42, hole: -0.2, bloom: 0.5 },
    close: { size: closeSize },
  });

  // 5. Pulses on the ground: a soft pool of red light plus two staggered red rings expanding from the pole base
  // through the stubble on each beat.
  const ringQuad = (pulseReach + pulseWidth) * 1.22;
  if (!flat) {
    fx.shape(glow, {
      name: 'pulse',
      space: 'ground',
      size: (u) => fieldRadius * (1.05 + 0.22 * beat(u)),
      color: 'primary',
      color2: 'accent',
      alpha: (u) => 0.28 + 0.45 * beat(u),
      p: { radius: 0.9, power: 2.3 },
      close: { size: closeSize, alpha: closeAlpha },
    });
  }
  fx.shape(ring, {
    name: 'pulse',
    space: 'ground',
    size: ringQuad,
    color: 'primary',
    color2: 'core',
    glow: soft ? 0.65 : 0.12,
    p: {
      radius: (u) => ringAt(u * PERIOD, 0, pulseReach, ringQuad, pulseWidth).r,
      width: (u) => ringAt(u * PERIOD, 0, pulseReach, ringQuad, pulseWidth).w,
      bloom: soft ? 0.8 : 0,
    },
    close: { size: closeSize },
  });
  fx.shape(ring, {
    name: 'pulse',
    space: 'ground',
    size: ringQuad,
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.55 : 0.1,
    p: {
      radius: (u) => ringAt(u * PERIOD, 0.15, pulseReach * 0.84, ringQuad, pulseWidth * 0.84).r,
      width: (u) => ringAt(u * PERIOD, 0.15, pulseReach * 0.84, ringQuad, pulseWidth * 0.84).w,
      bloom: soft ? 0.7 : 0,
    },
    close: { size: closeSize },
  });

  // 6. Stubble: rings of cut straw stalks standing in the ground plane around the pole (real 3D cones in space),
  // drawn after the ground pulses so the stalks rise in front of the rings.
  const stalkTotal = Math.max(2, Math.round(stubbleCount * n));
  const innerCount = Math.max(1, Math.round(stalkTotal * 0.32));
  const outerCount = Math.max(1, stalkTotal - innerCount);
  const stalkRing = (count: number, radius: number, turn: number): void => {
    fx.mesh({
      name: 'stubble',
      geometry: 'spikes',
      count,
      size: stubbleHeight,
      radius,
      rot: seedAngle + turn,
      tilt: (u) => 0.05 + 0.045 * beat(u),
      variation: 0.42,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0.32,
      fallback: {
        shape: stubblePatch,
        spec: {
          space: 'ground',
          pos: [0, 0],
          size: fieldRadius * 1.02,
          color: 'secondary',
          color2: 'primary',
          color3: 'accent',
          glow: 0.1,
          close: { size: closeSize },
        },
      },
      close: { size: closeSize },
    });
  };
  stalkRing(innerCount, fieldRadius * 0.46, 0.7);
  stalkRing(outerCount, fieldRadius * 0.86, 2.1);

  // 7. Chaff: small red-lit specks of straw lifted off the stubble bed in 3D on each pulse, drifting up and away.
  fx.field({
    name: 'chaff',
    sprite: 'mote',
    rate: chaff * n * calmK,
    life: [0.4, 1],
    from3d: { shape: 'box', w: fieldRadius * 1.7, h: 0.14, d: fieldRadius * 1.7, at: [0, 0.08, 0] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.25, 0.9],
    gravity: -0.32,
    drag: 1.35,
    gravityZ: 0.15,
    dragZ: 1.35,
    tilt: 0.15,
    size: [0.04, 0.085],
    sizeOver: keys([0, 0.2], [0.24, 1], [0.75, 0.86], [0.95, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.85 : 0.12,
    close: { size: closeSize },
  });

  // 8. Dust: pale red puffs lifted from the stubble bed in 3D and rolling up off the field on the beat.
  fx.field({
    name: 'dust',
    sprite: 'puff',
    rate: dust * n * calmK,
    life: [0.5, 1],
    from3d: { shape: 'box', w: fieldRadius * 1.5, h: 0.1, d: fieldRadius * 1.5, at: [0, 0.1, 0] },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: [0.18, 0.55],
    gravity: -0.22,
    drag: 1.6,
    gravityZ: 0,
    dragZ: 1.6,
    tilt: 0.18,
    size: [0.13, 0.26],
    sizeOver: keys([0, 0.25], [0.3, 0.9], [0.75, 1], [1, 0]),
    alpha: soft ? 0.42 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.8], [0.94, 0], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.15 : 0,
    close: { size: closeSize },
  });

  fx.sound('wind', { loop: true, pitch: 0.7, volume: 0.42 });
  fx.sound('hum', { loop: true, pitch: 0.62, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.red-flag-stubble',
  title: 'Red flag over stubble',
  category: 'ambient',
  use: 'Play it on a patch of ground to mark a spot with a pulsing red warning flag planted in a stubble field.',
  find: {
    en: [
      'red flag pulses above stubble',
      'red flag over stubble',
      'pulsing red flag',
      'red warning flag in a field',
      'signal flag above a stubble field',
      'pulsing flag beacon on stubble',
    ],
    zh: ['麦茬地里红旗闪烁', '麦茬上的红旗脉冲', '红色警示旗', '田野里的红旗', '麦茬地警示标记'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  extentMax: 4,
  center: [0, 0.35],
  kind: 'strips',
  objects: ['flag', 'pole', 'stubble'],
  params: {
    flagSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the red flag cloth.' },
    poleHeight: { default: 2, min: 1.4, max: 2.8, about: 'Height of the flagpole above the stubble.' },
    wave: { default: 0.6, min: 0.2, max: 1.5, about: 'How hard the flag cloth ripples in the wind.' },
    stubbleCount: { default: 40, min: 16, max: 72, about: 'Number of cut stubble stalks in the field.' },
    stubbleHeight: { default: 0.3, min: 0.12, max: 0.5, about: 'Height of a cut stubble stalk.' },
    fieldRadius: { default: 1.5, min: 0.9, max: 2.1, about: 'Radius of the stubble patch around the pole.' },
    pulseReach: { default: 1.9, min: 1.2, max: 2.8, about: 'How far the ground pulse rings spread.' },
    pulseWidth: { default: 0.09, min: 0.03, max: 0.14, about: 'Thickness of the ground pulse ring.' },
    chaff: { default: 18, min: 6, max: 36, about: 'Chaff motes lifted off the stubble per second.' },
    dust: { default: 9, min: 3, max: 16, about: 'Dust puffs lifted off the field per second.' },
    haloSize: { default: 0.95, min: 0.5, max: 1.3, about: 'Size of the pulsing halo around the flag.' },
  },
  variants: {
    gale: {
      about: 'A hard gale that whips the flag and streams chaff across the field.',
      params: { wave: 1.4, chaff: 34, dust: 14, stubbleHeight: 0.28 },
    },
    mini: {
      about: 'A small tight beacon for a marker beside a lane or a doorway.',
      params: { flagSize: 0.72, poleHeight: 1.5, fieldRadius: 1, pulseReach: 1.35, haloSize: 0.6, stubbleCount: 20 },
    },
    crimson: {
      about: 'A deep crimson alarm with wide tall pulse rings for night scenes.',
      colors: '#e0182c',
      params: { pulseReach: 2.5, pulseWidth: 0.11, flagSize: 1.2, haloSize: 1.15 },
    },
    dense: {
      about: 'Tall overgrown crop with dense stubble and a large flag.',
      params: { stubbleCount: 64, stubbleHeight: 0.46, flagSize: 1.3, poleHeight: 2.4, fieldRadius: 1.9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

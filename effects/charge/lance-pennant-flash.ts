import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { chargeSigil, lancePennant, pennantFlare } from '../../shapes/lance-pennant-flash.ts';

type Param =
  | 'radius'
  | 'flagLength'
  | 'flagHeight'
  | 'pulseRate'
  | 'pulseDepth'
  | 'wave'
  | 'chargeReach'
  | 'moteRate'
  | 'ringReach';

// Two seconds is 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), and every whole number of flashes per cycle
// divides it into a whole number of drawings too.
const PERIOD = 2;
const RELEASE = 0.45;

// The lance object's quad, matching the constants in shapes/lance-pennant-flash.ts. The lance butt stands on the
// ground at the effect origin.
const QUAD_CX = 0.69;
const QUAD_HW = 0.91;
const QUAD_CY = 1.05;
const QUAD_HH = 1.15;

// Hoist on the pole and the cloth's centre height, in effect units.
const HOIST_X = 0.03;
const CLOTH_Y = 1.44;

function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
}

/** One builder shared by the full and reduced-motion plays so the two cannot drift apart. */
function make(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const p = fx.p;
    const look = fx.look;
    const soft = look.edge > 0.2;
    const flat = look.solid > 0;
    const n = fx.intensity;
    const k = Math.sqrt(n);
    const flashes = Math.max(1, Math.min(3, Math.round(p.pulseRate)));
    const depth = clamp01(p.pulseDepth);
    const len = p.flagLength;
    const flareX = HOIST_X + 0.42 * len;
    const flareY = CLOTH_Y;
    const reach = p.chargeReach * k;
    const ringR = p.ringReach * k;
    const radius = p.radius * k;
    const wave = p.wave * (calm ? 0.45 : 1);

    // Beat phase over the layer's own cycle: a red surge builds over the first quarter of every beat and snaps
    // away before the next. Zero at both ends of the cycle, so every looping layer closes seamlessly.
    const beatPhase = (u: number): number => ((u * flashes) % 1 + 1) % 1;
    const beatY = (u: number): number => smooth(0, 0.26, beatPhase(u)) * (1 - smooth(0.40, 0.92, beatPhase(u)));
    const hotAt = (u: number): number => 1 - depth + depth * beatY(u);
    const frontAt = (u: number): number => 0.15 + 1.15 * smooth(0, 0.42, beatPhase(u));
    const beatDur = PERIOD / flashes;
    const closeShrink = keys([0, 1], [0.38, 1], [1, 0]);

    // ---- 1. Charge sigil lying flat on the ground under the planted lance, turning slowly with the charge.
    fx.shape(chargeSigil, {
      name: 'chargeRing',
      space: 'ground',
      pos: [0, 0],
      size: ringR * 1.1,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: soft ? 0.32 : 0,
      p: { hot: hotAt, turn: (u) => u * Math.PI * 0.5 },
      close: { size: closeShrink },
    });

    // ---- 2. One 3D ring-torus ripple on the ground for every red beat, dissolving as it spreads.
    fx.mesh({
      name: 'chargeRing',
      geometry: 'ring3',
      at: 0,
      dur: beatDur,
      loop: true,
      pos: [0, 0, 0.03],
      size: (u) => ringR * (0.34 + 0.66 * ease.outCubic(u)),
      erode: (u) => ease.in(clamp01((u - 0.12) / 0.88)),
      alpha: (u) => clamp01(u < 0.08 ? u / 0.08 : u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.55,
      emissive: 0.45,
      variation: 0,
      close: { size: closeShrink },
      fallback: {
        shape: ring,
        spec: {
          at: 0,
          dur: beatDur,
          loop: true,
          space: 'ground',
          size: ringR * 1.03,
          color: 'accent',
          color2: 'core',
          alpha: 1,
          p: {
            radius: (u) => 0.24 + 0.64 * ease.outCubic(u),
            width: (u) => 0.115 * (1 - smooth(0.35, 1, u)) * smooth(0, 0.1, u),
          },
          close: { size: closeShrink },
        },
      },
    });

    // ---- 3. Soft red war-glow behind the pennant (soft themes only; flat themes keep the solid star and cloth).
    if (soft) {
      fx.shape(glow, {
        name: 'flash',
        pos: [flareX, flareY],
        size: (u) => radius * (1.65 + 0.55 * beatY(u)),
        color: 'primary',
        color2: 'core',
        glow: 1,
        alpha: (u) => 0.12 + 0.38 * beatY(u),
        p: { power: 2.2 },
        close: { size: closeShrink, alpha: keys([0, 1], [0.35, 1], [1, 0]) },
      });
    }

    // ---- 4. The planted lance and its waving swallowtail pennant (the object).
    fx.shape(lancePennant, {
      name: 'pennant',
      pos: [QUAD_CX, QUAD_CY],
      size: [QUAD_HW, QUAD_HH],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.08 : 0,
      p: {
        wave,
        length: len,
        height: p.flagHeight,
        fold: 1.3,
        cycle: 2,
        taper: 0.6,
        hot: hotAt,
        front: frontAt,
      },
      close: { size: closeShrink },
    });

    // ---- 5. The red flare star on the cloth: a small ember between beats, a war-flare at every flash.
    fx.shape(pennantFlare, {
      name: 'flash',
      pos: [flareX, flareY],
      size: (u) => radius * (0.4 + 1.0 * Math.pow(beatY(u), 0.8)),
      rot: (u) => 0.14 - 0.22 * beatY(u),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : (u) => 0.45 + 0.55 * beatY(u),
      glow: soft ? 0.78 : 0.14,
      p: { hot: beatY, core: 0.23, len: 0.88, width: 0.095, short: 0.58, turn: 0 },
      close: { size: closeShrink },
    });

    // ---- 6. Charge motes gathering from a 3D sphere around the pennant and spiralling in.
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: p.moteRate * n * (calm ? 0.45 : 1),
      life: [0.5, 1],
      from3d: { shape: 'sphere', at: [flareX, flareY, 0], r: reach },
      speed: [0.06, 0.3],
      drag: 0.5,
      pull: { to: [flareX, flareY], over: (u) => ease.inCubic(u) },
      flow: { strength: 0.16, scale: 0.45, scroll: 1.0, z: 0.3 },
      size: [0.045, 0.085],
      sizeOver: keys([0, 0.15], [0.12, 1], [0.8, 0.85], [1, 0]),
      alphaOver: fall(0.25, ease.out),
      color: ['accent', 'primary', 'core'],
      glow: 0.85,
      close: { size: keys([0, 1], [0.25, 1], [1, 0]) },
    });

    // ---- 7. Dynamic light thrown by the red flash, pulsing with every beat.
    fx.light({
      name: 'flash',
      color: 'primary',
      radius: radius * 4.4 + 0.8,
      intensity: (u) => (0.45 + 1.4 * beatY(u)) * (calm ? 0.55 : 1),
      close: { alpha: keys([0, 1], [0.3, 1], [1, 0]) },
    });

    // ---- 8. Stop ending: the charge breaks in one final red flare, a spreading ground ring and a spray of sparks.
    fx.shape(pennantFlare, {
      name: 'flash',
      when: 'stop',
      at: 0,
      dur: RELEASE * 0.72,
      pos: [flareX, flareY],
      size: (u) => radius * (0.8 + 1.15 * ease.outExpo(Math.min(1, u / 0.5))) * (1 - ease.in(clamp01((u - 0.5) / 0.5))),
      rot: 0.32,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : fall(0.35, ease.out),
      glow: soft ? 0.85 : 0.16,
      p: { hot: 1, core: 0.25, len: 0.9, width: 0.105, short: 0.62, turn: 0 },
    });

    fx.mesh({
      name: 'chargeRing',
      when: 'stop',
      at: 0.02,
      dur: RELEASE * 0.86,
      geometry: 'ring3',
      pos: [0, 0, 0.035],
      size: (u) => ringR * (0.5 + 0.85 * ease.outCubic(u)),
      erode: (u) => ease.in(clamp01((u - 0.1) / 0.9)),
      alpha: (u) => 1 - ease.in(clamp01((u - 0.45) / 0.55)),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.6,
      emissive: 0.5,
      variation: 0,
      fallback: {
        shape: ring,
        spec: {
          when: 'stop',
          at: 0.02,
          dur: RELEASE * 0.86,
          space: 'ground',
          size: ringR * 1.12,
          color: 'accent',
          color2: 'core',
          alpha: 1,
          p: {
            radius: (u) => 0.2 + 0.68 * ease.outCubic(u),
            width: (u) => 0.13 * (1 - ease.in(clamp01((u - 0.2) / 0.8))),
          },
        },
      },
    });

    fx.sprites({
      name: 'motes',
      when: 'stop',
      at: 0.02,
      dur: 0.3,
      sprite: 'spark',
      count: Math.max(1, Math.round(p.moteRate * (calm ? 0.3 : 0.55) * n)),
      from: { shape: 'point', at: [flareX, flareY] },
      speed: [1.4 * k, 4.0 * k],
      drag: 2.6,
      gravity: 1.6,
      life: [0.22, 0.36],
      size: [0.04, 0.095],
      aspect: [1.8, 3.4],
      rot: 'velocity',
      sizeOver: fall(0.25, ease.out),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });

    // ---- Sound: a rising hum while the pennant charges, a shot and sparkle when the charge breaks.
    fx.sound('charge', { loop: true, volume: 0.52 });
    fx.sound('shoot', { when: 'stop', volume: 0.62, pitch: 1.12 });
    fx.sound('sparkle', { when: 'stop', at: 0.04, volume: 0.4, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'charge.lance-pennant-flash',
  title: 'Lance pennant red flash',
  category: 'charge',
  use: 'Place the lance butt on the ground under a charging lance to flash its pennant red while the charge gathers; stop it when the charge breaks.',
  find: {
    en: ['lance pennant flashes red while charging', 'red flag flash on charging lance', 'pennant flares red during charge', 'lance banner red charge glow', 'charging lance war pennant'],
    zh: ['冲锋时长枪三角旗闪红光', '长枪旗帜蓄力泛红', '冲锋枪旗红色闪光', '蓄力时骑枪旗帜闪红'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 1.72,
  extentMax: 2.5,
  center: [0.4, 0.87],
  kind: 'glow',
  objects: ['pennant'],
  needs: ['light'],
  params: {
    radius: { default: 0.5, min: 0.32, max: 0.85, about: 'Half-size of the red flare star on the pennant in units.' },
    flagLength: { default: 1, min: 0.55, max: 1.36, about: 'Length of the pennant cloth from the pole to its forked fly in units.' },
    flagHeight: { default: 0.5, min: 0.3, max: 0.7, about: 'Full height of the pennant at the pole in units.' },
    pulseRate: { default: 3, min: 1, max: 3, about: 'Red flashes in each two-second charge cycle; rounded to a whole number.' },
    pulseDepth: { default: 0.85, min: 0.25, max: 1, about: 'How far the red glow dips between flashes: 0.25 keeps a steady ember, 1 drops to dark cloth.' },
    wave: { default: 0.06, min: 0.02, max: 0.11, about: 'Amplitude of the cloth wave at the fly end of the pennant in units.' },
    chargeReach: { default: 0.85, min: 0.5, max: 1.25, about: 'Radius of the sphere of charge motes spiralling into the pennant in units.' },
    moteRate: { default: 44, min: 16, max: 90, about: 'Charge motes drawn into the pennant per second.' },
    ringReach: { default: 0.72, min: 0.45, max: 1.2, about: 'Radius of the charge ring and sigil on the ground under the lance in units.' },
  },
  variants: {
    crimsonCharge: {
      about: 'A blazing crimson war pennant with sharp faster flashes and a wide red ring.',
      colors: ['#ff3030', '#5a0710', '#ff7e3c'],
      speed: 1.12,
      params: { radius: 0.6, pulseRate: 3, pulseDepth: 0.95, wave: 0.08, ringReach: 1.05, moteRate: 64 },
    },
    longBanner: {
      about: 'A long gold-trimmed lance banner that surges once per charge in a wide slow glow.',
      colors: ['#ffb347', '#7a2b0c', '#fff0b3'],
      params: { flagLength: 1.34, flagHeight: 0.68, radius: 0.72, pulseRate: 1, pulseDepth: 0.65, wave: 0.09, chargeReach: 1.2 },
    },
    emberBanner: {
      about: 'A smouldering pennant that keeps a steady red ember with small motes and faint pulses.',
      colors: ['#ff6a3d', '#4a1414', '#ffc266'],
      params: { radius: 0.4, pulseDepth: 0.32, wave: 0.03, chargeReach: 0.6, moteRate: 22, ringReach: 0.62 },
    },
    bannerOnly: {
      about: 'Only the pennant and its motes flash, with no ground ring, for a carried lance.',
      params: { flagLength: 1.16, chargeReach: 1.05 },
      parts: { chargeRing: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});

import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { buoyHaloRow, buoyRippleRow } from '../../shapes/buoy-halos.ts';

type Param = 'count' | 'spacing' | 'buoySize' | 'haloSize' | 'sweep' | 'pulse' | 'rippleSize' | 'motes' | 'bob';

/** One loop period, a whole number of drawings in the stepped themes (30 in toon, 24 in pixel). */
const DURATION = 2;
/** Flat hosts foreshorten ground-mesh height by cos 30° (0.866); the floor view uses full height. */
const RIDE = 0.93;
/** Hull profile bottom to top, in local units before `size` multiplies it. */
const HULL: { kind: 'lathe'; profile: readonly Vec2[]; segments: number } = {
  kind: 'lathe',
  profile: [[0.34, 0], [0.47, 0.12], [0.43, 0.28], [0.25, 0.4], [0.13, 0.47]],
  segments: 10,
};
/** Lamp shaft and globe, from inside the hull on the same base as the hull so both shrink together on close. */
const LAMP: { kind: 'lathe'; profile: readonly Vec2[]; segments: number } = {
  kind: 'lathe',
  profile: [[0.06, 0.08], [0.06, 0.62], [0.09, 0.68], [0.16, 0.74], [0.21, 0.84], [0.21, 0.94], [0.13, 1.02], [0, 1.1]],
  segments: 8,
};
/** Lamp globe height above the buoy base (local units): 0.88 minus the 0.03 the hull sits under the waterline. */
const LAMP_HEIGHT = 0.85;

function buoyRow(fx: Fx<Param>, calm: boolean): void {
  const { count, spacing, buoySize, haloSize, sweep, pulse, rippleSize, motes, bob } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const half = ((n - 1) * spacing) / 2;
  const size = buoySize;
  const k = fx.intensity;
  const bobAmp = bob * (calm ? 0.25 : 1);
  const bobPhase = fx.rand.angle();
  const phase = fx.rand.range(0, 1);
  const sweepFrac = sweep / DURATION;
  const pulseFrac = pulse / DURATION;
  const bobAt = (u: number, i: number): number => bobAmp * Math.sin(TAU * (u + 0.27 * i) + bobPhase);
  const close = { size: keys([0, 1], [0.4, 1], [1, 0]) };
  const fadeCurve = keys([0, 1], [0.42, 1], [1, 0]);
  const fade = { alpha: fadeCurve, p: { fade: fadeCurve } };

  // Water ripples on the surface, laid on the floor under the row and spreading in sequence.
  fx.shape(buoyRippleRow, {
    name: 'ripples', space: 'ground', pos: [0, 0], size: [half + rippleSize + 0.12, rippleSize + 0.12],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3, close: fade,
    p: {
      count: n, spacing, reach: rippleSize * (calm ? 0.78 : 1), sweep: sweepFrac, pulse: pulseFrac, phase,
      width: calm ? 0.85 : 1, fade: 1, motion: calm ? 0.4 : 1,
    },
  });

  // The slats of buoys on the water: a turned hull and a lamp shaft on the same base, bobbing gently.
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * spacing;
    const base = (u: number): [number, number, number] => [x, 0, -0.03 * size + bobAt(u, i)];
    fx.mesh({
      name: 'buoys', geometry: HULL, size, pos: base, variation: 0, close,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'buoys', geometry: LAMP, size, pos: base, variation: 0, close,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.75, fallback: 'none',
    });
  }

  // The halos around the lamps, in a fixed upright plane through the row so they line up at every viewing angle.
  fx.shape(buoyHaloRow, {
    name: 'halos', pos: [0, RIDE * LAMP_HEIGHT * size, 0], size: [half + haloSize + 0.08, haloSize + bobAmp + 0.08],
    facing: 'upright', color: 'core', color2: 'primary', color3: 'accent', glow: 0.8, close: fade,
    p: {
      count: n, spacing, reach: haloSize, sweep: sweepFrac, pulse: pulseFrac, phase,
      bob: bobAmp, bobPhase, width: 1, fade: 1, motion: calm ? 0.4 : 1,
    },
  });

  // Glints rising off the lamps across the row, with real 3D depth around the waterline (from3d box and tilt).
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * k * (calm ? 0.4 : 1), life: [0.5, 1],
    from: { shape: 'box', w: half * 2 + 1.5 * size, h: 0.14, at: [0, LAMP_HEIGHT * size] },
    from3d: { shape: 'box', w: half * 2 + 1.5 * size, h: 0.14, d: 0.55, at: [0, LAMP_HEIGHT * size, 0] },
    dir: Math.PI / 2, spread: 0.5, tilt: 0.4, speed: [0.15, 0.55], gravity: -0.5, drag: 0.7, dragZ: 1,
    size: [0.04, 0.085], sizeOver: u => Math.sin(Math.PI * u), alphaOver: (u) => Math.min(1, u / 0.15) * Math.max(0, 1 - Math.max(0, (u - 0.45) / 0.55)),
    color: ['core', 'accent', 'primary'], glow: 0.95, close,
  });

  fx.sound('water', { volume: 0.35, pitch: 0.9 });
  fx.sound('bubble', { at: 0.18, volume: 0.22, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.buoy-halo-sequence',
  title: 'Buoy halo sequence',
  category: 'water',
  use: 'Place on a water surface at the middle of a row of buoys so their lamp halos pulse along the floats in sequence, marking a channel or path.',
  find: {
    en: ['buoy halos pulsing in sequence', 'pulsing buoy lights', 'buoy halo chase', 'harbour buoy row pulse', 'channel marker buoys', 'floats blinking in order'],
    zh: ['浮标光环依次闪烁', '航道浮标脉冲', '海面浮标灯依次点亮', '浮标光环序列'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'loop', duration: DURATION, release: 0.6, attack: 0.2,
  extent: 5, extentMax: 7.6,
  kind: 'lamprow', objects: ['buoys'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of buoys floating in the row. Rounded to a whole number.' },
    spacing: { default: 1.65, min: 1.15, max: 2.15, about: 'Distance between neighbouring buoys, in units.' },
    buoySize: { default: 0.95, min: 0.72, max: 1.15, about: 'Height of each buoy hull and lamp, in units.' },
    haloSize: { default: 0.92, min: 0.62, max: 1.25, about: 'Reach of each lamp halo around its buoy.' },
    sweep: { default: 1.05, min: 0.25, max: 1.6, about: 'Seconds the pulse takes to travel from the first buoy to the last.' },
    pulse: { default: 1.15, min: 0.85, max: 1.9, about: 'Seconds each halo and ripple pulse lasts before fading.' },
    rippleSize: { default: 1.45, min: 0.85, max: 2, about: 'Reach of the water ripples spreading under each buoy.' },
    motes: { default: 10, min: 0, max: 22, about: 'Rising light motes per second across the row; 0 for none.' },
    bob: { default: 0.055, min: 0, max: 0.12, about: 'How high each buoy bobs on the swell, in units; 0 for still water.' },
  },
  variants: {
    harbourBlue: {
      about: 'A cool blue six-buoy row pulsing quickly along the lane, for a night channel.',
      colors: ['#67c8ff', '#1f4f8f', '#ffe9b0'],
      params: { count: 6, spacing: 1.4, sweep: 0.7, pulse: 1, motes: 16 },
    },
    redChannel: {
      about: 'A red channel marker row with wider spacing and a slow, bright pulse.',
      colors: ['#ff5e46', '#7d2018', '#ffd9c2'],
      params: { count: 4, spacing: 2.05, haloSize: 1.12, sweep: 1.45, pulse: 1.6, buoySize: 1.08 },
    },
    stillLagoon: {
      about: 'A calm jade lagoon with nearly still water and slower, softer halos.',
      colors: ['#4fc9a0', '#14574e', '#dff7a0'],
      params: { bob: 0.01, pulse: 1.8, sweep: 1.55, haloSize: 0.72, rippleSize: 1.9, motes: 5 },
      speed: 0.8,
    },
    galeRow: {
      about: 'A rough gale throws every buoy high with fast, tight halos and many glints.',
      colors: ['#a8e4ff', '#22407a', '#fff3c4'],
      params: { count: 6, spacing: 1.2, bob: 0.12, sweep: 0.45, pulse: 0.9, haloSize: 0.8, motes: 22 },
      speed: 1.2,
    },
  },
  build(fx) {
    buoyRow(fx, false);
  },
  reduced(fx) {
    buoyRow(fx, true);
  },
});

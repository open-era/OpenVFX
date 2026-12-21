import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow as softGlow, ring } from '../../shapes/basic.ts';
import { starCore } from '../../shapes/supernova.ts';

type Params =
  | 'radius'
  | 'starSize'
  | 'pulseDepth'
  | 'ringWidth'
  | 'crest'
  | 'grains'
  | 'grainSize'
  | 'drift'
  | 'swirl';

// One slow breath every 4 s: a whole number of drawings at 15 fps (60) and 12 fps (48).
const PERIOD = 4;
// Release after stop(): long enough for the last breath to settle and every grain to clear.
const RELEASE = 1.1;
// Height of the star and the debris cloud's centre above the floor, in radii, so the lowest grain stays just above it.
const STAR_Y = 1.08;
// Visible radius of the smooth thin ring as a share of its quad half-size.
const RING_R = 0.62;
// High drag settles the debris quickly and bounds it under any elemental lift, as loose cosmic dust does.
const DRAG = 5;

// Standing parts shrink away early in the release so nothing lingers as a ghost in the flat themes.
const CLOSE_STAND = { size: keys([0, 1], [0.45, 0.62], [0.82, 0]) };
// Grains still in flight shrink out within about two fifths of the release, so no flat block is left behind.
const CLOSE_GRAIN = { size: keys([0, 1], [0.42, 0]) };

/** Shared builder for the normal and reduced-motion plays, so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, starSize, pulseDepth, ringWidth, crest, grains, grainSize, drift, swirl } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const starY = STAR_Y * R;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.55 : 1;
  const pulseAmt = pulseDepth * (calm ? 0.75 : 1);
  const driftNow = drift * (calm ? 0.6 : 1);

  // Fixed per play from the seed: a slight phase on the breath and a slow star turn, so two plays differ.
  const phase = fx.rand.range(0, 0.2);
  const baseRot = fx.rand.next();
  const spinDir = fx.rand.next() < 0.5 ? 1 : -1;

  // One slow breath: swells over `crest` of the period and recedes over the rest, so the afterglow lingers.
  const breath = (u: number): number => {
    const t = (((u + phase) % 1) + 1) % 1;
    const p = t < crest ? t / crest : (1 - t) / (1 - crest);
    return 0.5 - 0.5 * Math.cos(Math.PI * p);
  };
  const swell = (u: number): number => 1 + pulseAmt * 0.5 * (breath(u) - 0.5);

  // ---- 1. The pulsing remnant star, floating above the floor at the heart of the debris cloud.
  fx.shape(starCore, {
    name: 'star', dur: PERIOD, pos: [0, starY],
    size: (u) => starSize * k * swell(u),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      radius: 0.36,
      spikes: 4,
      spikeLen: (u) => 0.54 + 0.12 * breath(u),
      spikeW: flat ? 0.09 : 0.075,
      corona: (u) => 0.03 + 0.1 * breath(u),
      spin: (u) => baseRot + (0.06 + 0.05 * u) * spinDir,
      bloom: soft ? 0.25 : 0,
    },
    close: CLOSE_STAND,
  });

  // Soft afterglow halo behind the star on soft themes; shares the star part so flat themes still draw it.
  if (soft) {
    fx.shape(softGlow, {
      name: 'star', dur: PERIOD, pos: [0, starY],
      size: (u) => starSize * 1.5 * k * swell(u),
      color: 'secondary', color2: 'primary', glow: 0.3,
      alpha: (u) => 0.05 + 0.12 * breath(u),
      p: { radius: 1, power: 2.4 },
      close: CLOSE_STAND,
    });
  }

  // ---- 2. The smooth thin ring encircling the star, slowly breathing wider and brighter with it.
  fx.shape(ring, {
    name: 'ring', dur: PERIOD, pos: [0, starY],
    size: R,
    color: 'secondary', color2: 'accent',
    glow: soft ? 0.4 : 0,
    p: {
      radius: (u) => RING_R * swell(u),
      width: (u) => ringWidth * (0.9 + 0.2 * breath(u)),
      bloom: (u) => 0.35 + 0.8 * breath(u),
    },
    close: CLOSE_STAND,
  });

  // ---- 3. Floor contact: the afterglow light pooling on the ground under the floating star (shares the ring part).
  if (soft) {
    fx.shape(softGlow, {
      name: 'ring', space: 'ground', dur: PERIOD, pos: [0, 0],
      size: (u) => R * 0.46 * swell(u),
      color: 'secondary', color2: 'primary', glow: 0.55,
      alpha: (u) => 0.14 + 0.3 * breath(u),
      p: { radius: 1, power: 2.5 },
      close: CLOSE_STAND,
    });
  }

  // ---- 4. The grainy cloud of glowing stellar debris: two spatial fields shed on each slow breath.
  const grainN = Math.max(1, Math.round(grains * fx.intensity * (flat ? 0.55 : 1)));
  const innerN = Math.max(1, Math.round(grainN * 0.35));
  const outerN = Math.max(1, grainN - innerN);

  fx.field({
    name: 'grains', sprite: 'mote', dur: PERIOD,
    count: innerN, emit: PERIOD * 0.1,
    life: [PERIOD * 0.28, PERIOD * 0.6],
    from3d: { shape: 'box', at: [0, starY, 0], w: 0.9 * R, h: 0.9 * R, d: 0.7 * R },
    speed: [0.9 * driftNow * R, 1.9 * driftNow * R],
    drag: DRAG,
    flow: {
      strength: 0.13 * swirl * R * motion,
      scale: 0.55 * Math.max(0.6, R),
      scroll: 0.32 * motion,
      z: 0.06 * swirl * motion,
    },
    size: [grainSize * (flat ? 0.5 : 0.65) * k, grainSize * (flat ? 0.85 : 1.05) * k],
    sizeOver: keys([0, 0.45], [0.15, 1], [0.7, 0.78], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.08, 0.9], [0.5, 0.82], [0.8, 0.4], [1, 0]),
    color: ['core', 'accent', 'secondary', 'primary'],
    glow: soft ? 0.7 : 0,
    close: CLOSE_GRAIN,
  });

  fx.field({
    name: 'grains', sprite: 'mote', dur: PERIOD,
    count: outerN, emit: PERIOD * 0.1,
    life: [PERIOD * 0.3, PERIOD * 0.62],
    from3d: { shape: 'box', at: [0, starY, 0], w: 1.9 * R, h: 1.75 * R, d: 2.1 * R },
    speed: [0.6 * driftNow * R, 1.5 * driftNow * R],
    drag: DRAG,
    flow: {
      strength: 0.16 * swirl * R * motion,
      scale: 0.75 * Math.max(0.7, R),
      scroll: 0.28 * motion,
      z: 0.08 * swirl * motion,
    },
    size: [grainSize * (flat ? 0.55 : 0.85) * k, grainSize * (flat ? 0.9 : 1.45) * k],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.68, 0.8], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.08, 0.88], [0.5, 0.8], [0.8, 0.38], [1, 0]),
    color: ['accent', 'secondary', 'primary'],
    glow: soft ? 0.75 : 0,
    close: CLOSE_GRAIN,
  });

  // ---- 5. A sparse scatter of brighter stellar glints tumbling slowly through the cloud.
  const glintN = Math.max(1, Math.round(grainN * 0.06));
  fx.field({
    name: 'glints', sprite: 'spark', dur: PERIOD,
    count: glintN, emit: PERIOD * 0.1,
    life: [PERIOD * 0.28, PERIOD * 0.58],
    from3d: { shape: 'sphere', at: [0, starY, 0], r: 0.95 * R },
    speed: [0.5 * driftNow * R, 1.2 * driftNow * R],
    drag: DRAG,
    flow: {
      strength: 0.15 * swirl * R * motion,
      scale: 0.6 * Math.max(0.6, R),
      scroll: 0.4 * motion,
    },
    size: [grainSize * (flat ? 0.6 : 1.05) * k, grainSize * (flat ? 0.95 : 1.7) * k],
    aspect: [1.4, 2.4],
    sizeOver: keys([0, 0.4], [0.15, 1], [0.68, 0.7], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.08, 0.9], [0.5, 0.78], [0.8, 0.35], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.9 : 0,
    close: CLOSE_GRAIN,
  });

  // ---- 6. A slow light pulsing with the star onto the floor, and a quiet cosmic ambience.
  fx.light({
    name: 'star', dur: PERIOD, pos: [0, starY],
    color: 'primary', radius: R * 2.4 + 0.6,
    intensity: (u) => 0.45 + 1.05 * breath(u),
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });
  fx.sound('chime', { volume: 0.24, pitch: 0.78 });
  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.7 });
  fx.sound('shimmer', { when: 'stop', volume: 0.22, pitch: 0.8 });
}

export default defineEffect({
  id: 'cosmic.supernova-afterglow',
  title: 'Supernova afterglow',
  category: 'cosmic',
  use: 'Anchor on the ground as a lingering supernova remnant: a slowly pulsing star inside a smooth thin ring, shedding a grainy cloud of glowing stellar debris until stopped.',
  find: {
    en: [
      'grainy supernova afterglow slowly pulsing',
      'pulsing supernova afterglow',
      'grainy stellar debris cloud',
      'slowly pulsing remnant star',
      'glowing stellar ember halo',
    ],
    zh: ['颗粒感超新星余晖缓慢脉动', '缓慢脉动的超新星余晖', '颗粒星光残骸云', '超新星余晖光环', '缓慢呼吸的恒星残骸'],
  },
  events: ['ambient.fireflies', 'spawn.portal'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.45,
  release: RELEASE,
  center: [0, 1.0],
  extent: 2.1,
  extentMax: 3.0,
  elemental: true,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 1.2, min: 0.85, max: 1.6, about: 'Reach of the debris cloud, halo ring and floor pool in units.' },
    starSize: { default: 0.6, min: 0.4, max: 0.72, about: 'Half-size of the pulsing remnant star in units.' },
    pulseDepth: { default: 0.34, min: 0.12, max: 0.55, about: 'How far the star, ring and glow swell on each slow breath.' },
    ringWidth: { default: 0.055, min: 0.038, max: 0.085, about: 'Thickness of the smooth thin ring around the star.' },
    crest: { default: 0.36, min: 0.22, max: 0.62, about: 'Fraction of each breath spent brightening before the afterglow recedes.' },
    grains: { default: 750, min: 400, max: 1600, about: 'Grains of glowing stellar debris shed on each slow breath.' },
    grainSize: { default: 0.058, min: 0.04, max: 0.09, about: 'Half-size of the glowing debris grains in units.' },
    drift: { default: 0.55, min: 0.28, max: 0.68, about: 'How fast the grainy debris drifts outward each second.' },
    swirl: { default: 0.6, min: 0.1, max: 1.05, about: 'Curl of the slow swirl in the debris cloud.' },
  },
  variants: {
    ember: {
      about: 'A warm orange afterglow with fewer, larger glowing grains and a deeper swell.',
      colors: ['#ffa23a', '#c43c2a', '#ffe08a'],
      params: { grains: 550, grainSize: 0.078, pulseDepth: 0.46, ringWidth: 0.045, crest: 0.42 },
    },
    slow: {
      about: 'A slower, longer breath for a quiet deep-space ambience.',
      speed: 0.68,
      params: { pulseDepth: 0.5, crest: 0.48, swirl: 0.4, drift: 0.44 },
    },
    dense: {
      about: 'A packed storm of fine debris around a smaller hot star.',
      colors: ['#a8e6ff', '#3f5bff', '#ff9ce6'],
      params: { radius: 1.28, grains: 1550, grainSize: 0.044, drift: 0.6, starSize: 0.44, pulseDepth: 0.4 },
    },
    halo: {
      about: 'A wide thin ring around a large calm star with sparse drifting dust.',
      colors: ['#9fd4ff', '#3b55c9', '#ffd27a'],
      params: { radius: 1.5, starSize: 0.68, ringWidth: 0.04, grains: 520, grainSize: 0.055, swirl: 0.9, drift: 0.42 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

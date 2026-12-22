import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pulseWave, seabedPool, underwaterPulse } from '../../shapes/water-underwater-pulse.ts';

type Params = 'pulses' | 'lightHeight' | 'haloSize' | 'waveReach' | 'plankton' | 'spread' | 'sink' | 'swirl';

// Four seconds: 60 drawings at 15 fps (toon) and 48 at 12 fps (pixel), so the loop seals cleanly in every theme.
const PERIOD = 4;
const RELEASE = 0.9;
// Spawn height of the sinking plankton cloud above the seabed; it falls slowly toward the floor and fades out.
const TOP = 2.62;
// Longest plankton life divides PERIOD, so the stream repeats without a seam.
const LIFE_MIN = 2;
const LIFE_MAX = 4;
// Air/water drag: terminal sinking speed is gravity / DRAG, which keeps the cloud inside the frame at any sink.
const DRAG = 7.5;
const UP = Math.PI / 2;

/** One heartbeat of the pulse light: rest at 0.14, a quick rise to 1, then a slow cooling decay back to rest. */
function beatSwell(b: number): number {
  const rise = 0.16;
  if (b < rise) return 0.14 + 0.86 * ease.out(b / rise);
  const d = (b - rise) / (1 - rise);
  return 0.14 + 0.86 * Math.pow(1 - d, 2.3);
}

/** Shared builder for the normal and reduced-motion plays so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.lightHeight;
  const halo = fx.p.haloSize;
  const reach = fx.p.waveReach;
  const spread = fx.p.spread;
  const sink = fx.p.sink * (calm ? 0.8 : 1);
  const swirl = fx.p.swirl * (calm ? 0.2 : 1);
  const rate = fx.p.plankton * fx.intensity;
  const pulses = calm ? 1 : Math.max(1, Math.round(fx.p.pulses));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();

  // ---- shared pulse timing ------------------------------------------------------------------
  const beatOf = (u: number): number => (u * pulses) % 1;
  const swellAt = (u: number): number => {
    const raw = beatSwell(beatOf(u));
    // Reduced motion keeps a shallow breathing rest instead of full heartbeats.
    return calm ? 0.42 + 0.3 * raw : raw;
  };

  // Camera-facing pulse ring around the orb: quick expansion, thinning and fading inside each beat.
  const camRingRadius = (u: number): number => {
    if (calm) return 0.62 + 0.04 * swellAt(u);
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.94) return 0.18;
    return 0.18 + 0.62 * ease.outCubic(clamp01((b - 0.04) / 0.9));
  };
  const camRingWidth = (u: number): number => {
    if (calm) return 0.034;
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.94) return 0;
    const ru = (b - 0.04) / 0.9;
    const rise = Math.min(1, (b - 0.04) / 0.07);
    return 0.145 * rise * Math.pow(1 - ru, 1.15);
  };
  const camRingFade = (u: number): number => {
    if (calm) return 0.55 + 0.18 * swellAt(u);
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.94) return 0;
    const ru = (b - 0.04) / 0.9;
    return Math.min(1, (b - 0.04) / 0.06) * Math.pow(1 - ru, 1.4);
  };

  // Seabed ripple ring: travels further across the floor, out to waveReach units.
  const floorRingRadius = (u: number): number => {
    if (calm) return 0.56 + 0.05 * swellAt(u);
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.97) return 0.12;
    return 0.12 + 0.8 * ease.outCubic(clamp01((b - 0.04) / 0.93));
  };
  const floorRingWidth = (u: number): number => {
    if (calm) return 0.028;
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.97) return 0;
    const ru = (b - 0.04) / 0.93;
    const rise = Math.min(1, (b - 0.04) / 0.08);
    return 0.06 * rise * Math.pow(1 - ru, 1.3);
  };
  const floorRingFade = (u: number): number => {
    if (calm) return 0.5 + 0.16 * swellAt(u);
    const b = beatOf(u);
    if (b <= 0.04 || b >= 0.97) return 0;
    const ru = (b - 0.04) / 0.93;
    return Math.min(1, (b - 0.04) / 0.07) * Math.pow(1 - ru, 1.5);
  };

  // ---- shared closing curves on stop() ------------------------------------------------------
  // Flat themes shrink solid to nothing; soft themes contract and dim cleanly before the release ends.
  const closeShape = flat
    ? { size: keys([0, 1], [0.55, 0.25], [0.82, 0], [1, 0]) }
    : { size: keys([0, 1], [0.5, 0.32], [0.92, 0], [1, 0]), alpha: keys([0, 1], [0.68, 0.25], [0.95, 0]) };
  const closeParts = flat
    ? { size: keys([0, 1], [0.36, 0.18], [0.72, 0], [1, 0]) }
    : { size: keys([0, 1], [0.5, 0.34], [0.92, 0], [1, 0]), alpha: keys([0, 1], [0.68, 0.22], [0.95, 0]) };
  const closeLight = { alpha: keys([0, 1], [0.22, 0], [1, 0]) };
  const swellOff = keys([0, 1], [0.72, 0], [1, 0]);

  // ---- geometry in space ---------------------------------------------------------------------
  const orbQuad = halo * 1.15;
  const ringQuad = halo * 1.25;
  const poolQuad = halo * 1.15;
  const floorQuad = reach / 0.92;
  const cloudW = spread * 2;
  const cloudD = spread * 1.45;
  // Gravity that reaches the chosen sinking speed at terminal velocity (gravity / drag).
  const gravity = sink * DRAG;
  const stars = 4 + pulses;

  // ---- 1. Pool of pulsing light cast on the seabed below the floating orb --------------------
  fx.shape(seabedPool, {
    name: 'floorPool',
    space: 'ground',
    pos: [0, 0],
    size: poolQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.65,
    p: {
      radius: 0.74,
      swell: swellAt,
      wobble: calm ? 0.16 : 0.28,
      phase,
    },
    close: closeShape,
  });

  // ---- 2. Pulse ring rippling outward across the seabed -------------------------------------
  fx.shape(pulseWave, {
    name: 'floorPool',
    space: 'ground',
    pos: [0, 0],
    size: floorQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0.12 : 0.75,
    p: {
      radius: floorRingRadius,
      width: floorRingWidth,
      wobble: 0.36,
      lobes: 4,
      fade: floorRingFade,
      phase: phase + 0.37,
    },
    close: closeShape,
  });

  // ---- 3. Far sinking plankton cloud through the water volume --------------------------------
  // Three overlapping columns of motes: each is a disc in the 2D projection and a sphere in the floor
  // view, so the cloud keeps the same width in both and gains real depth back into the water.
  const farR = spread * 0.42;
  const farGap = spread * 0.5;
  for (let i = 0; i < 3; i += 1) {
    const cx = (i - 1) * farGap;
    const cz = (i - 1) * cloudD * 0.26;
    fx.sprites({
      name: 'plankton',
      sprite: 'mote',
      rate: rate * 0.28,
      life: [LIFE_MIN, LIFE_MAX],
      from: { shape: 'disc', r: farR, at: [cx, TOP] },
      flight: { from3d: { shape: 'sphere', at: [cx, TOP, cz], r: farR }, tilt: 0.26, dragZ: DRAG, flowZ: swirl * 0.35 },
      dir: -UP,
      spread: 0.6,
      speed: [0.08, 0.3],
      gravity,
      drag: DRAG,
      wobble: { amp: swirl * 0.45, freq: 1.25 },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * 0.85 * (0.35 + 0.65 * p.u),
      size: [0.032, 0.068],
      sizeOver: keys([0, 0.08], [0.14, 1], [0.78, 0.86], [1, 0]),
      color: ['core', 'primary', 'accent', 'secondary'],
      alpha: soft ? 0.9 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.85], [0.9, 0]),
      glow: flat ? 0.15 : 0.85,
      close: closeParts,
    });
  }

  // ---- 4. The pulsing light orb itself, holding its spot above the seabed --------------------
  fx.shape(underwaterPulse, {
    name: 'pulse',
    pos: [0, H, 0],
    size: orbQuad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0.12 : 0.9,
    p: {
      radius: 0.58,
      core: 0.4,
      rays: stars,
      rayLen: 0.86,
      rayWidth: 0.085,
      wobble: calm ? 0.25 : 0.55,
      swell: swellAt,
      phase,
    },
    close: {
      size: closeShape.size,
      alpha: flat ? undefined : closeShape.alpha,
      p: { swell: swellOff },
    },
  });

  // ---- 5. Pulse ring radiating from the orb through the water --------------------------------
  fx.shape(pulseWave, {
    name: 'pulse',
    pos: [0, H, 0],
    size: ringQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.12 : 0.85,
    p: {
      radius: camRingRadius,
      width: camRingWidth,
      wobble: calm ? 0.18 : 0.4,
      lobes: 5,
      fade: camRingFade,
      phase,
    },
    close: {
      size: closeShape.size,
      alpha: flat ? undefined : closeShape.alpha,
      p: { width: keys([0, 1], [0.5, 0], [1, 0]) },
    },
  });

  // ---- 6. Near plankton motes: bigger, brighter and closer to the viewer ---------------------
  const nearR = spread * 0.37;
  for (let i = 0; i < 2; i += 1) {
    const cx = (i - 0.5) * spread * 0.82;
    const cz = (i - 0.5) * cloudD * 0.62;
    fx.sprites({
      name: 'plankton',
      sprite: 'mote',
      rate: rate * 0.08,
      life: [LIFE_MIN, LIFE_MAX],
      from: { shape: 'disc', r: nearR, at: [cx, TOP] },
      flight: { from3d: { shape: 'sphere', at: [cx, TOP, cz], r: nearR }, tilt: 0.3, dragZ: DRAG, flowZ: swirl * 0.5 },
      dir: -UP,
      spread: 0.55,
      speed: [0.1, 0.34],
      gravity: gravity * 0.94,
      drag: DRAG,
      wobble: { amp: swirl * 0.5, freq: 1.1 },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * 1.05 * (0.4 + 0.6 * p.u),
      size: [0.05, 0.1],
      sizeOver: keys([0, 0.08], [0.14, 1], [0.78, 0.88], [1, 0]),
      color: ['primary', 'core', 'accent', 'secondary'],
      alpha: soft ? 0.92 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.66, 0.85], [0.88, 0]),
      glow: flat ? 0.18 : 0.95,
      close: closeParts,
    });
  }

  // ---- 7. Bright plankton glints twinkling through the sinking cloud -------------------------
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: rate * 0.12,
    life: [1, 2],
    from: { shape: 'box', w: cloudW * 0.86, h: 2.2, at: [0, H + 0.1] },
    dir: -UP,
    spread: 0.7,
    speed: [0.04, 0.22],
    gravity: gravity * 0.6,
    drag: DRAG * 1.1,
    wobble: { amp: swirl * 0.34, freq: 1.7 },
    depthOffset: (p) => (p.r[3] - 0.5) * spread * 1.3 + (p.r[1] - 0.5) * 0.35,
    size: [0.022, 0.052],
    sizeOver: keys([0, 0], [0.2, 1], [0.5, 0.4], [0.76, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.46, 0.4], [0.74, 1], [0.94, 0]),
    glow: flat ? 0.22 : 1,
    close: closeParts,
  });

  // ---- 8. Dynamic light from the pulsing orb, brightening on every heartbeat ---------------
  fx.light({
    name: 'pulse',
    pos: [0, H, 0],
    color: 'primary',
    intensity: (u) => (0.65 + 0.75 * swellAt(u)) * (0.55 + 0.45 * Math.min(1.5, halo / 1.05)),
    radius: 1.8 + 1.6 * halo,
    close: closeLight,
  });

  // ---- Audio --------------------------------------------------------------------------------
  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.9 });
  fx.sound('bubble', { loop: true, volume: 0.1, pitch: 0.85 });
  fx.sound('bubble', { when: 'stop', volume: 0.28, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.underwater-pulse',
  title: 'Underwater Pulse',
  category: 'water',
  use: 'Play in place for a bioluminescent underwater lure or reef light: a pulsing glow holds its spot above the seabed while a cloud of glowing plankton sinks around it.',
  find: {
    en: [
      'pulsing green light',
      'sinking underwater',
      'underwater pulse',
      'plankton cloud',
      'bioluminescent glow',
      'sinking plankton',
      'deep sea light',
      'underwater glow',
    ],
    zh: ['水下脉冲光', '下沉浮游生物', '水中绿光', '水下发光', '浮游生物云'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.55,
  center: [0, 1.05],
  extentMax: 3.05,
  elemental: true,
  kind: 'motes',
  objects: [],
  params: {
    pulses: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Pulse heartbeats per 4 s loop; rounded to a whole number so the loop never jumps.',
    },
    lightHeight: {
      default: 1.25,
      min: 0.85,
      max: 1.7,
      about: 'Height of the pulsing light above the seabed, in units; 1.25 floats about chest-high.',
    },
    haloSize: {
      default: 0.98,
      min: 0.7,
      max: 1.5,
      about: 'Radius of the glowing orb, its halo, light rays and the pool it casts on the seabed.',
    },
    waveReach: {
      default: 1.25,
      min: 0.85,
      max: 1.75,
      about: 'How far the pulse ring spreads across the seabed from the light, in units.',
    },
    plankton: {
      default: 180,
      min: 60,
      max: 300,
      about: 'Plankton born per second in the sinking cloud.',
    },
    spread: {
      default: 1.5,
      min: 0.9,
      max: 2.2,
      about: 'Half-width of the sinking plankton cloud, in units.',
    },
    sink: {
      default: 0.9,
      min: 0.35,
      max: 0.95,
      about: 'How fast the plankton cloud sinks, in units per second.',
    },
    swirl: {
      default: 0.45,
      min: 0,
      max: 1.1,
      about: 'Swirl and turbulence curling the sinking plankton cloud; 0 keeps a straight fall.',
    },
  },
  variants: {
    lure: {
      about: 'A bright green bioluminescent lure with dense glowing plankton and a quick, eager pulse.',
      colors: ['#7cff6b', '#178a4a', '#e8ffd4'],
      params: { pulses: 3, haloSize: 1.2, plankton: 300, sink: 0.58, swirl: 0.35 },
    },
    deep: {
      about: 'A slow, wide deep-sea pulse with sparse large plankton and heavy drifting swirl.',
      colors: ['#3fe0c8', '#0c2f66', '#d8fff4'],
      params: { pulses: 1, lightHeight: 1.45, haloSize: 1.35, waveReach: 1.7, plankton: 140, spread: 1.9, sink: 0.4, swirl: 0.9 },
    },
    bloom: {
      about: 'A plankton bloom: a dense sinking storm of motes with a brisk thrice-beating light.',
      params: { pulses: 3, plankton: 290, spread: 2.0, sink: 0.92, swirl: 1.0, haloSize: 0.95, waveReach: 1.7 },
    },
    mini: {
      about: 'A small, quiet shallow-water pulse with a tight pool and few slow plankton.',
      params: { pulses: 1, lightHeight: 0.95, haloSize: 0.72, waveReach: 1.15, plankton: 110, spread: 0.95, sink: 0.45, swirl: 0.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

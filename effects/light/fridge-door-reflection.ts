import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  applianceDoor,
  floorSpillGlow,
  specularSheen,
  warmHazeWisp,
  warmReflection,
} from '../../shapes/light-fridge-door-reflection.ts';

type Params =
  | 'doorWidth'
  | 'doorHeight'
  | 'flicker'
  | 'flickerRate'
  | 'reflectionSize'
  | 'drift'
  | 'sheenWidth'
  | 'spill'
  | 'motes'
  | 'haze'
  | 'glints';

const TAU = Math.PI * 2;
// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.6;
const UP = Math.PI / 2;

// Fixed harmonic recipe for the lamp-like gutter: slow swell with small faster flutters on top.
// All integer cycles per loop, so every seeded phase closes seamlessly at u = 0 and u = 1.
const HARMONICS = [1, 2, 3, 5, 7];
const WEIGHTS = [0.38, 0.26, 0.18, 0.12, 0.06];

/** Shared builder for the full and reduced-motion plays so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Seeded per play: flicker phases, drift phases, and brush offsets so two plays never match.
  const phases = [
    fx.rand.next() * TAU,
    fx.rand.next() * TAU,
    fx.rand.next() * TAU,
    fx.rand.next() * TAU,
    fx.rand.next() * TAU,
  ];
  const driftPhase = fx.rand.next() * TAU;
  const sheenPhase = fx.rand.next() * TAU;
  const hazePhase = fx.rand.next();
  const seedDoor = fx.rand.next();
  const seedReflection = fx.rand.next();
  const seedSheen = fx.rand.next();
  const seedSpill = fx.rand.next();
  const seedHaze = fx.rand.next();

  // ---- Flicker model: seeded periodic harmonic sum, shaped to a 0..1 raw value.
  const rate = Math.max(1, Math.min(3, Math.round(fx.p.flickerRate)));
  const rawFlicker = (u: number): number => {
    let s = 0;
    for (let i = 0; i < 5; i += 1) s += (WEIGHTS[i] as number) * Math.sin(TAU * (HARMONICS[i] as number) * rate * u + (phases[i] as number));
    return Math.pow(clamp01(0.5 + 0.5 * s), 1.35);
  };
  const depth = clamp01(fx.p.flicker) * (calm ? 0.35 : 1);
  // Peaks always reach 1 so the reflection stays bright; dips deepen with the flicker parameter.
  const levelAt = (u: number): number => clamp01(1 - depth * 0.72 * (1 - rawFlicker(u)));
  // Warmth of the hot heart follows the same gutter, softened in reduced motion.
  const heatAt = (u: number): number => clamp01(0.55 + depth * (rawFlicker(u) - 0.46) * 1.25);

  // ---- Geometry.
  const W = fx.p.doorWidth;
  const H = fx.p.doorHeight;
  const hw = W * 0.5;
  const hh = H * 0.5;
  const doorCY = hh;
  const doorQuadW = hw + 0.08;
  const doorQuadH = hh + 0.08;
  const doorQH = doorQuadH;
  const doorHalfW = hw / doorQH;
  const doorHalfH = hh / doorQH;

  // ---- Warm reflection patch, always inside the door face.
  const refSize = fx.p.reflectionSize;
  const refW = hw * 0.56 * refSize;
  const refH = hh * 0.50 * refSize;
  const refQuadW = refW * 1.10;
  const refQuadH = refH * 1.10;
  const spare = Math.max(0.01, hw - refQuadW - 0.03);
  const driftAmp = clamp01(fx.p.drift) * spare;
  const calmMotion = calm ? 0.32 : 1;
  const slideAt = (u: number): number => calmMotion * (0.72 * Math.sin(TAU * u + driftPhase) + 0.28 * Math.sin(TAU * 2 * u + driftPhase * 1.7));
  const reflCX = (u: number): number => driftAmp * slideAt(u);
  const reflCY = (u: number): number => H * 0.56 + 0.022 * calmMotion * Math.sin(TAU * u + driftPhase * 0.7);
  const reflPulse = (u: number): number => 1 + 0.055 * (levelAt(u) - 0.55) + 0.035 * (heatAt(u) - 0.5);

  // ---- Sliding brushed specular streak.
  const sheenW = hw * 0.58;
  const sheenH = hh * 0.86;
  const sheenSlide = (u: number): number => calmMotion * (0.70 * Math.sin(TAU * u + sheenPhase) + 0.30 * Math.sin(TAU * 2 * u + sheenPhase * 1.3));
  const sheenStrength = (u: number): number => clamp01(0.24 + 0.76 * levelAt(u) * (0.50 + 0.50 * heatAt(u)));

  // ---- Floor pool spilled in front of the door.
  const spill = fx.p.spill;
  const poolX = hw * 0.70 + spill * 0.52;
  const poolD = spill * 0.62;
  const poolCY = -(0.12 + spill * 0.34);
  const poolQuadW = poolX * 1.09;
  const poolQuadH = poolD * 1.17;

  // ---- Warm vapour wisp across the lower door.
  const hazeAmt = clamp01(fx.p.haze);
  const hazeW = hw * 0.72;
  const hazeH = H * 0.20;
  const hazeCY = H * 0.24;

  // ---- Closing curves: flat themes shrink solid to zero before the release ends; soft themes shrink and fade out.
  const shrinkShut = keys([0, 1], [0.08, 1.03], [0.58, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.34, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.72, 0], [1, 0]);
  const shapeClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.5, ease.in), alpha: fadeDim };

  // ---- 1. Brushed steel appliance door (the object part; games with their own fridge play `objects: false`).
  fx.shape(applianceDoor, {
    name: 'door',
    pos: [0, doorCY],
    size: [doorQuadW, doorQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.16,
    p: {
      halfW: doorHalfW,
      halfH: doorHalfH,
      seamY: -doorHalfH * 0.34,
      seed: seedDoor,
      lit: (u) => 0.20 + 0.62 * levelAt(u),
      brush: 0.62,
    },
    close: shapeClose,
  });

  // ---- 2. The warm flickering reflection smear on the door face, plus the warm light it throws.
  fx.shape(warmReflection, {
    name: 'reflection',
    pos: (u) => [reflCX(u), reflCY(u)],
    size: [(u) => refQuadW * reflPulse(u), (u) => refQuadH * reflPulse(u)],
    rot: (u) => 0.035 * calmMotion * Math.sin(TAU * u + driftPhase),
    color: 'secondary',
    color2: 'gold',
    color3: 'core',
    glow: flat ? 0 : 0.42,
    p: { level: levelAt, heat: heatAt, grain: 0.62, lean: 0.05, seed: seedReflection },
    close: shapeClose,
  });

  // ---- 3. Brushed steel specular streak sliding across the door, catching the warm flicker.
  fx.shape(specularSheen, {
    name: 'sheen',
    pos: (u) => [sheenSlide(u) * hw * 0.32, H * 0.56],
    size: [sheenW, sheenH],
    color: 'secondary',
    color2: 'gold',
    color3: 'core',
    glow: flat ? 0 : 0.60,
    p: {
      width: 0.15 * fx.p.sheenWidth,
      split: -0.34,
      strength: sheenStrength,
      grain: 0.55,
      reach: 0.9,
      seed: seedSheen,
    },
    close: shapeClose,
  });

  // ---- 4. Warm pool of reflected light spilled on the floor in front of the door (ground-space layer).
  fx.shape(floorSpillGlow, {
    name: 'floorSpill',
    space: 'ground',
    pos: [0, poolCY],
    size: [poolQuadW, poolQuadH],
    color: 'secondary',
    color2: 'gold',
    color3: 'core',
    glow: flat ? 0 : 0.64,
    p: { level: (u) => clamp01(0.40 + 0.60 * levelAt(u)), heat: heatAt, seed: seedSpill },
    close: shapeClose,
  });

  // ---- 5. Warm vapour drifting across the lower door: a volume box in 3D, its wisp shape elsewhere.
  if (hazeAmt > 0) {
    fx.volume({
      name: 'haze',
      material: 'holy',
      fallback: warmHazeWisp,
      dur: PERIOD,
      pos: (u) => [
        hw * 0.22 * calmMotion * (0.35 + 0.65 * hazeAmt) * Math.sin(TAU * u + driftPhase * 1.4),
        hazeCY + hazeH * 0.22 * calmMotion * Math.sin(TAU * u + sheenPhase),
      ],
      size: [hazeW * (0.86 + 0.14 * hazeAmt), hazeH * (0.86 + 0.14 * hazeAmt)],
      thickness: 0.6,
      density: flat ? 1 : (u) => (0.30 + 0.50 * hazeAmt) * (0.70 + 0.30 * levelAt(u)),
      turbulence: 0.85,
      flow: 0.5,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      glow: flat ? 0 : 0.40,
      alpha: flat ? 1 : (u) => clamp01(0.45 + 0.35 * hazeAmt * (0.6 + 0.4 * levelAt(u))),
      p: {
        phase: hazePhase,
        drift: 0.6 + 0.4 * hazeAmt,
        heat: heatAt,
        swell: (u) => hazeAmt * (0.78 + 0.22 * levelAt(u)),
        seed: seedHaze,
      },
      close: shapeClose,
    });
  }

  // ---- 6. Warm dust motes drifting in front of the door, emitted from a box volume with real buoyancy.
  const moteRate = fx.p.motes * fx.intensity;
  if (moteRate > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1.0],
      from3d: { shape: 'box', at: [0, H * 0.52, 0.26], w: W * 0.86, h: H * 0.82, d: 0.62 },
      dir: UP,
      spread: 1.15,
      tilt: 0.12,
      speed: [0.05 * k, 0.20 * k],
      gravity: -0.22,
      drag: 0.6,
      dragZ: 0.8,
      flow: { strength: calm ? 0.02 : 0.07, scale: 0.55, scroll: 0.6, z: 0.12 },
      size: [0.042, 0.082],
      sizeOver: keys([0, 0.35], [0.25, 1], [0.72, 0.8], [1, 0]),
      alphaOver: fade(0.1, 0.3),
      color: ['core', 'gold', 'secondary'],
      glow: flat ? 0 : 0.85,
      close: { size: shrinkFast },
    });
  }

  // ---- 7. Twinkling warm glints caught on the brushed steel face.
  const glintRate = fx.p.glints * fx.intensity * (calm ? 0.45 : 1);
  if (glintRate > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glintRate,
      life: [0.25, 0.5],
      from: { shape: 'box', w: W * 0.78, h: H * 0.74, at: [0, H * 0.52] },
      dir: UP,
      spread: 1.3,
      speed: [0.03, 0.14],
      gravity: -0.14,
      drag: 1.1,
      size: [0.055, 0.115],
      sizeOver: keys([0, 0.22], [0.18, 1], [0.76, 0.68], [1, 0]),
      alphaOver: fade(0.1, 0.28),
      color: ['core', 'gold', 'primary'],
      glow: flat ? 0 : 0.9,
      close: { size: shrinkFast },
    });
  }

  // ---- 8. Warm light thrown by the reflection onto its surroundings, in sync with the gutter.
  fx.light({
    name: 'reflection',
    pos: [0, H * 0.56],
    color: 'gold',
    intensity: (u) => 0.35 + 1.25 * levelAt(u),
    radius: Math.max(2.2, hw * 2.0),
  });

  // ---- Audio: the fridge's steady hum, plus one soft shimmer at the tallest flicker surge.
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.92 });
  let peakU = 0;
  let peakV = -1;
  for (let i = 0; i < 96; i += 1) {
    const u = (i + 0.5) / 96;
    const v = levelAt(u);
    if (v > peakV) { peakV = v; peakU = u; }
  }
  fx.sound('shimmer', { at: peakU * PERIOD, volume: 0.24, pitch: 1.06 });
}

export default defineEffect({
  id: 'light.fridge-door-reflection',
  title: 'Warm fridge door reflection',
  category: 'light',
  use: 'Place on a closed stainless fridge or freezer door when a warm lamp or candle flickers across it; stop it when the light steadies or goes out.',
  find: {
    en: [
      'warm flickering fridge door reflection',
      'fridge door reflection',
      'warm light flicker on fridge door',
      'appliance door reflection',
      'flickering lamp on stainless steel door',
      'fridge door warm glare',
      'kitchen fridge flicker',
      'freezer door reflection',
    ],
    zh: [
      '冰箱门上的暖色闪烁反光',
      '冰箱门反光闪烁',
      '不锈钢冰箱门暖光反射',
      '电器门上的暖色反光',
      '冰箱门反光',
      '冷柜门反光闪烁',
    ],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.95,
  center: [0, 1.10],
  extentMax: 2.65,
  elemental: true,
  kind: 'glow',
  objects: ['door'],
  params: {
    doorWidth: {
      default: 2.1,
      min: 1.6,
      max: 2.8,
      about: 'Full width of the appliance door in units.',
    },
    doorHeight: {
      default: 2.9,
      min: 2.1,
      max: 3.6,
      about: 'Full height of the appliance door in units.',
    },
    flicker: {
      default: 0.75,
      min: 0,
      max: 1,
      about: 'How strongly the warm reflection gutters and surges; 0 holds a steady glow.',
    },
    flickerRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'How many flicker surges pass per loop; rounded to a whole number.',
    },
    reflectionSize: {
      default: 1,
      min: 0.6,
      max: 1.4,
      about: 'Size of the warm reflection smear on the door face; 1 is the usual patch.',
    },
    drift: {
      default: 0.25,
      min: 0,
      max: 1,
      about: 'How far the reflection drifts side to side, as a share of the free door width; 0 keeps it in place.',
    },
    sheenWidth: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Width of the sliding brushed-steel specular streak; 1 is the usual glint.',
    },
    spill: {
      default: 0.55,
      min: 0.25,
      max: 0.9,
      about: 'Reach of the warm light pool spilled on the floor in front of the door, in units.',
    },
    motes: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm dust motes drifting in front of the door per second; 0 for none.',
    },
    haze: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Thickness of the warm vapour drifting across the lower door; 0 for none.',
    },
    glints: {
      default: 7,
      min: 0,
      max: 16,
      about: 'Twinkling glints caught on the brushed steel face per second; 0 for none.',
    },
  },
  variants: {
    candleGlow: {
      about: 'A deep amber candle gutter: strong slow flicker with thick warm haze and soft rising motes.',
      colors: ['#ff8f2b', '#3a2418', '#ffc46b', '#fff3d2'],
      params: { flicker: 1, flickerRate: 2, reflectionSize: 1.15, drift: 0.4, spill: 0.72, haze: 0.8, motes: 16, glints: 10 },
      speed: 0.85,
      glow: 0.96,
    },
    steadyDisplay: {
      about: 'A cold steady display lamp: almost no flicker, a slim bright streak, faint haze and only a few glints.',
      colors: ['#bfe4ff', '#2c4056', '#e8f6ff', '#ffffff'],
      params: { flicker: 0.06, flickerRate: 1, reflectionSize: 1.05, sheenWidth: 1.35, spill: 0.38, haze: 0.15, motes: 4, glints: 3, drift: 0.12 },
      speed: 1,
    },
    sodiumSurge: {
      about: 'A tired orange sodium street lamp battering the door: rapid hard surges, a wide smear, strong floor spill and busy motes.',
      colors: ['#ff7a14', '#46210f', '#ffb24a', '#fff0c4'],
      params: { flicker: 1, flickerRate: 3, reflectionSize: 1.3, drift: 0.55, sheenWidth: 1.15, spill: 0.85, haze: 0.75, motes: 20, glints: 13 },
      speed: 1.25,
      glow: 1.05,
    },
    frostFree: {
      about: 'An icy blue-white flicker with a narrow barging streak, dense cold vapour and lots of glittering glints.',
      colors: ['#7fd8ff', '#1c3850', '#d2f6ff', '#f6ffff'],
      params: { flicker: 0.8, flickerRate: 2, reflectionSize: 0.88, sheenWidth: 1.45, spill: 0.62, haze: 1, motes: 22, glints: 15 },
      speed: 0.9,
    },
    bareReflection: {
      about: 'The warm flickering reflection, streak, floor spill, vapour and motes alone, with the door hidden for your own appliance model.',
      colors: ['#ffa63a', '#7a4a22', '#ffd07a', '#fff6e0'],
      params: { reflectionSize: 1.18, drift: 0.35, sheenWidth: 1.2, spill: 0.75, haze: 0.6, motes: 12, glints: 9 },
      parts: { door: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import {
  awningCrankHousing,
  campervanCrankArm,
  ratchetClickSpark,
  ratchetGearPawl,
} from '../../shapes/ambient-campervan-awning-unroll.ts';

type Param =
  | 'clickRate'
  | 'ratchetGap'
  | 'housingSize'
  | 'crankLength'
  | 'dustRate'
  | 'dustFall'
  | 'stripeCount'
  | 'clickBurst';

/** Exact 2.0 s loop period: whole frames at 12 fps (pixel), 15 fps (toon), 30 fps and 60 fps. */
const PERIOD = 2.0;
const GROW = 0.24;
const RELEASE = 0.45;
const UP = Math.PI / 2;

function closeIn(e: number): number {
  if (e < 0.16) return 1 + 0.06 * ease.out(e / 0.16);
  return 1.06 * (1 - ease.in(Math.min(1, (e - 0.16) / 0.60)));
}

function buildAwning(fx: Fx<Param>, calm: boolean): void {
  const { ratchetGap, housingSize, crankLength, dustRate, dustFall, clickBurst } = fx.p;
  const revs = calm ? 1 : Math.max(1, Math.round(fx.p.clickRate));
  const stripeCount = Math.round(fx.p.stripeCount);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  // Teeth count matches the shader formula so click flashes & sound pulses stay in exact lockstep with the pawl.
  const gn = Math.max(0, Math.min(1, (ratchetGap - 0.4) / 1.4));
  const teeth = Math.round(11 - 5 * gn);
  const startAngle = 0.45;
  const housingSizeQ = housingSize * 1.06;
  const lift = 1.02 * housingSize;
  const zStep = fx.rand.range(0.18, 0.22) * housingSizeQ;
  const hubY = lift - 0.1 * housingSizeQ;
  const ratchetQ = housingSize * 0.98;
  const armReach = Math.max(0.46, Math.min(0.68, 0.42 + 0.22 * crankLength));
  const armQuad = housingSize * (0.98 + 0.34 * crankLength);
  const knobR = armReach * armQuad;
  const pawlPos: [number, number] = [0.54 * ratchetQ, hubY + 0.08 * ratchetQ];

  // Clean solid close curve for flat themes (no faint full-size ghost or pixel checker), soft fade-shrink for neon.
  const solidClose: Closing = flat
    ? { size: (e) => (closeIn(e) < 0.28 ? 0 : closeIn(e)) }
    : { size: (e) => (closeIn(e) < 0.05 ? 0 : closeIn(e)), alpha: (e) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.76))) };
  const shrinkSprites: Closing = { size: keys([0, 1], [0.42, 0]) };

  // Clockwise crank angle during the 2 s sustained loop: completes exact integer `revs` full turns so u=0 joins u=1.
  const crankAngle = (u: number): number => startAngle - u * TAU * revs;
  // Exact pawl-click pulse (1.0 right as each tooth drops into a ratchetGap valley at world angle 0.14 rad).
  const clickPulse = (u: number): number => {
    if (calm) return 0.45;
    const phase = (((0.14 - crankAngle(u)) * teeth) / TAU % 1 + 1) % 1;
    return 0.34 + 0.66 * Math.pow(1 - phase, 2.4);
  };

  // Solid bevelled cassette bar and cylindrical gearbox casing behind the upright painted faceplate.
  const cassetteGeo = {
    kind: 'extrude' as const, depth: 0.34, bevel: 0.04,
    outline: [
      [-0.76, 0.47], [0.76, 0.47], [0.82, 0.53], [0.82, 0.78],
      [0.76, 0.84], [-0.76, 0.84], [-0.82, 0.78], [-0.82, 0.53],
    ],
  } as const;
  const gearboxGeo = {
    kind: 'extrude' as const, depth: 0.26, bevel: 0.04,
    outline: Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [Math.cos(a) * 0.62, -0.1 + Math.sin(a) * 0.62] as const;
    }),
  };

  // ---- 1) Cast-metal campervan awning crank housing & striped roller cassette bar
  fx.mesh({
    name: 'housing', geometry: cassetteGeo, at: GROW, variation: 0,
    pos: [0, 0.17 * housingSizeQ, lift], size: housingSizeQ,
    color: 'primary', color2: 'secondary', color3: hiRole('housing'),
    rim: 0.55, fallback: 'none', close: solidClose,
  });
  fx.mesh({
    name: 'housing', geometry: gearboxGeo, at: GROW, variation: 0,
    pos: [0, 0.13 * housingSizeQ, lift], size: housingSizeQ,
    color: 'secondary', color2: 'primary', color3: hiRole('housing'),
    rim: 0.5, fallback: 'none', close: solidClose,
  });
  fx.shape(awningCrankHousing, {
    name: 'housing', facing: 'upright',
    loop: false,
    dur: GROW,
    pos: [0, lift, 0.015 * housingSizeQ],
    size: housingSizeQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('housing'),
    glow: 0.45,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.26 + 0.74 * ease.outBack(u),
      stripes: stripeCount,
      px,
    },
  });
  fx.shape(awningCrankHousing, {
    name: 'housing', facing: 'upright',
    at: GROW,
    pos: [0, lift, 0.015 * housingSizeQ],
    size: housingSizeQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('housing'),
    glow: 0.45,
    alpha: 1,
    p: {
      scale: 1,
      stripes: stripeCount,
      px,
    },
    close: solidClose,
  });

  // ---- 2) Exposed sawtooth ratchet wheel and spring-loaded pawl snapping into each ratchetGap valley
  fx.shape(ratchetGearPawl, {
    name: 'ratchet', facing: 'upright',
    loop: false,
    dur: GROW,
    pos: [0, hubY, zStep * 0.85],
    size: ratchetQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('ratchet'),
    glow: 0.55,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.26 + 0.74 * ease.outBack(u),
      angle: startAngle,
      gap: ratchetGap,
      px,
    },
  });
  fx.shape(ratchetGearPawl, {
    name: 'ratchet', facing: 'upright',
    at: GROW,
    pos: [0, hubY, zStep * 0.42],
    size: ratchetQ,
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    glow: 0.15,
    alpha: flat ? 1 : 0.72,
    p: {
      scale: 1,
      angle: crankAngle,
      gap: ratchetGap,
      px,
    },
    close: solidClose,
  });
  fx.shape(ratchetGearPawl, {
    name: 'ratchet', facing: 'upright',
    at: GROW,
    pos: [0, hubY, zStep * 0.92],
    size: ratchetQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('ratchet'),
    glow: 0.55,
    alpha: 1,
    p: {
      scale: 1,
      angle: crankAngle,
      gap: ratchetGap,
      px,
    },
    close: solidClose,
  });

  // ---- 3) Circular motion arc sweeping behind the revolving hand-crank knob
  const arcW = (0.065 + 0.03 * housingSize) * (flat ? 1.15 : 1);
  const arcColor: Role | readonly Role[] = own('crankArc')
    ? (soft ? ['secondary', 'primary'] : 'primary')
    : soft
      ? ['secondary', 'primary', 'accent']
      : 'accent';
  fx.ribbon({
    name: 'crankArc',
    at: GROW,
    path: (s, u) => {
      const head = crankAngle(u);
      const span = calm ? 0.55 : 0.72 + 0.14 * revs;
      const a = head + (1 - s) * span;
      return [Math.cos(a) * knobR, hubY + Math.sin(a) * knobR, zStep * (1.35 + 0.35 * s)];
    },
    width: arcW,
    taper: (s) => 0.15 + 0.85 * s,
    color: arcColor,
    alpha: flat ? 1 : 0.78,
    glow: 0.85,
    segments: 18,
    close: flat
      ? { size: keys([0, 1], [0.16, 0.55], [0.18, 0]), alpha: keys([0, 1], [0.16, 1], [0.18, 0]) }
      : { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
  });

  // ---- 4) Short steel crank arm & ergonomic handle knob turning steadily around the shaft
  fx.shape(campervanCrankArm, {
    name: 'crankArm', facing: 'upright',
    loop: false,
    dur: GROW,
    pos: [0, hubY, zStep * 1.85],
    size: armQuad,
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('crankArm'),
    glow: 0.45,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.26 + 0.74 * ease.outBack(u),
      angle: startAngle,
      reach: crankLength,
      px,
    },
  });
  fx.shape(campervanCrankArm, {
    name: 'crankArm', facing: 'upright',
    at: GROW,
    pos: [0, hubY, zStep * 1.38],
    size: armQuad,
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    glow: 0.15,
    alpha: flat ? 1 : 0.65,
    p: {
      scale: 1,
      angle: crankAngle,
      reach: crankLength,
      px,
    },
    close: solidClose,
  });
  fx.shape(campervanCrankArm, {
    name: 'crankArm', facing: 'upright',
    at: GROW,
    pos: [0, hubY, zStep * 1.85],
    size: armQuad,
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('crankArm'),
    glow: 0.45,
    alpha: 1,
    p: {
      scale: 1,
      angle: crankAngle,
      reach: crankLength,
      px,
    },
    close: solidClose,
  });

  // ---- 5) Mechanical pawl-click starburst popping at the pawl contact notch on every ratchet tooth snap
  if (clickBurst > 0) {
    const burstSize = (0.34 + 0.16 * housingSize) * (0.55 + 0.45 * clickBurst);
    fx.shape(ratchetClickSpark, {
      name: 'clickFlash', facing: 'upright',
      at: GROW,
      pos: [pawlPos[0], pawlPos[1], zStep * 1.15],
      size: burstSize,
      color: hiRole('clickFlash'),
      color2: 'primary',
      color3: 'secondary',
      glow: 0.9,
      alpha: flat ? 1 : 0.92,
      p: {
        pulse: clickPulse,
        px,
      },
      close: flat
        ? { size: keys([0, 1], [0.14, 1], [0.16, 0]) }
        : { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
    // Final locking click spark right at stop() while the pawl is still full size before the housing shrinks away.
    fx.shape(ratchetClickSpark, {
      name: 'clickFlash', facing: 'upright',
      when: 'stop',
      dur: 0.16,
      pos: [pawlPos[0], pawlPos[1], zStep * 1.15],
      size: burstSize * 1.15,
      color: hiRole('clickFlash'),
      color2: 'primary',
      color3: 'secondary',
      glow: 0.95,
      alpha: flat ? 1 : ramp(1, 0, ease.out),
      p: {
        pulse: ramp(1, 0, ease.outCubic),
        px,
      },
    });
  }

  // ---- 6) Tiny dust flecks jumping off the housing with every click and drifting down to the gravel under gravity
  const rate = dustRate > 0 ? Math.max(2, dustRate * fx.intensity) : 0;
  const fallG = 3.6 * dustFall;
  const dustColor: Role | readonly Role[] = own('dust')
    ? ['primary', 'secondary']
    : [hiRole('dust'), 'primary', 'secondary'];
  const dustSizeOver = flat ? keys([0, 0.45], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.8, 0.7], [1, 0.2]);
  const dustAlphaOver = flat ? undefined : fade(0.08, 0.32);

  if (rate > 0) {
    // Opening shake-loose puff as the handle first engages.
    fx.sprites({
      name: 'dust',
      loop: false,
      at: 0.06,
      emit: 0.12,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.35)),
      life: [0.45, 0.85],
      depthOffset: (p) => zStep + (p.r[3] - 0.5) * 1.1 * housingSizeQ * (0.4 + 0.7 * p.u),
      from: { shape: 'ring', r: 0.74 * housingSize, at: [0, hubY - 0.06 * housingSize] },
      dir: UP,
      spread: 2.5,
      speed: [0.75 * dustFall, 1.5 * dustFall],
      gravity: fallG,
      drag: 1.55,
      size: px > 0 ? [0.055, 0.09] : [0.055, 0.095],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      color: dustColor,
      glow: 0.75,
    });
    // Sustained stream: longest life (1.0 s) divides PERIOD (2.0 s) cleanly so baked loops join seamlessly.
    fx.sprites({
      name: 'dust',
      at: GROW,
      sprite: 'mote',
      rate,
      life: [0.45, 1.0],
      depthOffset: (p) => zStep + (p.r[3] - 0.5) * 1.2 * housingSizeQ * (0.4 + 0.8 * p.u),
      from: { shape: 'ring', r: 0.76 * housingSize, at: [0, hubY - 0.06 * housingSize] },
      dir: UP,
      spread: 2.5,
      speed: [0.75 * dustFall, 1.6 * dustFall],
      gravity: fallG,
      drag: 1.55,
      size: px > 0 ? [0.055, 0.092] : [0.055, 0.098],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.8 },
      color: dustColor,
      glow: 0.75,
      close: shrinkSprites,
    });
    // Final settling puff off the housing as the pawl locks on stop().
    fx.sprites({
      name: 'dust',
      when: 'stop',
      emit: 0.08,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.35)),
      life: [0.2, 0.34],
      depthOffset: (p) => zStep + (p.r[3] - 0.5) * 1.1 * housingSizeQ * (0.4 + 0.7 * p.u),
      from: { shape: 'ring', r: 0.72 * housingSize, at: [0, hubY - 0.06 * housingSize] },
      dir: UP,
      spread: 2.5,
      speed: [0.8 * dustFall, 1.5 * dustFall],
      gravity: fallG,
      drag: 1.55,
      size: px > 0 ? [0.055, 0.082] : [0.05, 0.088],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.25),
      color: dustColor,
      glow: 0.75,
    });
  }

  // ---- 7) Warm sunlit glint light pulsing subtly with the ratchet clicks
  fx.light({
    name: 'light',
    at: GROW,
    pos: [0.1 * housingSize, lift + 0.1 * housingSize],
    color: 'primary',
    radius: housingSize * 2.4,
    intensity: (u) => 0.45 + 0.35 * clickPulse(u),
    close: { alpha: (e) => 1 - ease.in(e) },
  });

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.04, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.06 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 1.2, volume: 0.45 });
  fx.sound('pop', { at: GROW, pitch: 1.45, volume: 0.55 });
  fx.sound('pop', { when: 'stop', pitch: 1.15, volume: 0.65 });
}

export default defineEffect({
  id: 'ambient.campervan-awning-unroll',
  title: 'Campervan Awning Unroll',
  category: 'ambient',
  objects: ['housing', 'ratchet', 'crankArm'],
  use: 'Play on the side of a campervan or camp trailer while cranking an awning out: a crank handle turns a clicking ratchet beneath a striped cassette as dust flecks fall to the gravel.',
  find: {
    en: ['campervan awning', 'crank handle', 'ratchet pawl', 'awning unroll', 'camp setup', 'hand crank', 'ratchet click', 'dusty gravel'],
    zh: ['房车遮阳棚', '手摇曲柄', '棘轮棘爪', '机械咔嗒', '露营搭建', '灰尘飘落'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.35,
  center: [0, 1.05],
  // At housingSize 1.65, crankLength 1.45, dustFall 1.8: crankArm quad reaches 2.43 from hub (-0.17) and falling dust reaches y ≈ -3.65 (3.40 below center).
  extentMax: 4.05,
  elemental: true,
  params: {
    clickRate: {
      default: 2, min: 1, max: 4,
      about: 'Full hand-crank revolutions every two seconds, driving the ratchet clicks; rounded to a whole number so the loop joins cleanly.',
    },
    ratchetGap: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Width and depth of the notches between ratchet teeth and the pawl snap throw: 0.4 is fine-toothed, 1.8 coarse and chunky.',
    },
    housingSize: {
      default: 1.28, min: 0.7, max: 1.65,
      about: 'Radius of the campervan awning gearbox housing and ratchet wheel, in units.',
    },
    crankLength: {
      default: 1, min: 0.65, max: 1.45,
      about: 'Reach of the short hand crank arm and handle grip relative to the housing radius.',
    },
    dustRate: {
      default: 22, min: 0, max: 48,
      about: 'Dust flecks shaken off the crank housing per second to drift down to the gravel: 0 for none.',
    },
    dustFall: {
      default: 1, min: 0.45, max: 1.8,
      about: 'How quickly and far the shaken dust flecks fall toward the gravel beneath the housing.',
    },
    stripeCount: {
      default: 3, min: 1, max: 5,
      about: 'Stripes painted along the awning roller cassette above the crank housing; rounded to a whole number.',
    },
    clickBurst: {
      default: 1, min: 0, max: 1.8,
      about: 'Size and punch of the metallic click tick where the pawl snaps against the ratchet: 0 for none.',
    },
  },
  variants: {
    vintageCamp: {
      about: 'Retro sunset-orange and cream five-stripe awning cranked at a leisurely pace with warm gravel dust.',
      colors: ['#ff7b3b', '#523829', '#ffe8ad'],
      params: { clickRate: 1, stripeCount: 5, dustRate: 30, ratchetGap: 1.3 },
    },
    coastalStripe: {
      about: 'Breezy seaside teal-and-sand campervan awning turning briskly with a long crank arm and fine ratchet teeth.',
      colors: ['#29c7c9', '#1e4266', '#f7f2d4'],
      speed: 1.25,
      params: { clickRate: 3, ratchetGap: 0.5, crankLength: 1.35, stripeCount: 4 },
    },
    rustyGearbox: {
      about: 'Weathered desert-ochre crank housing with chunky wide ratchet teeth, loud pawl snaps and heavy falling dust.',
      colors: ['#e0892b', '#5e2f18', '#ffd685'],
      speed: 0.85,
      params: { ratchetGap: 1.75, clickBurst: 1.65, dustRate: 44, dustFall: 1.5 },
      shake: 1.6,
    },
    midnightPitch: {
      about: 'Cool moonlit camp setup cranked quietly with a compact housing, subtle clicks and no crank motion arc.',
      colors: ['#5c8aff', '#232e59', '#d6e8ff'],
      params: { housingSize: 0.85, clickBurst: 0.45, dustRate: 10 },
      parts: { crankArc: { off: true } },
      volume: 0.6,
    },
    quickWind: {
      about: 'Fast pack-up cranking at top speed with bright metallic click ticks, long lever swing and minimal dust.',
      speed: 1.5,
      params: { clickRate: 4, crankLength: 1.35, clickBurst: 1.5, dustRate: 6 },
      pitch: 1.25,
    },
    spinningGearSparks: {
      about: 'Bare steel gear spinning fast with tiny glowing gold-orange sparks popping from the teeth and flying off.',
      colors: ['#8a99ad', '#343e4d', '#d0dae6'],
      speed: 1.45,
      glow: 1.55,
      params: { clickRate: 4, ratchetGap: 0.45, housingSize: 1.12, clickBurst: 1.75, dustRate: 48, dustFall: 1.25 },
      parts: {
        housing: { off: true },
        crankArm: { off: true },
        crankArc: { off: true },
        clickFlash: { colors: ['#ffe875', '#ff9514', '#e84800'], size: 0.95 },
        dust: { colors: ['#ffcf40', '#ff6600'], size: 0.62 },
      },
      pitch: 1.35,
    },
  },
  source: 'campervan-awning-unroll/campervan-crank-handle-ratchet',
  build(fx) {
    buildAwning(fx, false);
  },
  reduced(fx) {
    buildAwning(fx, true);
  },
});

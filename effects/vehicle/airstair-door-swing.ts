import { bump, clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { airstairDoorFrame, airstairDoorPanel } from '../../shapes/vehicle-airstair-door-swing.ts';

type Params =
  | 'swingAngle'
  | 'liftHeight'
  | 'hingeTilt'
  | 'doorSize'
  | 'swingSpeed'
  | 'cabinLight'
  | 'shadowDepth'
  | 'dust';

const DURATION = 1.25;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const swingMax = fx.p.swingAngle;
  const liftAmt = fx.p.liftHeight * 0.42;
  const hingeTilt = fx.p.hingeTilt;
  const S = fx.p.doorSize;
  const spd = fx.p.swingSpeed;
  const cabin = fx.p.cabinLight;
  const shadow = fx.p.shadowDepth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Mechanical phases: 1) unseat vertical lift, 2) smooth hinge-arm outward swing, 3) latch click & hold, 4) clean dissolve.
  const liftEnd = clamp01(0.22 / Math.pow(spd, 0.5));
  const swingEnd = Math.min(0.72, Math.max(liftEnd + 0.24, 0.62 / Math.pow(spd, 0.35)));
  const holdEnd = Math.min(0.79, Math.max(0.68, swingEnd + 0.08));
  const mainDur = DURATION * 0.92;
  const latchAt = mainDur * swingEnd;

  const quad = S * 1.48 * (0.92 + 0.08 * k);
  const pos: readonly [number, number] = [0.06 * S, 0.04 * S];

  const liftCurve = (u: number): number => ease.outCubic(clamp01(u / Math.max(liftEnd, 0.1)));
  const swingCurve = (u: number): number => {
    if (u <= liftEnd * 0.72) return 0;
    const t = clamp01((u - liftEnd * 0.72) / Math.max(swingEnd - liftEnd * 0.72, 0.18));
    return calm ? ease.outCubic(t) : ease.inOut(t);
  };
  const closeCurve = (u: number): number => {
    if (u <= holdEnd) return 0;
    return ease.inCubic(clamp01((u - holdEnd) / (0.96 - holdEnd)));
  };
  const latchFlashCurve = (u: number): number => {
    const dt = (u - swingEnd) / 0.14;
    if (dt < -0.15 || dt > 1.0) return 0;
    return Math.exp(-dt * dt * 8.0);
  };

  // Stop position of the swung door edge in effect units (for latch spark burst and swing ribbon).
  const swingDistX = 0.54 * Math.sin(swingMax * 0.85) + 0.1;
  const stopX = pos[0] + (-0.2 + swingDistX) * quad;
  const stopY = pos[1] + (liftAmt + hingeTilt * 0.45 * swingDistX) * quad;

  // ---- 1. Warm interior cabin doorway bloom (soft themes only, inside frame part)
  if (soft) {
    fx.shape(glow, {
      name: 'frame',
      at: 0.04,
      dur: mainDur * 0.9,
      pos: [pos[0] - 0.18 * quad, pos[1]],
      size: [quad * 0.72, quad * 0.84],
      color: 'primary',
      color2: 'accent',
      glow: 0.85,
      alpha: (u) => 0.42 * Math.min(1.5, cabin) * keys([0, 0], [0.22, 1], [holdEnd, 0.85], [0.96, 0])(u),
      p: { power: 1.85 },
    });
  }

  // ---- 2. Rounded cabin doorway frame, spilling interior light and sliding threshold shadow
  fx.shape(airstairDoorFrame, {
    name: 'frame',
    dur: mainDur,
    pos,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0.08,
    alpha: flat ? 1 : keys([0, 0.55], [0.06, 1], [holdEnd, 0.96], [0.96, 0]),
    p: {
      swing: swingCurve,
      lift: liftCurve,
      cabinLight: cabin,
      shadowDepth: shadow,
      close: closeCurve,
    },
  });

  // ---- 3. Lifting & swinging cabin door panel with porthole window, latch handle & articulated hinge arm
  fx.shape(airstairDoorPanel, {
    name: 'panel',
    dur: mainDur,
    pos,
    size: quad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.52 : 0.1,
    alpha: flat ? 1 : keys([0, 0.65], [0.05, 1], [holdEnd, 0.96], [0.96, 0]),
    p: {
      lift: liftCurve,
      liftAmt,
      swing: swingCurve,
      swingMax,
      hingeTilt,
      latchFlash: latchFlashCurve,
      close: closeCurve,
    },
  });

  // ---- 4. Air-disturbance arc ribbon sweeping behind the outer edge of the swinging door panel
  const arcAt = mainDur * liftEnd * 0.78;
  const arcDur = Math.max(0.28, mainDur * (swingEnd - liftEnd * 0.72) * 1.12);
  const arcW = (0.075 + 0.04 * Math.min(1.5, cabin)) * (calm ? 0.65 : 1) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'swingArc',
    at: arcAt,
    dur: arcDur,
    segments: 20,
    path: (s, u) => {
      const sw = ease.out(s);
      const ang = sw * swingMax;
      const dx = 0.54 * Math.sin(ang * 0.85) + 0.1 * sw;
      const dy = liftAmt + 0.055 * Math.sin(sw * Math.PI) + hingeTilt * 0.45 * dx;
      const x = pos[0] + (-0.2 + dx + 0.16 * (1 - 0.35 * sw)) * quad;
      const y = pos[1] + (dy + 0.16 * Math.sin(s * Math.PI) * (0.4 + 0.6 * u)) * quad;
      return [x, y];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.68)),
    tail: (u) => ease.inCubic(clamp01((u - 0.18) / 0.74)),
    width: (u) => arcW * keys([0, 0.25], [0.24, 1], [0.76, 0.55], [0.94, 0])(u),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.75,
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0.2], [0.15, 0.88], [0.75, 0.6], [0.94, 0]),
    glow: 0.82,
  });

  // ---- 5. Hydraulic seal-release mist puffing softly off the unseated door perimeter (negative buoyancy gravity)
  const puffSizeOver = pix ? keys([0, 0.4], [0.2, 1], [0.74, 0.6], [1, 0]) : keys([0, 0.3], [0.22, 1], [1, 0.25]);
  fx.sprites({
    name: 'sealMist',
    sprite: 'puff',
    at: 0.04,
    emit: Math.max(0.14, mainDur * liftEnd),
    count: Math.round(12 * fx.intensity),
    life: [0.28, 0.52],
    from: { shape: 'box', w: quad * 0.48, h: quad * 0.76, at: [pos[0] - 0.2 * quad, pos[1]] },
    dir: UP,
    spread: 2.5,
    speed: [0.45 * S, 1.05 * S],
    gravity: -1.15,
    drag: 2.6,
    size: [0.085, 0.155],
    sizeOver: puffSizeOver,
    alphaOver: pix ? undefined : fade(0.12, 0.42),
    color: ['secondary', 'primary'],
    glow: 0.35,
  });

  // ---- 6. Crisp metallic stop-latch lock sparks popping where the panel locks against its stop (positive gravity)
  const sparkSizeOver = pix ? keys([0, 0.55], [0.2, 1], [0.74, 0.55], [1, 0]) : fall(0.28);
  fx.sprites({
    name: 'latchSparks',
    sprite: 'spark',
    at: Math.max(0.15, latchAt - 0.03),
    emit: 0.08,
    count: Math.round(14 * fx.intensity),
    life: [0.18, 0.34],
    from: { shape: 'box', w: 0.16 * S, h: 0.42 * S, at: [stopX, stopY] },
    dir: 0,
    spread: 2.4,
    speed: [1.1 * S, 2.5 * S],
    gravity: 3.4,
    drag: 3.0,
    size: [0.052, 0.086],
    aspect: [2.2, 3.6],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: pix ? undefined : fade(0.06, 0.32),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 7. Sunlit apron dust motes stirred up from the seal and threshold (buoyant negative gravity; 0 for none)
  if (fx.p.dust >= 1) {
    const dustSizeOver = pix ? keys([0, 0.35], [0.18, 1], [0.72, 0.6], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0.22]);
    fx.sprites({
      name: 'gritDust',
      sprite: 'mote',
      at: 0.1,
      emit: 0.36,
      count: fx.p.dust * fx.intensity,
      life: [0.36, 0.58],
      from: { shape: 'box', w: quad * 0.92, h: quad * 0.45, at: [pos[0] + 0.08 * quad, pos[1] - 0.28 * quad] },
      dir: UP,
      spread: 2.2,
      speed: [0.3 * S, 0.85 * S],
      gravity: -0.95,
      drag: 2.0,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.5 },
      size: [0.055, 0.105],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      color: ['core', 'primary', 'accent'],
      glow: 1,
    });
  }

  // ---- 8. Spilling doorway light, stop-latch mechanical thump & boarding audio
  fx.light({
    name: 'light',
    dur: mainDur,
    pos: [pos[0] - 0.12 * quad, pos[1]],
    color: 'primary',
    intensity: (u) => 1.15 * Math.min(1.6, cabin) * bump(Math.min(0.65, swingEnd))(u),
    radius: S * 2.8 + 1,
  });

  if (!calm) {
    fx.feel({ at: latchAt, shake: 0.12, zoom: 0.022 });
  }
  fx.sound('whoosh', { at: 0.04, volume: 0.58, pitch: 0.82 + 0.18 * spd });
  fx.sound('sweep', { at: Math.max(0.1, arcAt), volume: 0.62, pitch: 0.78 + 0.2 * spd });
  fx.sound('hit', { at: latchAt, volume: 0.52, pitch: 1.35 });
}

export default defineEffect({
  id: 'vehicle.airstair-door-swing',
  title: 'Airstair Door Swing',
  category: 'vehicle',
  kind: 'peel',
  objects: ['frame', 'panel'],
  source: 'airstair-door-swing/airstair-door-lift-arc',
  use: 'An aircraft cabin door panel lifts off its rubber seat and swings outward on its hinge arm while casting a thin sliding shadow across the illuminated threshold; play at the fuselage doorway.',
  find: {
    en: [
      'airstair door',
      'cabin door',
      'aircraft hatch',
      'door swing',
      'hinge arm',
      'boarding door',
      'plane hatch',
      'threshold shadow',
    ],
    zh: ['机舱门', '登机梯门', '舱门开启', '铰链摆动', '飞机舱门', '门槛投影'],
  },
  events: ['chest.open', 'level.start', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0.15, 0.05],
  // At doorSize 2.0, swingAngle 1.65, liftHeight 0.34, hingeTilt 0.35 and dust 40, frame/panel quad (2.96) and latch sparks stay within 3.65 units.
  extentMax: 3.65,
  elemental: true,
  params: {
    swingAngle: {
      default: 1.15,
      min: 0.45,
      max: 1.65,
      about: 'How far outward in radians the hinge arm swings the cabin door panel toward its stop.',
    },
    liftHeight: {
      default: 0.16,
      min: 0.05,
      max: 0.34,
      about: 'How high the cabin door rises vertically off its seat before swinging outward, as a share of door height.',
    },
    hingeTilt: {
      default: 0.14,
      min: -0.35,
      max: 0.35,
      about: 'Upward or downward tilt of the hinge arm sweep arc in radians; negative dips the arc downward.',
    },
    doorSize: {
      default: 1.35,
      min: 0.75,
      max: 2,
      about: 'Half-height scale of the cabin doorway frame and swinging door panel in units.',
    },
    swingSpeed: {
      default: 1,
      min: 0.6,
      max: 1.65,
      about: 'How rapidly the door unseats, swings across the threshold and locks against its stop.',
    },
    cabinLight: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness of the warm interior cabin light spilling out across the doorway threshold.',
    },
    shadowDepth: {
      default: 0.75,
      min: 0.2,
      max: 1,
      about: 'Contrast and width of the thin shadow sliding across the threshold beneath the swinging door.',
    },
    dust: {
      default: 16,
      min: 0,
      max: 40,
      about: 'Sunlit apron dust motes stirred up from the door seal and threshold; 0 for none.',
    },
  },
  variants: {
    duskApron: {
      about: 'Warm evening boarding: amber cabin light spilling onto an indigo tarmac with a slow deliberate swing, deep threshold shadow and floating dust.',
      colors: ['#ffad42', '#26244f', '#ffe594', '#ffffff'],
      params: { swingSpeed: 0.72, cabinLight: 1.6, shadowDepth: 0.95, dust: 34 },
    },
    cargoHatch: {
      about: 'Heavy steel cargo bay hatch: wide-swinging, high-lifting cyan-slate door with brisk hydraulic travel and bold latch sparks.',
      colors: ['#74d8ff', '#28384d', '#d8f4ff', '#ffffff'],
      params: { doorSize: 1.75, swingAngle: 1.55, liftHeight: 0.3, swingSpeed: 1.35, hingeTilt: 0.22 },
      shake: 1.6,
    },
    quickBoard: {
      about: 'Compact commuter hatch: small, briskly opening door with muted cabin glow, no sweep arc and zero apron dust.',
      colors: ['#d6e4f2', '#3a4a63', '#8cc2ff', '#ffffff'],
      params: { doorSize: 0.9, swingSpeed: 1.55, cabinLight: 0.55, dust: 0 },
      parts: { swingArc: { off: true } },
    },
    frostGate: {
      about: 'Winter tarmac boarding: crisp ice-blue cabin spill with chilly seal mist, downward-tilted hinge sweep and lingering frost motes.',
      colors: ['#88e8ff', '#22456e', '#e0faff', '#ffffff'],
      params: { hingeTilt: -0.24, cabinLight: 1.4, dust: 28, swingSpeed: 0.85 },
      speed: 0.88,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

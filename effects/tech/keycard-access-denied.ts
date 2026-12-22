import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { deniedCross, deniedPulse, floorPool, rattleTicks, readerLed } from '../../shapes/tech-keycard-access-denied.ts';

type Params =
  | 'shake' | 'shakeFreq' | 'shakeTime' | 'cardSize' | 'readerSize'
  | 'markSize' | 'pulse' | 'spill' | 'sparks' | 'sparkSpeed';

// One play: the reader and the card pop in, the swipe is refused, the card rattles and the reader flashes red.
const DUR = 1.35;
const OPEN = 0.08;        // seconds the device and card take to pop in
const REJECT = 0.06;      // the refusal moment
const EXIT_TOP = 1.00;    // latest start of the closing shrink
const EXIT_END = 1.27;    // everything is gone by here
// 5.625 Hz: reads as a rattle in 60 fps and lands on alternating sides in the 12 and 15 fps stepped themes.
const BASE_FREQ = 5.625;

// 3D layout in effect units: x right, height above the floor, z toward the viewer.
const READER_X = -0.50;
const READER_Y = 0.66;
const READER_AWAY = 0.30;   // the reader stands behind the effect plane: z = -0.30
const READER_W = 0.34;
const READER_H = 0.56;
const READER_D = 0.10;
const READER_BEVEL = 0.022;
const PANEL_W = 0.25;
const PANEL_H = 0.47;
const PANEL_D = 0.04;
const PANEL_AWAY = READER_AWAY - READER_D / 2 - PANEL_D / 2 + 0.004;
const SLOT_W = 0.068;
const SLOT_H = 0.34;
const SLOT_D = 0.016;
const SLOT_DX = 0.105;
const SLOT_DY = -0.015;
const SLOT_AWAY = PANEL_AWAY - PANEL_D / 2 - SLOT_D / 2 + 0.004;
const LED_DX = -0.100;
const LED_DY = 0.310;
const LED_AWAY = PANEL_AWAY - PANEL_D / 2 - 0.016;

const CARD_X = 0.30;
const CARD_Y = 0.66;
// 0.268 x height puts the flat 2D projection of this solid exactly at its 3D height.
const CARD_AWAY = 0.177;
const CARD_W = 0.52;
const CARD_H = 0.335;
const CARD_D = 0.055;
const CARD_BEVEL = 0.016;
const STRIPE_W = CARD_W * 0.97;
const STRIPE_H = CARD_H * 0.17;
const STRIPE_D = 0.014;
const CHIP_W = CARD_W * 0.16;
const CHIP_H = CARD_H * 0.17;
const CHIP_D = 0.014;

const CONTACT_X = -0.30;
const CONTACT_Y = 0.64;
const PULSE_AWAY = PANEL_AWAY - PANEL_D / 2 - 0.006;
const MARK_AWAY = CARD_AWAY - CARD_D / 2 - 0.06;
const TICK_AWAY = CARD_AWAY - CARD_D / 2 - 0.03;

const TICK_W = CARD_W * 1.52;
const TICK_H = CARD_H * 1.24;
const TICK_ASPECT = TICK_W / TICK_H;
const TICK_EDGE = CARD_W / TICK_W;

type Pt = readonly [number, number];

/** Counter-clockwise rounded rectangle outline for the extruded solid parts. */
function roundRect(hw: number, hh: number, r: number, n: number): readonly Pt[] {
  const out: [number, number][] = [];
  const centres: readonly [number, number][] = [[hw - r, hh - r], [-hw + r, hh - r], [-hw + r, -hh + r], [hw - r, -hh + r]];
  for (let c = 0; c < 4; c++) {
    const [cx, cy] = centres[c]!;
    for (let i = 0; i <= n; i++) {
      const a = (c + i / n) * Math.PI * 0.5;
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return out;
}

/** Plain rectangle outline (counter-clockwise). */
function rect(hw: number, hh: number): readonly Pt[] {
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
}

// Immutable solid descriptors: the geometry and its flat silhouette are cached together by the engine.
const READER_BODY = { kind: 'extrude', outline: roundRect(READER_W, READER_H, 0.075, 3), depth: READER_D, bevel: READER_BEVEL } as const;
const READER_PANEL = { kind: 'extrude', outline: roundRect(PANEL_W, PANEL_H, 0.05, 2), depth: PANEL_D, bevel: 0.008 } as const;
const READER_SLOT = { kind: 'extrude', outline: roundRect(SLOT_W, SLOT_H, 0.06, 2), depth: SLOT_D } as const;
const CARD_BODY = { kind: 'extrude', outline: roundRect(CARD_W, CARD_H, 0.07, 3), depth: CARD_D, bevel: CARD_BEVEL } as const;
const CARD_STRIPE = { kind: 'extrude', outline: rect(STRIPE_W, STRIPE_H), depth: STRIPE_D } as const;
const CARD_CHIP = { kind: 'extrude', outline: roundRect(CHIP_W, CHIP_H, 0.02, 1), depth: CHIP_D, bevel: 0.003 } as const;

/** Shared builder for the full play and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { shake, shakeFreq, shakeTime, cardSize: cS, readerSize: rS, markSize, pulse, spill, sparks, sparkSpeed } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Seed: which side the rattle starts on, the rest tilt and the spark fan bias.
  const phase0 = fx.rand.next() * TAU;
  const restTilt = (fx.rand.next() - 0.5) * 0.09;
  const fanBias = (fx.rand.next() - 0.5) * 0.45;

  const rattleT = Math.max(0.2, shakeTime);
  const shakeEnd = REJECT + rattleT;
  const exitA = Math.min(EXIT_TOP, shakeEnd + 0.06);
  const exitB = EXIT_END;
  const span = Math.max(0.05, exitB - exitA);
  const freq = BASE_FREQ * shakeFreq;

  // ---- Timing curves over u 0..1 (the whole play).
  const propScale = (u: number): number => {
    const t = u * DUR;
    if (t < OPEN) return 0.30 + 0.70 * ease.outBack(clamp01(t / OPEN));
    if (t <= exitA) return 1;
    const s = 1 - ease.in(clamp01((t - exitA) / span));
    return flat && s < 0.12 ? 0 : s;
  };
  const alive = (u: number): number => {
    const t = u * DUR;
    if (t < OPEN) return clamp01(t / OPEN);
    if (t <= exitA) return 1;
    return flat ? 1 : 1 - ease.in(clamp01((t - exitA) / span));
  };

  // ---- Card shake: a hard jolt off the reader, then a damped side-to-side rattle about its rest spot.
  const shakeAt = (t: number): { dx: number; dy: number; dz: number; roll: number; yaw: number } => {
    const dt = t - REJECT;
    if (dt <= 0 || dt >= rattleT) return { dx: 0, dy: 0, dz: 0, roll: restTilt, yaw: 0 };
    const x = dt / rattleT;
    const env = Math.pow(1 - x, 1.35);
    const calmK = calm ? 0.16 : 1;
    const w = TAU * freq * dt + phase0;
    const s = Math.sin(w);
    const kick = Math.exp(-dt * 14) * calmK;
    const amp = shake * calmK;
    return {
      dx: amp * (env * s + 0.42 * kick),
      dy: amp * 0.20 * env * Math.sin(w + 1.1) - amp * 0.08 * kick,
      dz: amp * 0.50 * kick,
      roll: restTilt + amp * (1.15 * env * Math.sin(w + 0.35) + 0.50 * kick),
      yaw: amp * (-0.85 * env * s - 0.30 * kick),
    };
  };

  const rattleAt = (t: number): { swing: number; power: number } => {
    const dt = t - REJECT;
    if (dt <= 0 || dt >= rattleT) return { swing: 0, power: 0 };
    const x = dt / rattleT;
    const w = TAU * freq * dt + phase0;
    return { swing: Math.cos(w), power: Math.pow(1 - x, 1.35) };
  };

  // ---- Card child parts: a card-local offset (right, away, up) carried by the shake and the card's turn.
  const cardChild = (lx: number, ly: number, lz: number): ((u: number) => Vec3) => (u) => {
    const t = u * DUR;
    const s = shakeAt(t);
    const sc = propScale(u) * cS;
    const ca = Math.cos(s.yaw), sa = Math.sin(s.yaw), cb = Math.cos(s.roll), sb = Math.sin(s.roll);
    // World basis columns of the card solid in ground space: right, away and up.
    const ox = (lx * cb * ca - ly * sa + lz * sb * ca) * sc;
    const oy = (lx * -sb + lz * cb) * sc;
    const oz = (lx * -cb * sa - ly * ca - lz * sb * sa) * sc;
    const wx = CARD_X + s.dx + ox;
    const wy = CARD_Y + s.dy + oy;
    const wz = -CARD_AWAY + s.dz + oz;
    return [wx, -wz, wy];
  };

  // ---- 1. Red light pool on the floor under the refused reader, with one expanding floor ripple.
  const ringDur = Math.min(0.62, Math.max(0.32, exitA - REJECT - 0.10));
  fx.shape(floorPool, {
    name: 'floorPool',
    space: 'ground',
    pos: [CONTACT_X + 0.04, 0.02, 0.012],
    size: (u) => spill * k * (flat ? (propScale(u) > 0.2 ? 1 : 0) : 1),
    color: 'bad',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : (u) => alive(u),
    glow: soft ? 0.3 : 0,
    p: {
      alive: (u) => {
        const t = u * DUR;
        if (t < REJECT) return 0.25;
        const dt = t - REJECT;
        const lift = dt < 0.12 ? ease.out(clamp01(dt / 0.12)) : 1;
        return (0.35 + 0.65 * lift) * (flat ? (propScale(u) > 0.2 ? 1 : 0) : alive(u));
      },
      ring: (u) => {
        const rt = (u * DUR - REJECT) / ringDur;
        return 0.12 + 0.56 * ease.outCubic(clamp01(rt));
      },
      ringW: 0.13,
      ringLive: (u) => {
        const rt = (u * DUR - REJECT) / ringDur;
        if (rt <= 0 || rt >= 1) return 0;
        if (flat) return rt < 0.72 ? 1 : 0;
        return rt < 0.45 ? 1 : 1 - ease.in((rt - 0.45) / 0.55);
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Rejection pulse rings around the card slot (behind the card, in front of the reader face).
  const pulseDur = Math.min(0.5, Math.max(0.24, exitB - REJECT - 0.12));
  fx.shape(deniedPulse, {
    name: 'deniedPulse',
    at: REJECT,
    dur: pulseDur,
    pos: [CONTACT_X, CONTACT_Y, -PULSE_AWAY],
    facing: 'upright',
    size: (u) => pulse * k * (flat && u > 0.86 ? 0 : 1),
    color: 'bad',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : (u) => (u >= 0.92 ? 0 : 1 - ease.in(clamp01((u - 0.45) / 0.47))),
    glow: soft ? 0.5 : 0,
    p: {
      radius: (u) => 0.14 + 0.68 * ease.outCubic(clamp01(u)),
      width: (u) => 0.15 * (1 - u * 0.86),
      inner: 0.55,
      bloom: (u) => 1 - u * 0.55,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Reader housing, sensor panel and card slot: solid extruded slabs standing in front of the door plane.
  const readerMeshPos: Vec3 = [READER_X, READER_AWAY, READER_Y];
  fx.mesh({
    name: 'reader',
    geometry: READER_BODY,
    pos: readerMeshPos,
    size: (u) => propScale(u) * rS,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.3,
    emissive: soft ? 0.06 : 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'reader',
    geometry: READER_PANEL,
    pos: [READER_X, PANEL_AWAY, READER_Y] as Vec3,
    size: (u) => propScale(u) * rS,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.24,
    emissive: soft ? 0.05 : 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'reader',
    geometry: READER_SLOT,
    pos: [READER_X + SLOT_DX * rS, SLOT_AWAY, READER_Y + SLOT_DY * rS] as Vec3,
    size: (u) => propScale(u) * rS,
    color: 'dark',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.15,
    fallback: 'none',
  });

  // ---- 4. Reader status lamp: flares red on refusal and spills red light over the panel.
  const ledX = READER_X + LED_DX * rS;
  const ledY = READER_Y + LED_DY * rS;
  const ledLit = (u: number): number => {
    const t = u * DUR;
    const base = t < REJECT - 0.01 ? 0.12
      : t < REJECT + 0.05 ? 0.12 + 0.88 * ease.out(clamp01((t - (REJECT - 0.01)) / 0.06))
      : 0.72 + 0.28 * Math.abs(Math.sin(TAU * 2.8 * (t - REJECT) + phase0));
    return base * alive(u);
  };
  fx.shape(readerLed, {
    name: 'reader',
    pos: [ledX, ledY, -LED_AWAY] as Vec3,
    facing: 'upright',
    size: (u) => 0.46 * rS * propScale(u),
    color: 'bad',
    color2: 'core',
    color3: 'bad',
    glow: soft ? 0.85 : 0,
    p: { lens: 0.17, ring: 0.52, lit: ledLit, solid: flat ? 1 : 0 },
  });

  // ---- 5. Keycard body and its front details: solid extruded slabs shaking in front of the reader.
  fx.mesh({
    name: 'card',
    geometry: CARD_BODY,
    pos: (u) => {
      const s = shakeAt(u * DUR);
      return [CARD_X + s.dx, CARD_AWAY - s.dz, CARD_Y + s.dy];
    },
    size: (u) => propScale(u) * cS,
    tilt: (u) => shakeAt(u * DUR).roll,
    rot: (u) => shakeAt(u * DUR).yaw,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.34,
    emissive: soft ? 0.08 : 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'card',
    geometry: CARD_STRIPE,
    pos: cardChild(0, -(CARD_D / 2 + STRIPE_D / 2 - 0.003), -CARD_H * 0.40),
    size: (u) => propScale(u) * cS,
    tilt: (u) => shakeAt(u * DUR).roll,
    rot: (u) => shakeAt(u * DUR).yaw,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.2,
    fallback: 'none',
  });
  fx.mesh({
    name: 'card',
    geometry: CARD_CHIP,
    pos: cardChild(-CARD_W * 0.56, -(CARD_D / 2 + CHIP_D / 2 - 0.003), CARD_H * 0.40),
    size: (u) => propScale(u) * cS,
    tilt: (u) => shakeAt(u * DUR).roll,
    rot: (u) => shakeAt(u * DUR).yaw,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.3,
    emissive: soft ? 0.05 : 0,
    fallback: 'none',
  });

  // ---- 6. Vibration dashes trailing the shaking card: flick out on the side the card just left.
  fx.shape(rattleTicks, {
    name: 'rattle',
    pos: (u) => {
      const t = u * DUR;
      const s = shakeAt(t);
      return [CARD_X + s.dx, CARD_Y + s.dy, -TICK_AWAY];
    },
    facing: 'upright',
    rot: (u) => -shakeAt(u * DUR).roll,
    size: [(u) => TICK_W * cS * propScale(u), (u) => TICK_H * cS * propScale(u)],
    color: 'bad',
    color2: 'core',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.3 : 0,
    p: {
      aspect: TICK_ASPECT,
      edge: TICK_EDGE,
      swing: (u) => rattleAt(u * DUR).swing,
      power: (u) => rattleAt(u * DUR).power,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 7. Denied cross emblem: pops in hard on the refusal with a hot core, pulses with the rattle, shrinks away.
  const markEnd = Math.min(DUR - 0.04, exitA + 0.10);
  const markLen = Math.max(0.18, markEnd - REJECT);
  fx.shape(deniedCross, {
    name: 'deniedMark',
    at: REJECT - 0.01,
    dur: Math.min(DUR - (REJECT - 0.01), markLen + 0.01),
    pos: [CONTACT_X + 0.16, CONTACT_Y + 0.04, -MARK_AWAY],
    facing: 'upright',
    size: (u) => {
      const t = REJECT - 0.01 + u * Math.min(DUR - (REJECT - 0.01), markLen + 0.01);
      const dt = t - REJECT;
      if (dt < 0) return 0;
      const inS = ease.outBack(clamp01(dt / 0.11));
      const pulseS = 1 + 0.05 * Math.sin(TAU * BASE_FREQ * shakeFreq * dt + phase0);
      const outT = clamp01((t - (markEnd - 0.24)) / 0.24);
      const s = markSize * k * inS * pulseS * (1 - ease.in(outT));
      return flat && s < 0.06 ? 0 : s;
    },
    color: 'bad',
    color2: 'core',
    color3: 'bad',
    alpha: 1,
    glow: soft ? 0.6 : 0,
    p: { arm: 0.62, thick: 0.145, ring: 0.84, ringW: 0.052, solid: flat ? 1 : 0 },
  });

  // ---- 8. Rejection sparks spat off the reader slot and card edge, spread through space.
  if (sparks > 0) {
    const spEmit = 0.06;
    const spLifeLo = 0.20;
    const spLifeHi = 0.44;
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: REJECT,
      count: sparks * k,
      emit: spEmit,
      life: [spLifeLo, spLifeHi],
      from: { shape: 'line', from: [CONTACT_X - 0.02, CONTACT_Y - 0.14], to: [CONTACT_X + 0.04, CONTACT_Y + 0.20] },
      flight: { from3d: { shape: 'sphere', at: [CONTACT_X, CONTACT_Y, -PULSE_AWAY], r: 0.13 }, tilt: 0.4, dragZ: 1.2, flowZ: 0.06 },
      dir: 0.05 + fanBias,
      spread: 2.6,
      speed: [0.9 * sparkSpeed, 1.85 * sparkSpeed],
      gravity: 3.6,
      drag: 2.8,
      size: [0.05 * k, 0.095 * k],
      aspect: [1.8, 3.1],
      rot: 'velocity',
      velocityStretch: calm ? undefined : { amount: 0.45, max: 3 },
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [1, 0]) : fade(0.04, 0.35),
      alphaOver: pix ? undefined : fade(0.05, 0.42),
      depthOffset: (p) => (p.r[3] - 0.5) * 0.28 * p.u,
      color: ['core', 'bad', 'accent'],
      glow: 0.95,
    });
    fx.sprites({
      name: 'sparks',
      sprite: 'flare',
      at: REJECT,
      count: Math.max(2, Math.round(sparks * 0.16 * k)),
      emit: 0.05,
      life: [0.11, 0.22],
      from: { shape: 'disc', r: 0.07, at: [ledX, ledY] },
      flight: { from3d: { shape: 'sphere', at: [ledX, ledY, -LED_AWAY - 0.01], r: 0.05 }, tilt: 0.3, dragZ: 2, flowZ: 0.04 },
      speed: [0.15, 0.45],
      drag: 4,
      size: [0.036 * k, 0.066 * k],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.3], [0.2, 1], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      spin: calm ? undefined : [-2.5, 2.5],
      color: ['core', 'bad', 'accent'],
      glow: 1,
    });
  }

  // ---- 9. Reader lamp light, split-second click and rejection buzzer.
  fx.light({
    name: 'reader',
    pos: [ledX, ledY, -LED_AWAY] as Vec3,
    dur: exitB,
    color: 'bad',
    radius: 1.5 * rS,
    intensity: (u) => {
      const t = u * exitB;
      if (t < REJECT) return 0.18;
      const dt = t - REJECT;
      const flash = 1.35 * Math.exp(-dt * 3.2) + 0.5 * Math.exp(-dt * 0.9);
      return flash * alive(u);
    },
  });

  fx.sound('click', { at: 0.01, volume: 0.4, pitch: 1.25 });
  fx.sound('zap', { at: REJECT, volume: 0.5, pitch: 0.72 });
  fx.sound('hum', { at: REJECT, volume: 0.34, pitch: 0.58 });
  if (!calm) fx.feel({ at: REJECT, shake: 0.05, hitstop: 20, zoom: 0.012 });
}

export default defineEffect({
  id: 'tech.keycard-access-denied',
  title: 'Keycard Access Denied',
  category: 'tech',
  use: 'A door reader refuses a keycard swipe: the plastic card jolts back and rattles side to side while the reader lamp flips red and a denied cross flares; place it at the reader.',
  find: {
    en: ['keycard access denied', 'card rejected', 'keycard shake', 'swipe rejected', 'door reader denied', 'badge denied', 'access rejection', 'rfid refused', 'card reader error', 'locked out'],
    zh: ['门禁拒绝', '刷卡失败', '房卡被拒', '读卡器拒绝', '卡片抖动', '门禁红光', '认证失败', '禁止通行'],
  },
  events: ['ui.error'],
  timing: 'once',
  duration: DUR,
  extent: 1.5,
  center: [0, 0.34],
  extentMax: 2.2,
  elemental: true,
  kind: 'jolt',
  objects: ['reader', 'card'],
  params: {
    shake: {
      default: 0.17, min: 0.05, max: 0.36,
      about: 'How far the card jolts and rattles side to side on the refusal, in units.',
    },
    shakeFreq: {
      default: 1, min: 0.55, max: 1.7,
      about: 'Rattle speed as a multiple of the base shake frequency.',
    },
    shakeTime: {
      default: 0.62, min: 0.32, max: 0.95,
      about: 'How many seconds the card keeps shaking before it settles.',
    },
    cardSize: {
      default: 1, min: 0.72, max: 1.32,
      about: 'Scale of the solid plastic keycard.',
    },
    readerSize: {
      default: 1, min: 0.72, max: 1.32,
      about: 'Scale of the door card reader plate, panel, slot and lamp.',
    },
    markSize: {
      default: 0.40, min: 0.24, max: 0.64,
      about: 'Half-size of the red denied cross emblem, in units.',
    },
    pulse: {
      default: 1.02, min: 0.62, max: 1.5,
      about: 'Half-size the rejection pulse rings spread out to, in units.',
    },
    spill: {
      default: 0.62, min: 0.42, max: 0.92,
      about: 'Half-size of the red light pool the refused reader throws on the floor, in units.',
    },
    sparks: {
      default: 16, min: 0, max: 36,
      about: 'Rejection sparks spat off the card edge and reader slot; 0 for none.',
    },
    sparkSpeed: {
      default: 2.2, min: 1.3, max: 3.6,
      about: 'Fastest rejection spark speed, in units per second.',
    },
  },
  variants: {
    harshBuzz: {
      about: 'A hard, fast buzz with a bigger cross, a wider shake and a dense spark spit; pick for a loud refusal.',
      params: { shake: 0.30, shakeFreq: 1.45, shakeTime: 0.78, markSize: 0.58, sparks: 30, sparkSpeed: 3.2 },
    },
    gentleNudge: {
      about: 'A soft, small shake with a modest cross and only a few sparks; pick for a quiet inline error.',
      params: { shake: 0.09, shakeFreq: 0.75, shakeTime: 0.42, markSize: 0.34, pulse: 0.78, sparks: 6, sparkSpeed: 1.8 },
    },
    deniedRed: {
      about: 'A full crimson alarm palette with a broad cross, a wide floor spill and more sparks; pick for a main door.',
      colors: ['#ff2b3a', '#4a1018', '#ffb347'],
      params: { markSize: 0.52, shake: 0.24, sparks: 24, spill: 0.88, pulse: 1.2 },
    },
    quickSnap: {
      about: 'A short sharp single jolt that settles fast with a compact ring; pick for a small lock or turnstile.',
      params: { shake: 0.22, shakeFreq: 1.35, shakeTime: 0.32, pulse: 0.8, markSize: 0.40, sparks: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

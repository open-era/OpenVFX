import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  odometerCarryWave,
  odometerDrums,
  odometerHousing,
  odometerRatchet,
} from '../../shapes/ui-combo-counter-climb.ts';

type Params =
  | 'digitCount'
  | 'rollSpeed'
  | 'carryDelay'
  | 'housingScale'
  | 'jolt'
  | 'vernierTicks'
  | 'carryCascade'
  | 'sparks';

const DURATION = 1.4;
const BODY_DUR = 1.34;
const SPAN_X = 0.58;
const SPAN_Y = 0.54;

/** Short damped impulse centred at `t0`, for each mechanical ratchet notch click. */
function clickImpulse(u: number, t0: number, width: number): number {
  const x = (u - t0) / width;
  if (x <= 0 || x >= 1) return 0;
  return Math.sin(x * Math.PI) * (1 - x * 0.45);
}

/** Shared builder for both normal and reduced-motion (`calm = true`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const digits = Math.round(fx.p.digitCount);
  const cascade = Math.min(digits, Math.round(fx.p.carryCascade));
  const scale = fx.p.housingScale;
  const jolt = calm ? 0 : fx.p.jolt;
  const ticks = fx.p.vernierTicks;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;

  // World half-size of the brass odometer casing, growing cleanly with digitCount and housingScale.
  const bodyHalfW = (0.38 + 0.24 * digits) * scale;
  const bodyHalfH = 0.66 * scale;
  const quadW = bodyHalfW / SPAN_X;
  const quadH = bodyHalfH / SPAN_Y;

  // Carry cascade timing in normalized body U (0..1 over BODY_DUR).
  const startU = 0.09;
  const rollU = Math.min(0.38, Math.max(0.08, 0.22 / fx.p.rollSpeed));
  const delayU = Math.min(0.18, fx.p.carryDelay / BODY_DUR);
  const cascadeSpanU = (cascade - 1) * delayU + rollU;
  const lockU = Math.min(0.76, startU + cascadeSpanU * 0.92);
  const lockAt = lockU * BODY_DUR;

  // Overall envelope: crisp pop-in, solid hold through the carry cascade, then clean shrink-out before DURATION.
  const bodyScale = (u: number): number => {
    if (u < 0.09) return 0.25 + 0.75 * ease.outBack(u / 0.09);
    if (u > 0.82) {
      const t = clamp01((u - 0.82) / 0.16);
      const s = 1 - ease.in(t);
      return flat && s < 0.2 ? 0 : s;
    }
    // Subtle mechanical punch on lock-in.
    const lockPop = clickImpulse(u, lockU, 0.14) * 0.07 * (0.4 + 0.6 * jolt);
    return 1 + lockPop;
  };
  const bodyAlpha = flat ? 1 : keys([0, 0.2], [0.06, 1], [0.84, 1], [0.98, 0]);

  // Mechanical ratchet kick & tilt impulse as each carrying drum catches its pawl.
  const bodyPos = (u: number): Vec2 => {
    if (jolt <= 0) return [0, 0];
    let kickY = 0;
    let kickX = 0;
    for (let i = 0; i < cascade; i += 1) {
      const imp = clickImpulse(u, startU + i * delayU, 0.12);
      kickY += imp * 0.095 * scale * jolt;
      kickX -= imp * 0.032 * scale * jolt;
    }
    const lockKick = clickImpulse(u, lockU, 0.16) * 0.12 * scale * jolt;
    return [kickX, kickY + lockKick];
  };
  const bodyRot = (u: number): number => {
    if (jolt <= 0) return 0;
    let tilt = 0;
    for (let i = 0; i < cascade; i += 1) {
      const imp = clickImpulse(u, startU + i * delayU, 0.13);
      const dir = i % 2 === 0 ? 1 : -1;
      tilt += imp * dir * 0.048 * jolt;
    }
    return tilt;
  };

  const sizeW = (u: number): number => quadW * bodyScale(u);
  const sizeH = (u: number): number => quadH * bodyScale(u);

  // ---- 1. Celebratory lock-in pulse ring behind the odometer
  const pulseW = bodyHalfW * 1.48;
  const pulseH = bodyHalfH * 1.95;
  const pulseDur = Math.min(0.42, Math.max(0.24, DURATION - lockAt - 0.06));
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: lockAt, dur: pulseDur, size: [pulseW, pulseH],
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.42, 0.94, ease.outCubic), width: keys([0, 0.11 * chunk], [0.72, 0.035 * chunk], [0.88, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: lockAt, dur: pulseDur, size: [pulseW, pulseH],
      color: 'accent', color2: 'core', glow: 0.85, alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.42, 0.94, ease.outCubic), width: ramp(0.12, 0.025, ease.out), bloom: 0.75 },
    });
  }

  // ---- 2. Cylindrical rolling digit drums (0..9 carrying right-to-left)
  fx.shape(odometerDrums, {
    name: 'drums', dur: BODY_DUR, pos: bodyPos, size: [sizeW, sizeH], rot: bodyRot,
    color: 'secondary', color2: 'core', color3: 'accent', glow: soft ? 0.25 : 0, alpha: bodyAlpha,
    p: {
      digits,
      cascade,
      startU,
      rollU,
      delayU,
      ticks,
      spanX: SPAN_X,
      spanY: SPAN_Y,
      lightBg,
    },
  });

  // ---- 3. Machined brass vernier odometer housing & bezel dividers
  fx.shape(odometerHousing, {
    name: 'housing', dur: BODY_DUR, pos: bodyPos, size: [sizeW, sizeH], rot: bodyRot,
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.14 : 0, alpha: bodyAlpha,
    p: { digits, ticks, spanX: SPAN_X, spanY: SPAN_Y },
  });

  // ---- 4. Protruding right-side toothed ratchet gear & top vernier index pointer
  fx.shape(odometerRatchet, {
    name: 'ratchet', dur: BODY_DUR, pos: bodyPos, size: [sizeW, sizeH], rot: bodyRot,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.35 : 0, alpha: bodyAlpha,
    p: {
      digits,
      cascade,
      startU,
      rollU,
      delayU,
      ticks,
      spanX: SPAN_X,
      spanY: SPAN_Y,
    },
  });

  // ---- 5. Luminous right-to-left carry ripple & final brass lock-in polish gleam
  const sweepCurve = (u: number): number => clamp01((u - startU) / Math.max(0.12, lockU - startU));
  const gleamCurve = (u: number): number => clamp01((u - lockU) / 0.22);
  fx.shape(odometerCarryWave, {
    name: 'carryWave', dur: BODY_DUR, pos: bodyPos, size: [sizeW, sizeH], rot: bodyRot,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.85 : 0.1, alpha: bodyAlpha,
    p: { sweep: sweepCurve, gleam: gleamCurve, spanX: SPAN_X, spanY: SPAN_Y, strength: ticks },
  });

  // ---- 6. Ratchet click sparks (falling under real gravity) & celebratory rising combo motes
  if (fx.p.sparks > 0) {
    const sparkCount = fx.p.sparks * k;
    const sparkSizeOver = pix
      ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0])
      : flat
        ? keys([0, 0.4], [0.2, 1], [0.72, 0.55], [0.73, 0])
        : keys([0, 0.3], [0.18, 1], [1, 0.15]);
    const sparkAlphaOver = flat ? undefined : fade(0.05, 0.35);

    // Crisp brass ratchet click sparks firing off the right-side gear wheel and falling with gravity.
    fx.sprites({
      name: 'sparks', at: startU * BODY_DUR, sprite: 'spark',
      count: sparkCount * 0.55, emit: Math.min(0.45, Math.max(0.08, (lockU - startU) * BODY_DUR)),
      life: [0.26, 0.44],
      from: { shape: 'line', from: [bodyHalfW * 0.88, -bodyHalfH * 0.25], to: [bodyHalfW * 1.12, bodyHalfH * 0.4] },
      dir: 0.48, spread: calm ? 0.6 : 1.55, speed: [2.0 * scale, 3.8 * scale], gravity: 5.2, drag: 1.3,
      size: [0.068 * scale, 0.118 * scale], aspect: [1.8, 3.4],
      sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });

    // Buoyant celebratory motes lifting above the odometer as the carried total locks in.
    fx.sprites({
      name: 'sparks', at: lockAt, sprite: 'mote',
      count: sparkCount * 0.45, emit: 0.08,
      life: [0.28, Math.min(0.48, Math.max(0.3, DURATION - lockAt - 0.06))],
      from: { shape: 'box', w: bodyHalfW * 1.7, h: bodyHalfH * 0.5, at: [0, bodyHalfH * 0.4] },
      dir: Math.PI / 2, spread: calm ? 0.35 : 0.95, speed: [0.75 * scale, 1.75 * scale], gravity: -1.25, drag: 1.1,
      size: [0.068 * scale, 0.118 * scale],
      sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  // ---- 7. Warm combo light pulsing on carry lock-in
  fx.light({
    name: 'light', dur: BODY_DUR, color: 'primary',
    intensity: (u) => (0.55 + 0.9 * clickImpulse(u, lockU, 0.26)) * (u > 0.8 ? clamp01((1 - u) / 0.2) : 1),
    radius: bodyHalfW * 2.4,
  });

  // ---- Audio & camera feel: ratchet click, staggered carry click, and crisp combo lock-in chime
  fx.feel({ at: startU * BODY_DUR, shake: 0.06 * fx.p.jolt, zoom: 0.015 });
  fx.feel({ at: lockAt, shake: 0.11 * fx.p.jolt, zoom: 0.025 });
  fx.sound('hit', { at: startU * BODY_DUR, volume: 0.42, pitch: 1.45 });
  if (cascade >= 2) {
    fx.sound('pop', { at: (startU + delayU) * BODY_DUR, volume: 0.38, pitch: 1.3 });
  }
  fx.sound('coin', { at: lockAt, volume: 0.72, pitch: 1.08 });
}

export default defineEffect({
  id: 'ui.combo-counter-climb',
  title: 'Combo Counter Climb',
  category: 'ui',
  kind: 'hud',
  objects: ['housing', 'ratchet'],
  source: 'combo-counter-climb/vernier-odometer-carry',
  use: 'A brass vernier odometer clicks its rightmost drum past nine and carries the notch up the row; play at the HUD combo counter or above a target when a hit streak climbs.',
  find: {
    en: ['combo counter', 'odometer', 'vernier counter', 'hit streak', 'score roll', 'tally climb', 'mechanical counter', 'carry digits'],
    zh: ['连击计数', '机械里程表', '游标计数器', '连击攀升', '数字滚动', '进位计数'],
  },
  events: ['combo', 'score.gain', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 4.8,
  elemental: true,
  params: {
    digitCount: {
      default: 4, min: 2, max: 6,
      about: 'Number of mechanical digit drums across the brass odometer row; rounded to a whole number.',
    },
    rollSpeed: {
      default: 1.0, min: 0.45, max: 2.2,
      about: 'Speed at which each notched drum rolls upward to its next numeral.',
    },
    carryDelay: {
      default: 0.14, min: 0.05, max: 0.28,
      about: 'Seconds between one drum passing nine and the next drum to its left catching the carry.',
    },
    housingScale: {
      default: 1.0, min: 0.6, max: 1.55,
      about: 'Overall size of the brass vernier odometer housing and rolling drums.',
    },
    jolt: {
      default: 1.0, min: 0.2, max: 2.2,
      about: 'Mechanical ratchet recoil kick and tilt impulse on each carry notch.',
    },
    vernierTicks: {
      default: 1.0, min: 0.25, max: 2.0,
      about: 'Prominence of the fine vernier scale ticks, brass rivets and active carry sweep.',
    },
    carryCascade: {
      default: 3, min: 1, max: 5,
      about: 'How many rightmost drums roll over in sequence during the carry; clamped to digitCount.',
    },
    sparks: {
      default: 16, min: 0, max: 36,
      about: 'Brass ratchet click sparks and rising celebratory combo motes; 0 for none.',
    },
  },
  variants: {
    brassVintage: {
      about: 'Classic antique brass vernier odometer in warm amber gold, bronze drums and crimson index needle.',
      colors: ['#e5a93c', '#5c3c1e', '#ff5938'],
      speed: 0.85,
      params: { digitCount: 4, rollSpeed: 0.8, carryDelay: 0.18, vernierTicks: 1.6, sparks: 12 },
    },
    overdrive: {
      about: 'High-speed electric-cyan and magenta arcade odometer rolling six drums across a five-digit cascade.',
      colors: ['#00e5ff', '#2b1e5a', '#ff2d95'],
      speed: 1.3,
      params: { digitCount: 6, carryCascade: 5, rollSpeed: 1.9, carryDelay: 0.08, jolt: 1.8, sparks: 34 },
    },
    miniTick: {
      about: 'Compact two-digit pocket tally with a brisk single-notch click and light recoil for fast hits.',
      colors: ['#63e6be', '#244759', '#ffe066'],
      params: { digitCount: 2, carryCascade: 1, housingScale: 0.7, jolt: 0.6, sparks: 8 },
    },
    clockwork: {
      about: 'Precision silver-steel chronometer with fine vernier graduations, five drums and no sparks or pulse ring.',
      colors: ['#a8c5e5', '#34495e', '#4dd8ff'],
      params: { digitCount: 5, carryCascade: 4, vernierTicks: 1.9, rollSpeed: 1.15, sparks: 0 },
      parts: { pulse: { off: true } },
    },
    scorePulse: {
      about: 'Four score digits bounce and flash together as the last digit ticks up.',
      colors: ['#30ffce', '#05081a', '#ffca48'],
      params: { digitCount: 4, carryCascade: 1, rollSpeed: 2.2, jolt: 2.1, housingScale: 1.4, vernierTicks: 0.35, sparks: 4 },
      parts: {
        housing: { off: true }, ratchet: { off: true }, carryWave: { off: true },
        pulse: { size: 0.85 }, sparks: { size: 0.5 },
      },
    },
    jackpotRoll: {
      about: 'Oversized celebratory gold-and-emerald odometer with heavy mechanical jolt and rich bursting sparks.',
      colors: ['#ffd43b', '#1b5e43', '#51cf66'],
      params: { digitCount: 4, carryCascade: 4, housingScale: 1.35, jolt: 2.0, carryDelay: 0.12, sparks: 32 },
    },
    floatingLedger: {
      about: 'Floating parchment-and-leather book ledger counter whose indigo-bound drums tick up smoothly with gilded ink, a soft halo and rising motes.',
      colors: ['#e8d3a1', '#2b2552', '#e5a83a'],
      speed: 0.9,
      params: { digitCount: 4, rollSpeed: 1.05, carryDelay: 0.2, housingScale: 1.1, jolt: 0.35, vernierTicks: 0.45, sparks: 14 },
      parts: { pulse: { size: 1.2 }, sparks: { size: 1.15 } },
    },
    rankClimb: {
      about: 'Compact three-digit gold-rimmed navy leaderboard rank ticker whose drums step up a place with a green climb flash.',
      colors: ['#ffc93c', '#2f5388', '#3ee68a'],
      speed: 1.2,
      params: { digitCount: 3, carryCascade: 2, rollSpeed: 1.7, carryDelay: 0.08, housingScale: 0.9, jolt: 0.8, vernierTicks: 0.35, sparks: 6 },
      parts: { ratchet: { off: true }, carryWave: { off: true }, sparks: { size: 0.7 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

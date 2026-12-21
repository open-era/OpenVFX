import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  metronomeCase,
  metronomeHub,
  metronomePulse,
  metronomeRod,
  metronomeScale,
  metronomeWeight,
} from '../../shapes/metronome-slider-creep.ts';

type Params = 'size' | 'steps' | 'swing' | 'climb' | 'blockSize' | 'pulse' | 'sparks';

const DURATION = 2.8;
// The case, scale ticks and pulse share one square quarter-frame, half-size CASE_R units.
const CASE_K = 1.07;
const CASE_R = 1.35 * CASE_K;
const NOTCH_R = 1.35;
const PIVOT_Y = -0.74;
const ROD_LEN = 1.80;
const START_FRAC = 0.34;
const ROD_SIZE_X = 0.16;
const ROD_SIZE_Y = 0.93;
const WEIGHT_R = 0.24;
const HUB_R = 0.33;
const PULSE_R = 0.32;
const FIRST_TICK = 0.20;
const LAST_TICK = 2.05;
const STEP_TIME = 0.12;
const FLASH_DECAY = 0.34;
const CONTINUE = 0.30;

/** Tick times in effect seconds, quickening as the slider creeps up the rod. */
function tickTimes(steps: number): number[] {
  const n = Math.max(1, Math.round(steps));
  const times: number[] = [FIRST_TICK];
  if (n <= 1) return times;
  const gaps: number[] = [];
  let sum = 0;
  for (let i = 0; i < n - 1; i += 1) {
    const w = 1 - 0.5 * (i / Math.max(1, n - 2));
    gaps.push(w);
    sum += w;
  }
  const span = LAST_TICK - FIRST_TICK;
  let t = FIRST_TICK;
  for (let i = 0; i < n - 1; i += 1) {
    t += (span * (gaps[i] ?? 1)) / sum;
    times.push(t);
  }
  return times;
}

/** Pendulum angle in radians: it arrives at an extreme on each tick, alternating sides. */
function armAngle(t: number, ticks: number[], amp: number): number {
  const first = ticks[0] ?? FIRST_TICK;
  if (t <= first) return amp * Math.cos(Math.PI * clamp01(t / Math.max(first, 1e-4)));
  for (let i = 0; i < ticks.length; i += 1) {
    const start = ticks[i] ?? 0;
    const next = ticks[i + 1];
    const a0 = i % 2 === 1 ? amp : -amp;
    if (next === undefined) {
      return a0 * Math.cos(Math.PI * clamp01((t - start) / CONTINUE));
    }
    if (t <= next) {
      const p = clamp01((t - start) / Math.max(next - start, 1e-4));
      return a0 * Math.cos(Math.PI * p);
    }
  }
  return 0;
}

/** Staircase progress 0..1 of the slider along the rod: one quick creep at every tick. */
function creepProgress(t: number, ticks: number[], stepTime: number): number {
  const n = Math.max(1, ticks.length);
  let p = 0;
  for (let i = 0; i < n; i += 1) {
    const dt = t - (ticks[i] ?? 0);
    if (dt >= 0) p = Math.max(p, (i + ease.outCubic(clamp01(dt / stepTime))) / n);
  }
  return Math.min(1, p);
}

/** Latest tick's side and decaying sparkle strength at time t. */
function beatState(t: number, ticks: number[]): { side: number; ageP: number; decay: number } {
  let idx = -1;
  for (let i = 0; i < ticks.length; i += 1) {
    if (t >= (ticks[i] ?? Infinity)) idx = i;
  }
  if (idx < 0) return { side: 0, ageP: 1, decay: 0 };
  const ageP = clamp01((t - (ticks[idx] ?? 0)) / FLASH_DECAY);
  return {
    side: idx % 2 === 0 ? -1 : 1,
    ageP,
    decay: ageP >= 1 ? 0 : Math.pow(1 - ageP, 1.5),
  };
}

/** Position of the slider on the rod at time t, before the effect's size scale. */
function weightPosAt(t: number, ticks: number[], amp: number, climb: number, stepTime: number): Vec2 {
  const p = creepProgress(t, ticks, stepTime);
  const frac = START_FRAC + climb * p;
  const a = armAngle(t, ticks, amp);
  const along = frac * ROD_LEN;
  return [along * Math.sin(a), PIVOT_Y + along * Math.cos(a)];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { size, steps, swing, climb, blockSize, pulse, sparks } = fx.p;
  const S = size * Math.sqrt(fx.intensity);
  const amp = swing * (calm ? 0.35 : 1);
  const ticks = tickTimes(steps);
  const n = ticks.length;
  const divisions = n;

  const grow = (u: number): number => 0.82 + 0.18 * ease.outCubic(clamp01(u / 0.05));
  const shrink = (u: number): number => (u <= 0.88 ? 1 : 1 - ease.inOut(clamp01((u - 0.88) / 0.105)));
  const place = (u: number): number => S * grow(u) * shrink(u);
  const timeOf = (u: number): number => u * DURATION;

  // 1. Wooden cabinet.
  fx.shape(metronomeCase, {
    name: 'case', dur: DURATION, size: u => CASE_R * place(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
  });

  // 2. Scale ticks that light up as the slider climbs past them.
  const lowUv = (PIVOT_Y + START_FRAC * ROD_LEN) / NOTCH_R;
  const highUv = (PIVOT_Y + (START_FRAC + climb) * ROD_LEN) / NOTCH_R;
  fx.shape(metronomeScale, {
    name: 'scale', dur: DURATION, size: u => CASE_R * place(u),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.5,
    p: {
      divisions,
      low: lowUv,
      high: highUv,
      lit: u => Math.floor(creepProgress(timeOf(u), ticks, STEP_TIME) * divisions + 1e-6) + 1,
    },
  });

  // 3. Swinging pendulum rod, clipped by the pivot hub.
  const rodPos = (u: number): Vec2 => {
    const a = armAngle(timeOf(u), ticks, amp);
    const mid = ROD_LEN * 0.5;
    const k = place(u);
    return [mid * Math.sin(a) * k, (PIVOT_Y + mid * Math.cos(a)) * k];
  };
  fx.shape(metronomeRod, {
    name: 'arm', dur: DURATION,
    size: [u => ROD_SIZE_X * place(u), u => ROD_SIZE_Y * place(u)] as const,
    pos: rodPos,
    rot: u => -armAngle(timeOf(u), ticks, amp),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.28,
  });
  const hubSize = (u: number): number => {
    const s = HUB_R * place(u);
    return s < 0.065 ? 0 : s;
  };
  fx.shape(metronomeHub, {
    name: 'arm', dur: DURATION, size: hubSize,
    pos: u => [0, PIVOT_Y * place(u)] as const,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.42,
  });

  // 4. The weight block creeping up the rod in steps, glowing on each tick.
  fx.shape(metronomeWeight, {
    name: 'weight', dur: DURATION,
    size: u => WEIGHT_R * blockSize * place(u),
    pos: u => {
      const w = weightPosAt(timeOf(u), ticks, amp, climb, STEP_TIME);
      const k = place(u);
      return [w[0] * k, w[1] * k] as const;
    },
    rot: u => -armAngle(timeOf(u), ticks, amp),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.42,
    p: { pulse: u => beatState(timeOf(u), ticks).decay * (calm ? 0.65 : 1) },
  });

  // 5. A sparkle at the arm tip on every tick.
  fx.shape(metronomePulse, {
    name: 'beatFlash', dur: DURATION,
    size: u => {
      const st = beatState(timeOf(u), ticks);
      return PULSE_R * pulse * S * shrink(u) * (0.65 + 0.5 * ease.outCubic(st.ageP));
    },
    pos: u => {
      const st = beatState(timeOf(u), ticks);
      const k = place(u);
      const reach = ROD_LEN + 0.1;
      const side = st.side === 0 ? 0 : st.side;
      return [side * reach * Math.sin(amp) * k, (PIVOT_Y + reach * Math.cos(amp)) * k] as const;
    },
    alpha: u => {
      const st = beatState(timeOf(u), ticks);
      return st.ageP >= 1 ? 0 : Math.pow(1 - st.ageP, 1.4);
    },
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
  });

  // 6. Glints of light flicked off the slider at every tick.
  const perTick = Math.max(2, Math.round((sparks * fx.intensity) / n));
  for (let i = 0; i < n; i += 1) {
    const at = ticks[i] ?? 0;
    const side = i % 2 === 0 ? -1 : 1;
    const wp = weightPosAt(at + 0.05, ticks, amp, climb, STEP_TIME);
    fx.sprites({
      name: 'glints', at, sprite: 'spark', count: perTick, life: [0.32, 0.5],
      from: { shape: 'disc', r: 0.06 * S, at: [wp[0] * S, wp[1] * S] },
      dir: Math.PI / 2 - side * 0.35, spread: 1.9,
      speed: [0.9 * S, 2.3 * S], gravity: 3.2, drag: 2.0,
      size: [0.05 * S, 0.085 * S], aspect: [1.6, 2.6], rot: 'velocity',
      sizeOver: fall(0.25), alphaOver: fall(0.14, ease.out),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  // 7. A wooden tick for every beat, alternating pitch by side.
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    fx.sound('tick', { at: ticks[i] ?? 0, pitch: side < 0 ? 0.93 : 1.18, volume: calm ? 0.3 : 0.42 });
  }
}

export default defineEffect({
  id: 'tech.metronome-slider-creep',
  title: 'Metronome slider creeping upward',
  category: 'tech',
  use: 'Place on a metronome prop when its slider weight creeps upward tick by tick and the tempo quickens.',
  find: {
    en: [
      'metronome slider creeping upward',
      'metronome weight slides up the rod',
      'tempo quickening metronome',
      'pendulum tick weight climbing',
      'metronome arm slider rising',
    ],
    zh: ['节拍器滑块向上爬', '节拍器配重上移', '节拍器逐渐加速', '摆锤刻度上升'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.2,
  kind: 'jolt',
  objects: ['case', 'arm'],
  params: {
    size: { default: 1, min: 0.7, max: 1.3, about: 'Overall size of the metronome in world units.' },
    steps: { default: 6, min: 4, max: 10, about: 'Number of ticks in the play and steps the slider climbs.' },
    swing: { default: 0.24, min: 0.14, max: 0.3, about: 'Swing angle of the pendulum arm from upright, in radians.' },
    climb: { default: 0.40, min: 0.24, max: 0.46, about: 'How far up the arm the slider creeps, in arm lengths.' },
    blockSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the weight block clamped on the arm.' },
    pulse: { default: 1, min: 0.5, max: 1.6, about: 'Size and strength of the sparkle at each tick.' },
    sparks: { default: 16, min: 4, max: 36, about: 'Glints of light flicked off the slider across the play.' },
  },
  variants: {
    allegro: {
      about: 'A bright, brisk metronome with a taller climb and sharp quick ticks.',
      speed: 1.35,
      colors: ['#ffb84d', '#c9482c', '#63e0ff'],
      params: { steps: 9, swing: 0.26, climb: 0.46 },
    },
    largo: {
      about: 'A slow, heavy metronome with a wide lazy swing and deep cool colours.',
      speed: 0.72,
      colors: ['#8fb8ff', '#33427a', '#ffd27a'],
      params: { steps: 5, swing: 0.29, blockSize: 1.2, climb: 0.34 },
    },
    pocket: {
      about: 'A tiny pocket metronome for small icons and quiet screens.',
      scale: 0.7,
      params: { steps: 5, blockSize: 0.9, sparks: 8, pulse: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

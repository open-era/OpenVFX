import { clamp01, defineEffect, ease, fall, keys, TAU, type Fx } from '../../core/index.ts';
import { stuckClamp, stuckFill, stuckHead, stuckTrack } from '../../shapes/stuck-progress.ts';

type Param = 'length' | 'thickness' | 'stall' | 'advance' | 'jitter' | 'rate' | 'ticks' | 'grip' | 'flecks';

const DURATION = 2.4;
/** Bar radius inside the track quad, in normalized y units (leaves room for the ink rim and glow). */
const BAR_NORM = 0.7;
const PAD_NORM = 0.22;
const RIM_NORM = 0.24;
/** Head quad half-size as a multiple of the bar radius. */
const HEAD_SCALE = 1.55;
/** Clamp quad half-height as a multiple of the bar radius. */
const CLAMP_TALL = 1.8;

function draw(fx: Fx<Param>, calm: boolean): void {
  const { length, thickness, stall, advance, jitter, rate, ticks, grip, flecks } = fx.p as Record<Param, number>;
  const dur = fx.duration;
  const k = Math.pow(fx.intensity, 0.5);
  const L = length * k;
  const T = thickness * k;
  const J = jitter * k;

  // Timeline in seconds: open, fill, stick and jitter, then hold still and shrink away.
  const openTime = 0.16;
  const fillStart = 0.12;
  const tStall = fillStart + advance;
  const closeDur = 0.2;
  const closeStart = dur - closeDur - 0.04;
  const t = (u: number) => u * dur;

  const fillRise = (s: number) => {
    const tt = clamp01((s - fillStart) / advance);
    return stall * (0.3 * tt + 0.7 * ease.smooth(tt));
  };
  const jitterEnv = (s: number) => ease.outCubic(clamp01((s - tStall) / 0.09))
    * ease.smooth(clamp01((closeStart - 0.02 - s) / 0.24));
  const phase0 = fx.rand.range(0, TAU);
  const wave = (s: number) => {
    const x = s - tStall;
    return 0.66 * Math.sin(TAU * rate * x + phase0) + 0.34 * Math.sin(TAU * rate * 1.73 * x + 1.15 + phase0 * 0.7);
  };
  const fillAt = (s: number) => {
    const slide = calm ? 0 : J * jitterEnv(s) * wave(s);
    return clamp01(fillRise(s) + slide / (2 * Math.max(L, 0.1)));
  };
  const scaleAt = (s: number) => (0.84 + 0.16 * ease.outCubic(clamp01(s / openTime)))
    * (1 - ease.in(clamp01((s - closeStart) / closeDur)));
  const xOf = (f: number) => -L + 2 * L * f;
  const headGrow = (s: number) => ease.outBack(clamp01((s - fillStart) / 0.2));
  const clampGrow = (s: number) => ease.outBack(clamp01((s - tStall + 0.02) / 0.18));
  const pulseRate = calm ? 0.8 : 1.6;
  const pulseAt = (s: number) => {
    if (s < tStall) return 1;
    const ph = 0.5 + 0.5 * Math.cos(TAU * pulseRate * (s - tStall));
    return calm ? 0.35 + 0.35 * ph : 0.25 + 0.75 * ph;
  };

  // Normalized geometry shared by track and fill quads.
  const halfH = T / BAR_NORM;
  const lenN = L / halfH;
  const ratio = lenN + BAR_NORM + PAD_NORM;
  const halfW = ratio * halfH;

  // Clamp quad straddles the stuck point and stays clear of the full jitter travel of the head.
  const xStuck = xOf(stall);
  const clampTall = CLAMP_TALL * T * grip;
  const clampWide = (J + 1.05 * T + 0.19 * CLAMP_TALL * T) * grip;
  const clampRatio = clampWide / clampTall;

  const sizeU = (u: number) => scaleAt(t(u));
  const fillU = (u: number) => fillAt(t(u));

  // 1. Recessed track with rim and ticks.
  fx.shape(stuckTrack, {
    name: 'track', dur,
    size: [u => halfW * sizeU(u), u => halfH * sizeU(u)],
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.2,
    p: { ratio, len: lenN, thick: BAR_NORM, rim: RIM_NORM, ticks: Math.round(ticks) },
  });

  // 2. Fill that advances smoothly and then shudders back and forth around the stuck point.
  fx.shape(stuckFill, {
    name: 'fill', dur,
    size: [u => halfW * sizeU(u), u => halfH * sizeU(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: {
      ratio, len: lenN, thick: BAR_NORM, inset: RIM_NORM,
      fill: u => fillU(u),
      hold: u => jitterEnv(t(u)),
    },
  });

  // 3. Bright leading plug riding the jittering fill edge.
  fx.shape(stuckHead, {
    name: 'head', dur,
    pos: u => [xOf(fillU(u)) * sizeU(u), 0],
    size: u => HEAD_SCALE * T * sizeU(u) * headGrow(t(u))
      * (calm ? 1 : 1 + 0.08 * jitterEnv(t(u)) * Math.abs(wave(t(u)))),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.55,
    p: { arm: 0.48, haloGain: 1 },
  });

  // 4. Brake jaws that clamp onto the stuck point and pulse.
  const clampSqueeze = (u: number) => 0.965 + 0.035 * pulseAt(t(u));
  fx.shape(stuckClamp, {
    name: 'clamp', dur,
    pos: u => [xStuck * sizeU(u), 0],
    size: [u => clampWide * sizeU(u) * clampGrow(t(u)) * clampSqueeze(u),
      u => clampTall * sizeU(u) * clampGrow(t(u)) * clampSqueeze(u)],
    color: 'bad', color2: 'core', color3: 'primary', glow: 0.4,
    p: { ratio: clampRatio, pulse: u => pulseAt(t(u)) },
  });

  // 5. Jitter flecks: a crisp snap at the stall, then flicking off the stuck edge while it shudders.
  const burstCount = Math.max(2, Math.round(flecks * 0.35 * fx.intensity));
  const streamStart = tStall + 0.04;
  const streamWindow = Math.max(0.18, closeStart - 0.42 - streamStart);
  const streamCount = Math.max(3, Math.round(flecks * fx.intensity * (0.5 + 0.5 * clamp01(streamWindow / 0.9))));
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: tStall, count: burstCount, emit: 0.02,
    life: [0.14, 0.32], from: { shape: 'box', w: T * 0.9, h: T * 1.5, at: [xStuck, 0] },
    dir: 0, spread: TAU, speed: [1.4 * k, 3.8 * k], drag: 4.5,
    size: [0.06 * k, 0.11 * k], aspect: [1.8, 3.0],
    sizeOver: keys([0, 0.9], [0.55, 0.55], [1, 0]), alphaOver: fall(0.5),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: streamStart, count: streamCount, emit: streamWindow,
    life: [0.12, 0.3], from: { shape: 'box', w: T * 0.9, h: T * 1.5, at: [xStuck, 0] },
    dir: 0, spread: TAU, speed: [1.1 * k, 3.0 * k], drag: 4.2,
    size: [0.055 * k, 0.1 * k], aspect: [1.8, 3.0],
    sizeOver: keys([0, 0.9], [0.5, 0.5], [1, 0]), alphaOver: fall(0.5),
    color: ['accent', 'core', 'primary'], glow: 0.85,
  });

  fx.signal('stalled', tStall);
  fx.sound('sweep', { at: fillStart, volume: 0.22 });
  fx.sound('tick', { at: tStall, volume: 0.4, pitch: 0.82 });
}

export default defineEffect({
  id: 'ui.stuck-progress-bar-jitter',
  title: 'Stuck progress bar jitter',
  category: 'ui',
  use: 'Centre this bar on a loading panel or HUD slot while a task is stuck: the bar fills, stops short and shudders back and forth in place.',
  find: {
    en: ['stuck progress bar jitter', 'progress bar stuck and shaking', 'loading bar stuttering', 'download stalled indicator',
      'progress meter jittering at stall', 'buffering bar stuck'],
    zh: ['进度条卡住抖动', '进度条停滞', '加载条卡顿', '卡住的进度条', '进度条原地抖动', '下载停滞'],
  },
  events: ['ui.error'],
  timing: 'once', duration: DURATION,
  extent: 2.55, extentMax: 3.55,
  kind: 'hud', objects: [],
  params: {
    length: { default: 2, min: 1.55, max: 2.65, about: 'Half the length of the bar between its end caps.' },
    thickness: { default: 0.32, min: 0.24, max: 0.46, about: 'Radius of the rounded bar.' },
    stall: { default: 0.62, min: 0.38, max: 0.78, about: 'Fraction of the bar filled before it sticks.' },
    advance: { default: 0.72, min: 0.35, max: 1.15, about: 'Seconds the bar takes to fill up to the stuck point.' },
    jitter: { default: 0.26, min: 0.08, max: 0.46, about: 'How far the fill edge slides back and forth at the stuck point, in units.' },
    rate: { default: 4, min: 2, max: 6.5, about: 'Shakes per second of the stuck fill edge.' },
    ticks: { default: 6, min: 3, max: 9, about: 'Number of intervals marked along the track.' },
    grip: { default: 1.15, min: 1, max: 1.6, about: 'Scale of the brake jaws clamped around the stuck point.' },
    flecks: { default: 22, min: 6, max: 44, about: 'Jitter flecks flicking off the stuck edge per second.' },
  },
  variants: {
    amberAlert: {
      about: 'An amber warning bar that fills almost to the end before it locks and buzzes with tight rapid shakes.',
      colors: ['#ffb232', '#8a431a', '#ff6a2a', '#fff3c4'],
      params: { stall: 0.74, advance: 0.98, rate: 5.8, jitter: 0.15, thickness: 0.38, grip: 1.3 },
    },
    shortMeter: {
      about: 'A short slim meter that sticks early and lurches far back and forth.',
      colors: ['#b7f7ff', '#2f6c8f', '#ffd45e', '#ffffff'],
      params: { length: 1.62, thickness: 0.25, stall: 0.42, advance: 0.46, jitter: 0.4, ticks: 3, grip: 1.05, flecks: 30 },
    },
    slowSnag: {
      about: 'A long heavy bar that creeps up slowly, sticks halfway and shudders in slow, uneasy shoves.',
      colors: ['#d8c8ff', '#4d3f8c', '#68f0a6', '#f6f0ff'],
      scale: 0.92, speed: 0.86,
      params: { length: 2.5, thickness: 0.44, stall: 0.5, advance: 0.95, jitter: 0.18, rate: 2.2, ticks: 9, grip: 1.45, flecks: 12 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

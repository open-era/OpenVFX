import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { nwDrums, nwHousing, nwSheen, nwStreaks } from '../../shapes/ui-rolling-number-wobble.ts';

type Params =
  | 'digits'
  | 'span'
  | 'turns'
  | 'bounce'
  | 'sway'
  | 'tilt'
  | 'swings'
  | 'rollTime'
  | 'streaks'
  | 'bits';

const DUR = 1.2;
const ROLL_START = 0.055;

function make(fx: Fx<Params>, calm: boolean): void {
  const { digits, span, turns, bounce, sway, tilt, swings, rollTime, streaks, bits } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const digitsN = Math.max(3, Math.min(6, Math.round(digits)));
  const widthFactor = 0.68 + 0.32 * (digitsN / 4);
  const halfW = span * widthFactor * k;
  const halfH = 0.36 * span * k;
  const pivotY = -halfH;
  const flat = fx.look.solid > 0;

  const seed = fx.rand.next();
  const lineSeed = fx.rand.next();
  const phase = fx.rand.range(-0.018, 0.018);

  // Spin and lean: a left-biased damped rock that starts at the left, rebounds, and settles.
  const rock = (u: number): number => {
    if (calm) {
      const r = clamp01((u - 0.09) / 0.58);
      return Math.sin(Math.PI * r) * 0.55;
    }
    const tau = clamp01((u - 0.07 + phase) / 0.72);
    return Math.sin(2 * Math.PI * swings * tau) * Math.pow(1 - tau, 1.55) * Math.exp(-0.7 * tau);
  };

  const popAt = (u: number): number => {
    if (u <= 0) return 0;
    if (u >= 0.085) return 1;
    return ease.outBack(u / 0.085);
  };
  const exitAt = (u: number): number => {
    if (u <= 0.8) return 1;
    if (u >= 0.965) return 0;
    return 1 - ease.inCubic((u - 0.8) / 0.165);
  };
  const groupScale = (u: number): number => {
    const s = popAt(u) * exitAt(u);
    return flat && s < 0.045 ? 0 : s;
  };

  // Rigid pose of a point on the plate: lean about its lower edge plus a leftward swing.
  const poseAt = (lx: number, ly: number, u: number): [number, number] => {
    const rk = rock(u);
    const th = tilt * rk;
    const dx = -sway * rk;
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    const x = lx * cs - (ly - pivotY) * sn;
    const y = lx * sn + (ly - pivotY) * cs;
    return [dx + x, pivotY + y];
  };
  const poseOf = (lx: number, ly: number) => (u: number): [number, number] => poseAt(lx, ly, u);
  const rotAt = (u: number): number => tilt * rock(u);

  // Drum roll: eases out, springs past the detent with bounce, then locks on the new digits.
  const rollAt = (u: number): number => {
    const r = clamp01((u - ROLL_START) / rollTime);
    const mono = ease.outCubic(r);
    if (calm) return mono;
    const spring = ease.outBack(r);
    return mono + (spring - mono) * clamp01(bounce);
  };
  const lockU = ROLL_START + rollTime * 0.9;
  const pulseAt = (u: number): number => {
    const d = (u - lockU) / 0.075;
    return Math.exp(-d * d) * (calm ? 0.55 : 1);
  };

  const sweepAt = (u: number): number => {
    const t = clamp01((u - 0.12) / 0.52);
    return -2.4 + 4.8 * ease.inOut(t);
  };
  const reachAt = (u: number): number => clamp01(Math.max(0, rock(u)) * 1.7);

  // 1. Housing: the display plate itself; it is the object the effect happens to.
  fx.shape(nwHousing, {
    name: 'housing',
    dur: DUR,
    pos: poseOf(0, 0),
    rot: rotAt,
    size: [(u) => halfW * groupScale(u), (u) => halfH * groupScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.12,
    p: { digits: digitsN },
  });

  // 2. Digits: rolling rounded-segment drums behind the window.
  fx.shape(nwDrums, {
    name: 'digits',
    dur: DUR,
    pos: poseOf(0, 0),
    rot: rotAt,
    size: [(u) => halfW * groupScale(u), (u) => halfH * groupScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.35,
    p: {
      digits: digitsN,
      roll: (u) => rollAt(u),
      turns,
      lag: 0.16,
      seed,
      pulse: (u) => pulseAt(u),
    },
  });

  // 3. Sheen: a diagonal glass reflection gliding across the window.
  fx.shape(nwSheen, {
    name: 'sheen',
    dur: DUR,
    pos: poseOf(0, 0),
    rot: rotAt,
    size: [(u) => halfW * groupScale(u), (u) => halfH * groupScale(u)],
    color: 'core',
    color2: 'accent',
    glow: 0.28,
    p: { sweep: (u) => sweepAt(u) },
  });

  // 4. Streaks: horizontal speed bars trailing to the left while the plate swings left.
  fx.shape(nwStreaks, {
    name: 'streaks',
    dur: DUR,
    pos: poseOf(-halfW * 0.75, 0),
    rot: rotAt,
    size: [(u) => halfW * 0.75 * groupScale(u), (u) => halfH * 1.05 * groupScale(u)],
    color: 'accent',
    color2: 'core',
    glow: 0.55,
    p: {
      count: Math.max(0, Math.round(streaks)),
      reach: (u) => reachAt(u),
      seed: lineSeed,
      thick: 0.105,
    },
  });

  // 5. Bits: loose clatter motes knocked off the top edge during the opening swing.
  const bitAt = 0.12;
  const bitEmit = 0.26;
  const midU = Math.min(1, (bitAt + bitEmit * 0.5) / DUR);
  const fromA = poseAt(-halfW * 0.62, halfH * 0.86, midU);
  const fromB = poseAt(halfW * 0.62, halfH * 0.8, midU);
  fx.sprites({
    name: 'bits',
    sprite: 'spark',
    at: bitAt,
    emit: bitEmit,
    count: Math.max(0, Math.round(bits * fx.intensity)),
    life: [0.22, 0.48],
    from: { shape: 'line', from: [fromA[0], fromA[1]], to: [fromB[0], fromB[1]] },
    dir: Math.PI * 0.88,
    spread: 1.05,
    speed: [1.2, 3.4],
    gravity: 3.5,
    drag: 3.2,
    size: [0.045, 0.09],
    aspect: [1.1, 1.8],
    rot: 'velocity',
    velocityStretch: { amount: 0.35, max: 3 },
    sizeOver: (u) => (u < 0.15 ? 0.55 + 3 * u : 1 - 0.65 * (u - 0.15) / 0.85),
    color: ['core', 'primary', 'accent'],
    alphaOver: (u) => (u < 0.08 ? 12.5 * u : u > 0.55 ? (1 - u) / 0.45 : 1),
    glow: 0.75,
  });

  fx.sound('click', { at: 0.04, volume: 0.35, pitch: 0.85 });
  fx.sound('tick', { at: (ROLL_START + rollTime * 0.45) * DUR, volume: 0.2, pitch: 1.15 });
  fx.sound('click', { at: lockU * DUR, volume: 0.5, pitch: 1.0 });
}

export default defineEffect({
  id: 'ui.rolling-number-wobble',
  title: 'Rolling numbers wobbling left',
  category: 'ui',
  use: 'Play over a score, counter or mechanical tally when it ticks up and its loose readout rocks to the left before settling.',
  find: {
    en: ['rolling numbers wobbling left', 'wobbling left counter', 'rolling number display', 'loose odometer wobble', 'left swaying tally', 'mechanical counter wobble left'],
    zh: ['数字滚动向左晃', '滚动的数字向左摇晃', '计数器左晃', '数字翻动左摆', '数字跳动向左摆动'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once',
  duration: DUR,
  extent: 2.9,
  extentMax: 4.5,
  kind: 'hud',
  objects: ['housing'],
  params: {
    digits: { default: 4, min: 3, max: 6, about: 'Number of digit drums in the display.' },
    span: { default: 1.55, min: 1.1, max: 1.95, about: 'Half-width of the display plate in units.' },
    turns: { default: 0.95, min: 0.5, max: 2.5, about: 'Extra full drum revolutions each number spins before landing.' },
    bounce: { default: 0.65, min: 0, max: 1, about: 'Springiness of the drum landing; 0 lands cleanly with no overshoot.' },
    sway: { default: 0.42, min: 0.18, max: 0.75, about: 'Distance the plate swings left in units.' },
    tilt: { default: 0.22, min: 0.06, max: 0.4, about: 'Lean of the plate in radians at the peak of each swing.' },
    swings: { default: 1.75, min: 1, max: 2.5, about: 'Number of left-right wobble cycles before the plate settles.' },
    rollTime: { default: 0.5, min: 0.24, max: 0.6, about: 'Fraction of the effect the numbers spend rolling before they catch.' },
    streaks: { default: 3, min: 0, max: 5, about: 'Number of leftward speed lines at the peak swing; 0 for none.' },
    bits: { default: 12, min: 0, max: 28, about: 'Number of loose clatter motes flicked off the top; 0 for none.' },
  },
  variants: {
    heavyClunk: {
      about: 'A heavy, slower counter takes longer rolls and a broad leftward clunk with extra loose bits.',
      colors: ['#ffb347', '#6d3410', '#ffef9a', '#fff6dc'],
      params: { turns: 2.1, bounce: 0.95, sway: 0.68, tilt: 0.36, swings: 1.25, rollTime: 0.56, streaks: 4, bits: 24 },
      speed: 0.85,
    },
    quickTilt: {
      about: 'A fast light counter snaps left with a short roll, a brisk rebound and few streaks.',
      colors: ['#7cffb0', '#0f4d3a', '#fff27a', '#e6fff0'],
      params: { turns: 0.8, bounce: 0.35, sway: 0.52, tilt: 0.32, swings: 2.3, rollTime: 0.27, streaks: 2, bits: 6 },
      speed: 1.5,
    },
    miniBadge: {
      about: 'A compact three-digit badge with a short, gentle left lean for small HUD corners.',
      params: { digits: 3, span: 1.2, turns: 0.7, bounce: 0.45, sway: 0.3, tilt: 0.16, swings: 1.4, rollTime: 0.34, streaks: 1, bits: 4 },
      scale: 0.82,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

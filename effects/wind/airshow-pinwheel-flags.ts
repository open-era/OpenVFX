import { clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { airshowPennantRow, airshowPinwheelRow, airshowStakeRow } from '../../shapes/wind-airshow-pinwheel-flags.ts';

type Params =
  | 'spinRate'
  | 'stakeCount'
  | 'rowWidth'
  | 'wheelSize'
  | 'blades'
  | 'waveDelay'
  | 'breezeWidth'
  | 'moteCount';

/** Shared builder for full and reduced-motion versions so both tell the same story cleanly within draw budget. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spinRate, rowWidth, wheelSize, waveDelay, breezeWidth, moteCount } = fx.p;
  const N = Math.max(3, Math.min(7, Math.round(fx.p.stakeCount)));
  const bladeCount = Math.max(3, Math.min(6, Math.round(fx.p.blades)));
  const dur = fx.duration;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = !flat;
  const k = Math.sqrt(fx.intensity);
  const sizeRatio = wheelSize / 0.56;

  // Timeline: morning calm (0..0.28s) with the whole row standing still, breeze sweeps left->right (0.28..0.28+waveDelay),
  // whole row spins briskly together, then cleanly eases out to exact 0 before dur (2.4s) with zero pop.
  const frontStart = 0.28;
  const slowAt = dur * 0.74;
  const exitAt = dur * 0.78;
  const maxOmega = spinRate * TAU;

  // Visible in morning calm from frame 0, then cleanly shrinks/fades to exact 0 by u = 0.89 for zero end pop.
  const rowScale = keys([0, 0.94], [0.05, 1], [exitAt / dur, 1], [0.89, 0]);
  const rowAlpha = soft ? keys([0, 0.88], [0.05, 1], [exitAt / dur, 1], [0.88, 0]) : 1;

  // Shared unscaled quad dimensions with generous border margin so zero shape pixels ever clip the quad boundary.
  const baseY = -1.18;
  const stakeH = 1.44 + 0.30 * sizeRatio;
  const topMax = baseY + stakeH * 1.10 + wheelSize;
  const quadW = rowWidth * 0.5 + wheelSize * 1.65 + 0.35;
  const quadH = Math.max(Math.abs(baseY) + 0.36, topMax + 0.36);

  const rowParams = {
    halfW: quadW,
    halfH: quadH,
    span: rowWidth,
    count: N,
    baseY,
    stakeH,
    wheelR: wheelSize,
    front: frontStart,
    wave: waveDelay,
    slow: slowAt,
    dur,
    time: (u: number) => u * dur,
    calm: calm ? 1 : 0,
    solid: flat ? 1 : 0,
  };

  // 1a. Crowd-line rope connecting the wooden stakes (part: `stakes`).
  fx.ribbon({
    name: 'stakes',
    path: (s, u) => {
      const x = lerp(-rowWidth * 0.5, rowWidth * 0.5, s);
      const t = u * dur;
      const spanIdx = s * (N - 1);
      const local = spanIdx - Math.floor(spanIdx);
      const sag = Math.sin(local * Math.PI) * 0.20;
      const arriveHere = frontStart + s * waveDelay;
      const sway = calm ? 0 : clamp01((t - arriveHere) / 0.3) * 0.055 * Math.sin(t * 9 - s * 5);
      const ropeY = baseY + stakeH * 0.36 - sag + sway;
      return [x, ropeY];
    },
    width: (u) => {
      const sc = rowScale(u);
      return sc <= 0.001 ? 0 : 0.068 * (flat ? 1.25 : 1) * sc;
    },
    taper: () => 1,
    color: ['secondary', 'primary', 'secondary'],
    alpha: (u) => {
      const sc = rowScale(u);
      if (sc <= 0.001) return 0;
      return soft ? 0.92 * (typeof rowAlpha === 'number' ? rowAlpha : rowAlpha(u)) : 1;
    },
    glow: soft ? 0.15 : 0,
    segments: Math.max(16, N * 5),
  });

  // 1b. Row of wooden stakes anchored in turf tufts (1 draw item for all N stakes!).
  fx.shape(airshowStakeRow, {
    name: 'stakes',
    size: [(u) => quadW * rowScale(u), (u) => quadH * rowScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: rowAlpha,
    glow: 0,
    p: rowParams,
  });

  // 2. Row of triangular cloth pennants: hanging limp in morning calm, snapping horizontal & rippling on breeze (1 draw item!).
  fx.shape(airshowPennantRow, {
    name: 'pennants',
    size: [(u) => quadW * rowScale(u), (u) => quadH * rowScale(u)],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: rowAlpha,
    glow: soft ? 0.18 : 0,
    p: rowParams,
  });

  // 3. Row of folded paper pinwheels spinning up one by one as the breeze sweeps across (1 draw item!).
  fx.shape(airshowPinwheelRow, {
    name: 'pinwheels',
    size: [(u) => quadW * rowScale(u), (u) => quadH * rowScale(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: rowAlpha,
    glow: soft ? 0.2 : 0,
    p: { ...rowParams, blades: bladeCount, omega: maxOmega },
  });

  // 4. Sweeping breeze ribbons arriving from the field end (left) and weaving across the whole pinwheel row!
  const streamCount = calm ? 1 : 2;
  const halfSpan = rowWidth * 0.54;
  for (let b = 0; b < streamCount; b += 1) {
    const delay = b * 0.22;
    const streamStart = Math.max(0.14, frontStart - 0.10 + delay);
    const streamDur = Math.min(dur - streamStart - 0.22, 0.96 + waveDelay * 0.62);
    const yBase = baseY + stakeH * (b === 0 ? 0.92 : 0.52);
    const waveAmp = (calm ? 0.07 : 0.18) * (1 - b * 0.12);
    const phaseOff = b * 2.1 + fx.rand.range(0, 1.2);
    fx.ribbon({
      name: 'breeze',
      at: streamStart,
      dur: streamDur,
      path: (s, u) => {
        const x = lerp(-halfSpan, halfSpan + wheelSize * 0.45, s);
        const y = yBase + waveAmp * Math.sin(s * 7.2 - u * 4.5 + phaseOff);
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.56)),
      tail: (u) => ease.inOut(clamp01((u - 0.16) / 0.78)),
      width: (u) => {
        const env = keys([0, 0], [0.12, 1], [0.70, 0.85], [0.94, 0])(u);
        return breezeWidth * (b === 0 ? 1.15 : 0.9) * env;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.72,
      color: b % 2 === 0 ? ['secondary', 'accent', 'core'] : ['primary', 'accent', 'core'],
      alpha: (u) => (soft ? 0.92 * keys([0, 0], [0.12, 1], [0.72, 0.85], [0.94, 0])(u) : keys([0, 1], [0.90, 1], [0.95, 0])(u)),
      glow: soft ? 0.8 : 0,
      segments: 24,
    });
  }

  // 5. Spin-up paper glints popped along the pinwheel line as the breeze catches them, arcing downward under real gravity.
  const wheelTopAvg = baseY + stakeH;
  const glintEmit = Math.min(waveDelay + 0.15, dur - frontStart - 0.65);
  fx.sprites({
    name: 'glints',
    at: frontStart + 0.06,
    dur: Math.max(0.4, dur - frontStart - 0.22),
    sprite: 'flare',
    count: Math.max(4, Math.round((calm ? 6 : 12) * k)),
    emit: Math.max(0.2, glintEmit),
    life: [0.24, 0.44],
    from: { shape: 'line', from: [-rowWidth * 0.48, wheelTopAvg], to: [rowWidth * 0.48, wheelTopAvg] },
    dir: 0.2,
    spread: 0.9,
    speed: [0.9 * sizeRatio, 1.9 * sizeRatio],
    drag: 2.4,
    gravity: 3.8,
    size: [0.065 * (pixel ? 0.85 : 1) * sizeRatio, 0.11 * (pixel ? 0.85 : 1) * sizeRatio],
    aspect: pixel ? [1, 1.25] : [1.4, 2.2],
    sizeOver: fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.45) }),
    color: ['core', 'accent'],
    glow: soft ? 0.85 : 0,
  });

  // 6. Airborne field motes swept across the crowd line by the arriving breeze, curving under real gravity.
  const motesTotal = Math.round(moteCount * k);
  const moteDur = Math.max(0.4, dur - frontStart - 0.2);
  const moteEmit = Math.min(0.85 + waveDelay * 0.4, moteDur - 0.54);
  fx.sprites({
    name: 'motes',
    at: frontStart - 0.04,
    dur: moteDur,
    sprite: 'mote',
    count: motesTotal,
    emit: Math.max(0.25, moteEmit),
    life: [0.34, 0.52],
    from: { shape: 'line', from: [-rowWidth * 0.52, baseY + 0.3], to: [-rowWidth * 0.52, baseY + stakeH + 0.3] },
    dir: 0.14,
    spread: 0.32,
    speed: [calm ? 1.8 : 2.6, calm ? 2.8 : 4.2],
    drag: 1.4,
    gravity: 3.2,
    wobble: calm ? undefined : { amp: 0.16, freq: 6 },
    size: [0.068 * (pixel ? 0.85 : 1), 0.115 * (pixel ? 0.85 : 1)],
    sizeOver: fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.45) }),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.78 : 0,
  });

  // Ascending spin-up chime per stake + arriving breeze whoosh and gentle camera feel.
  for (let i = 0; i < N; i += 1) {
    const frac = N > 1 ? i / (N - 1) : 0.5;
    fx.sound('sparkle', {
      at: frontStart + frac * waveDelay + 0.05,
      pitch: 0.92 + frac * 0.42,
      volume: 0.26,
    });
  }
  fx.sound('whoosh', { at: frontStart - 0.06, pitch: 1.05, volume: 0.55 });
  fx.sound('sweep', { at: frontStart + waveDelay * 0.55, pitch: 1.2, volume: 0.32 });
  if (!calm) {
    fx.feel({ at: frontStart + 0.05, shake: 0.04, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'wind.airshow-pinwheel-flags',
  title: 'Airshow Pinwheel Flags',
  category: 'wind',
  kind: 'wave',
  objects: ['stakes', 'pennants', 'pinwheels'],
  use: 'A row of paper pinwheels and triangular pennants on wooden stakes along a crowd line spins up one by one as a morning breeze sweeps across.',
  find: {
    en: ['pinwheel', 'airshow flags', 'crowd line', 'breeze spin up', 'wooden stakes', 'pennant row', 'wind wave', 'paper pinwheel'],
    zh: ['风车旗', '航展风车', '微风旋转', '彩旗木桩', '风吹转动'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: 2.4,
  extent: 2.65,
  extentMax: 3.85,
  elemental: true,
  params: {
    spinRate: { default: 3.2, min: 0.8, max: 7.5, about: 'Full spin speed of each paper pinwheel in turns per second once the breeze catches it.' },
    stakeCount: { default: 5, min: 3, max: 7, about: 'Number of wooden pinwheel stakes standing in the crowd-line row, rounded from 3 to 7.' },
    rowWidth: { default: 3.4, min: 2.5, max: 4.8, about: 'Total horizontal span of the stake row along the crowd line, in units.' },
    wheelSize: { default: 0.56, min: 0.36, max: 0.68, about: 'Radius of each folded paper pinwheel in units; the stakes and pennants scale with it.' },
    blades: { default: 4, min: 3, max: 6, about: 'Number of folded paper vanes on each pinwheel, rounded from 3 to 6.' },
    waveDelay: { default: 0.75, min: 0.15, max: 1.2, about: 'Seconds the breeze front takes to travel from the first stake to the last.' },
    breezeWidth: { default: 0.15, min: 0.06, max: 0.26, about: 'Width of the sweeping breeze ribbons crossing the pinwheel row, in units.' },
    moteCount: { default: 14, min: 0, max: 28, about: 'Airborne field motes swept across the crowd line by the breeze; 0 for none.' },
  },
  variants: {
    fairground: {
      about: 'Festive crimson, gold and sky-blue carnival pinwheels with five blades, six stakes and lively breeze motes.',
      colors: ['#ff4d5e', '#ffd23f', '#35c8ff'],
      params: { blades: 5, stakeCount: 6, spinRate: 4.6, moteCount: 22 },
    },
    gale: {
      about: 'A brisk airfield squall in cool cyan and slate with seven fast-spinning stakes and wide wind ribbons.',
      colors: ['#7fe7ff', '#3a5f8a', '#e8fbff'],
      params: { stakeCount: 7, spinRate: 7.0, waveDelay: 0.25, breezeWidth: 0.24, moteCount: 26 },
      speed: 1.2,
      pitch: 1.15,
    },
    meadow: {
      about: 'A slow morning breeze rolling lazily across four wide-spaced pastel pinwheels in mint, warm wood and coral.',
      colors: ['#68e8a8', '#c8a878', '#ff8c7a'],
      params: { stakeCount: 4, rowWidth: 4.2, waveDelay: 1.15, spinRate: 1.8, wheelSize: 0.64 },
      speed: 0.8,
      volume: 0.75,
    },
    mini: {
      about: 'A compact row of three small pinwheels hugging a short span, for a small roadside prop.',
      params: { stakeCount: 3, rowWidth: 2.55, wheelSize: 0.38, breezeWidth: 0.07, moteCount: 6 },
      volume: 0.65,
      shake: 0.4,
    },
    cleanRow: {
      about: 'Only the wooden stakes, spinning paper pinwheels and fluttering pennants, with breeze ribbons and motes off.',
      parts: { breeze: { off: true }, motes: { off: true } },
      params: { blades: 6, wheelSize: 0.64, spinRate: 4.0 },
    },
    flagWave: {
      about: 'A long line of seven cloth flags on wooden stakes turning out one by one to face a shifting breeze rolling down the row.',
      colors: ['#f6f0e2', '#e0443a', '#3568d8'],
      parts: { pinwheels: { off: true }, glints: { off: true } },
      params: { stakeCount: 7, rowWidth: 4.6, waveDelay: 1.05, wheelSize: 0.52, breezeWidth: 0.13, moteCount: 10 },
    },
  },
  source: 'airshow-pinwheel-flags/pinwheel-stake-row-spin-up',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { windsockMast, windsockSleeve } from '../../shapes/windsock-gust.ts';
import { billow } from '../../shapes/matter.ts';

type Params =
  | 'poleHeight' | 'length' | 'width' | 'taper' | 'gust' | 'stiffness'
  | 'flutterFreq' | 'stripes' | 'dust' | 'streaks';

/** One gust every period: 3 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.85;
// Seconds into the period the gust hits, how long it takes to fill the sock, and how long it holds near full.
const DELAY = 0.22;
const RISE_T = 0.55;
const HOLD = 0.78;
// Swing angle in radians when the sock hangs completely limp; shapes/windsock-gust.ts uses the same angle.
const DROOP = 1.4;

/** Shared builder for the full and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);
  const k = Math.sqrt(fx.intensity);
  const H = p.poleHeight;
  const rM = p.width * 0.5;
  const taper = p.taper;
  const Lmax = p.length;
  const cycles = Math.max(1, Math.round(p.flutterFreq));
  const bands = Math.max(2, Math.round(p.stripes));
  const streakN = calm ? Math.min(1, Math.max(0, Math.round(p.streaks))) : Math.max(0, Math.round(p.streaks));
  const dust = Math.max(0, p.dust);
  const gust = p.gust;
  const stiff = p.stiffness;
  const phase0 = fx.rand.range(0, 1);
  const lag0 = fx.rand.range(0, 0.09);
  const wob = fx.rand.range(-0.08, 0.08);
  // Light from the upper left; ly is its component across the turning sleeve.
  const lw = Math.hypot(-0.42, 0.78);
  const Lx = -0.42 / lw;
  const Ly = 0.78 / lw;

  // ---- When the wind blows: one gust per period, filling fast with a small snap and easing off between gusts.
  const gustAt = (u: number): number => {
    const t = u * PERIOD;
    const rise = ease.outCubic(clamp01((t - DELAY) / RISE_T));
    const decay = 1 - ease.inOut(clamp01((t - (DELAY + HOLD)) / (PERIOD - DELAY - HOLD)));
    const snap = 1 + 0.07 * Math.exp(-(((t - DELAY - RISE_T - 0.06) / 0.16) ** 2));
    return rise * decay * snap;
  };
  const lowW = 0.16 + 0.26 * stiff;
  const calmMix = calm ? 0.42 : 1;
  const liftAt = (u: number): number => {
    const w = lowW + (1.06 - lowW) * gustAt(u) * calmMix;
    return Math.min(1.18, Math.max(0, w * gust));
  };
  const angleAt = (u: number): number => -DROOP * (1 - liftAt(u));
  const extAt = (u: number): number => 0.58 + 0.42 * clamp01(liftAt(u));
  const lenAt = (u: number): number => Lmax * extAt(u);
  const bowAt = (u: number): number => {
    const l = liftAt(u);
    return lenAt(u) * 0.1 * Math.max(0, Math.cos(angleAt(u))) * (1.15 - 0.5 * stiff) * (0.4 + 0.6 * (1 - clamp01(l)));
  };
  const ampAt = (u: number): number => {
    const l = clamp01(liftAt(u) / 1.15);
    return lenAt(u) * (0.012 + 0.048 * l) * (calm ? 0.35 : 1) * (1.15 - 0.4 * stiff);
  };
  const lyAt = (u: number): number => {
    const th = angleAt(u);
    return -Lx * Math.sin(th) + Ly * Math.cos(th);
  };
  const dustAmt = Math.min(1.3, dust / 14);
  const windK = 0.7 + 0.5 * gust;

  // The sleeve's quad is fixed around the pivot and big enough for every swing it can take.
  const sx0 = -(1.4 * rM + 0.14);
  const sx1 = Lmax + 0.42 * taper * rM + 0.22;
  const syLo = -(0.8 * Lmax + 0.5 * rM + 0.12);
  const syHi = 0.46 * Lmax + 0.55 * rM + 0.14;
  const sockHW = (sx1 - sx0) / 2;
  const sockHH = (syHi - syLo) / 2;
  const sockCX = (sx0 + sx1) / 2;
  const sockCY = H + (syLo + syHi) / 2;

  // ---- 1. Ground shadow under the mast and sock, stretching downwind as the sock fills.
  const shLen = (u: number): number => 0.16 + 0.5 * lenAt(u);
  fx.shape(disc, {
    name: 'pole', space: 'ground', pos: (u): [number, number] => [0.12 + 0.52 * shLen(u), 0.02],
    size: [(u) => shLen(u), (u) => 0.1 + 0.05 * clamp01(liftAt(u))],
    color: 'secondary', color2: 'secondary', alpha: flat ? 1 : 0.34, glow: 0,
    p: { radius: 0.84, hole: -0.1, bloom: 0.5 },
    close: { size: keys([0, 1], [0.35, 1], [0.85, 0]), alpha: keys([0, 1], [0.45, 0]) },
  });

  // ---- 2. Ground drift: dust scoured along the floor downwind of the mast (lies on the ground plane).
  for (let i = 0; i < 2; i += 1) {
    fx.ribbon({
      name: 'dust', loop: true, dur: PERIOD, space: 'ground', segments: 22,
      color: ['secondary', 'primary', 'accent'], glow: 0.2, alpha: flat ? 1 : 0.72,
      path: (s, u): [number, number] => [-0.75 + 2.7 * s, 0.2 * Math.sin(TAU * (0.85 * s - u + 0.27 * i + phase0)) + 0.06 * i],
      width: (u) => (0.055 + 0.05 * gustAt(u)) * chunk * dustAmt * (0.7 + 0.3 * gust),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.7),
      close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- 3. Rolling dust banks: low volumes that fill the gust; the billow fallback carries them in 2D hosts.
  for (let i = 0; i < 2; i += 1) {
    const travel = 1.9 + 0.25 * Lmax * (0.7 + 0.3 * gust) + 0.25 * i;
    fx.volume({
      name: 'dust', material: 'earth', fallback: billow,
      color: 'core', color2: 'primary', color3: 'secondary',
      at: i * 0.75, dur: 1.5, loop: true,
      pos: (u): [number, number] => [-0.75 + travel * u, 0.42 + 0.04 * i + 0.06 * Math.sin(Math.PI * u)],
      size: [
        (u) => (0.3 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 1.04))) * 1.25,
        (u) => (0.3 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 1.04))) * 0.56,
      ],
      thickness: 0.9,
      density: (u) => dustAmt * 0.85 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.7),
      turbulence: 0.85, flow: 0.75,
      alpha: (u) => 0.52 * dustAmt * Math.pow(Math.sin(Math.PI * u), 0.8),
      glow: 0.06,
      p: { age: (u) => clamp01(u * 1.05), light: (u) => 2.25 - 1.5 * u },
      close: { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.5, 0]) },
    });
  }

  // ---- 4. Fine dust haze streaming across in 3D: a field with depth.
  fx.field({
    name: 'dust', sprite: 'mote', rate: dust * 18 * k * fx.intensity, life: [0.75, 1.5],
    from3d: { shape: 'box', w: 0.45, h: H + 0.2, d: 0.9, at: [-0.95, H * 0.52, 0] },
    dir: 0.03, spread: 0.16, speed: [1.6 + 0.5 * gust, 2.8 + 0.5 * gust], drag: 0.9,
    tilt: 0.05, dragZ: 0.7,
    flow: { strength: 0.22, scale: 0.65, scroll: 1.1, z: 0.16 },
    size: [0.022, 0.05], sizeOver: keys([0, 0.2], [0.2, 1], [0.8, 0.8], [1, 0.15]),
    color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.12, 0.5), glow: 0.18,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- 5. The mast, its foot plate, collar and halyard cord.
  const mHW = 0.3;
  const mCY = H / 2 + 0.06;
  const mHH = H / 2 + 0.22;
  const collarY = H - rM - 0.08;
  fx.shape(windsockMast, {
    name: 'pole', pos: [0, mCY], size: [mHW, mHH],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.2 : 0.08, alpha: 1,
    p: {
      hw: mHW / mHH,
      top: (H - mCY) / mHH,
      bot: -mCY / mHH,
      len: 1,
      thick: 0.105 / mHH,
      baseW: 0.28 / mHH,
      baseH: 0.08 / mHH,
      drop: (H - collarY) / mHH,
      collarW: 0.17 / mHH,
      collarH: 0.07 / mHH,
    },
    close: {
      size: keys([0, 1], [0.86, 1], [0.96, 0]),
      alpha: keys([0, 1], [0.84, 0]),
      p: { len: (e) => 1 - ease.inOut(clamp01((e - 0.06) / 0.72)) },
    },
  });

  // ---- 6. Wind streaks sweeping across the mast and sock with each gust (behind the mast and sock).
  const x0 = -0.8;
  const x1 = Lmax + 0.5;
  const cross = 0.92;
  const sw = (a: number) => (u: number): number => clamp01((u * PERIOD - 0.06 - lag0 - a) / cross);
  for (let i = 0; i < streakN; i += 1) {
    const yk = H * 0.22 + ((i + 0.5) / streakN) * (H * 0.95 + 0.25);
    const sweepA = 0.06 * i;
    fx.ribbon({
      name: 'gust', loop: true, dur: PERIOD, segments: 16,
      color: ['secondary', 'primary', 'accent'], glow: 0.72, alpha: flat ? 1 : 0.8,
      path: (s): [number, number] => {
        const x = x0 + (x1 - x0) * s;
        const over = Math.exp(-(((x - 0.55 * Lmax) / (0.45 * Lmax + 0.25)) ** 2));
        return [x, yk + 0.18 * Math.sin(TAU * (0.55 * s + 0.23 * i + phase0)) + 0.12 * over];
      },
      head: (u) => ease.out(sw(sweepA)(u)),
      tail: (u) => ease.inOut(sw(sweepA + 0.36 * cross)(u)),
      width: (u) => (0.05 + 0.035 * gust) * chunk * (0.7 + 0.3 * gustAt(u)) * (calm ? 0.85 : 1),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.75),
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 7. The windsock itself: a banded sleeve hung from the mouth rim, drooping between gusts and filling flat.
  fx.shape(windsockSleeve, {
    name: 'windsock', pos: [sockCX, sockCY], size: [sockHW, sockHH],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.24 : 0.1, alpha: 1,
    p: {
      hw: sockHW / sockHH,
      px: -sockCX / sockHH,
      py: (H - sockCY) / sockHH,
      len: (u) => lenAt(u) / sockHH,
      thick: rM / sockHH,
      taper,
      open: (u) => Math.min(1.05, liftAt(u)),
      lift: liftAt,
      bow: (u) => bowAt(u) / sockHH,
      amp: (u) => ampAt(u) / sockHH,
      phase: (u) => phase0 + cycles * u,
      freq: cycles,
      stripes: bands,
      slack: 0.85,
      ly: lyAt,
    },
    close: {
      alpha: keys([0, 1], [0.78, 0]),
      p: {
        lift: (e) => 1 - ease.inOut(e),
        open: (e) => 1 - ease.inOut(e),
        thick: (e) => 1 - ease.inOut(clamp01((e - 0.04) / 0.62)),
        len: (e) => 1 - ease.inOut(clamp01((e - 0.12) / 0.62)),
        amp: (e) => 1 - 0.6 * e,
      },
    },
  });

  // ---- 8. Air flecks racing downwind in the gust: 3D flight with a planar projection.
  if (streakN > 0) {
    fx.sprites({
      name: 'gust', sprite: 'spark', count: streakN * 4 * k * fx.intensity, emit: 0.55,
      life: [0.45, 0.95],
      from: { shape: 'box', w: 0.3, h: H * 0.8, at: [x0 + 0.05, H * 0.55] },
      flight: { from3d: { shape: 'sphere', at: [x0 + 0.05, H * 0.55 + wob, 0], r: 0.26 }, tilt: 0.1, dragZ: 1.4 },
      dir: 0.02, spread: 0.14, speed: [2.4 * windK, 3.9 * windK], drag: 1.6,
      size: [0.045, 0.075], aspect: [3.5, 6.5], rot: 'velocity', sizeOver: fall(0.3),
      color: ['core', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 9. Grit lifted off the ground in 3D, tumbling downwind and falling back.
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: dust * 1.5 * k * fx.intensity, life: [0.75, 1.5],
    from: { shape: 'box', w: 0.9, h: 0.3, at: [0.3, 0.42] },
    flight: { from3d: { shape: 'sphere', at: [0.3, 0.42, 0], r: 0.34 }, tilt: 0.16, dragZ: 1.0 },
    dir: 0.04, spread: 0.5, speed: [0.6, 1.7], gravity: 0.45, drag: 0.8,
    wobble: { amp: calm ? 0.02 : 0.05, freq: 3 },
    size: [0.032, 0.07], sizeOver: keys([0, 0.2], [0.2, 1], [0.8, 0.78], [1, 0.15]),
    alphaOver: fade(0.12, 0.4), color: ['accent', 'primary', 'secondary'], glow: 0.25,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('wind', { loop: true, volume: Math.min(0.75, 0.34 + 0.24 * gust) });
  fx.sound('whoosh', { at: DELAY, volume: 0.28 + 0.12 * gust });
  fx.sound('sweep', { when: 'stop', volume: 0.32 });
}

export default defineEffect({
  id: 'ambient.windsock-gust',
  title: 'Windsock in gusting wind',
  category: 'ambient',
  kind: 'strips',
  objects: ['windsock', 'pole'],
  use: 'Place the origin at the foot of an airfield mast to show a cloth windsock drooping between gusts and filling out flat with each one, with dust and wind streaks racing past; stop it when the wind drops.',
  find: {
    en: ['windsock filling in gusting wind', 'windsock filling', 'windsock gusting wind', 'windsock in gust', 'wind sock', 'wind cone', 'airfield windsock', 'gusting wind', 'sock inflating in wind'],
    zh: ['风向袋在阵风中鼓起', '风向袋', '阵风', '风袋充气', '机场风向袋', '大风里的风向袋', '风速袋'],
  },
  events: ['weather.storm'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.25,
  center: [1.0, 1.35],
  extentMax: 3.4,
  params: {
    poleHeight: { default: 2.3, min: 1.4, max: 3.4, about: 'Height of the mast in units, from the ground up to the windsock pivot.' },
    length: { default: 2, min: 1.2, max: 3, about: 'Length of the windsock from its mouth rim to its tail when the gust fills it, in units.' },
    width: { default: 0.86, min: 0.52, max: 1.12, about: 'Diameter of the windsock mouth in units; the tail tapers to about half of it.' },
    taper: { default: 0.5, min: 0.3, max: 0.68, about: 'Tail radius as a share of the mouth radius; 0.3 is a long narrow cone, 0.68 a broad sleeve.' },
    gust: { default: 1, min: 0.35, max: 1.5, about: 'How hard each gust blows: lifts and fills the sock, from a light air to a hard squall.' },
    stiffness: { default: 0.6, min: 0.25, max: 1, about: 'How stiffly the cloth holds its shape between gusts; 0.25 droops low, 1 holds it out.' },
    flutterFreq: { default: 2, min: 1, max: 4, about: 'Flutter undulations along the sleeve per gust, rounded to a whole number.' },
    stripes: { default: 5, min: 3, max: 8, about: 'Alternating cloth bands along the sleeve, rounded to a whole number.' },
    dust: { default: 14, min: 0, max: 30, about: 'How much dust and grit the wind carries, from clear air to a dust storm; 0 for none.' },
    streaks: { default: 3, min: 0, max: 6, about: 'Wind streak ribbons sweeping across the mast with each gust, rounded to a whole number; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A hard squall: the sock whips out flat and flutters fast while six streaks of wind and a thick dust storm blow past.',
      params: { gust: 1.45, stiffness: 0.85, flutterFreq: 4, streaks: 6, dust: 28 },
      speed: 1.25,
    },
    doldrums: {
      about: 'A still light air: the sock droops low between gentle gusts, with one slow wind streak and almost no dust.',
      colors: ['#e8d3a6', '#8f7a55', '#f5e7c4', '#fff9ea'],
      params: { gust: 0.42, stiffness: 0.3, flutterFreq: 1, streaks: 1, dust: 4 },
      speed: 0.62,
    },
    sandstorm: {
      about: 'A dust storm: dense ochre sand rolls across the field in heavy banks and thickens the air around the sock.',
      colors: ['#e0a13f', '#8a5222', '#ffd27a', '#fff2cc'],
      params: { dust: 30, gust: 1.2, streaks: 4, stiffness: 0.5, flutterFreq: 3 },
      speed: 0.9,
    },
    mini: {
      about: 'A small sock on a short mast for a compact airfield or a rooftop; light dust, two streaks and one flutter.',
      params: { poleHeight: 1.5, length: 1.35, width: 0.62, taper: 0.56, flutterFreq: 2, streaks: 2, dust: 6, stiffness: 0.7 },
      scale: 0.8,
    },
    clearAir: {
      about: 'A crisp windy afternoon with no dust at all: just the bright sock filling hard and two clean wind streaks.',
      colors: ['#38b6ff', '#1f4f9e', '#fff36b', '#eafcff'],
      params: { dust: 0, streaks: 2, gust: 1.15, stiffness: 0.78, flutterFreq: 3 },
      speed: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

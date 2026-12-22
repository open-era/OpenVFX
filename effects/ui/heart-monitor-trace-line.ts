import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  graticulePaperGrid,
  kitchenWindowRays,
  monitorTraceCurve,
  traceBeadGlint,
} from '../../shapes/ui-heart-monitor-trace-line.ts';

type Params =
  | 'sweepSpeed'
  | 'gridFade'
  | 'traceWidth'
  | 'cardWidth'
  | 'waveHeight'
  | 'beatCount'
  | 'windowWarmth'
  | 'moteRate';

// Two-second period: whole number of frames in toon (30 at 15fps) and pixel (24 at 12fps) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.75;
const GONE = 0.68;

/** Calm pulse waveform matching monitorTraceCurve in GLSL so the leading phosphor bead stays 100% locked to the trace. */
function pulseWaveY(xn: number, beats: number, amp: number): number {
  const ph = ((xn * beats) % 1 + 1) % 1;
  const pWave = 0.14 * Math.exp(-(((ph - 0.26) / 0.065) ** 2));
  const qDip = -0.10 * Math.exp(-(((ph - 0.40) / 0.025) ** 2));
  const rPeak = 0.62 * Math.exp(-(((ph - 0.46) / 0.032) ** 2));
  const sDip = -0.22 * Math.exp(-(((ph - 0.53) / 0.030) ** 2));
  const tWave = 0.22 * Math.exp(-(((ph - 0.70) / 0.085) ** 2));
  return (pWave + qDip + rPeak + sDip + tWave) * amp * 0.56;
}

/** Clean closing curve reaching 0 well before release ends so flat/pixel themes never leave a ghost. */
function solidClose(e: number, flat: boolean): number {
  if (e >= GONE) return 0;
  const v = 1 - ease.inCubic(e / GONE);
  return flat && v < 0.22 ? 0 : v;
}

function buildMonitor(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // Whole sweeps and whole beats per 2 s period so u = 0 and u = 1 join with zero jump.
  const sweeps = calm ? 1 : Math.round(fx.p.sweepSpeed);
  const beats = Math.round(fx.p.beatCount);
  const gridFadeVal = fx.p.gridFade;
  const traceW = fx.p.traceWidth;
  const cardW = fx.p.cardWidth;
  const waveAmp = fx.p.waveHeight;
  const warmth = fx.p.windowWarmth * (calm ? 0.75 : 1);

  const cardHalfW = (cardW * 0.5) / 0.78;
  const cardHalfH = Math.max(0.88, (0.68 + 0.18 * waveAmp) / 0.70);
  const traceSpanX = cardHalfW * 0.75;
  const traceSpanY = cardHalfH * 0.66;

  // Sweep coordinate 0..1 repeating `sweeps` whole times per 2 s period.
  const sweepAt = (u: number): number => (u * sweeps) % 1;

  // 1. Soft diagonal morning light beams streaming from a kitchen window BEHIND the graticule card
  // so the squared grid and luminous pulse trace remain 100% crisp and unobstructed in every theme.
  fx.shape(kitchenWindowRays, {
    name: 'windowLight',
    dur: PERIOD,
    pos: [-cardHalfW * 0.18, cardHalfH * 0.28],
    size: [cardHalfW * 0.96, cardHalfH * 1.24],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: calm ? 0.42 : 0.68,
    p: {
      breath: (u) => 0.5 + 0.5 * Math.cos(u * TAU),
      warmth,
      reveal: 1,
    },
    close: {
      size: (e) => {
        if (e >= 0.52) return 0;
        const v = 1 - ease.inCubic(e / 0.52);
        return flat && v < 0.22 ? 0 : v;
      },
      alpha: flat ? (e) => (e < 0.52 ? 1 : 0) : keys([0, 1], [0.52, 0]),
    },
  });

  // 2. Squared graticule paper sheet with pale grid squares and matching kitchen-window sunlit wash.
  fx.shape(graticulePaperGrid, {
    name: 'graticule',
    dur: PERIOD,
    pos: [0, 0],
    size: [cardHalfW, cardHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.22,
    p: {
      gridFade: gridFadeVal,
      warmth,
      sweepX: (u) => sweepAt(u) * 2 - 1,
      reveal: 1,
    },
    close: {
      size: (e) => {
        if (e >= 0.52) return 0;
        const v = 1 - ease.inCubic(e / 0.52);
        return flat && v < 0.22 ? 0 : v;
      },
      alpha: flat ? (e) => (e < 0.52 ? 1 : 0) : keys([0, 1], [0.52, 0]),
    },
  });

  // 3. Thin sweeping vertical arm and steady calm pulse trace softening behind it into the paper.
  fx.shape(monitorTraceCurve, {
    name: 'traceLine',
    dur: PERIOD,
    pos: [0, 0],
    size: [cardHalfW, cardHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.85,
    p: {
      sweepPos: sweepAt,
      traceW,
      waveAmp,
      beats,
      reveal: 1,
    },
    close: {
      size: (e) => {
        if (e >= 0.52) return 0;
        const v = 1 - ease.inCubic(e / 0.52);
        return flat && v < 0.22 ? 0 : v;
      },
      alpha: flat ? (e) => (e < 0.52 ? 1 : 0) : keys([0, 1], [0.52, 0]),
    },
  });

  // 4. Crisp luminous phosphor bead riding the leading tip of the trace wave across the grid.
  const beadBox = (0.24 + 0.08 * traceW) * (pixel ? 1.05 : 1) * k;
  fx.shape(traceBeadGlint, {
    name: 'sweepBead',
    dur: PERIOD,
    pos: (u) => {
      const s = sweepAt(u);
      const x = (s * 2 - 1) * traceSpanX;
      const y = pulseWaveY(s, beats, waveAmp) * traceSpanY;
      return [x, y];
    },
    size: beadBox,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 1,
    p: {
      open: (u) => {
        const s = sweepAt(u);
        // Gentle dip right at the wrap margins so the bead enters/leaves cleanly at the card edges.
        const edgeFade = clamp01(Math.min(s / 0.05, (1 - s) / 0.05));
        const crestBoost = 0.78 + 0.22 * clamp01(Math.abs(pulseWaveY(s, beats, waveAmp)) * 2.4);
        const v = edgeFade * crestBoost;
        return flat && v < 0.24 ? 0 : v;
      },
    },
    close: {
      size: (e) => {
        if (e >= 0.52) return 0;
        const v = 1 - ease.inCubic(e / 0.52);
        return flat && v < 0.22 ? 0 : v;
      },
      alpha: flat ? (e) => (e < 0.52 ? 1 : 0) : keys([0, 1], [0.52, 0]),
    },
  });

  // 5. Morning dust motes drifting through the kitchen-window sunbeam + fine falling paper specks.
  // Max lives (1.0 s and 0.5 s) divide PERIOD = 2 s cleanly so the loop closes seamlessly.
  const moteTotal = fx.p.moteRate * fx.intensity * (calm ? 0.45 : 1);
  if (moteTotal >= 0.5) {
    const floatRate = Math.max(0.5, moteTotal * 0.55);
    const speckRate = Math.max(0.5, moteTotal * 0.45);
    const moteSizeCurve = flat
      ? keys([0, 0.5], [0.2, 1], [0.72, 0.55], [0.721, 0])
      : keys([0, 0.4], [0.2, 1], [1, 0]);
    const speckSizeCurve = flat
      ? keys([0, 0.45], [0.22, 1], [0.68, 0.55], [0.681, 0])
      : keys([0, 0.35], [0.2, 1], [1, 0]);

    // Buoyant warm dust motes drifting slowly up through the morning window light.
    fx.sprites({
      name: 'windowMotes',
      sprite: 'mote',
      rate: floatRate,
      life: [0.65, 1],
      from: { shape: 'box', w: cardW * 0.85, h: cardHalfH * 1.1, at: [-0.1, 0.05] },
      dir: Math.PI * 0.5,
      spread: 2.0,
      speed: [0.16, 0.55],
      drag: 2.2,
      gravity: -0.75,
      size: [0.06, 0.105],
      sizeOver: moteSizeCurve,
      color: ['accent', 'primary', 'core'],
      alphaOver: flat ? undefined : fade(0.18, 0.35),
      glow: 0.82,
      close: { size: keys([0, 1], [0.34, 0]) },
    });

    // Delicate sunlit dust specks settling downward under real gravity (responds to gravity: 0 & floor).
    fx.sprites({
      name: 'windowMotes',
      sprite: 'spark',
      rate: speckRate,
      life: [0.35, 0.5],
      from: { shape: 'box', w: cardW * 0.78, h: cardHalfH * 0.9, at: [0, 0.18] },
      dir: -Math.PI * 0.42,
      spread: 1.5,
      speed: [0.25, 0.85],
      drag: 1.8,
      gravity: 3.2,
      size: [0.055, 0.09],
      aspect: pixel ? [1, 1.2] : [1.2, 1.8],
      sizeOver: speckSizeCurve,
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? undefined : fade(0.15, 0.35),
      glow: 0.88,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // 6. Calm phosphor & morning-window light plus soft steady loop audio.
  fx.light({
    name: 'traceLight',
    dur: PERIOD,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => 1.05 + 0.22 * Math.cos(u * TAU * sweeps),
    radius: Math.max(3.2, cardW * 1.25),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });

  fx.sound('heal', { loop: true, pitch: 1.05, volume: 0.28 });
  fx.sound('sparkle', { at: 0.46 / sweeps, pitch: 1.18, volume: 0.26 });
  fx.sound('pop', { when: 'stop', pitch: 0.92, volume: 0.22 });
}

export default defineEffect({
  id: 'ui.heart-monitor-trace-line',
  title: 'Heart Monitor Trace Line',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'A calm sweeping arm traces gentle pulse rises and falls across a pale sunlit graticule grid before softening into the paper.',
  find: {
    en: ['heart monitor', 'trace line', 'graticule grid', 'oscilloscope sweep', 'pulse waveform', 'morning window', 'calm monitor'],
    zh: ['心率监测折线', '方格纸波形', '扫光轨迹', '平静脉搏线', '晨光格栅'],
  },
  events: ['ui.target', 'buff.regen'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.35,
  extentMax: 3.45,
  source: 'heart-monitor-trace-line/graticule-sweep-morning-cross',
  params: {
    sweepSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Sweeps the thin arm makes across the graticule per 2 s loop; rounded to a whole number for a seamless cycle.',
    },
    gridFade: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'How softly the pale graticule squares fade into the paper toward the margins; 0.25 keeps crisp full-card squares.',
    },
    traceWidth: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'Thickness of the luminous monitor trace line and its sweeping arm.',
    },
    cardWidth: {
      default: 3.1,
      min: 2.0,
      max: 4.3,
      about: 'Horizontal width of the squared graticule paper sheet, in units.',
    },
    waveHeight: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Vertical amplitude of the gentle pulse rises and falls along the trace.',
    },
    beatCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'How many gentle pulse crests sit across the width of the graticule; rounded to a whole number.',
    },
    windowWarmth: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and reach of the morning kitchen-window light slanting across the grid.',
    },
    moteRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Morning dust motes and sunlit specks drifting through the window beam per second; 0 for none.',
    },
  },
  variants: {
    morningMint: {
      about: 'Calm mint-green phosphor trace on pale sunlit grid paper with warm golden kitchen-window rays.',
      colors: ['#4be89a', '#24524a', '#ffe394', '#f2fff8'],
      params: { sweepSpeed: 1, traceWidth: 1.15, windowWarmth: 1.45, moteRate: 18 },
      glow: 1.15,
    },
    amberScope: {
      about: 'Warm vintage amber oscilloscope sweep on deep bronze squares with bold double-rate pulses.',
      colors: ['#ffb347', '#5c361c', '#ffe699', '#fffaf0'],
      params: { sweepSpeed: 2, beatCount: 3, traceWidth: 1.5, waveHeight: 1.35, gridFade: 0.4 },
    },
    cobaltCalm: {
      about: 'Cool twilight blue-teal monitor line sweeping slowly across a wide soft-faded chart with minimal motes.',
      colors: ['#5fd0ff', '#1e3c66', '#b8f0ff', '#ffffff'],
      params: { cardWidth: 4.0, gridFade: 1.6, waveHeight: 0.7, windowWarmth: 0.5, moteRate: 4 },
      speed: 0.75,
    },
    cleanChart: {
      about: 'Crisp compact squared chart with brisk sweeps, fine trace, and no floating window dust for clean HUD readouts.',
      colors: ['#7cf59b', '#2e5948', '#d6ffd9', '#ffffff'],
      params: { cardWidth: 2.3, sweepSpeed: 2, gridFade: 0.35, traceWidth: 0.85, moteRate: 0 },
      parts: { windowMotes: { off: true } },
      volume: 0.65,
    },
    wobbleFlash: {
      about: 'A white flash rides a cyan monitor trace up and down over four quick pulses.',
      colors: ['#1df5dc', '#07213b', '#55cfff', '#f6ffff'],
      params: {
        sweepSpeed: 2, beatCount: 4, waveHeight: 1.7, traceWidth: 0.94,
        cardWidth: 3.7, gridFade: 1.7, windowWarmth: 0.3, moteRate: 0,
      },
      glow: 1.15,
      parts: { windowLight: { off: true }, sweepBead: { size: 1.9 } },
      volume: 0,
    },
    graphSweep: {
      about: 'A bright vertical cursor sweeps from left to right across a wide graph grid.',
      colors: ['#20445b', '#112034', '#ffdb52', '#0e1b27'],
      params: {
        cardWidth: 4, gridFade: 0.25, windowWarmth: 0.3, moteRate: 0,
        waveHeight: 0.45, beatCount: 1, traceWidth: 1.35,
      },
      glow: 0.45,
      parts: { windowLight: { off: true }, sweepBead: { off: true }, traceLight: { off: true } },
      volume: 0,
    },
    tideChart: {
      about: 'Pale sea-mist tide chart where one slow gentle teal swell draws itself left to right with a small foam-white pen bead.',
      colors: ['#1f9cc4', '#e6f4ef', '#0d5c7a', '#93e8ff'],
      params: {
        sweepSpeed: 1, beatCount: 1, waveHeight: 0.62, cardWidth: 4.3,
        gridFade: 1.0, traceWidth: 1.12, windowWarmth: 0.3, moteRate: 0,
      },
      glow: 0.7,
      speed: 0.8,
      parts: { windowLight: { off: true }, windowMotes: { off: true }, sweepBead: { size: 0.85 } },
    },
  },
  build(fx) {
    buildMonitor(fx, false);
  },
  reduced(fx) {
    buildMonitor(fx, true);
  },
});

import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { analyserGraticule, spectrumBarBank } from '../../shapes/tech-spectrum-analyser-peaks.ts';

type Params =
  | 'barCount'
  | 'riseSpeed'
  | 'columnGap'
  | 'bankWidth'
  | 'bankHeight'
  | 'peakHold'
  | 'peakSparks'
  | 'peakDust';

// Two seconds: an exact whole number of drawings in both 15 fps (toon) and 12 fps (pixel) so the loop never stutters.
const PERIOD = 2;
const GROW = 0.3;
const RELEASE = 0.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Sink curve over the release: bars drop cleanly back to flat baseline by 0.54 before the bezel switches off. */
function sinkBars(e: number): number {
  const v = 1 - ease.in(clamp01(e / 0.54));
  return v < 0.05 ? 0 : v;
}

/** Frame collapse over the release: holds steady until the bars have sunk flat (0.56), then snaps shut cleanly by 0.78. */
function closeFrame(flat: boolean): (e: number) => number {
  return (e) => {
    const v = e < 0.56 ? 1 : 1 - ease.in(clamp01((e - 0.56) / 0.22));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for standard and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bars = Math.round(fx.p.barCount);
  const speed = fx.p.riseSpeed;
  const gap = fx.p.columnGap;
  const W = fx.p.bankWidth;
  const H = fx.p.bankHeight;
  const hold = fx.p.peakHold;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light';

  const halfW = W * 0.56;
  const halfH = H * 0.58;
  const aspect = halfW / Math.max(0.25, halfH);
  // Whole sweep cycles per 2 s period keep the looping shader 100% seamless while riseSpeed scales sweep pace and drive.
  const cycles = calm ? 1 : Math.max(1, Math.min(3, Math.round(speed)));
  const driveGain = clamp01(0.76 + 0.16 * speed);

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Live reactive inputs from the game (handle.set('level', ...) and handle.set('band', ...)).
  const liveLevel = (): number => clamp01(fx.input('level', 1) * driveGain);
  const liveBand = (): number => clamp01(fx.input('band', 0.5));

  const closeBezel = closeFrame(flat);
  const closeBank = { p: { drive: sinkBars }, size: keys([0, 1], [0.54, 1], [0.57, 0]) };
  const closeRibbon = { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.28, 1], [0.36, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const lineW = (flat ? 0.032 * Math.sqrt(chunk) : 0.026) * Math.sqrt(1.7 / H);

  // ---- 1. Lab-bench instrument graticule bezel & dB reference grid.
  fx.shape(analyserGraticule, {
    name: 'graticule',
    loop: false,
    dur: GROW,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.36 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      rows: 4,
      cols: 6,
      drive: (u) => 0.15 + 0.85 * ease.outCubic(u),
      lineW,
      aspect,
    },
  });
  fx.shape(analyserGraticule, {
    name: 'graticule',
    at: GROW,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.36 : 0,
    p: {
      rows: 4,
      cols: 6,
      drive: () => liveLevel(),
      lineW,
      aspect,
    },
    close: { size: closeBezel },
  });

  // ---- 2. Reactive bank of segmented frequency ladder bars with floating peak-hold caps.
  // Starts flat on the floor rail during GROW and climbs to band heights; sinks smoothly back down on stop().
  fx.shape(spectrumBarBank, {
    name: 'barBank',
    loop: false,
    dur: GROW,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'accent',
    color3: hot('barBank'),
    glow: soft ? (lightBg ? 0.24 : 0.72) : 0.12,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      bars,
      gap,
      drive: (u) => (0.04 + 0.96 * ease.outCubic(u)) * liveLevel(),
      cycles: 1,
      peakHold: hold,
      bandFocus: () => liveBand(),
      calm: calm ? 1 : 0,
    },
  });
  fx.shape(spectrumBarBank, {
    name: 'barBank',
    at: GROW,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'accent',
    color3: hot('barBank'),
    glow: soft ? (lightBg ? 0.24 : 0.72) : 0.12,
    p: {
      bars,
      gap,
      drive: () => liveLevel(),
      cycles,
      peakHold: hold,
      bandFocus: () => liveBand(),
      calm: calm ? 1 : 0,
    },
    close: closeBank,
  });

  // ---- 3. Live peak-crest envelope ribbon sweeping across the top of the climbing spectrum ladder.
  const playSeed = fx.rand.next();
  const crestPath = (s: number, u: number): [number, number] => {
    const f = clamp01(s);
    const x = lerp(-halfW * 0.85, halfW * 0.85, f);
    const sweepU = u * cycles * TAU;
    const ph = playSeed * TAU;
    const move = calm ? 0.28 : 1;
    const focus = liveBand();
    const c1 = clamp01(focus + 0.28 * move * Math.sin(sweepU + ph));
    const c2 = clamp01(0.2 + 0.16 * move * Math.cos(sweepU * 2 - ph * 1.3));
    const c3 = clamp01(0.76 + 0.14 * move * Math.sin(sweepU * 2 + ph * 0.7));
    const hRaw =
      (Math.exp(-(((f - c2) / 0.15) ** 2)) * 0.55 +
        Math.exp(-(((f - c1) / 0.18) ** 2)) * 0.78 +
        Math.exp(-(((f - c3) / 0.14) ** 2)) * 0.48) * liveLevel();
    // Smooth soft-knee ceiling keeps the envelope ribbon silky smooth with zero sharp kink on high peaks.
    const h = (hRaw + 0.05 * hold) / (1 + 0.18 * (hRaw + 0.05 * hold));
    const y = lerp(-halfH * 0.72, halfH * 0.78, clamp01(h));
    return [x, y];
  };
  const ribbonW = (0.055 + 0.025 * hold) * Math.sqrt(H / 1.7) * (calm ? 0.65 : 1);
  fx.ribbon({
    name: 'sweepCursor',
    at: GROW,
    path: crestPath,
    head: (u) => clamp01(u * 1.25),
    tail: (u) => clamp01((u - 0.18) * 1.25),
    width: keys([0, 0], [0.12, ribbonW], [0.82, ribbonW * 0.9], [0.96, 0]),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.5,
    color: own('sweepCursor') ? ['secondary', 'primary', 'primary'] : ['secondary', 'accent', hot('sweepCursor')],
    alpha: flat ? 1 : keys([0, 0], [0.12, calm ? 0.55 : 0.88], [0.84, calm ? 0.45 : 0.8], [1, 0]),
    glow: soft ? (lightBg ? 0.26 : 0.9) : 0.15,
    segments: 34,
    close: closeRibbon,
  });

  // ---- 4. Over-range peak sparks snapping upward from the tallest climbing bars (real upward buoyancy).
  const sparkRate = fx.p.peakSparks * (0.65 + 0.35 * speed) * fx.intensity;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'peakSparks',
      sprite: 'spark',
      rate: sparkRate,
      // Longest life 0.5 divides PERIOD (2) cleanly and stays tight inside bounds under fire/ice elements.
      life: [0.24, 0.5],
      from: { shape: 'line', from: [-W * 0.42, H * 0.25], to: [W * 0.42, H * 0.25] },
      dir: UP,
      spread: calm ? 0.25 : 0.75,
      speed: [0.45 * speed, 1.05 * speed],
      gravity: -1.45,
      drag: 1.8,
      size: pix ? [0.05, 0.08] : [0.048, 0.085],
      aspect: pix ? 1 : [1.3, 2.2],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.76, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: own('peakSparks') ? ['primary', 'secondary'] : [hot('peakSparks'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.25 : 0.95) : 0.2,
      close: shrinkOut,
    });
    // Crisp final release scatter as the signal drops away on stop().
    fx.sprites({
      name: 'peakSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.peakSparks * 0.45 * k)),
      emit: 0.08,
      life: [0.18, 0.3],
      from: { shape: 'line', from: [-W * 0.42, H * 0.15], to: [W * 0.42, H * 0.15] },
      dir: UP,
      spread: 1.1,
      speed: [0.65, 1.45],
      gravity: -1.1,
      drag: 2.2,
      size: pix ? [0.05, 0.08] : [0.048, 0.085],
      aspect: pix ? 1 : [1.2, 2.0],
      sizeOver: keys([0, 1], [0.68, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: own('peakSparks') ? ['primary', 'secondary'] : [hot('peakSparks'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.24 : 0.9) : 0.18,
    });
  }

  // ---- 5. Falling peak-ghost phosphor dust settling downward behind receding peaks under real downward gravity.
  const dustRate = fx.p.peakDust * fx.intensity;
  if (dustRate > 0) {
    fx.sprites({
      name: 'peakDust',
      sprite: 'mote',
      rate: dustRate,
      // Longest life 0.5 divides PERIOD (2) cleanly and stays bounded cleanly under heavy elements.
      life: [0.28, 0.5],
      from: { shape: 'box', w: W * 0.86, h: H * 0.45, at: [0, H * 0.08] },
      dir: DOWN,
      spread: 0.45,
      speed: [0.12, 0.36],
      // Real positive downward gravity so gravity: 0 and floor options visibly control the settling peak dust.
      gravity: 1.85,
      drag: 0.85,
      size: [0.05, 0.09],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: own('peakDust') ? ['primary', 'secondary'] : ['secondary', 'accent'],
      glow: soft && !lightBg ? 0.48 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Pulsing console phosphor light tied to the climbing bands.
  const lightWave = pulse(cycles);
  fx.light({
    name: 'light',
    at: GROW,
    color: 'accent',
    intensity: (u) => (0.45 + 0.45 * lightWave(u)) * liveLevel(),
    radius: W * 0.9 + H,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  // ---- 7. Lab-bench audio cues: subtle lock-in charge, steady bench hum loop, and clean downward sweep on stop.
  fx.sound('charge', { volume: 0.36, pitch: 0.95 + 0.12 * speed });
  fx.sound('portal', { loop: true, volume: 0.15, pitch: 1.48 });
  fx.sound('sweep', { when: 'stop', volume: 0.42, pitch: 0.82 });
}

export default defineEffect({
  id: 'tech.spectrum-analyser-peaks',
  title: 'Spectrum Analyser Peaks',
  category: 'tech',
  kind: 'hud',
  objects: [],
  use: 'A lab-bench spectrum analyser bank of narrow segmented bars climbs with hanging peak-hold caps inside a graticule frame, then sinks back when stopped. Drive live levels with handle.set("level", n).',
  find: {
    en: ['spectrum analyser', 'equalizer bars', 'audio peaks', 'frequency bars', 'vu meter', 'peak hold', 'graticule', 'tech hud', 'sound ladder'],
    zh: ['频谱分析仪', '音频柱', '峰值保持', '均衡器', '频段波形', '科技仪表'],
  },
  events: ['charge.gather', 'ui.target', 'objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.05,
  center: [0, 0.08],
  // At bankWidth 4.2, bankHeight 2.6 and riseSpeed 2.2 together, bezel and buoyant peak sparks reach about 2.85 units.
  extentMax: 3.15,
  elemental: true,
  params: {
    barCount: { default: 24, min: 8, max: 32, about: 'Number of narrow frequency-band bars across the analyser bank; rounded to a whole number.' },
    riseSpeed: { default: 1, min: 0.5, max: 2.2, about: 'How briskly the frequency bands climb, sweep across the bank and pulse.' },
    columnGap: { default: 0.28, min: 0.1, max: 0.55, about: 'Gap between adjacent spectrum bars as a share of each column slot.' },
    bankWidth: { default: 2.8, min: 1.5, max: 4.2, about: 'Full horizontal width of the analyser frame and bar bank, in units.' },
    bankHeight: { default: 1.7, min: 0.9, max: 2.6, about: 'Full vertical height of the analyser frame and climbing bars, in units.' },
    peakHold: { default: 1, min: 0.2, max: 2, about: 'How high and brightly the hanging peak-hold caps float above the climbing bars.' },
    peakSparks: { default: 14, min: 0, max: 36, about: 'Bright over-range sparks lifting off the tallest peak caps per second; 0 for none.' },
    peakDust: { default: 12, min: 0, max: 32, about: 'Phosphor afterimage dust specks settling downward behind falling peaks per second; 0 for none.' },
  },
  variants: {
    labPhosphor: {
      about: 'A classic green-amber bench analyser: thirty-two crisp narrow bars with bright hanging peak caps and steady sweeps.',
      colors: ['#38f27c', '#185c42', '#ffd23f', '#e8ffe6'],
      params: { barCount: 32, columnGap: 0.24, peakHold: 1.4, riseSpeed: 1.1 },
    },
    overloadRed: {
      about: 'A hot clipping alarm bank: wide bars surging fast with fierce crimson-gold peaks and heavy sparks.',
      colors: ['#ff3b30', '#691826', '#ffaa2b', '#fff4cc'],
      params: { barCount: 16, riseSpeed: 2, peakHold: 1.8, peakSparks: 34, bankHeight: 2.2 },
    },
    iceTelemetry: {
      about: 'A clean glacial cyan readout: sparse wide octave columns, slow calm sweeps and no over-range sparks.',
      colors: ['#47d7ff', '#1c4c7a', '#9e8cff', '#eef9ff'],
      speed: 0.78,
      params: { barCount: 12, columnGap: 0.42, riseSpeed: 0.65, peakSparks: 0 },
      parts: { peakSparks: { off: true } },
    },
    synthRack: {
      about: 'A neon magenta-cyan console equalizer: wide compact strip with lively sweeping bands and floating dust.',
      colors: ['#ff3ec8', '#422078', '#38f0ff', '#fff0ff'],
      params: { barCount: 24, bankWidth: 3.6, bankHeight: 1.25, riseSpeed: 1.6, peakDust: 26 },
    },
    bluePeak: {
      about: 'A single broad blue peak pulsing on the wavelength graticule: eight wide dense columns with bright peak caps and no sparks, dust or sweep cursor.',
      colors: ['#0080ff', '#143a80', '#46b6ff', '#eaf6ff'],
      params: { barCount: 8, bankWidth: 3.0, bankHeight: 2.6, columnGap: 0.1, riseSpeed: 1.5, peakHold: 1.3, peakSparks: 0, peakDust: 0 },
      parts: { sweepCursor: { off: true }, peakSparks: { off: true }, peakDust: { off: true } },
    },
  },
  source: 'spectrum-analyser-peaks/bin-ladder-rise',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

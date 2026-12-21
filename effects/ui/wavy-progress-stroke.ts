import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wavyCrest, wavyGlint, wavyStroke, wavyTrack } from '../../shapes/wavy-progress-stroke.ts';

type Param = 'length' | 'thickness' | 'waveSize' | 'waves' | 'rise' | 'fillTime' | 'crestSize' | 'motes';

/** Effect length: fill, a short hold at full, then a clean shrink to nothing. */
const DUR = 2.4;
/** u (0..1 of DUR) when the stroke begins, when the bar starts closing, and when it is empty. */
const FILL_START = 0.06;
const CLOSE_START = 0.86;
const CLOSE_END = 0.965;
/** Mote bursts shed around the leading crest as it fills. */
const BURST_AT = [0.06, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9] as const;

function make(fx: Fx<Param>, calm: boolean): void {
  const { length, thickness, waveSize, waves, rise, fillTime, crestSize, motes } = fx.p;
  const duration = DUR;
  const fillStartSec = FILL_START * duration;
  const fillEndSec = fillStartSec + fillTime;
  const k = (waves * Math.PI) / Math.max(length, 0.05);
  // Seeded choices: wave phase, crest glint angle.
  const phase0 = fx.rand.range(0, TAU);
  const spin0 = fx.rand.range(0, TAU);
  const grow = 0.86 + 0.14 * Math.sqrt(fx.intensity);

  const fillOf = (u: number): number => {
    const t = clamp01((u - FILL_START) / (fillTime / duration));
    return 0.25 * t + 0.75 * ease.smooth(t);
  };
  const phaseOf = (u: number): number => phase0 + (calm ? 0 : u * TAU * 1.35);
  const ampOf = (u: number): number => waveSize * (0.35 + 0.65 * fillOf(u));
  const riseOf = (u: number): number => rise * fillOf(u);
  const openK = (u: number): number => 0.86 + 0.14 * ease.outCubic(clamp01(u / 0.06));
  const closeK = (u: number): number => {
    if (u < CLOSE_START) return 1;
    if (u >= CLOSE_END) return 0;
    return 1 - ease.in((u - CLOSE_START) / (CLOSE_END - CLOSE_START));
  };
  const scaleOf = (u: number): number => openK(u) * closeK(u);
  const tipX = (u: number): number => -length + 2 * length * fillOf(u);
  const tipY = (u: number): number => riseOf(u) + ampOf(u) * Math.sin((tipX(u) + length) * k + phaseOf(u));

  const trackThick = thickness * 1.35 + 0.05;

  // ---- 1. Track: recessed gauge rail with rim and tick marks; shrinks away cleanly at the end.
  fx.shape(wavyTrack, {
    name: 'track',
    pos: [0, 0],
    size: [u => (length + trackThick + 0.42) * scaleOf(u), u => (trackThick + 0.3) * scaleOf(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.2,
    p: {
      len: u => length * scaleOf(u),
      thick: u => trackThick * scaleOf(u),
      ticks: 5,
      rim: 0.26,
    },
  });

  // ---- 2. Stroke: the main wavy fill, swelling and lifting as it advances from left to right.
  fx.shape(wavyStroke, {
    name: 'stroke',
    pos: [0, 0],
    size: [u => (length + thickness + 0.42) * scaleOf(u), u => (thickness + waveSize + rise + 0.3) * scaleOf(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.7,
    p: {
      len: u => length * scaleOf(u),
      thick: u => thickness * scaleOf(u),
      amp: u => ampOf(u) * scaleOf(u),
      rise: u => riseOf(u) * scaleOf(u),
      fill: u => fillOf(u),
      waves,
      phase: u => phaseOf(u),
    },
  });

  // ---- 3. Crest: bright bead and star glint riding the leading tip of the wave.
  const crestQuad = 0.3 * crestSize * grow;
  fx.shape(wavyCrest, {
    name: 'crest',
    pos: u => [tipX(u) * scaleOf(u), tipY(u) * scaleOf(u)],
    size: u => crestQuad * scaleOf(u),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.85,
    p: {
      core: 0.4,
      reach: 0.95,
      arm: 0.18,
      haloR: 0.6,
      spin: u => spin0 + (calm ? 0 : u * 1.6),
    },
  });

  // ---- 4. Motes: sparkle puffs shed around the crest as it passes, drifting upward with real buoyancy.
  const perBurst = Math.max(1, Math.round((motes * fx.intensity) / 3));
  for (const place of BURST_AT) {
    const tSec = fillStartSec + fillTime * place;
    const u = tSec / duration;
    const sc = scaleOf(u);
    const x = tipX(u) * sc;
    const y = tipY(u) * sc;
    fx.sprites({
      name: 'motes',
      at: tSec,
      count: perBurst,
      sprite: 'mote',
      life: [0.38, 0.62],
      from: { shape: 'disc', r: 0.06 * sc, at: [x, y] },
      dir: Math.PI / 2,
      spread: 1.35,
      speed: [0.35, 0.8],
      gravity: -0.9,
      drag: 0.5,
      size: [0.07, 0.13],
      sizeOver: (v: number) => 1 - v,
      alphaOver: (v: number) => 1 - v * v,
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- 5. Glint: four-point flare that blooms at the full end of the bar when the fill completes.
  const glintAtSec = fillEndSec;
  const glintDur = Math.max(0.24, Math.min(0.52, CLOSE_START * duration - glintAtSec));
  const gBase = 0.62 * crestSize * grow;
  fx.shape(wavyGlint, {
    name: 'glint',
    at: glintAtSec,
    dur: glintDur,
    pos: v => {
      const u = (glintAtSec + v * glintDur) / duration;
      const sc = scaleOf(u);
      return [length * sc, tipY(u) * sc];
    },
    size: v => gBase * ease.outCubic(clamp01(v / 0.22)) * (1 - ease.in(clamp01((v - 0.5) / 0.5))),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.9,
    p: {
      reach: 0.9,
      arm: 0.19,
      ringR: v => 0.28 + 0.44 * ease.outCubic(clamp01(v / 0.8)),
      ringW: 0.08,
      core: v => 0.22 * (1 - clamp01((v - 0.3) / 0.7)),
      spin: v => spin0 + (calm ? 0 : v * 2.4),
    },
  });

  // ---- Audio and the full signal.
  fx.sound('sweep', { volume: 0.22, pitch: 1.15 });
  fx.sound('sparkle', { at: fillEndSec, volume: 0.5, pitch: 1.15 });
  fx.sound('chime', { at: fillEndSec + 0.05, volume: 0.26, pitch: 1.05 });
  fx.signal('full', fillEndSec);
}

export default defineEffect({
  id: 'ui.wavy-progress-stroke',
  title: 'Wavy progress stroke',
  category: 'ui',
  use: 'Place on a HUD or loading screen while a task fills a meter from left to right; the wavy stroke rises and crests as it advances and glints when full.',
  find: {
    en: ['wavy rising progress bar stroke', 'wavy progress bar', 'rising wave progress meter', 'cresting loading bar', 'wave progress fill', 'wavy loading stroke'],
    zh: ['波浪上升进度条', '波纹进度条', '上升波浪加载条', '波浪形进度填充', '波动进度条'],
  },
  events: ['level.complete', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  extentMax: 3.4,
  kind: 'hud',
  objects: [],
  params: {
    length: { default: 1.9, min: 1.4, max: 2.4, about: 'Half-length of the bar from its centre to either end.' },
    thickness: { default: 0.13, min: 0.09, max: 0.19, about: 'Half-thickness of the wavy progress stroke.' },
    waveSize: { default: 0.16, min: 0.08, max: 0.26, about: 'Height of the wave crests once the stroke is full.' },
    waves: { default: 2.5, min: 1.5, max: 4, about: 'Number of wave crests along the whole bar.' },
    rise: { default: 0.2, min: 0.05, max: 0.4, about: 'How far the stroke lifts above the track by the time it fills.' },
    fillTime: { default: 1.4, min: 0.8, max: 1.6, about: 'Seconds the stroke takes to reach the end of the bar.' },
    crestSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the bright crest bead and completion glint.' },
    motes: { default: 12, min: 4, max: 28, about: 'Sparkle motes shed around the moving crest.' },
  },
  variants: {
    liquid: {
      about: 'A slow, thick rolling wave in cool cyan that swells high before settling full.',
      colors: ['#45d9ff', '#1553a8', '#a9f8ff', '#f4feff'],
      params: { thickness: 0.18, waveSize: 0.24, waves: 1.6, rise: 0.32, fillTime: 1.55, crestSize: 1.35, motes: 18 },
    },
    swift: {
      about: 'A fast thin gold stroke with tight rapid crests and a quick bundle of sparks.',
      colors: ['#ffcf4a', '#a84a12', '#fff1a8', '#fffdf0'],
      params: { length: 2.3, thickness: 0.095, waveSize: 0.11, waves: 4, rise: 0.14, fillTime: 0.85, crestSize: 0.85, motes: 8 },
    },
    gentle: {
      about: 'A short, low soft-violet wave that barely lifts and drifts up with a few motes.',
      colors: ['#b98cff', '#4a2c94', '#ffb8f0', '#fef2ff'],
      params: { length: 1.45, thickness: 0.1, waveSize: 0.09, waves: 2.1, rise: 0.06, fillTime: 1.55, crestSize: 0.8, motes: 6 },
    },
    grand: {
      about: 'A tall, broad emerald wave near the top of every range with a bright wide crest.',
      colors: ['#3dff9a', '#0d6a48', '#fff27a', '#f6fff5'],
      params: { length: 2.35, thickness: 0.185, waveSize: 0.255, waves: 3.1, rise: 0.38, fillTime: 1.55, crestSize: 1.45, motes: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

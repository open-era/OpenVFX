import { bump, clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  eyeChartCard,
  eyeChartLampSweep,
  eyeChartLetters,
  eyeChartTable,
} from '../../shapes/ui-eye-chart-letter-reveal.ts';

type Params =
  | 'rowCount'
  | 'shrinkRatio'
  | 'lineGap'
  | 'cardScale'
  | 'lampBrightness'
  | 'sweepSpeed'
  | 'moteCount'
  | 'glintCount';

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * A printed Snellen eye-chart card lies on a wooden table with shrinking rows of crisp capital letters
 * that settle into place with a faint hush as a soft desk-lamp light glides across the card.
 */
function buildChart(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const scale = fx.p.cardScale * k;
  const rows = Math.round(fx.p.rowCount);
  const shrink = fx.p.shrinkRatio;
  const gap = fx.p.lineGap;
  const warmth = fx.p.lampBrightness;

  // Shared square quad for the wooden tabletop, printed eye-chart card, letters, and sliding lamp sheen.
  const quad = 1.38 * scale;
  const frameDur = 1.46;

  // Lamp sweep timing driven by sweepSpeed (0.6..1.75): glides from top to bottom across the card.
  const sweepStart = 0.08;
  const sweepDur = Math.max(0.46, Math.min(1.02, 0.78 / fx.p.sweepSpeed));
  const sweepEnd = Math.min(1.22, sweepStart + sweepDur);

  const sweepFracAt = (t: number): number => clamp01((t - sweepStart) / Math.max(0.1, sweepEnd - sweepStart));
  // Lamp sweep vertical coordinate from top (+0.85) to bottom (-0.85) in card uv units.
  const sweepYAt = (t: number): number => {
    const f = ease.inOut(sweepFracAt(t));
    return calm ? 0.12 - 0.24 * f : 0.92 - 1.84 * f;
  };

  // Smooth open and clean shrink-out for the table and printed card (no ghosts in flat themes).
  const cardReveal = (u: number): number => {
    if (u < 0.09) return ease.outCubic(u / 0.09);
    if (u > 0.86) return 1 - ease.in((u - 0.86) / 0.14);
    return 1;
  };

  // ---- 1. Wide wooden tabletop surface cradling the upright printed letter card.
  fx.shape(eyeChartTable, {
    name: 'woodenTable',
    at: 0,
    dur: frameDur,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.09, 1], [0.85, 1], [1, 0]),
    glow: 0.12,
    p: {
      halfW: 0.88,
      halfH: 0.74,
      sweepY: (u) => sweepYAt(u * frameDur),
      warmth: (u) => (0.55 + 0.45 * warmth) * bump(0.45)(u),
      reveal: cardReveal,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Upright printed eye-chart paper card with classic hairline frame and calibration rule lines.
  fx.shape(eyeChartCard, {
    name: 'letterCard',
    at: 0.02,
    dur: frameDur - 0.04,
    size: quad,
    color: 'primary',
    color2: fx.recoloured('letterCard', true) ? 'primary' : 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.09, 0.96], [0.85, 0.96], [1, 0]),
    glow: 0.22,
    p: {
      halfW: 0.58,
      halfH: 0.72,
      sweepY: (u) => sweepYAt(0.02 + u * (frameDur - 0.04)),
      warmth: (u) => (0.60 + 0.45 * warmth) * bump(0.45)(u),
      reveal: cardReveal,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Shrinking rows of crisp Snellen block capitals settling into place as the lamp passes.
  // glow: 0 keeps the printed type razor-sharp against the luminous paper card in neon, toon, and pixel.
  const lettersDur = frameDur - 0.06;
  fx.shape(eyeChartLetters, {
    name: 'letterRows',
    at: 0.04,
    dur: lettersDur,
    size: quad,
    color: 'secondary',
    color2: 'accent',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.85, 1], [1, 0]),
    glow: 0,
    p: {
      halfW: 0.58,
      halfH: 0.72,
      rows,
      shrink,
      gap,
      progress: (u) => {
        const t = 0.04 + u * lettersDur;
        return ease.outCubic(sweepFracAt(t));
      },
      reveal: cardReveal,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Soft desk-lamp light band sliding smoothly across the printed card.
  const lampDur = Math.max(0.50, sweepEnd - sweepStart + 0.14);
  const lampPeakW = (flat ? 0.18 : 0.24) * Math.sqrt(chunk) * (0.72 + 0.28 * warmth);
  fx.shape(eyeChartLampSweep, {
    name: 'lampSweep',
    at: sweepStart,
    dur: lampDur,
    size: quad,
    color: fx.recoloured('lampSweep', true) ? 'primary' : 'core',
    color2: 'accent',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.74], [0.74, 0.68], [1, 0]),
    glow: 0.46,
    p: {
      halfW: 0.58,
      halfH: 0.72,
      sweep: (u) => {
        const t = sweepStart + u * lampDur;
        return sweepYAt(t);
      },
      width: (u) => {
        if (u < 0.16) return lampPeakW * ease.outCubic(u / 0.16);
        if (u > 0.76) return lampPeakW * (1 - ease.inOut(clamp01((u - 0.76) / (flat ? 0.20 : 0.24))));
        return lampPeakW;
      },
      warmth: (u) => (0.65 + 0.45 * warmth) * (0.55 + 0.45 * bump(0.48)(u)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Fine sunlit dust motes drifting softly over the wooden table under real gravity.
  if (fx.p.moteCount >= 1) {
    fx.sprites({
      name: 'deskMotes',
      at: 0.10,
      emit: 0.52,
      sprite: 'mote',
      count: fx.p.moteCount * fx.intensity,
      life: [0.38, 0.62],
      from: { shape: 'box', w: 1.55 * scale, h: 1.45 * scale, at: [0, 0.14 * scale] },
      dir: -Math.PI * 0.5,
      spread: 1.4,
      speed: calm ? [0.06, 0.18] : [0.12, 0.34],
      gravity: 1.55,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.11, freq: 2.1 },
      size: flat ? (pixel ? [0.052, 0.072] : [0.044, 0.064]) : [0.05, 0.088],
      sizeOver: bump(0.35),
      ...(flat ? {} : { alphaOver: bump(0.35) }),
      color: fx.recoloured('deskMotes', true) ? ['primary', 'accent'] : ['core', 'accent', 'primary'],
      glow: 0.75,
    });
  }

  // ---- 6. Small crisp optical glints catching the card border and settled calibration rules.
  if (fx.p.glintCount >= 1) {
    fx.sprites({
      name: 'focusGlints',
      at: sweepStart + 0.08,
      emit: Math.min(0.62, sweepDur),
      sprite: 'flare',
      count: fx.p.glintCount * fx.intensity,
      life: [0.22, 0.36],
      from: { shape: 'box', w: 1.15 * scale, h: 1.38 * scale },
      speed: calm ? [0.04, 0.10] : [0.08, 0.26],
      drag: 3.2,
      gravity: 0.65,
      size: flat ? [0.064, 0.105] : [0.072, 0.13],
      sizeOver: bump(0.32),
      ...(flat ? {} : { alphaOver: bump(0.32) }),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.2, 2.2],
      color: fx.recoloured('focusGlints', true) ? ['primary', 'accent'] : ['core', 'accent', 'primary'],
      glow: 0.92,
    });
  }

  // ---- 7. Soft desk-lamp scene light, subtle settle feel, and hushed reading-room audio.
  fx.light({
    name: 'lampSweep',
    at: sweepStart,
    dur: lampDur,
    color: 'accent',
    radius: (1.8 + 0.9 * warmth) * scale,
    intensity: (u) => (0.95 + 0.65 * warmth) * fx.intensity * bump(0.45)(u),
  });

  if (!calm) {
    fx.feel({ at: Math.min(1.1, sweepEnd * 0.85), zoom: 0.016 });
  }
  fx.sound('sweep', { at: sweepStart, pitch: 1.05, volume: 0.36 });
  fx.sound('sparkle', { at: Math.min(1.15, sweepEnd * 0.85), pitch: 1.3, volume: 0.38 });
}

export default defineEffect({
  id: 'ui.eye-chart-letter-reveal',
  title: 'Eye Chart Letter Reveal',
  category: 'ui',
  kind: 'glyph',
  objects: ['woodenTable', 'letterCard'],
  use: 'Play when revealing a vision check, optotype card or graded inspection list: a printed card with shrinking rows of capitals settles into crisp focus as a soft lamp light glides across it.',
  find: {
    en: ['eye chart', 'snellen', 'letter card', 'optotype', 'shrinking rows', 'lamp sweep', 'vision test', 'wooden table'],
    zh: ['视力表', '字母卡', '逐行缩小', '台灯扫光', '视觉揭示'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: 1.5,
  center: [0, 0],
  extent: 1.55,
  // At max cardScale (1.45), quad reaches 2.0 units and dust motes settle comfortably inside 2.35 units.
  extentMax: 2.35,
  source: 'eye-chart-letter-reveal/paper-card-row-shrink',
  params: {
    rowCount: {
      default: 5,
      min: 3,
      max: 6,
      about: 'Number of shrinking rows of printed capital letters on the eye chart card; rounded to a whole number.',
    },
    shrinkRatio: {
      default: 0.78,
      min: 0.66,
      max: 0.9,
      about: 'Scale ratio of each row relative to the row above it: lower shrinks steeply, higher keeps rows nearer in size.',
    },
    lineGap: {
      default: 1.0,
      min: 0.72,
      max: 1.38,
      about: 'Vertical line-spacing multiplier between consecutive rows of capital letters.',
    },
    cardScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the printed eye-chart card and wooden tabletop frame in units.',
    },
    lampBrightness: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Warmth and brightness of the soft desk-lamp light sliding across the card.',
    },
    sweepSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.75,
      about: 'How briskly the soft lamp light glides down the card as the rows settle into place.',
    },
    moteCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'How many fine sunlit dust motes drift across the wooden table through the lamp beam; 0 for none.',
    },
    glintCount: {
      default: 8,
      min: 0,
      max: 20,
      about: 'How many small optical glints catch the card edges as the letter rows settle; 0 for none.',
    },
  },
  variants: {
    parchmentStudy: {
      about: 'A warm cream parchment card resting on walnut wood under an amber study lamp with drifting dust.',
      colors: ['#f7ead2', '#6b4226', '#d98a36', '#fffbf0'],
      params: { lampBrightness: 1.55, moteCount: 22, sweepSpeed: 0.78 },
      speed: 0.88,
    },
    clinicalOptic: {
      about: 'A crisp cool-white diagnostic chart with six steeply shrinking rows, swift lamp sweep and sharp glints.',
      colors: ['#e3f2ff', '#1c407a', '#35b8a4', '#ffffff'],
      params: { rowCount: 6, shrinkRatio: 0.7, sweepSpeed: 1.55, glintCount: 16, moteCount: 0 },
      parts: { deskMotes: { off: true } },
      speed: 1.18,
    },
    largePrint: {
      about: 'A bold three-row large-print reading card with generous spacing and broad tabletop framing.',
      colors: ['#fff0c2', '#4a3566', '#ff7b54', '#ffffff'],
      params: { rowCount: 3, shrinkRatio: 0.88, lineGap: 1.28, cardScale: 1.28, glintCount: 12 },
      pitch: 0.9,
    },
    pocketCard: {
      about: 'A compact near-vision reading card scaled down for subtle UI reveals with quiet hush audio.',
      scale: 0.74,
      params: { rowCount: 4, cardScale: 0.76, lampBrightness: 0.7, moteCount: 6, glintCount: 4 },
      volume: 0.6,
      pitch: 1.25,
    },
  },
  build(fx) {
    buildChart(fx, false);
  },
  reduced(fx) {
    buildChart(fx, true);
  },
});

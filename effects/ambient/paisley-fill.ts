import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paisleyDots, paisleyFill, paisleyGlow, paisleyRim } from '../../shapes/paisley-fill.ts';

type Param = 'motifSize' | 'rows' | 'turn' | 'wave' | 'curl' | 'ornament' | 'tide' | 'swellTime' | 'hold';

/** Seconds the whole effect plays. */
const DURATION = 2.6;
/** Seconds the pattern takes to deflate once its hold ends, before the timing is squeezed to fit. */
const DEFLATE = 0.75;
/** Seconds left empty after everything has gone. */
const TAIL = 0.15;

/**
 * The paisley colour fill, shared by every layer: the pattern swells outward from the centre as a wave of motifs
 * that fill with colour from the bottom up, holds a moment, then deflates back to empty. Every layer takes the same
 * shape parameters and the same swell curve, drawn in order glow, filled bodies, borders, pearls.
 */
function swell(fx: Fx<Param>, calm: boolean): void {
  const { motifSize, rows, turn, wave, curl, ornament, tide, swellTime, hold } = fx.p;
  const endAt = DURATION - TAIL;
  const total = swellTime + hold + DEFLATE;
  const f = endAt / total;
  const swellEnd = swellTime * f;
  const holdStart = calm ? 0.1 : Math.min(swellEnd + hold * f, endAt - 0.2);
  // Calm (reduced motion): the full pattern stands still from the start and fades away once, with no swell or
  // deflate motion, so no spot changes there and back.
  const grow = (u: number): number => {
    if (calm) return 1;
    const t = u * DURATION;
    if (t <= swellEnd) return ease.smooth(clamp01(t / Math.max(swellEnd, 1e-4)));
    if (t <= holdStart) return 1;
    if (t <= endAt) return 1 - ease.inOut(clamp01((t - holdStart) / Math.max(endAt - holdStart, 1e-4)));
    return 0;
  };
  const alpha = (u: number): number => {
    if (calm) return 1 - ease.smooth(clamp01((u - 0.15) / 0.85));
    const t = u * DURATION;
    const up = ease.smooth(clamp01(t / 0.12));
    const down = 1 - ease.smooth(clamp01((t - (endAt - 0.14)) / 0.12));
    return up * down;
  };
  const p = {
    grow, rows, turn: (turn * Math.PI) / 180, motif: motifSize, curl, ornament, tide, stagger: wave,
  };
  fx.post(paisleyGlow, {
    name: 'glow', anchored: true, dur: DURATION, color: 'primary', color2: 'secondary', alpha, p,
  });
  fx.post(paisleyFill, {
    name: 'paisley', anchored: true, dur: DURATION, color: 'primary', color2: 'secondary', color3: 'accent', alpha, p,
  });
  fx.post(paisleyRim, {
    name: 'border', anchored: true, dur: DURATION, color: 'accent', color2: 'core', color3: 'primary', alpha, p,
  });
  fx.post(paisleyDots, {
    name: 'pearls', anchored: true, dur: DURATION, color: 'accent', color2: 'core', alpha, p,
  });
  fx.sound('sweep', { at: 0.04, volume: calm ? 0.3 : 0.35, pitch: 1.15 });
  fx.sound('shimmer', { at: calm ? 0.35 : holdStart, volume: 0.22, pitch: 1.3 });
}

export default defineEffect({
  id: 'ambient.paisley-fill',
  title: 'Paisley colour fill',
  category: 'ambient',
  kind: 'wash',
  objects: [],
  use: 'A patterned surface fills with colour: play it full screen when a zone, panel or scene is claimed by a bright paisley print that swells out from the centre and fills with colour.',
  find: {
    en: ['paisley', 'swelling pattern', 'teardrop pattern', 'colour fill', 'pattern fill', 'textile', 'boteh', 'ornamental fill'],
    zh: ['佩斯利', '涡纹', '花纹填充', '色彩填充', '膨胀图案'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  params: {
    motifSize: { default: 0.95, min: 0.5, max: 1.05, about: 'How large each paisley motif is inside its cell: 0.5 small spots, 1.05 nearly touching.' },
    rows: { default: 3, min: 2, max: 5, about: 'Paisley rows stacked across the height of the screen: more rows pack in smaller motifs.' },
    turn: { default: 15, min: -60, max: 60, about: 'Rotation of the whole pattern in degrees.' },
    wave: { default: 0.5, min: 0, max: 1, about: 'How far the swell sweeps outward from the centre as a radial wave: 0 swells all the motifs together, 1 a strong outward wave.' },
    curl: { default: 1, min: 0.5, max: 1.15, about: 'How far the tail of each paisley curls over: 0.5 a short hook, 1.15 a deep curl.' },
    ornament: { default: 1, min: 0.4, max: 1.4, about: 'Size of the pearls and weight of the border and inner contour line.' },
    tide: { default: 1, min: 0.35, max: 1.05, about: 'How high the colour fills inside each motif at the peak: 0.35 only the bottom third, 1.05 a full fill.' },
    swellTime: { default: 0.8, min: 0.5, max: 1.2, about: 'Seconds the pattern takes to swell out from its centre.' },
    hold: { default: 0.8, min: 0.35, max: 1, about: 'Seconds the full pattern holds before it deflates.' },
  },
  variants: {
    dense: {
      about: 'A fine, tightly packed paisley print in royal purple and gold, swelling fast in a wide outward wave.',
      colors: ['#6d28d9', '#2e1065', '#facc15', '#fef3c7'],
      params: { rows: 5, motifSize: 0.78, turn: 0, wave: 0.8, swellTime: 0.6, hold: 0.5, ornament: 1.1, tide: 1 },
    },
    bold: {
      about: 'A big, bold teardrop pattern in hot pink and violet with heavy pearls and a deep full tide.',
      colors: ['#ec4899', '#7c3aed', '#22d3ee', '#fef9c3'],
      params: { rows: 2, motifSize: 1, turn: 0, wave: 0.25, curl: 1.12, ornament: 1.4, tide: 1.05, hold: 0.35 },
    },
    gentle: {
      about: 'A slow, soft teal and mint pattern whose colour fills only halfway from a gentle outward wave.',
      colors: ['#14b8a6', '#0f766e', '#5eead4', '#f0fdfa'],
      params: { swellTime: 1.15, hold: 0.95, tide: 0.55, wave: 0.9, ornament: 0.65, motifSize: 0.85, turn: 30 },
    },
    inkOnly: {
      about: 'A line-art version: just the paisley outlines, inner contours and pearls swelling in amber and blue, with no body fill or glow.',
      colors: ['#fbbf24', '#1d4ed8'],
      params: { rows: 3, motifSize: 0.95, turn: 0, wave: 0.4, ornament: 1.15, tide: 0.8, swellTime: 0.9 },
      parts: { paisley: { off: true }, glow: { off: true } },
    },
    quick: {
      about: 'A snappy swell that fills all at once with no outward wave and vanishes quickly.',
      params: { swellTime: 0.5, hold: 0.35, wave: 0, tide: 1.05, turn: -20, motifSize: 0.87 },
    },
  },
  build(fx) {
    swell(fx, false);
  },
  // Reduced motion: the finished pattern stands still and fades, with no swelling wave or deflate motion.
  reduced(fx) {
    swell(fx, true);
  },
});

import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { letterPaper, rainBead, wick, writtenLines } from '../../shapes/rain-smudged-ink.ts';

const duration = 2.4;
const page = (t: number) => {
  const remaining = clamp01((2.3 - t) / 0.58);
  return ease.outCubic(clamp01(t / 0.19)) * remaining * remaining * (3 - 2 * remaining);
};

export default defineEffect({
  id: 'water.rain-smudged-ink',
  title: 'Rain-smudged ink',
  category: 'water',
  use: 'Play over the centre of a note as raindrops soak into the paper and blur its handwriting.',
  find: {
    en: ['raindrops smudging wet paper lines', 'rain on a handwritten letter', 'ink bleeding into paper', 'water stains on a note', 'washed out handwriting'],
    zh: ['雨滴晕染纸上字迹', '雨水打湿信纸', '墨水洇开', '字迹模糊', '纸上水渍'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.6,
  kind: 'drops', objects: ['paper'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.5, about: 'Half the width of the paper and its ink in scene units.' },
    drops: { default: 3, min: 1, max: 4, about: 'Number of separate wet marks on the letter.' },
    interval: { default: 0.33, min: 0.18, max: 0.42, about: 'Seconds between raindrop impacts.' },
    spread: { default: 0.31, min: 0.19, max: 0.39, about: 'How far each stain spreads relative to the page radius.' },
    weight: { default: 0.026, min: 0.016, max: 0.045, about: 'Thickness of the original pen strokes.' },
    fringe: { default: 0.23, min: 0.07, max: 0.43, about: 'Length of the fine tendrils drawn out along the grain.' },
    fold: { default: 0.27, min: 0.13, max: 0.43, about: 'Size of the turned corner of the paper.' },
  },
  variants: {
    tear: { about: 'A single large drop washes out the middle of a personal letter.', params: { drops: 1, spread: 0.39, weight: 0.035 }, speed: 0.8 },
    drizzle: { about: 'Fine drops pepper the thin lines of a field journal.', params: { drops: 4, interval: 0.2, spread: 0.21, weight: 0.018 }, colors: ['#80b8cf', '#274674', '#4697a1', '#f4f2e3'] },
    blotter: { about: 'Thick sepia script bleeds into the coarse fibres of an old page.', params: { weight: 0.043, fringe: 0.42, spread: 0.37, fold: 0.4 }, colors: ['#db9d61', '#582b30', '#b64428', '#ffe9b9'] },
  },
  build(fx) {
    const { radius, drops, interval, spread, weight, fringe, fold } = fx.p as Record<'radius' | 'drops' | 'interval' | 'spread' | 'weight' | 'fringe' | 'fold', number>;
    const jitter = Math.sin(fx.rand.angle()) * 0.082;
    const spots = [[-0.19 + jitter, 0], [0.34 - jitter, 0.245], [0.17 + jitter, -0.49], [-0.43 - jitter, 0.49]] as const;
    const count = Math.round(drops);
    const size = (u: number) => radius * page(u * duration);
    const wet = (i: number, t: number) => ease.outCubic(clamp01((t - 0.25 - interval * i) / 0.84));
    const reach = spread * Math.min(1.07, Math.sqrt(fx.intensity));
    const gap = (i: number) => (u: number) => i < count ? reach * 0.61 * wet(i, u * duration) : 0;
    fx.shape(letterPaper, {
      name: 'paper', dur: duration, size: [size, u => size(u) * 0.86],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0, p: { fold },
    });
    fx.shape(writtenLines, {
      name: 'writing', dur: duration, size: [size, u => size(u) * 0.86],
      color: 'secondary', color2: 'accent', glow: 0,
      p: { jitter, weight, a: gap(0), b: gap(1), c: gap(2), d: gap(3) },
    });
    for (let i = 0; i < count; i++) {
      const [x, y] = spots[i]!;
      const at = 0.25 + i * interval;
      const dur = duration - at;
      const paperSize = (u: number) => radius * page(at + u * dur);
      const soak = (u: number) => wet(i, at + u * dur);
      const stain = reach * (0.92 + 0.08 * Math.cos(fx.rand.angle()));
      fx.shape(wick, {
        name: 'bleed', at, dur, pos: u => [x * paperSize(u), y * paperSize(u)],
        size: u => paperSize(u) * stain * soak(u), color: 'core', color2: 'primary', color3: 'secondary',
        p: { soak, fringe }, glow: 0,
      });
      fx.shape(rainBead, {
        name: 'drops', at: at - 0.105, dur: 0.48, pos: [x * radius, y * radius],
        size: u => radius * stain * (0.44 + 0.58 * ease.outCubic(clamp01((u - 0.22) / 0.78))) * ease.outCubic(clamp01(u / 0.19)),
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.08,
        p: { opening: u => 1.4 * clamp01((u - 0.24) / 0.76) - 0.08 },
      });
      fx.sprites({
        name: 'spray', at, count: Math.round(6 * fx.intensity), life: [0.15, 0.27],
        from: { shape: 'ring', at: [x * radius, y * radius], r: 0.18 * radius * stain },
        sprite: 'mote', color: ['core', 'primary', 'accent'], size: [0.06 * radius * stain, 0.11 * radius * stain],
        speed: [1.6 * radius * stain, 3.1 * radius * stain], drag: 4, gravity: 3 * radius,
        sizeOver: u => 1 - u * u, glow: 0.16,
      });
      fx.sound('drip', { at, pitch: 0.97 + i * 0.09, volume: 0.4 });
    }
  },
});

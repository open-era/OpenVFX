import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { barkBand, fungalLight } from '../../shapes/fungal-bark-lights.ts';

type Params = 'span' | 'height' | 'grain' | 'count' | 'size' | 'halo' | 'blinkRate' | 'wave';

/**
 * One light's glow over the layer clock u: a quick flare, a short bright hold, a soft decay and a dim rest between
 * blinks. The phase shifts its cycle and `cycles` whole blinks fit in the period, so the loop closes on itself.
 */
function blink(u: number, phase: number, cycles: number, rest: number): number {
  const t = ((u * cycles + phase) % 1 + 1) % 1;
  const rise = 0.07;
  const hold = 0.2;
  const end = 0.52;
  let p: number;
  if (t < rise) p = ease.outCubic(t / rise);
  else if (t < hold) p = 1;
  else if (t < end) p = 1 - ease.inOut((t - hold) / (end - hold));
  else p = 0;
  return rest + (1 - rest) * p;
}

/** The furrow displacement shared with the bark shape, so every light rests inside a groove. */
const waveAt = (ux: number, phase: number): number =>
  0.066 * Math.sin(4.4 * ux + phase * 6.2831853) + 0.033 * Math.sin(9.3 * ux - phase * 4.2) + 0.018 * Math.sin(17.2 * ux + phase * 2.3);
const bowAt = (ux: number, phase: number): number => 0.055 * Math.sin(2.3 * ux + phase * 4.0) - 0.04 * ux * ux;

function paint(fx: Fx<Params>, calm: boolean): void {
  const { span, height, grain, count, size, halo, blinkRate, wave } = fx.p;
  const g = Math.max(3, Math.round(grain));
  const n = Math.max(1, Math.round(count));
  const cycles = calm ? 1 : Math.max(1, Math.round(blinkRate));
  const sweep = calm ? 0.05 : wave;
  const inner = 0.74 * span;
  const phaseSeed = fx.rand.next();
  // Flat themes draw the cap smaller than its soft glow, so give it a little more room there, and flatten the furrow waviness.
  const flat = fx.look.solid > 0;
  const flatK = flat ? 1.22 : 1;
  const waveK = flat ? 0.4 : 1;

  fx.shape(barkBand, {
    name: 'bark', size: [span, height],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { grain: g, phase: phaseSeed, flat: flat ? 1 : 0 }, glow: 0,
  });

  // Groove rows across the bark: flow values where fract(flow * grain) passes through 0.
  const rows: number[] = [];
  const lim = 0.38;
  for (let m = Math.ceil(-lim * g); m <= Math.floor(lim * g); m += 1) rows.push(m / g);
  const rowCount = Math.max(1, rows.length);
  const k = Math.pow(fx.intensity, 0.35);

  for (let i = 0; i < n; i += 1) {
    const slot = (i + 0.5 + fx.rand.range(-0.34, 0.34)) / n;
    const ux = -0.74 + 1.48 * slot;
    const rowIndex = fx.rand.int(rowCount);
    const flow = (rows[rowIndex] ?? 0) + fx.rand.range(-0.035, 0.035);
    const y = (flow - waveAt(ux, phaseSeed) * waveK + bowAt(ux, phaseSeed)) * height;
    const lightSize = size * (0.74 + 0.5 * fx.rand.next()) * k * flatK;
    // A wave of blinks runs along the grain from left to right, each light with its own small offset.
    const phase = phaseSeed + sweep * ((ux + 0.74) / 1.48) + rowIndex * 0.05 + fx.rand.range(0, 1) * 0.12;
    fx.shape(fungalLight, {
      name: 'lights', pos: [ux * span, y], size: lightSize,
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: (u) => blink(u, phase, cycles, 0.06),
      glow: 0.92,
      p: { halo: halo * (0.8 + 0.35 * fx.rand.next()) },
    });
  }

  fx.sprites({
    name: 'spores', sprite: 'mote',
    rate: Math.max(2, n * 1.3) * fx.intensity,
    life: [1.2, 2],
    from: { shape: 'box', w: 2 * inner, h: height },
    speed: [0.05, 0.24], gravity: -0.3, drag: 1.5,
    wobble: { amp: 0.06, freq: 1.4 },
    size: [0.03, 0.062],
    sizeOver: (u) => 0.7 + 0.45 * u,
    alphaOver: fade(0.14, 0.5),
    color: ['core', 'accent'], glow: 0.9,
  });

  fx.sound('shimmer', { loop: true, volume: 0.14, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.fungal-bark-lights',
  title: 'Fungal lights blinking along bark',
  category: 'ambient',
  use: 'Place along a fallen log or tree trunk in a dark forest or cavern to show small bioluminescent fungi blinking in a wave along the bark.',
  find: {
    en: ['fungal lights blinking along bark', 'glowing fungi on tree bark', 'bioluminescent mushrooms on a log', 'blinking fungal lights on bark', 'luminescent lichen lights on timber'],
    zh: ['树皮上闪烁的菌光', '树皮上的发光真菌', '树干上的荧光蘑菇', '沿树皮闪烁的菌类光点'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  extent: 2,
  extentMax: 2.6,
  kind: 'lamprow',
  objects: ['bark'],
  params: {
    span: { default: 2.05, min: 1.5, max: 2.6, about: 'Half the length of the strip of bark.' },
    height: { default: 0.66, min: 0.5, max: 0.86, about: 'Half the thickness of the bark strip.' },
    grain: { default: 6, min: 4, max: 9, about: 'Number of furrows running along the bark, rounded to whole furrows.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of fungal lights nestled in the furrows.' },
    size: { default: 0.26, min: 0.16, max: 0.36, about: 'Half-size of each glowing fungal cap in units.' },
    halo: { default: 1, min: 0.4, max: 1.6, about: 'Reach and strength of the soft halo around each light.' },
    blinkRate: { default: 2, min: 1, max: 4, about: 'Whole blinks each light gives in four seconds, rounded to whole blinks.' },
    wave: { default: 0.55, min: 0, max: 1, about: 'How far the blink travels along the grain from end to end, as a share of one blink cycle; 0 blinks together.' },
  },
  variants: {
    amber: {
      about: 'Warm amber caps glow slowly and steadily along a broad, thick log.',
      colors: ['#ffb347', '#8a3d1c', '#ffe9a8'],
      params: { count: 6, size: 0.3, halo: 1.3, blinkRate: 1, wave: 0.3, span: 2.3, height: 0.76 },
    },
    teal: {
      about: 'Many small teal lights race in a quick wave along a long strip of bark.',
      colors: ['#38f2d0', '#1c5f8f', '#c8fff2'],
      params: { count: 12, size: 0.17, halo: 1.5, blinkRate: 3, wave: 0.85, grain: 8, span: 2.5 },
    },
    emerald: {
      about: 'A dense emerald cluster pulses rapidly together on deeply furrowed bark.',
      colors: ['#9dff5a', '#1f6e34', '#f0ffc8'],
      params: { count: 11, size: 0.19, halo: 0.7, blinkRate: 4, wave: 0.15, grain: 9, height: 0.8 }, speed: 0.8,
    },
    ember: {
      about: 'A few dim crimson embers blink lazily on a short piece of bark.',
      colors: ['#ff5a3c', '#7a1d2b', '#ffd0a0'],
      params: { count: 4, size: 0.26, halo: 0.6, blinkRate: 1, wave: 1, span: 1.55, height: 0.52 },
    },
    glacier: {
      about: 'Many small pale-blue lichen lights glow in a slow wave along a long, narrow glacier seam.',
      colors: ['#6fd2ff', '#16456e', '#dcf9ff'],
      params: { count: 12, size: 0.18, halo: 1.6, blinkRate: 1, wave: 0.85, grain: 4, span: 2.45, height: 0.5 }, speed: 0.85,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});

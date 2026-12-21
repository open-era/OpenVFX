import { clamp01, defineEffect, ease } from '../../core/index.ts';

const round = (v: number) => 2 * Math.sqrt(Math.max(0, v * (1 - v)));

const smooth = (x: number) => ease.smooth(clamp01(x));
const duration = 1.35;

export default defineEffect({
  id: 'light.beam-to-static',
  title: 'Beam dissolving into static dots',
  category: 'light',
  use: 'Centre this on a laser as it switches off to leave a brief imprint of stationary dots along its path.',
  find: {
    en: ['beam dissolves into static dots', 'laser breaks into stationary specks', 'light beam disintegrates', 'dotted laser afterimage'],
    zh: ['光束消散成静止光点', '激光分解成光点', '光束熄灭', '点状激光残影'],
  },
  events: ['combo'],
  timing: 'once',
  duration,
  extent: 2.55,
  extentMax: 3.25,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 4.6, min: 3.2, max: 6, about: 'Full length of the uninterrupted beam.' },
    width: { default: 0.36, min: 0.2, max: 0.56, about: 'Thickness across the outer edges of the beam.' },
    count: { default: 11, min: 6, max: 15, about: 'Number of bright points left along the beam, each with two smaller specks.' },
    radius: { default: 0.088, min: 0.055, max: 0.13, about: 'Radius of a bright dot, limited by the spacing between dots.' },
    spread: { default: 0.27, min: 0.12, max: 0.48, about: 'Distance of the outermost specks from the centre line.' },
    breakup: { default: 0.37, min: 0.16, max: 0.49, about: 'Fraction of the play taken by the break from left to right.' },
    linger: { default: 0.77, min: 0.68, max: 0.86, about: 'Fraction of the play before the stationary points start to shrink away.' },
  },
  variants: {
    dottedLine: { about: 'A thin sight line leaves a sparse row of bright red points.', colors: ['#ff5143', '#c82764', '#ffbf66'], params: { count: 7, width: 0.22, spread: 0.12, radius: 0.11 }, parts: { grain: { off: true } } },
    snow: { about: 'A broad icy beam quickly turns to a dense field of fine blue static.', colors: ['#73caff', '#4573da', '#98fff4'], params: { count: 15, width: 0.52, spread: 0.46, radius: 0.064, breakup: 0.18 } },
    slowBurn: { about: 'A short amber bar breaks down slowly into large lingering beads.', colors: ['#ffab20', '#eb4a1c', '#fff381'], speed: 0.72, params: { length: 3.4, count: 8, radius: 0.13, breakup: 0.49, linger: 0.86 } },
  },
  build(fx) {
    const { length, width, count, radius, spread, breakup, linger } = fx.p as Record<'length' | 'width' | 'count' | 'radius' | 'spread' | 'breakup' | 'linger', number>;
    const weight = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const pitch = length / n;
    const calm = fx.reduced;
    const beam = width * weight;
    const r = Math.min(radius * weight, 0.31 * pitch);
    const phase = fx.rand.range(-0.02, 0.02);

    // Each interval pinches onto its own fixed point in space. The points never inherit particle drift.
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const x = (s - 0.5) * length;
      const split = 0.16 + phase + breakup * (calm ? 0.48 : 0.75 * s + 0.25 * fx.rand.range(0, 1));
      const pinch = calm ? 0.23 : 0.14;
      const beamEnd = split - 0.08 + pinch;
      const melt = (u: number) => smooth((u * beamEnd - split + 0.08) / pinch);
      const body = (u: number) => beam * (0.8 + 0.2 * smooth(u * beamEnd / 0.09)) * (1 - melt(u));
      const beadZ = fx.rand.range(-0.52, 0.52) * spread;
      const band = (zOff: number) => ({
        dur: duration * beamEnd, segments: 2, taper: () => 1,
        path: (v: number, u: number): [number, number, number] => [
          x + (v - 0.5) * pitch * (1 - 0.88 * melt(u)),
          0,
          zOff + (beadZ - zOff) * melt(u),
        ],
      });
      fx.ribbon({ ...band(-beam * 0.36), name: 'sheath', width: u => body(u) * (1 - 0.65 * melt(u)), color: 'secondary', glow: 0.34 });
      fx.ribbon({ ...band(0), name: 'beam', width: u => body(u) * 0.72, color: 'primary', glow: 0.48 });
      fx.ribbon({ ...band(beam * 0.22), name: 'filament', width: u => body(u) * (0.32 + 0.44 * melt(u)), color: 'core', glow: 0.58 });

      const end = linger + fx.rand.range(-0.08, 0.015);
      const bead = r * fx.rand.range(0.86, 1.2);
      const offset = fx.rand.range(-0.18, 0.18) * Math.min(beam, spread);
      const start = split - 0.07;
      const life = end + 0.12 - start;
      const dotSize = (u: number) => bead * smooth(u * life / 0.075) * smooth((1 - u) * life / 0.12);
      fx.ribbon({
        name: 'dots', at: duration * start, dur: duration * life, segments: 12,
        path: (v, u): [number, number, number] => [x + (2 * v - 1) * dotSize(u), offset, beadZ],
        width: u => 2 * dotSize(u), taper: round,
        color: i % 3 ? ['primary', 'core', 'primary'] : ['accent', 'core', 'accent'], glow: 0.58,
      });

      // Small circular ribbon cross-sections scattered cylindrically round the beam keep the grain pinned in 3D even in wind.
      for (const side of [-1, 1]) {
        const cx = x + pitch * fx.rand.range(-0.44, 0.44);
        const cy = side * spread * fx.rand.range(0.43, 1);
        const cz = (fx.rand.range(0, 1) > 0.5 ? 1 : -1) * spread * fx.rand.range(0.4, 1.05);
        const onset = split + fx.rand.range(-0.045, 0.045);
        const tail = linger + fx.rand.range(-0.12, 0.01);
        const small = r * fx.rand.range(0.59, 0.92);
        const grainLife = Math.max(0.19, tail + 0.11 - onset);
        const size = (u: number) => small * smooth(u * grainLife / 0.08) * smooth((1 - u) * grainLife / 0.11);
        fx.ribbon({
          name: 'grain', at: duration * onset, dur: duration * grainLife, segments: 6,
          color: (i + side) % 3 === 0 ? 'secondary' : 'accent', glow: 0.46,
          path: (v, u): [number, number, number] => [cx + (2 * v - 1) * size(u), cy, cz],
          width: u => 2 * size(u), taper: round,
        });
      }
    }
    fx.sound('sweep', { volume: 0.23, pitch: 1.35 });
    fx.sound('sparkle', { at: duration * (0.16 + breakup * 0.48), volume: 0.21, pitch: 0.82 });
  },
});

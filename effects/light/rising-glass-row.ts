import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { glassFacet, rowRefraction } from '../../shapes/light-rising-glass-row.ts';

export default defineEffect({
  id: 'light.rising-glass-row', title: 'Rising glass row', category: 'light',
  use: 'Place at the middle of a barrier forming from below to lift a row of glass lenses through the scenery.',
  find: {
    en: ['rising row glass distortion', 'ascending glass panes', 'row of refracting lenses', 'upward fluted glass sweep'],
    zh: ['成排玻璃上升扭曲', '上升的玻璃折射', '一排透镜', '玻璃波纹上扫'],
  },
  events: ['spell.cast', 'shield.hit'], needs: ['scene-image'], elemental: true,
  timing: 'once', duration: 1.24, extent: 2.06, extentMax: 2.95, kind: 'shimmer', objects: [],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of lenses sharing the row.' },
    span: { default: 3.8, min: 2.5, max: 5.6, about: 'Total width of the pane bank in units.' },
    height: { default: 1.22, min: 0.7, max: 1.86, about: 'Height of the open lenses in units.' },
    rise: { default: 2.7, min: 1.2, max: 3.8, about: 'Vertical travel centred on the play point.' },
    pace: { default: 1.1, min: 0.65, max: 1.85, about: 'Higher values lift the row earlier and give it a longer glide.' },
    bend: { default: 0.72, min: 0.2, max: 1.2, about: 'Refraction strength and curvature of the interior reflections.' },
    bevel: { default: 0.145, min: 0.075, max: 0.23, about: 'Thickness of the cut glass rim.' },
    glint: { default: 0.17, min: 0.09, max: 0.34, about: 'Width of the travelling reflection pair.' },
  },
  variants: {
    loupe: { about: 'Three thick magnifiers swell the view as a heavy barrier lifts.', params: { count: 3, height: 1.78, bend: 1.15, bevel: 0.21 } },
    reeds: { about: 'A wide comb of narrow flutes climbs quickly across a doorway.', params: { count: 8, span: 5.3, rise: 3.6, pace: 1.7 }, speed: 1.25 },
    sliver: { about: 'A shallow strip of polished glass drifts up slowly for a quiet reveal.', params: { height: 0.72, rise: 1.5, bevel: 0.08, glint: 0.29 }, speed: 0.78 },
  },
  build(fx) {
    const { count, span, height, rise, pace, bend, bevel, glint } = fx.p as Record<
      'count' | 'span' | 'height' | 'rise' | 'pace' | 'bend' | 'bevel' | 'glint', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const pitch = span / n;
    const k = Math.sqrt(fx.intensity);
    const tilt = (fx.rand.next() - 0.5) * 0.48;
    const open = (u: number) => ease.smooth(clamp01(u / 0.19)) * ease.smooth(clamp01((0.96 - u) / 0.26));
    const y = (u: number) => rise * (calm ? 0.16 : 1) * (0.5 - (1 - u) ** pace);
    const halfX = (u: number) => 0.49 * pitch * Math.sqrt(open(u));
    const halfY = (u: number) => 0.5 * height * open(u);
    const lean = (u: number) => tilt + (u - 0.5) * 0.54;
    if (!calm) {
      fx.post(rowRefraction, {
        name: 'refraction', anchored: true, fallback: 'none',
        p: { count: n, pitch, halfX, halfY, y, bend: u => bend * open(u) * k, lean },
      });
    }
    // The painted caustic is the visible part of the refraction on hosts without a scene image.
    const row = {
      size: [span * 0.5, halfY] as const,
      pos: (u: number): [number, number] => [0, y(u)],
    };
    const cut = {
      count: n, aperture: (u: number) => Math.sqrt(open(u)),
      bevel: bevel * Math.min(1.3, 0.76 + 0.24 * k), bend,
    };
    fx.shape(glassFacet, { ...row, name: 'bevels', color: 'primary', color2: 'secondary',
      glow: 0.18, p: { ...cut, pass: 0 } });
    fx.shape(glassFacet, { ...row, name: 'refraction', color: 'accent', color2: 'secondary',
      glow: 0.32, p: { ...cut, pass: 1 } });
    fx.shape(glassFacet, { ...row, name: 'reflections', color: 'primary', color2: 'core', glow: 0.42,
      p: { ...cut, pass: 2, glint, phase: fx.rand.next() * 6.28,
        line: u => tilt + (calm ? 0.12 : 3.2) * (u - 0.5) } });
    fx.sound('shield', { volume: 0.46, pitch: 1.3 });
  },
});

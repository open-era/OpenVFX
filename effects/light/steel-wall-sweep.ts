import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { steelWallSweep } from '../../shapes/steel-wall-sweep.ts';

const wallOutline: readonly Vec2[] = [
  [-0.86, -0.79],
  [0.86, -0.79],
  [0.91, -0.74],
  [0.91, 0.74],
  [0.86, 0.79],
  [-0.86, 0.79],
  [-0.91, 0.74],
  [-0.91, -0.74],
];

export default defineEffect({
  id: 'light.steel-wall-sweep',
  title: 'Light climbing a metal wall',
  category: 'light',
  use: 'Centre on a bulkhead as it powers up to run a broad reflection from the footing to the top seam.',
  find: {
    en: ['light band climbing metal wall', 'rising reflection on steel', 'upward sweep over riveted panels', 'bulkhead scan light'],
    zh: ['金属墙上升光带', '钢墙向上扫光', '铆钉钢板反光', '舱壁扫描光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, center: [0, 2.18], extent: 2.6, extentMax: 3.5,
  kind: 'sweep', objects: ['wall'],
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.5, about: 'Half span of the projection in world units.' },
    panels: { default: 4, min: 2, max: 7, about: 'Number of folded metal sheets across the wall.' },
    breadth: { default: 0.16, min: 0.075, max: 0.29, about: 'Half thickness of the stripe relative to the projection radius.' },
    polish: { default: 1, min: 0.25, max: 1.5, about: 'Strength of specular returns along the brushed folds.' },
    skew: { default: 0.09, min: -0.34, max: 0.34, about: 'Slope of the leading edge across the panels.' },
    crossing: { default: 0.84, min: 0.56, max: 1, about: 'Share of the play spent crossing the wall.' },
    swing: { default: 0, min: 0, max: 1, about: 'Blend from a straight climb at 0 to a pendulum swing at 1.' },
  },
  variants: {
    swingingShadow: {
      about: 'A broad cast shadow swings back and forth across a sunlit wall.',
      speed: 0.65, params: { swing: 1, skew: 0, breadth: 0.225, polish: 0.55, panels: 3, crossing: 1 },
      parts: {
        wall: { colors: ['#ffe1a1', '#948796', '#ffd9ad'], brightness: 1.45 },
        band: { colors: ['#201e33', '#302641', '#272236'], blend: 'normal' },
        glints: { off: true },
      },
    },
    inspection: {
      about: 'A narrow green inspection line skims rapidly over closely spaced panels.',
      colors: ['#8fffd2', '#113a4d', '#24dba3'], speed: 1.45,
      params: { panels: 7, breadth: 0.08, skew: -0.04, polish: 1.3 },
    },
    furnace: {
      about: 'Slow amber furnace light rolls up two broad copper sheets.',
      colors: ['#ffc265', '#983d32', '#ff591e'], speed: 0.73,
      params: { panels: 2, skew: 0.27, breadth: 0.28, polish: 1.45 },
    },
  },
  build(fx) {
    const { radius, panels, breadth, polish, skew, crossing, swing } = fx.p as Record<
      'radius' | 'panels' | 'breadth' | 'polish' | 'skew' | 'crossing' | 'swing', number>;
    const grain = fx.rand.range(0, 3);
    const size = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.045, 0.78], [0.1, 1], [0.83, 1], [0.91, 0.62], [0.97, 0], [1, 0]);
    const progress = (u: number) => Math.min(1, Math.max(0, (u - 0.47) / crossing + 0.5));
    const excursion = (u: number) => {
      const t = progress(u) - 0.5;
      return fx.reduced ? 0.08 * Math.sin(2 * Math.PI * t) : 0.54 * Math.cos(4 * Math.PI * t);
    };
    const center = (u: number) => {
      const t = progress(u);
      const rise = (2 * t - 1 - 0.09 * Math.sin(2 * Math.PI * t)) * (fx.reduced ? 0.16 : 0.95 + breadth);
      return (1 - swing) * rise + swing * excursion(u);
    };
    const turn = (u: number) => swing * (Math.PI / 2 - excursion(u) * 0.66);
    const surface = { panels: Math.round(panels), grain, breadth, polish, skew, center, turn };
    const span = (u: number) => size * open(u);
    const liftY = 0.84 * size;
    const flat = fx.look.solid > 0;
    const solidSize = (u: number) => (open(u) < 0.8 ? 0 : span(u));
    const solidAlpha = flat
      ? (u: number) => (open(u) < 0.8 ? 0 : 1)
      : keys([0, 0], [0.05, 0], [0.095, 1], [0.83, 1], [0.86, 0], [1, 0]);
    fx.mesh({
      name: 'wall',
      geometry: { kind: 'extrude', outline: wallOutline, depth: 0.28, bevel: 0.03 },
      pos: [0, 0, liftY],
      size: solidSize,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.45, emissive: 0.06, alpha: solidAlpha,
      fallback: 'none',
    });
    fx.shape(steelWallSweep, {
      name: 'wall', pos: u => [0, liftY, 0.146 * span(u)], facing: 'upright', size: span,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...surface, pass: 0 },
    });
    fx.shape(steelWallSweep, {
      name: 'band', pos: u => [0, liftY, 0.162 * span(u)], facing: 'upright', size: span,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.38,
      p: { ...surface, pass: 1 },
    });
    fx.shape(steelWallSweep, {
      name: 'glints', pos: u => [0, liftY, 0.178 * span(u)], facing: 'upright', size: span,
      color: 'accent', color2: 'core', glow: 0.75,
      p: { ...surface, pass: 2 },
    });
    fx.sound('whoosh', { at: 0.28, volume: 0.22, pitch: 0.72 });
  },
});

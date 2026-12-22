import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gridColumns, gridHorizon, gridNodes, gridRows, gridSeam } from '../../shapes/light-grid.ts';

type Param = 'rows' | 'cols' | 'horizon' | 'ignite' | 'width' | 'afterglow' | 'bloom' | 'sparks';

/** Seconds the whole effect lasts: the seam crosses the floor, the lit grid holds, then the lines go out behind a second front. */
const DURATION = 2.4;
/** Half-size of the floor patch, in units. About three characters either side of the origin. */
const HALF = 3.2;
/** Seconds the last of the lines go out before the end, so the final drawings are empty. */
const TAIL = 0.12;

/**
 * The floor. A black plane stays dark until a seam races from the viewer toward the horizon; each line it crosses lights
 * up with a thin glow and the far floor stays unlit. When the seam reaches the horizon the horizon flashes and sparks
 * rise from it; the lit lines then go out in the same order, nearest first. `calm` is the reduced-motion version: the
 * seam takes longer, there is no flash and no sparks.
 */
function floor(fx: Fx<Param>, calm: boolean): void {
  const hz = fx.p.horizon;
  const arrive = calm ? Math.max(fx.p.ignite, 1.1) : fx.p.ignite;
  const retireFrom = Math.max(arrive + 0.3, 1.1);
  const retireTo = DURATION - TAIL;
  const n = fx.intensity;
  // Hard-edged themes draw marks bigger so thin lines still read; the line weight follows.
  const width = 0.011 * fx.p.width * (1 + 0.5 * (fx.look.chunk - 1)) * Math.sqrt(n);
  const t = (u: number): number => u * DURATION;
  /** Height of the seam in the quad: quick off the mark, slowing toward the horizon, then at rest on it. */
  const seam = (u: number): number => lerp(-1.2, hz + 0.02, 1 - (1 - clamp01(t(u) / arrive)) ** 2.2);
  /** Height of the second front, behind which lines are out. */
  const gone = (u: number): number => lerp(-1.4, hz + 0.06, ease.inOut(clamp01((t(u) - retireFrom) / (retireTo - retireFrom))));
  /** 1 while the horizon is lit, then thinning to 0 as the second front reaches it. */
  const live = (u: number): number => 1 - clamp01((gone(u) - (hz - 0.3)) / 0.3);
  const flash = (u: number): number => {
    const a = t(u) - arrive;
    if (a < 0) return 0;
    return calm ? 0.55 : clamp01(a / 0.05) * (0.5 + 0.5 * Math.exp(-a / 0.2));
  };

  const common = { horizon: hz, rows: Math.round(fx.p.rows), cols: Math.round(fx.p.cols), width, seam, gone, after: fx.p.afterglow, bloom: fx.p.bloom };
  // Everything has been drawn out by the last drawings; the alpha closes it for certain.
  const quad = { dur: DURATION, size: HALF, glow: 0.9, alpha: keys([0, 1], [0.94, 1], [1, 0]) } as const;
  fx.shape(gridRows, { ...quad, name: 'rows', color: 'primary', color2: 'core', color3: 'accent', p: common });
  fx.shape(gridColumns, { ...quad, name: 'columns', color: 'secondary', color2: 'core', color3: 'accent', p: common });
  fx.shape(gridNodes, { ...quad, name: 'nodes', color: 'accent', color2: 'core', p: common });
  if (!calm) fx.shape(gridSeam, { ...quad, name: 'seam', color: 'core', color2: 'accent', p: common });
  fx.shape(gridHorizon, {
    ...quad, name: 'horizon', color: 'core', color2: 'accent', color3: 'primary',
    p: { horizon: hz, width, flash, live, bloom: fx.p.bloom },
  });
  if (!calm) {
    fx.sprites({
      name: 'sparks', at: arrive, sprite: 'spark', count: fx.p.sparks * n, emit: 0.05, life: [0.35, 0.75],
      from: { shape: 'line', from: [-HALF * 0.75, hz * HALF], to: [HALF * 0.75, hz * HALF] },
      dir: Math.PI / 2, spread: 1.3, speed: [1.2, 3.2], drag: 2, gravity: 4, size: [0.05, 0.1], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]),
      aspect: [1, 2.4], color: ['core', 'accent', 'primary'], glow: 1,
    });
  }
  fx.sound('sweep', { pitch: 1.2 });
  fx.sound('sparkle', { at: arrive });
}

export default defineEffect({
  id: 'light.vaporwave',
  title: 'Grid floor ignition',
  category: 'light',
  kind: 'lamprow',
  objects: [],
  use: 'A dark floor lights up as a bright seam races across a perspective grid toward the horizon: a stage, an arena or a level coming alive. Play it centred on the spot the floor should light.',
  find: {
    en: ['vaporwave', 'synthwave', 'neon grid', 'grid floor', 'retro grid', 'grid ignition', 'outrun', 'light up floor', 'arena lights'],
    zh: ['蒸汽波', '合成波', '霓虹网格', '网格地面', '复古网格', '地面点亮'],
  },
  events: ['level.start', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: HALF,
  params: {
    rows: { default: 14, min: 6, max: 24, about: 'Lines across the floor, from near to the horizon. Rounded to a whole number.' },
    cols: { default: 9, min: 4, max: 17, about: 'Lines running toward the vanishing point. Rounded to a whole number.' },
    horizon: { default: 0.3, min: -0.2, max: 0.6, about: 'Height of the horizon in the patch: -0.2 a low, wide floor with little sky, 0.6 a steep floor that fills most of it.' },
    ignite: { default: 0.7, min: 0.35, max: 1.4, about: 'Seconds the seam takes to cross the floor to the horizon: 0.35 a snap, 1.4 a slow reveal.' },
    width: { default: 1, min: 0.5, max: 2.5, about: 'Weight of the lines, as a share of the usual: 0.5 hairlines, 2.5 bold bars.' },
    afterglow: { default: 0.16, min: 0.05, max: 0.35, about: 'How far behind the seam the lines stay flared and hot, in patch heights: 0.05 a thin flash, 0.35 a long comet tail.' },
    bloom: { default: 1, min: 0, max: 1.6, about: 'Strength of the soft glow round the lines and the seam in soft styles; 0 for none.' },
    sparks: { default: 14, min: 0, max: 40, about: 'Sparks thrown up from the horizon when the seam arrives; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'A sunset grid: hot magenta lines, orange crossings and a gold seam, with a slow, long glow.',
      colors: ['#ff2bd6', '#7a1cff', '#ff9a3c', '#fff0a8'], params: { ignite: 1, afterglow: 0.35, bloom: 1.5 },
    },
    cyber: {
      about: 'A cold cyan grid, dense and fine, snapping alight at speed with a tight flash.',
      colors: ['#18e7ff', '#2b6bff', '#baf8ff', '#ffffff'], params: { rows: 20, cols: 13, width: 0.6, ignite: 0.4, afterglow: 0.08 },
    },
    arena: {
      about: 'A few bold bars lighting a low, wide arena floor under a high horizon of sparks.',
      colors: ['#ffd23c', '#ff6a1c', '#fff7c4', '#ffffff'], params: { rows: 8, cols: 6, width: 2, horizon: 0.05, sparks: 30 },
    },
    quiet: {
      about: 'A slow, faint reveal with no sparks and no bloom, for a calm menu or a map screen.',
      speed: 0.8, params: { ignite: 1.4, sparks: 0, bloom: 0.3, afterglow: 0.35, width: 0.7 }, parts: { nodes: { off: true } },
    },
    firstLight: {
      about: 'A faint lavender glow hangs above a dark horizon, then fades away.',
      colors: ['#897cac', '#182039', '#39324b', '#0c1020'],
      speed: 0.65, intensity: 0.55, glow: 0.25,
      params: { horizon: -0.18, width: 2.4, ignite: 0.4, bloom: 1.5, sparks: 0 },
      parts: { rows: { off: true }, columns: { off: true }, nodes: { off: true }, seam: { off: true } },
    },
    lightBar: {
      about: 'A single glowing floor light bar powering on with a bright core and soft halo, without the grid.',
      colors: ['#2ef2ff', '#0088cc', '#9ef8ff', '#ffffff'],
      speed: 1.4,
      params: { horizon: -0.15, width: 2.5, ignite: 0.35, bloom: 1.6, sparks: 0 },
      parts: { rows: { off: true }, columns: { off: true }, nodes: { off: true }, seam: { off: true } },
    },
    junctionChase: {
      about: 'Lights chase across the grid intersections: fixed floor crossings flare one row after another in a gold pursuit trail while the lines and seam stay dark, ending in a horizon flash.',
      colors: ['#ff4fd8', '#3a1c71', '#ffd447', '#fffbe8'],
      params: { rows: 12, cols: 10, horizon: 0.2, width: 1.7, ignite: 1.4, afterglow: 0.35, bloom: 1.3, sparks: 0 },
      parts: { rows: { off: true }, columns: { off: true }, seam: { off: true } },
    },
    powerDown: {
      about: 'A fully glowing neon grid dims row by row from the bottom edge back up to the horizon, with no seam and no sparks.',
      params: { bloom: 1.2 },
      parts: {
        rows: { delay: -2, speed: 0.55 },
        columns: { delay: -2, speed: 0.55 },
        nodes: { delay: -2, speed: 0.55 },
        horizon: { delay: -2, speed: 0.55 },
        seam: { off: true },
        sparks: { off: true },
      },
    },
  },
  source: 'vaporwave/grid-floor-ignition',
  build(fx) {
    floor(fx, false);
  },
  reduced(fx) {
    floor(fx, true);
  },
});

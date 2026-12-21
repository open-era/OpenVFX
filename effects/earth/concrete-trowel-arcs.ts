import { clamp01, defineEffect } from '../../core/index.ts';
import { trowelBed, trowelCut } from '../../shapes/concrete-trowel-arcs.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'earth.concrete-trowel-arcs',
  title: 'Concrete trowel arcs',
  category: 'earth',
  use: 'Centre on fresh concrete as a finishing blade leaves overlapping shiny arcs in the gritty surface.',
  find: {
    en: ['overlapping shiny arcs in concrete', 'trowel marks in wet cement', 'burnished concrete crescents', 'curved scrape marks catching light', 'polished concrete finishing strokes'],
    zh: ['混凝土上重叠的发亮弧痕', '湿水泥抹刀印', '水泥地面压光', '弧形刮痕反光'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: 2.4,
  extent: 2.4,
  extentMax: 3.15,
  kind: 'sweep',
  objects: ['concrete'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.15, about: 'Half-span of the working area in ground units.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of overlapping blade passes.' },
    width: { default: 0.105, min: 0.065, max: 0.15, about: 'Half-width of the polished strip relative to the patch radius.' },
    bend: { default: 0.52, min: 0.33, max: 0.68, about: 'Rise from the bottom of each arc to its tips.' },
    spread: { default: 0.39, min: 0.27, max: 0.44, about: 'Spacing from the centre to the outermost stroke.' },
    grain: { default: 25, min: 13, max: 40, about: 'Aggregate grains per radius of concrete.' },
    sweep: { default: 0.52, min: 0.36, max: 0.64, about: 'Fraction of the play spent laying down the arcs.' },
    shine: { default: 0.85, min: 0.45, max: 1.2, about: 'Width and brightness of the passing reflection.' },
  },
  variants: {
    wetCement: { about: 'Broad steel-grey sweeps with a wet silver reflection.', colors: ['#93a9b4', '#343f4a', '#d2e9eb', '#ffffff'], params: { count: 3, width: 0.145, bend: 0.37, shine: 1.2, sweep: 0.63 } },
    fineScuffs: { about: 'A fast rake of narrow, steep scratches on an existing floor.', parts: { concrete: { off: true } }, speed: 1.25, params: { count: 6, width: 0.066, bend: 0.66, spread: 0.44, sweep: 0.37 } },
    sandstone: { about: 'Coarse sand-coloured mortar finished in a tight fan of shallow arcs.', colors: ['#c58d53', '#674233', '#ffdf95', '#fff4db'], params: { spread: 0.28, bend: 0.34, grain: 14, shine: 0.55 }, scale: 0.85 },
  },
  build(fx) {
    const { radius, count, width, bend, spread, grain, sweep, shine } = fx.p as Record<
      'radius' | 'count' | 'width' | 'bend' | 'spread' | 'grain' | 'sweep' | 'shine', number>;
    const n = Math.round(count);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * (1 - smooth((u - 0.92) / 0.06));
    const cover = (u: number) => smooth((u + 0.02) / 0.14) * (1 - smooth((u - 0.72) / 0.23));
    const surface = { space: 'ground' as const, size, dur: fx.duration, glow: 0 };
    fx.shape(trowelBed, {
      ...surface, name: 'concrete', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { grain, cover, mineral: fx.recoloured('concrete') ? 0 : 0.87 },
    });
    const span = 0.84 - spread;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const start = 0.055 + f * (sweep - 0.19);
      const position = {
        cx: (2 * f - 1) * spread, cy: -0.56 * bend + fx.rand.range(-0.085, 0.085),
        slope: fx.rand.range(-0.09, 0.09), span, bend, breadth: width, cover,
        progress: (u: number) => fx.reduced ? 1 : smooth((u - start) / 0.19),
      };
      fx.shape(trowelCut, {
        ...surface, name: 'strokes', color: 'secondary', color2: 'primary', color3: 'accent',
        p: { ...position, mineral: fx.recoloured('strokes') ? 0 : 0.5 },
      });
      fx.shape(trowelCut, {
        ...surface, name: 'reflection', color: 'primary', color2: 'accent', color3: fx.recoloured('reflection') ? 'core' : 'light', glow: 0.26 * shine,
        p: { ...position, spec: 1, breadth: width * shine,
          shine: (u: number) => fx.reduced ? position.cx : -1.05 + 2.1 * smooth((u - 0.17) / 0.62) },
      });
    }
    fx.sound('whoosh', { at: 0.1, pitch: 0.68, volume: 0.28 });
  },
});

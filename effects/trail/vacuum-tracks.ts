import { defineEffect } from '../../core/index.ts';
import { vacuumNap } from '../../shapes/vacuum-tracks.ts';

export default defineEffect({
  id: 'trail.vacuum-tracks',
  title: 'Vacuum tracks fading from carpet',
  category: 'trail',
  use: 'Play at the centre of a newly vacuumed rug as the pile springs back, or hide the carpet to mark an existing floor.',
  find: {
    en: ['vacuum tracks fading from carpet', 'parallel vacuum marks', 'brushed rug stripes', 'carpet pile springing back', 'fading vacuum cleaner lines'],
    zh: ['地毯上的吸尘器痕迹逐渐消失', '地毯绒毛回弹', '吸尘器平行条纹', '地毯刷痕淡去'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 2.8, extent: 2.45, extentMax: 3.25,
  kind: 'trace', objects: ['carpet'],
  params: {
    radius: { default: 2.25, min: 1.35, max: 3, about: 'Half size of the area containing the brush strokes.' },
    span: { default: 0.7, min: 0.52, max: 0.84, about: 'Width of the carpet as a fraction of the area.' },
    lanes: { default: 4, min: 2, max: 6, about: 'Number of alternating forward and return passes.' },
    rake: { default: 0.08, min: -0.18, max: 0.18, about: 'Sideways drift per unit of forward travel.' },
    grain: { default: 42, min: 18, max: 65, about: 'Tufts across each half of the brushed area.' },
    press: { default: 0.93, min: 0.52, max: 1, about: 'Strength of the light and dark impressions.' },
    sweep: { default: 0.24, min: 0.08, max: 0.34, about: 'Share of the play spent laying the tracks.' },
    rest: { default: 0.35, min: 0.2, max: 0.46, about: 'How long the pile holds its direction before it rises.' },
  },
  variants: {
    runner: { about: 'Two deep passes along a narrow hallway runner.', params: { span: 0.52, lanes: 2, rake: 0, rest: 0.46 }, colors: ['#aa6345', '#512841', '#ffce88'] },
    plush: { about: 'Long, coarse tufts recover slowly on a wide wool rug.', params: { grain: 19, span: 0.84, lanes: 3, rake: -0.16 }, speed: 0.73, colors: ['#57877e', '#1d3950', '#f4e5b7'] },
    shortPile: { about: 'Six fine quick sweeps fade rapidly on tightly woven carpet.', params: { lanes: 6, grain: 63, sweep: 0.16, rest: 0.22 }, speed: 1.28, parts: { grooves: { off: true } } },
  },
  build(fx) {
    const { radius, span, lanes, rake, grain, press, sweep, rest } = fx.p as Record<
      'radius' | 'span' | 'lanes' | 'rake' | 'grain' | 'press' | 'sweep' | 'rest', number>;
    const rot = fx.rand.range(-0.26, -0.14);
    const p = { span, lanes: Math.round(lanes), rake, grain, press, sweep, rest, seed: fx.rand.range(1, 32) };
    const base = { space: 'ground' as const, rot, dur: 2.8, glow: 0,
      size: (u: number) => {
        const leave = Math.min(1, Math.max(0, (u - 0.79) / 0.18));
        return radius * Math.sqrt(fx.intensity) * (1 - leave * leave * (3 - 2 * leave));
      },
      alpha: (u: number) => fx.look.solid > 0 ? 1 : Math.min(1, Math.max(0, (0.965 - u) / 0.175)) };
    fx.shape(vacuumNap, { ...base, name: 'carpet', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(vacuumNap, { ...base, name: 'tracks', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(vacuumNap, { ...base, name: 'grooves', color: 'core', color2: 'secondary', color3: 'accent', p: { ...p, layer: 2 } });
    fx.sound('whoosh', { at: 0.06, volume: 0.18 });
  },
});

import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { carvedInk, inkPearl } from '../../shapes/liquid-carved-ink.ts';

const duration = 1.8;

export default defineEffect({
  id: 'liquid.carved-ink',
  title: 'Carved mark in wet ink',
  category: 'liquid',
  use: 'Place at the centre of a fresh ink stain to scratch a zigzag through the wet pigment and let the mark fade.',
  find: {
    en: ['carved mark in wet ink', 'scratch through ink', 'ink blot engraving', 'scraped ink sigil', 'wet calligraphy'],
    zh: ['湿墨刻痕', '墨迹划痕', '刮墨符号', '墨渍刻印'],
  },
  events: ['water.splash', 'item.drop'],
  timing: 'once',
  duration,
  extent: 1.75,
  extentMax: 2.32,
  kind: 'trace',
  objects: [],
  params: {
    radius: { default: 1.45, min: 0.95, max: 1.9, about: 'Half-size of the ink field, including its ragged edge.' },
    groove: { default: 0.086, min: 0.05, max: 0.135, about: 'Width of the nib cutting through the stain.' },
    bend: { default: 0.31, min: 0.13, max: 0.42, about: 'How far the two corners of the cut reach to either side.' },
    roughness: { default: 0.106, min: 0.03, max: 0.146, about: 'How far the wet edge bleeds into the surface.' },
    carveTime: { default: 0.62, min: 0.32, max: 0.89, about: 'Seconds the nib takes to complete all three strokes.' },
    beads: { default: 9, min: 3, max: 16, about: 'Number of satellite ink drops around the stain.' },
    beadSize: { default: 0.084, min: 0.053, max: 0.121, about: 'Size of the largest ink drop relative to the field.' },
  },
  variants: {
    fadingRed: {
      about: 'A thin vermilion ink mark slowly fades after a quick incision.',
      colors: ['#ff3630', '#a20522', '#ed1421', '#ffd9bc'], speed: 0.75,
      params: { carveTime: 0.35, beads: 4, groove: 0.06, roughness: 0.07 },
    },
    broadNib: {
      about: 'A broad nib drags a deep angular channel through a heavy violet splatter.',
      colors: ['#aa70fd', '#451085', '#de91ff', '#fff4ec'],
      params: { groove: 0.13, bend: 0.41, beads: 15, beadSize: 0.12, roughness: 0.14, carveTime: 0.85 },
    },
    miniature: {
      about: 'A compact gold monogram for a small seal or inventory token.',
      colors: ['#ffcd46', '#a34d0c', '#ff9823', '#fff6c9'], speed: 1.45,
      params: { radius: 1, bend: 0.14, roughness: 0.04, beads: 3, groove: 0.1 },
    },
  },
  build(fx) {
    const p = fx.p;
    const radius = p.radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const shrink = (u: number) => {
      const t = clamp01((u - (flat ? 0.59 : 0.71)) / (flat ? 0.36 : 0.24));
      return 1 - t * t * (3 - 2 * t);
    };
    const size = (u: number) => radius * ease.outCubic(clamp01(u / 0.18)) * shrink(u);
    const alpha = (u: number) => flat ? 1 : 1 - clamp01((u - 0.53) / 0.4);
    const field = {
      dur: duration, size, alpha, glow: 0,
      rot: fx.rand.range(-0.09, 0.09),
      p: {
        cut: (u: number) => Math.min(3, (duration * u - 0.2) * 3 / p.carveTime),
        rough: p.roughness, groove: p.groove, bend: p.bend,
        glint: (u: number) => 1 - 0.62 * clamp01((u - 0.43) / 0.35),
      },
    };
    // The wet blot and its carved groove lie on the receiving floor; the 2D view is its top-down projection.
    fx.shape(carvedInk, {
      ...field, space: 'ground', name: 'stain', color: 'primary', color2: 'secondary', color3: 'accent',
    });
    fx.shape(carvedInk, {
      ...field, space: 'ground', name: 'cutEdge', color: 'primary', color2: 'core', p: { ...field.p, lip: 1 },
    });

    const count = Math.max(1, Math.round(p.beads * fx.intensity));
    const phase = fx.rand.range(0, TAU);
    const groups = Math.ceil(count / 3);
    for (let i = 0; i < groups; i++) {
      const theta = phase + i * TAU / groups + fx.rand.range(-0.31, 0.31);
      const reach = radius * fx.rand.range(0.86, 0.98);
      const r = radius * p.beadSize * fx.rand.range(0.79, 1);
      const at = fx.rand.range(0.04, 0.19);
      const travel = (u: number) => reach * (0.62 + 0.38 * ease.outCubic(clamp01(u / 0.21)));
      // Beads hop up off the spill and settle back onto it: floor-plane position with height in ground z.
      const lift = radius * fx.rand.range(0.07, 0.22);
      const peak = fx.rand.range(0.24, 0.42);
      const height = (u: number) => lift * Math.sin(Math.PI * clamp01(u / (peak * 2.2))) ** 0.8;
      fx.shape(inkPearl, {
        name: 'beads', at, dur: fx.rand.range(0.85, 1.36), space: 'ground', facing: 'camera',
        pos: u => [Math.cos(theta) * travel(u), Math.sin(theta) * travel(u) * 0.88, height(u)],
        size: u => 3 * r * ease.outCubic(clamp01(u / 0.13)) * (1 - clamp01((u - 0.46) / 0.5)),
        rot: theta - 0.78,
        p: { count: Math.min(3, count - 3 * i), radius: 1 / 3, spread: fx.rand.range(0.88, 1.2) },
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      });
    }
    fx.sound('pop', { volume: 0.32, pitch: 0.81 });
    fx.sound('sweep', { at: 0.2, volume: 0.27, pitch: 0.78 });
  },
});

import { defineEffect, ease } from '../../core/index.ts';
import { streetFold, streetFront } from '../../shapes/paper-street.ts';

const duration = 2.6;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ambient.paper-street', category: 'ambient', title: 'Folding paper street',
  use: 'Play at the middle of a city block when the roadway buckles into accordion folds and packs away.',
  find: {
    en: ['folding paper street pleats', 'road folding like an accordion', 'origami city block', 'paper street buckling into ridges', 'concertina pavement'],
    zh: ['纸街折叠', '道路折成手风琴褶', '折纸街区', '路面隆起折痕', '纸片城市收拢'],
  },
  events: ['teleport.out'], timing: 'once', duration, extent: 2.8, extentMax: 3.6,
  kind: 'deform', objects: ['houses', 'markings'],
  params: {
    radius: { default: 2.8, min: 2, max: 3.6, about: 'Half-size of the open street scene in world units.' },
    pleats: { default: 3, min: 2, max: 5, about: 'Number of ridges that lift across the road.' },
    rise: { default: 0.34, min: 0.18, max: 0.43, about: 'Height of each mountain fold relative to the scene radius.' },
    depth: { default: 0.31, min: 0.22, max: 0.37, about: 'Projected half-depth from the centre line to the paper edge.' },
    pinch: { default: 0.38, min: 0.18, max: 0.55, about: 'Fraction of the street length taken up by the folds.' },
    peak: { default: 0.65, min: 0.48, max: 0.74, about: 'Fraction of the play when the last ridge snaps into place.' },
    frontage: { default: 0.38, min: 0.24, max: 0.46, about: 'Height of the cutout houses along the far sidewalk.' },
    curb: { default: 0.24, min: 0.14, max: 0.34, about: 'Share of the paper set aside for sidewalks.' },
  },
  variants: {
    oldTown: { about: 'Two broad folds gather a warm street of tall, red-roofed houses.', params: { pleats: 2, rise: 0.42, frontage: 0.45, pinch: 0.26 }, colors: ['#e5b36f', '#633248', '#cc4936', '#fff2cb'] },
    expressway: { about: 'A broad empty highway snaps into five tight ridges.', speed: 1.22, params: { pleats: 5, depth: 0.36, curb: 0.14, peak: 0.5 }, parts: { houses: { off: true } } },
    unfold: { about: 'A blue paper town unfolds slowly to reveal the route ahead.', reverse: true, speed: 0.84, params: { pinch: 0.53, rise: 0.28, curb: 0.31 }, colors: ['#5faaca', '#182d59', '#f5b441', '#fff2de'] },
  },
  build(fx) {
    const { radius, pleats, rise, depth, pinch, peak, frontage, curb } = fx.p as Record<
      'radius' | 'pleats' | 'rise' | 'depth' | 'pinch' | 'peak' | 'frontage' | 'curb', number>;
    const count = Math.round(pleats);
    const calm = fx.reduced;
    const seed = fx.rand.range(1, 24);
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * smooth(u / 0.13) * smooth((0.97 - u) / 0.19);
    const progress = (u: number) => (u - 0.17) / (peak - 0.17);
    const travel = (u: number) => calm ? 0.35 + 0.28 * smooth(progress(u)) : progress(u);
    const span = (u: number) => 0.76 * (1 - pinch * smooth(travel(u)) * (1 - 0.12 * Math.max(0, count - 3)));
    const shared = { count, depth, span, seed, rise: rise * Math.sqrt(3 / count), travel };
    fx.shape(streetFront, { name: 'houses', space: 'ground', facing: 'upright', pos: u => [0, 0, (0.2 - depth) * size(u)],
      dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...shared, height: frontage } });
    fx.shape(streetFold, { name: 'paper', space: 'ground', pos: [0, 0, 0.01], dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...shared, curb, pass: 0 } });
    fx.shape(streetFold, { name: 'markings', space: 'ground', pos: [0, 0, 0.025], dur: duration, size, color: 'core', color2: 'accent', color3: 'primary',
      glow: 0, p: { ...shared, curb, pass: 1 } });
    fx.shape(streetFold, { name: 'creases', space: 'ground', pos: [0, 0, 0.04], dur: duration, size, color: 'core', color2: 'secondary', color3: 'primary',
      glow: 0, p: { ...shared, curb, pass: 2 } });
    fx.sound('whoosh', { at: duration * (peak - 0.29), volume: 0.58 });
    fx.sound('hit', { at: duration * peak, volume: 0.22 });
  },
});

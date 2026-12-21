import { defineEffect, keys } from '../../core/index.ts';
import { playRug, playStick, stickGleam } from '../../shapes/toy-stick-on-rug.ts';

export default defineEffect({
  id: 'ambient.toy-stick-on-rug',
  title: 'Toy stick resting on a rug',
  category: 'ambient',
  use: 'Place at the centre of a playroom rug to mark a resting toy with a passing glint on its varnish.',
  find: {
    en: ['toy stick resting on rug', 'striped toy baton on carpet', 'playroom mat', 'glint on a wooden toy'],
    zh: ['地毯上的玩具棒', '条纹玩具棍', '游戏室地垫', '木棒反光'],
  },
  events: ['objective'],
  timing: 'sustained', duration: 3, release: 0.55,
  extent: 2.15, extentMax: 2.65,
  kind: 'sweep', objects: ['rug', 'stick', 'shadow'],
  params: {
    rugSize: { default: 2, min: 1.78, max: 2.45, about: 'Half span of the play mat including its fringe.' },
    depth: { default: 0.71, min: 0.58, max: 0.91, about: 'Depth of the rug relative to its span.' },
    diamonds: { default: 6, min: 3, max: 10, about: 'Number of diamond repeats across the weave.' },
    fringe: { default: 0.114, min: 0.05, max: 0.165, about: 'Length of the yarn bundles at the ends.' },
    length: { default: 1.49, min: 1.08, max: 1.78, about: 'Half length of the toy including room for the ball stop.' },
    thickness: { default: 0.085, min: 0.06, max: 0.115, about: 'Dowel radius relative to its half length.' },
    angle: { default: 0.47, min: -0.58, max: 0.68, about: 'Direction of the stick across the pile in radians.' },
    bands: { default: 4, min: 2, max: 7, about: 'Number of diagonal painted bands along the shaft.' },
    grip: { default: 0.34, min: 0.23, max: 0.54, about: 'Length of the ribbed handle in half lengths.' },
    sweep: { default: 0.62, min: 0.32, max: 0.94, about: 'Fraction of each cycle spent crossing the stick.' },
  },
  variants: {
    nursery: { about: 'A short chunky coral rattle on a blue mat with broad diamonds.',
      colors: ['#62b6cc', '#275887', '#ff7747', '#ffe4a5'], params: { diamonds: 3, thickness: 0.114, length: 1.17, bands: 2, angle: -0.35 } },
    parade: { about: 'A long slender parade baton with close stripes across a deep red rug.',
      colors: ['#bd4860', '#661e40', '#ffd258', '#fff5d2'], params: { rugSize: 2.31, length: 1.74, thickness: 0.064, angle: 0.19, bands: 7 } },
    bedside: { about: 'A quiet lilac night mat with a softly lit mint handle and long tassels.',
      colors: ['#9978c6', '#43326b', '#77ecd8', '#ffdcff'], params: { depth: 0.9, angle: -0.55, grip: 0.52, fringe: 0.16, sweep: 0.88 } },
  },
  build(fx) {
    const { rugSize, depth, diamonds, fringe, length, thickness, angle, bands, grip, sweep } = fx.p as
      Record<'rugSize' | 'depth' | 'diamonds' | 'fringe' | 'length' | 'thickness' | 'angle' | 'bands' | 'grip' | 'sweep', number>;
    const rot = angle + (fx.rand.next() - 0.5) * 0.14;
    const k = Math.sqrt(fx.intensity);
    const ground = { space: 'ground' as const, close: { size: keys([0, 1], [0.82, 0], [1, 0]) } };
    fx.shape(playRug, {
      ...ground, name: 'rug', size: [rugSize * k, rugSize * depth * k],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { fringe, rows: Math.round(diamonds), weave: 0.85 + 0.3 * fx.rand.next() },
    });
    const toy = { ...ground, size: [length * k, 2.45 * length * thickness * k] as const, rot };
    const paint = { radius: thickness, bands: Math.round(bands), grip };
    fx.shape(playStick, {
      ...toy, name: 'shadow',
      color: 'dark', color2: 'dark', color3: 'dark', p: { ...paint, shade: 0.42 },
    });
    fx.shape(playStick, {
      ...toy, name: 'stick', color: 'accent', color2: 'primary', color3: 'core', p: paint,
    });
    fx.shape(stickGleam, {
      ...toy, name: 'glint', color: 'core', color2: 'accent', glow: 0.42,
      p: { sweep: u => Math.min(1, u / sweep), shine: fx.reduced ? 0.53 : 1 },
    });
    fx.sound('hit', { volume: 0.1, pitch: 1.23 });
  },
});

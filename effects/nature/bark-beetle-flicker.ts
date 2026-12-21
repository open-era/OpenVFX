import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { beetleFrame, splitBark, wingCases } from '../../shapes/bark-beetle-flicker.ts';

export default defineEffect({
  id: 'nature.bark-beetle-flicker',
  title: 'Beetle flickering between bark ridges',
  category: 'nature',
  use: 'Centre on a split in a tree trunk to reveal a jewel beetle as its wing cases catch successive glints of light.',
  find: {
    en: ['insect colour flickers between barks', 'iridescent beetle in tree bark', 'bug color flickering in a crevice', 'jewel beetle shell shimmer'],
    zh: ['树皮缝隙间闪烁的虫色', '吉丁虫鞘翅变色', '树皮里的甲虫', '甲壳虹彩闪光'],
  },
  events: [],
  timing: 'once', duration: 2.4,
  extent: 1.85, extentMax: 2.35,
  kind: 'glow', objects: ['bark', 'beetle'],
  params: {
    radius: { default: 1.85, min: 1.5, max: 2.3, about: 'Half-size of the patch of tree bark.' },
    gap: { default: 0.37, min: 0.29, max: 0.49, about: 'Half-width of the cleft as a fraction of the patch radius.' },
    ridges: { default: 5, min: 3, max: 8, about: 'Number of grain ridges on each lip of bark.' },
    size: { default: 0.65, min: 0.49, max: 0.74, about: 'Beetle size including its legs relative to the patch radius.' },
    climb: { default: 0.23, min: 0.06, max: 0.32, about: 'Distance above and below centre reached by the beetle in patch radii.' },
    flickers: { default: 3.7, min: 1.5, max: 5.5, about: 'Number of colour sweeps over the wing cases during the reveal.' },
    band: { default: 0.23, min: 0.07, max: 0.49, about: 'Breadth of the brightest reflection on the wing cases.' },
    spots: { default: 3, min: 1, max: 5, about: 'Number of pale spots on each wing case, rounded to whole spots.' },
  },
  variants: {
    emerald: { about: 'A broad green beetle squeezes up a narrow crack, flashing gold.',
      colors: ['#12b685', '#09385b', '#ffbf37', '#ffffbc'], params: { size: 0.74, gap: 0.3, band: 0.36, spots: 1 } },
    dusk: { about: 'A violet beetle pauses under a slow sweep of blue twilight.',
      colors: ['#8870ee', '#402360', '#48c5f2', '#c9faff'], params: { climb: 0.08, flickers: 1.6, ridges: 3, gap: 0.46 }, speed: 0.78 },
    skitter: { about: 'A small spotted beetle scurries up deeply furrowed bark in sharp glints.',
      params: { size: 0.51, ridges: 8, climb: 0.32, band: 0.09, spots: 5, flickers: 5.2 }, speed: 1.18 },
  },
  build(fx) {
    const { radius, gap, ridges, size, climb, flickers, band, spots } = fx.p as
      Record<'radius' | 'gap' | 'ridges' | 'size' | 'climb' | 'flickers' | 'band' | 'spots', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.next() * TAU;
    const lean = (fx.rand.next() - 0.5) * 0.16;
    const wood = keys([0, 0], [0.17, 1], [0.77, 1], [0.965, 0]);
    const emerge = keys([0.025, 0], [0.17, 1], [0.77, 1], [0.95, 0]);
    const sweep = (u: number) => phase + TAU * (calm ? 0.65 : flickers) * u + (calm ? 0 : 0.42 * Math.sin(TAU * 2 * u));
    const pace = (u: number) => TAU * (calm ? 0.5 : 5) * u + phase;
    const gait = (u: number) => (calm ? 0.12 : 1) * Math.sin(pace(u));
    const height = (u: number) => (calm ? 0.13 : 1) * climb * (2 * ease.smooth(u) - 1);
    const pose = {
      pos: (u: number): [number, number] => [r * (lean + 0.034 * Math.cos(sweep(u))) * emerge(u), r * height(u) * emerge(u)],
      size: (u: number) => r * size * emerge(u),
      rot: (u: number) => lean + 0.12 * gait(u),
    };
    fx.shape(splitBark, {
      name: 'bark', size: u => r * wood(u), color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { gap, ridges, offset: phase, reflection: u => 0.5 + 0.5 * Math.cos(sweep(u) - 0.3) },
    });
    fx.shape(beetleFrame, {
      name: 'beetle', ...pose, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { stepPhase: gait },
    });
    fx.shape(wingCases, {
      name: 'sheen', ...pose, color: 'primary', color2: 'accent', color3: 'core', glow: 0.16,
      p: { shine: sweep, band, spots: Math.round(spots) },
    });
    fx.sound('whoosh', { at: 0.16, volume: 0.1 });
  },
});

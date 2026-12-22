import { defineEffect, keys } from '../../core/index.ts';
import { rimeImpression } from '../../shapes/rime-impression.ts';

export default defineEffect({
  id: 'ice.fading-handprint-in-rime',
  title: 'Fading handprint in rime',
  category: 'ice',
  use: 'Place on cold glass where a hand lifted away, leaving a frosty palm that clears from heel to fingertips.',
  find: {
    en: ['fading handprint in rime', 'vanishing palm print', 'icy fingerprints on glass', 'ghost hand in frost', 'thawing hand mark'],
    zh: ['雾凇中消退的手印', '冰霜掌印', '玻璃上的手印', '渐隐的指印'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.4,
  extent: 1.6,
  extentMax: 2,
  kind: 'creep',
  elemental: true,
  objects: [],
  params: {
    radius: { default: 1.6, min: 1.15, max: 2, about: 'Half-size of the frosted contact area.' },
    splay: { default: 1, min: 0.52, max: 1.28, about: 'How far the fingers fan out from the palm.' },
    rim: { default: 0.047, min: 0.023, max: 0.073, about: 'Thickness of the raised crust around each pressure pad.' },
    grain: { default: 21, min: 10, max: 37, about: 'Number of frost grains along one radius of the impression.' },
    facets: { default: 7, min: 4, max: 12, about: 'Number of crystal cells per radius along the fringe.' },
    linger: { default: 0.23, min: 0.1, max: 0.47, about: 'Fraction of the play before the heel begins to clear.' },
    tilt: { default: -0.09, min: -0.4, max: 0.36, about: 'Turn of the whole palm on the glass in radians.' },
  },
  variants: {
    smallTouch: { about: 'A smaller, tight-fingered touch vanishes quickly.', scale: 0.68, speed: 1.45, params: { splay: 0.55, linger: 0.12, rim: 0.025 } },
    deepFreeze: { about: 'Thick coarse rime holds a wide print on a deeply frozen surface.', speed: 0.78, params: { linger: 0.45, grain: 11, rim: 0.071, splay: 1.25, facets: 5 } },
    phantom: { about: 'A slanted violet handprint leaves only a brittle outline and ice stars.', colors: ['#b9adff', '#5144ac', '#8dedff'], parts: { imprint: { off: true } }, params: { tilt: 0.31, rim: 0.059, facets: 10 } },
  },
  build(fx) {
    const { radius, splay, rim, grain, facets, linger, tilt } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const rot = tilt;
    const frost = { splay, rim, grain, facets };
    const thaw = keys([0, 0.65], [0.08, -0.1], [linger, -0.1], [0.88, 0.87], [0.98, 1.34]);
    const weight = fx.look.solid > 0 ? 1 : keys([0, 0.1], [0.09, 0.86], [linger, 0.78], [0.86, 0]);
    fx.shape(rimeImpression, {
      name: 'rime', pos: [0, 0, 0], facing: 'upright', dur: 2.28, size, rot, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...frost, band: 0, thaw },
    });
    fx.shape(rimeImpression, {
      name: 'imprint', pos: [0, 0, 0.04], facing: 'upright', dur: 2.28, size, rot, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...frost, band: 1, thaw, weight },
    });
    fx.shape(rimeImpression, {
      name: 'crystals', pos: [0, 0, 0.085], facing: 'upright', at: 0.09, dur: 2.26, size, rot, color: 'core', color2: 'primary',
      p: { ...frost, band: 2, thaw },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.24, pitch: 1.32 });
  },
});

import { defineEffect, keys } from '../../core/index.ts';
import { leafFuzz } from '../../shapes/leaf-fuzz.ts';

export default defineEffect({
  id: 'nature.leaf-fuzz',
  title: 'White fuzz spreading on a leaf',
  category: 'nature',
  use: 'Play at the centre of a plant to show a downy patch creeping from the leaf base towards its tip.',
  find: {
    en: ['white fuzz spreading on leaf', 'downy leaf mildew', 'powdery mold on foliage', 'fuzzy leaf blight', 'white lace spreading on leaf'],
    zh: ['叶片长白毛', '白色绒毛在叶面蔓延', '叶片白粉病', '叶面霉斑', '叶片白色花边'],
  },
  events: ['debuff.poison'],
  timing: 'sustained', duration: 2, release: 0.48, extent: 1.65, extentMax: 2.1,
  kind: 'creep', objects: ['leaf'],
  params: {
    radius: { default: 1.6, min: 1.1, max: 2, about: 'Half size of the leaf and the down growing on it.' },
    breadth: { default: 0.45, min: 0.32, max: 0.55, about: 'Width of the blade relative to its length.' },
    bend: { default: 0.1, min: -0.19, max: 0.19, about: 'Bow of the midrib between the stem and tip.' },
    spread: { default: 0.93, min: 0.55, max: 1.18, about: 'How far the coating reaches along the leaf.' },
    growth: { default: 0.64, min: 0.38, max: 0.78, about: 'Fraction of the play spent spreading the coating.' },
    grain: { default: 6, min: 3, max: 10, about: 'Number of tufts or eyelets per unit of blade.' },
    nap: { default: 0.046, min: 0.014, max: 0.085, about: 'Length of fine hairs reaching beyond each patch.' },
    lace: { default: 0, min: 0, max: 1, about: 'Open the down into a scalloped lace mesh at 1.' },
  },
  variants: {
    whiteLace: {
      about: 'White lace spreads in rows of open flower-shaped eyelets across a broad leaf.',
      params: { lace: 1, grain: 3.5, breadth: 0.53, spread: 1.08 },
      parts: {
        leaf: { colors: ['#5ca659', '#14463c', '#c0d985'] },
        down: { colors: { primary: '#ffffff', accent: '#d4e8ed', core: '#ffffff' }, brightness: 1.5 },
        hairs: { colors: { primary: '#ffffff', accent: '#ffffff' }, brightness: 1.5 },
      },
    },
    rust: { about: 'Small copper patches gather at the stem of a narrow, curling leaf.', params: { breadth: 0.33, bend: -0.18, spread: 0.6, grain: 9 }, colors: { primary: '#7aa648', secondary: '#30492d', accent: '#b94512', core: '#ffb340' } },
    snowcap: { about: 'A thick fleece covers the entire blade in a quick surge.', params: { spread: 1.17, growth: 0.4, nap: 0.081, grain: 3.5 }, colors: { primary: '#3287ae', secondary: '#193861', accent: '#b2dff5', core: '#ffffff' } },
  },
  build(fx) {
    const p = fx.p;
    const phase = fx.rand.range(1, 15);
    const size = p.radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.36, 0.84], [0.88, 0], [1, 0]) };
    const common = { breadth: p.breadth, bend: p.bend, phase, grain: p.grain, nap: p.nap, lace: p.lace, spread: p.spread, growth: p.growth };
    // Rest the leaf blade on the floor, then lift the plush down and wispy nap above it for tactile 3D relief.
    const leafCol = fx.recoloured('leaf') ? 'primary' : 'good';
    fx.shape(leafFuzz, {
      name: 'leaf', space: 'ground', pos: [0, 0, 0.025], dur: 2, size, close, glow: 0, color: leafCol,
      color2: 'secondary', color3: 'accent', p: { ...common, layer: 0 },
    });
    const downCol = fx.recoloured('down', true) ? 'primary' : 'core';
    const downCol2 = fx.recoloured('down') ? 'accent' : 'primary';
    const downCol3 = fx.recoloured('down') ? 'core' : 'light';
    for (const z of [0.08, 0.125]) {
      fx.shape(leafFuzz, {
        name: 'down', space: 'ground', pos: [0, 0, z], dur: 2, size, close, glow: 0, color: downCol,
        color2: downCol2, color3: downCol3,
        p: { ...common, layer: 1 },
      });
    }
    const hairCol = fx.recoloured('hairs') ? 'primary' : 'core';
    const hairCol2 = fx.recoloured('hairs') ? 'accent' : 'light';
    for (const z of [0.16, 0.20]) {
      fx.shape(leafFuzz, {
        name: 'hairs', space: 'ground', pos: [0, 0, z], dur: 2, size, close, glow: 0, color: hairCol,
        color2: hairCol2, p: { ...common, layer: 2 },
      });
    }
    fx.sound('shimmer' as Parameters<typeof fx.sound>[0], { at: 0.16, volume: 0.22 });
  },
});

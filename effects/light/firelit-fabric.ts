import { defineEffect, keys } from '../../core/index.ts';
import { firelitFabric } from '../../shapes/firelit-fabric.ts';

export default defineEffect({
  id: 'light.firelit-fabric',
  title: 'Dappled firelight on moving fabric',
  category: 'light',
  use: 'Center on a hanging cloth near a campfire to cast flickering patches of light across its moving folds.',
  find: {
    en: ['dappled firelight moving fabric', 'firelight on swaying cloth', 'tent curtain in torchlight', 'flickering light on drapery'],
    zh: ['摇曳布料上的斑驳火光', '帐篷帘布上的火光', '火把照亮飘动的布幔', '褶皱上的闪烁光斑'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.5, extentMax: 3.4,
  kind: 'lightcast', objects: ['cloth'], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.4, max: 3.4, about: 'Size of the hanging panel and its light pattern.' },
    span: { default: 0.68, min: 0.42, max: 0.76, about: 'Width of the cloth relative to its height.' },
    folds: { default: 4.2, min: 2.2, max: 6.5, about: 'Number of pleats across the hanging fabric.' },
    sway: { default: 0.12, min: 0.025, max: 0.17, about: 'Sideways travel of the free hem in the breeze.' },
    sag: { default: 0.14, min: 0.04, max: 0.2, about: 'Depth of the drape between the two pinned corners.' },
    grain: { default: 4.5, min: 2.5, max: 7, about: 'Density of the broken pools of firelight.' },
    coverage: { default: 0.5, min: 0.32, max: 0.72, about: 'How much of the cloth catches the firelight.' },
    flutter: { default: 1, min: 0.25, max: 1.45, about: 'How far the pools of light dance as the flames flicker.' },
  },
  variants: {
    tentFlap: { about: 'A broad canvas flap sways in a strong breeze beside a bright bonfire.', colors: ['#ef702f', '#602638', '#ffc65c', '#ffefba'], params: { span: 0.76, folds: 2.6, sway: 0.17, grain: 3, coverage: 0.65 } },
    votive: { about: 'A narrow, nearly still hanging catches small flecks from a low votive flame.', speed: 0.65, params: { span: 0.44, sway: 0.035, grain: 6.3, coverage: 0.36, flutter: 0.5 } },
    spiritVeil: { about: 'Cool ghost fire plays across the deep pleats of a loose ceremonial veil.', colors: ['#4eb8eb', '#342866', '#85ffe1', '#d5fff9'], params: { folds: 6, sag: 0.2, flutter: 1.35, grain: 3.5 } },
    shoulderRim: { about: 'A slim amber rim of firelight sways slowly along a curved shoulder edge.', colors: ['#ff9a3c', '#3a1710', '#ffd27a', '#fff1c9'], speed: 0.65, stretch: [1.6, 0.5], parts: { cloth: { off: true }, firelight: { rotation: 3.14159 }, flecks: { off: true } }, params: { span: 0.62, folds: 2.2, sway: 0.17, sag: 0.06, grain: 4.2, coverage: 0.34, flutter: 1.2 } },
    clothRim: { about: 'A dark hanging cloth carries a warm flickering rim of firelight along its top edge.', colors: ['#e3702f', '#2a120c', '#ffd58a', '#fff3d2'], speed: 0.7, parts: { firelight: { offset: [0, 1.79], stretch: [1.02, 0.13], brightness: 1.2 }, flecks: { off: true } }, params: { sag: 0.04, grain: 4.6, coverage: 0.6, flutter: 1.2, folds: 3.2 } },
  },
  build(fx) {
    const { radius, span, folds, sway, sag, grain, coverage, flutter } = fx.p as Record<'radius' | 'span' | 'folds' | 'sway' | 'sag' | 'grain' | 'coverage' | 'flutter', number>;
    const motion = fx.reduced ? 0.16 : 1;
    const phase = fx.rand.range(0, 6.2831853);
    const p = { span, folds, sway: sway * motion, sag, grain, coverage, flutter: flutter * motion, phase, motion };
    const close = { size: keys([0, 1], [0.18, 0.92], [0.6, 0.13], [0.72, 0], [1, 0]) };
    const rearClose = { size: keys([0, 1], [0.16, 0.7], [0.45, 0], [1, 0]) };
    const size = radius * Math.sqrt(fx.intensity);
    const zSway = (u: number) => Math.sin(u * 6.2831853 + phase) * 0.45 * sway * motion * size;
    const panel = { size, dur: 4, close, facing: 'upright' as const };
    // Layer the woven drape back across 5 tight upright slices, swaying gently in depth.
    for (let slice = -4; slice <= 0; slice += 1) {
      const zOff = slice * 0.025 * size;
      fx.shape(firelitFabric, {
        ...panel, name: 'cloth', close: slice === 0 ? close : rearClose,
        pos: u => [0, 0, zOff + zSway(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, pass: 0 },
      });
    }
    fx.shape(firelitFabric, {
      ...panel, name: 'firelight', pos: u => [0, 0, 0.028 * size + zSway(u)],
      color: 'gold', color2: 'secondary', glow: 0.08, p: { ...p, pass: 1 },
    });
    fx.shape(firelitFabric, {
      ...panel, name: 'flecks', pos: u => [0, 0, 0.055 * size + zSway(u)],
      color: fx.recoloured('flecks') ? 'accent' : 'gold', color2: 'core', glow: 0.16, p: { ...p, pass: 2 },
    });
    fx.sound('fire', { loop: true, volume: 0.13 });
  },
});

import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { frostedEmbers } from '../../shapes/frosted-embers.ts';

export default defineEffect({
  id: 'ice.frosted-embers', title: 'Embers flickering under forming ice', category: 'ice',
  use: 'Centre on a dying fire when a freeze spreads over the coals but their edges still glow through the ice.',
  find: {
    en: ['embers flicker beneath forming ice', 'coals freezing over', 'smouldering cinders under frost', 'ice crust spreading over a fire pit'],
    zh: ['结冰时余烬仍在闪烁', '冰层下的炭火', '霜花覆盖火堆', '冰封余烬'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.6, extent: 1.8, extentMax: 2.4,
  kind: 'creep', objects: ['coals'], elemental: true,
  params: {
    radius: { default: 1.8, min: 1.1, max: 2.4, about: 'Half span of the coal bed and its ice mantle.' },
    depth: { default: 0.72, min: 0.46, max: 1, about: 'Depth of the bed relative to its width.' },
    grain: { default: 3.1, min: 2, max: 4.8, about: 'Number of coal faces per radius.' },
    heat: { default: 0.59, min: 0.32, max: 0.89, about: 'Thickness and brightness of the incandescent edges.' },
    flicker: { default: 2.1, min: 0.7, max: 3.5, about: 'Pulses of the hottest embers per second.' },
    freezeTime: { default: 1.62, min: 0.86, max: 1.94, about: 'Seconds until the ice reaches the middle.' },
    frost: { default: 0.72, min: 0.45, max: 0.95, about: 'Thickness of the cloudy ice above the coals.' },
    branches: { default: 7, min: 4, max: 12, about: 'Number of frost ferns growing in from the rim.' },
  },
  variants: {
    flashFreeze: { about: 'A sudden hard freeze leaves a dense crown of ice needles over faint embers.', params: { freezeTime: 0.87, frost: 0.94, branches: 12, heat: 0.38 } },
    furnace: { about: 'Large, bright coals burn through a thin, slow glaze.', params: { heat: 0.86, frost: 0.46, grain: 2.1, freezeTime: 1.91, branches: 5 } },
    ashTrail: { about: 'A narrow strip of fine cinders cools under a violet crust.', params: { depth: 0.46, grain: 4.6, flicker: 1, branches: 9 }, parts: { ice: { colors: ['#604299', '#b29cff', '#f5efff'] } } },
    moltenCrust: {
      about: 'Glowing molten metal plates skin over with a thick slate-grey crust.',
      params: { radius: 1.95, depth: 0.78, grain: 2.5, heat: 0.84, flicker: 1.2, freezeTime: 1.22, frost: 0.93, branches: 4 },
      parts: {
        coals: { colors: ['#3a3633', '#211d1a', '#c96a22'], glow: 0.5 },
        embers: { colors: ['#ffc66a', '#ff8a2a', '#fff3d6'], glow: 1.3 },
        ice: { colors: ['#2f3033', '#66676b', '#9a9a97'], glow: 0.35 },
        ferns: { off: true },
      },
    },
  },
  build(fx) {
    const { radius, depth, grain, heat, flicker, freezeTime, frost, branches } = fx.p as Record<
      'radius' | 'depth' | 'grain' | 'heat' | 'flicker' | 'freezeTime' | 'frost' | 'branches', number>;
    const phase = fx.rand.next() * TAU;
    const span = radius * Math.sqrt(fx.intensity);
    const appear = keys([0, 0], [0.04, 0.78], [0.09, 1], [0.79, 1], [0.86, 0.83], [0.96, 0]);
    const size = (u: number) => span * appear(u);
    const bed = { phase, depth, grain };
    const glaze = {
      phase, depth, frost, branches: Math.round(branches),
      front: (u: number) => 1.22 - 1.47 * ease.smooth(clamp01((2.6 * u - 0.13) / (freezeTime - 0.13))),
    };
    const bedPos = (zOff: number) => (u: number): Vec3 => [0, 0, zOff * appear(u)];
    fx.shape(frostedEmbers, { name: 'coals', space: 'ground', facing: 'floor', pos: bedPos(0.01), size, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...bed, pass: 0 } });
    const tinted = fx.recoloured('embers');
    fx.shape(frostedEmbers, {
      name: 'embers', space: 'ground', facing: 'floor', pos: bedPos(0.035), size, color: tinted ? 'primary' : 'bad', color2: tinted ? 'accent' : 'gold', color3: 'core', glow: 0.32,
      p: { ...bed, pass: 1, heat, clock: (u: number) => 2.6 * u * TAU * flicker * (fx.reduced ? 0.28 : 1) },
    });
    const flat = fx.look.solid > 0;
    const coolDefault = flat && !fx.recoloured('ice');
    fx.shape(frostedEmbers, {
      name: 'ice', space: 'ground', facing: 'floor', pos: bedPos(0.11), size, color: coolDefault ? 'accent' : 'secondary',
      color2: coolDefault ? 'core' : 'primary', color3: flat ? 'accent' : 'core', p: { ...glaze, pass: 2 },
    });
    fx.shape(frostedEmbers, { name: 'ferns', space: 'ground', facing: 'floor', pos: bedPos(0.145), size, color: 'core', color2: flat ? 'accent' : 'primary', glow: 0.15, p: { ...glaze, pass: 3 } });
    fx.sound('sweep', { at: 0.16, volume: 0.22, pitch: 0.85 });
    fx.sound('sparkle', { at: freezeTime * 0.81, volume: 0.32, pitch: 1.32 });
  },
});

import { defineEffect, keys } from '../../core/index.ts';
import { cliffBeds } from '../../shapes/earth-breathing-cliff-stripes.ts';

export default defineEffect({
  id: 'earth.breathing-cliff-stripes',
  title: 'Breathing cliff stripes',
  category: 'earth',
  kind: 'shadow',
  objects: ['cliff', 'ledges'],
  use: 'Center on a haunted cliff to make the shadows between its ledges swell and recede, or hide the cliff to shade existing rock art.',
  find: {
    en: ['dark cliff stripes breathing', 'breathing rock shadows', 'pulsating strata', 'haunted canyon wall', 'expanding bands of shade'],
    zh: ['岩壁暗纹呼吸', '悬崖阴影起伏', '脉动岩层', '峡谷阴影条纹'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.25, extentMax: 3,
  params: {
    width: { default: 2.2, min: 1.45, max: 2.95, about: 'Half-width of the rock patch in units.' },
    height: { default: 2, min: 1.4, max: 2.8, about: 'Half-height of the rock patch in units.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of shaded beds across the face, rounded to whole bands.' },
    slope: { default: 0.13, min: -0.3, max: 0.32, about: 'Incline of the bedding planes, rising to the right for positive values.' },
    rough: { default: 0.72, min: 0.2, max: 1, about: 'Depth of the faults, rim notches and chips in each bed.' },
    depth: { default: 0.42, min: 0.18, max: 0.54, about: 'Extra fraction of each bed swallowed by shadow on an inhale.' },
    breaths: { default: 1, min: 1, max: 3, about: 'Whole breaths of the cliff per four seconds.' },
    lip: { default: 0.095, min: 0.055, max: 0.15, about: 'Thickness of the exposed mineral lip as a fraction of the bed spacing.' },
  },
  variants: {
    basalt: {
      about: 'A tall basalt bluff with three broad, slow pulses of shade across blue stone.',
      colors: ['#8cacc3', '#313d60', '#a5d5d3'], params: { count: 3, width: 1.6, height: 2.6, slope: -0.18, depth: 0.52 }, speed: 0.75,
    },
    sandstone: {
      about: 'Fine ochre layers undulate gently across a wide sandstone bank.',
      colors: ['#e1a161', '#943e32', '#ffdb93'], params: { count: 8, height: 1.45, width: 2.8, depth: 0.22, rough: 0.34, lip: 0.06 },
    },
    restless: {
      about: 'Two quick breaths expose jagged mineral ledges on a steep fault.',
      params: { breaths: 2, rough: 1, slope: 0.32, depth: 0.54, lip: 0.145, count: 4 },
    },
    icefall: {
      about: 'A wavering shadow runs down a tall, narrow face of pale ice as its cold seams breathe.',
      colors: ['#c9e4f7', '#1e3a5c', '#f2fbff'],
      params: { count: 4, width: 2.75, height: 1.45, slope: 0.3, rough: 1, depth: 0.54, lip: 0.12 },
      parts: {
        cliff: { rotation: 1.5708 },
        stripes: { rotation: 1.5708 },
        ledges: { rotation: 1.5708 },
      },
    },
  },
  build(fx) {
    const { width, height, count, slope, rough, depth, breaths, lip } = fx.p as Record<
      'width' | 'height' | 'count' | 'slope' | 'rough' | 'depth' | 'breaths' | 'lip', number>;
    const fault = fx.rand.range(1, 18);
    const turns = fx.reduced ? 1 : Math.round(breaths);
    const strength = fx.reduced ? 0.12 : 1;
    const tide = (u: number) => 0.5 - 0.5 * strength * Math.cos(2 * Math.PI * turns * u);
    const size = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.25, 0.86], [0.84, 0], [1, 0]) };
    for (const [layer, name] of ['cliff', 'stripes', 'ledges'].entries()) {
      fx.shape(cliffBeds, {
        name, size: [width * size, height * size],
        pos: layer === 0 ? [0, 0, -0.08 * size] : layer === 1 ? [0, 0, 0] : u => [0, 0, (0.07 + 0.06 * tide(u)) * size],
        facing: 'upright',
        color: layer === 0 ? 'primary' : layer === 1 ? 'secondary' : 'accent',
        color2: layer === 1 ? 'primary' : 'secondary', color3: layer === 2 ? 'primary' : 'accent',
        close, glow: 0,
        p: {
          layer, fault, count: Math.round(count), slope, rough,
          span: u => 0.19 + depth * tide(u),
          lip: u => lip * (1.1 - 0.18 * tide(u)),
          light: u => layer === 2 ? 0.93 + 0.25 * tide(u) : (layer === 1 && fx.recoloured(name) ? 2.4 : 1) * (1 - 0.16 * tide(u)),
        },
      });
    }
    fx.sound('whoosh', { pitch: 0.55, volume: 0.17, loop: true });
  },
});

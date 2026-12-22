import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wellLine, wellMouth } from '../../shapes/well-rope.ts';

type Control = 'radius' | 'stones' | 'lip' | 'depth' | 'sway' | 'length' | 'width' | 'turns' | 'offset' | 'slide' | 'pace';

function swayLine(fx: Fx<Control>, calm: boolean) {
  const { radius, stones, lip, depth, sway, length, width, turns, offset, slide, pace } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const travel = calm ? 0.14 : 1;
  const angle = (u: number) => TAU * u + (pace - 1) * Math.sin(TAU * u) + 0.22 * Math.sin(phase);
  const ripple = (u: number) => phase + travel * 1.9 * Math.sin(angle(u));
  const close = { size: keys([0, 1], [0.18, 0.92], [0.72, 0], [1, 0]) };
  fx.shape(wellMouth, {
    name: 'well', size, close, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { stones: Math.round(stones), lip, depth, ripple },
  });
  for (const cast of [1, 0]) {
    const name = cast ? 'shadow' : 'rope';
    fx.shape(wellLine, {
      name, size, close, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        cast, width, length, turns: Math.round(turns), ripple,
        shade: fx.recoloured(name) ? 0.72 : 0.13,
        swing: u => travel * sway * Math.sin(angle(u)),
        bow: u => travel * sway * 0.24 * Math.cos(angle(u) - 0.32),
        shift: u => cast * offset * (1 - slide * (0.5 + 0.5 * travel * Math.cos(TAU*u))),
      },
    });
  }
  fx.sound('sweep', { volume: 0.08, pitch: 0.53 });
}

export default defineEffect({
  id: 'shadow.well-rope',
  title: 'Moving well rope shadow',
  category: 'shadow', kind: 'shadow', objects: ['well', 'rope'],
  use: 'Place at the mouth of a stone well to cast the swaying shadow of a knotted draw rope across the masonry and water.',
  find: {
    en: ['moving well rope shadow', 'swinging draw rope silhouette', 'well shaft shade', 'pendulum shadow across water'],
    zh: ['移动的井绳影子', '井口晃动的绳影', '井壁投影', '水面上的绳索阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65, extent: 2.5, extentMax: 3.4,
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.4, about: 'Radius of the well and its suspended rope in world units.' },
    stones: { default: 14, min: 8, max: 20, about: 'Number of coping stones around the shaft.' },
    lip: { default: 0.18, min: 0.12, max: 0.26, about: 'Thickness of the ledge relative to the opening.' },
    depth: { default: 0.54, min: 0.28, max: 0.88, about: 'Height of masonry showing above the waterline.' },
    sway: { default: 0.22, min: 0.04, max: 0.29, about: 'Sideways excursion of the rope knot.' },
    length: { default: 1.15, min: 0.86, max: 1.32, about: 'Drop from the suspension point to the binding.' },
    width: { default: 0.048, min: 0.034, max: 0.069, about: 'Thickness of the twisted cord and its cast shadow.' },
    turns: { default: 11, min: 6, max: 16, about: 'Number of twists visible above the eye splice.' },
    offset: { default: 0.31, min: 0.19, max: 0.38, about: 'Distance from the rope to the farthest projection of its shadow.' },
    slide: { default: 0.24, min: 0, max: 1, about: 'How far the shade slides back under the rope, with 0 for constant separation.' },
    pace: { default: 1, min: 0.42, max: 1.65, about: 'Speed through the middle of the swing relative to the return.' },
  },
  variants: {
    slideOff: {
      about: 'A dark shadow slides off a nearly still rope as a light moves past it.',
      params: { slide: 1, sway: 0.04, offset: 0.38, width: 0.061 },
      colors: ['#ffd78c', '#85624b', '#ea984b'], parts: { shadow: { colors: '#231927' } },
    },
    deepShaft: {
      about: 'A slender long rope dips into a deep blue shaft for a moonlit well.',
      params: { depth: 0.88, length: 1.32, width: 0.035, lip: 0.13, stones: 19 },
      colors: ['#9bcfff', '#3f578e', '#5fb6cf'], parts: { shadow: { colors: '#17172f' } }, speed: 0.68,
    },
    heavyHawser: {
      about: 'A short, thick hawser swings wide over a small well lined with rough blocks.',
      params: { length: 0.9, width: 0.069, turns: 6, stones: 8, lip: 0.25, sway: 0.29, radius: 2 }, speed: 1.25,
    },
    hangingLoop: {
      about: 'A bare rope with a spliced loop hangs free and sways from side to side with no well beneath it.',
      params: { length: 0.86, width: 0.066, turns: 7, sway: 0.29, pace: 1.3 },
      parts: { well: { off: true }, shadow: { colors: '#4b4666' } },
    },
    tautCord: {
      about: 'A thin taut cord casts one long straight shadow across open ground, with no well or rope around it.',
      params: { width: 0.034, length: 1.32, sway: 0.04, offset: 0.19, slide: 0 },
      scale: 2,
      parts: {
        well: { off: true },
        rope: { off: true },
        shadow: { colors: ['#789e56', '#688c49', '#587a3d'], rotation: Math.PI / 2, size: 0.96, offset: [0.5, 0] },
      },
    },
  },
  build: fx => swayLine(fx, false),
  reduced: fx => swayLine(fx, true),
});

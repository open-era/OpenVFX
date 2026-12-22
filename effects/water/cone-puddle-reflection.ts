import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { conePuddle } from '../../shapes/cone-puddle.ts';

type Params = 'radius' | 'depth' | 'coneHeight' | 'ripples' | 'bend' | 'chop' | 'glints';

// The upright traffic cone is a 3D solid: a square weighted base, a turned tapered body and two pale collars.
// Local units are right, away and up, one unit tall; `size` scales the whole prop to the cone's height.
const BASE_HALF = 0.46;
const BASE_H = 0.075;
const CONE_BASE = {
  kind: 'custom' as const,
  positions: [
    -BASE_HALF, -BASE_HALF, 0, BASE_HALF, -BASE_HALF, 0, BASE_HALF, BASE_HALF, 0, -BASE_HALF, BASE_HALF, 0,
    -BASE_HALF, -BASE_HALF, BASE_H, BASE_HALF, -BASE_HALF, BASE_H, BASE_HALF, BASE_HALF, BASE_H, -BASE_HALF, BASE_HALF, BASE_H,
  ],
  indices: [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7, 1, 2, 6, 1, 6, 5,
  ],
};
const CONE_BODY = {
  kind: 'lathe' as const, segments: 16,
  profile: [
    [0.33, 0.05], [0.33, 0.085], [0.33, 0.1], [0.2989, 0.2], [0.2616, 0.32], [0.218, 0.46],
    [0.1744, 0.6], [0.1309, 0.74], [0.0936, 0.86], [0.0656, 0.95], [0.05, 1],
  ] as [number, number][],
};
const CONE_BAND_LOW = {
  kind: 'lathe' as const, segments: 16,
  profile: [[0.242, 0.406], [0.212, 0.501]] as [number, number][],
};
const CONE_BAND_HIGH = {
  kind: 'lathe' as const, segments: 16,
  profile: [[0.174, 0.625], [0.141, 0.73]] as [number, number][],
};

function scene(fx: Fx<Params>, calm: boolean) {
  const { radius, depth, coneHeight, ripples, bend, chop, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = coneHeight * k;
  const seed = fx.rand.next();
  const cycles = calm ? 1 : 2;
  const axis = -0.05;
  const water = {
    depth, ripples, glints, axis,
    bend: bend * (calm ? 0.4 : 1),
    chop: chop * (calm ? 0.55 : 1),
    reach: Math.min(0.9, (H * 0.86) / (R * depth)),
    baseW: (0.33 * H) / R,
    srcX: 0.2 + 0.16 * (seed - 0.5),
    srcY: -0.34 - 0.12 * (seed - 0.5),
    phase: (u: number) => TAU * (seed + cycles * u),
  };
  const shrink = keys([0, 1], [0.2, 0.92], [0.7, 0], [1, 0]);
  const common = { space: 'ground' as const, size: R, close: { size: shrink } };
  fx.shape(conePuddle, { ...common, name: 'puddle', glow: 0, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...water, pass: 0 } });
  fx.shape(conePuddle, { ...common, name: 'ripples', glow: 0.25, color: 'accent', color2: 'core', color3: 'primary', p: { ...water, pass: 2 } });
  fx.shape(conePuddle, { ...common, name: 'reflection', glow: 0.35, color: 'primary', color2: 'secondary', color3: 'core', p: { ...water, pass: 1 } });
  const pos: [number, number, number] = [axis * R, 0, 0];
  const close = { size: shrink };
  fx.mesh({ name: 'cone', geometry: CONE_BASE, size: H, pos, color: 'secondary', color2: 'primary', color3: 'accent', close, emissive: 0.08, rim: 0.25, variation: 0, fallback: 'none' });
  fx.mesh({ name: 'cone', geometry: CONE_BODY, size: H, pos, color: 'primary', color2: 'secondary', color3: 'accent', close, emissive: 0.18, rim: 0.55, variation: 0, fallback: 'none' });
  fx.mesh({ name: 'cone', geometry: CONE_BAND_LOW, size: H, pos, color: 'core', color2: 'accent', color3: 'primary', close, emissive: 0.35, rim: 0.4, variation: 0, fallback: 'none' });
  fx.mesh({ name: 'cone', geometry: CONE_BAND_HIGH, size: H, pos, color: 'core', color2: 'accent', color3: 'primary', close, emissive: 0.35, rim: 0.4, variation: 0, fallback: 'none' });
  fx.sound('rain', { loop: true, volume: 0.22 + 0.1 * chop });
  fx.sound('drip', { at: 0.18, volume: 0.4, pitch: 1.25 });
}

export default defineEffect({
  id: 'water.cone-puddle-reflection',
  title: 'Rippling cone reflection',
  category: 'water',
  use: 'Place on rainy pavement under an orange traffic cone to bend its inverted reflection in a rippling puddle.',
  find: {
    en: ['orange cone reflection in puddle', 'rippling puddle with cone reflection', 'traffic cone mirrored in rain water', 'wavy inverted cone on wet pavement'],
    zh: ['水洼里的橙色锥桶倒影', '雨中积水倒映路锥', '涟漪扭曲的交通锥倒影', '湿地面上的锥形倒影'],
  },
  events: ['weather.rain'],
  kind: 'reflect',
  objects: ['cone'],
  timing: 'loop',
  duration: 4,
  release: 0.65,
  extent: 2.7,
  extentMax: 3.4,
  params: {
    radius: { default: 2.7, min: 2.1, max: 3.4, about: 'Half width of the puddle and ripple field in world units.' },
    depth: { default: 0.62, min: 0.5, max: 0.8, about: 'Front-to-back depth of the puddle relative to its width.' },
    coneHeight: { default: 1.55, min: 1, max: 2, about: 'Height of the upright cone and the length of its reflection.' },
    ripples: { default: 3.5, min: 2, max: 6.5, about: 'Number of ripple rings spreading across the puddle.' },
    bend: { default: 0.1, min: 0.035, max: 0.18, about: 'How far each ripple crest bends the cone reflection sideways.' },
    chop: { default: 0.85, min: 0.35, max: 1.4, about: 'How strongly ripple troughs break the reflection into bands, from barely at 0.35.' },
    glints: { default: 1, min: 0.35, max: 1.8, about: 'Thickness and brightness of the ripple crest highlights.' },
  },
  variants: {
    stillMirror: {
      about: 'A quiet puddle with a nearly still reflection and only faint rings.',
      params: { ripples: 2.5, bend: 0.04, chop: 0.45, glints: 0.7, depth: 0.6 },
      speed: 0.65,
    },
    downpour: {
      about: 'Hard rain breaks the orange reflection into short choppy wobbling bands.',
      params: { ripples: 6, bend: 0.16, chop: 1.35, glints: 1.5, depth: 0.74 },
      speed: 1.4,
    },
    orangeCone: {
      about: 'A taller orange traffic cone shines on dark wet pavement with a vivid orange reflection.',
      params: { coneHeight: 1.8, radius: 3.2, depth: 0.74, ripples: 4, bend: 0.09 },
      colors: ['#ff7a1a', '#7a1a00', '#ffd166', '#fff6dc'],
    },
    midnight: {
      about: 'A deep violet night puddle catches a warm amber cone reflection.',
      params: { ripples: 3, bend: 0.085, chop: 0.95, coneHeight: 1.65 },
      colors: ['#ff8c2e', '#1b1240', '#ffc46b', '#fff1cf'],
      speed: 0.85,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});

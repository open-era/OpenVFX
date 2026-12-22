import { defineEffect } from '../../core/index.ts';
import { bankLizard, pondCrests } from '../../shapes/lizard-reflection.ts';

const turn = 2 * Math.PI;

export default defineEffect({
  id: 'water.lizard-reflection',
  title: 'Lizard reflection',
  category: 'water',
  use: 'Place at the waterline beneath a curled-tail lizard to break its mirror image into shifting strips as ripples pass.',
  find: {
    en: ['ripples break pink lizard reflection', 'chameleon mirrored in water', 'lizard reflection in ripples', 'reptile silhouette on a pond', 'broken gecko reflection'],
    zh: ['涟漪打碎粉色蜥蜴倒影', '变色龙水中倒影', '蜥蜴水面波纹', '壁虎倒影'],
  },
  kind: 'reflect', objects: ['lizard'], elemental: true,
  events: ['weather.rain'], timing: 'loop', duration: 4, release: 0.6,
  extent: 2, extentMax: 2.75,
  params: {
    radius: { default: 2, min: 1.25, max: 2.75, about: 'Half-width in units of the lizard and its pool.' },
    bands: { default: 11, min: 6, max: 17, about: 'Number of reflecting strips per pool radius.' },
    depth: { default: 0.95, min: 0.61, max: 1.23, about: 'Length of the reflected silhouette relative to the lizard.' },
    slip: { default: 0.092, min: 0.025, max: 0.126, about: 'Sideways displacement of the reflected strips in pool radii.' },
    gap: { default: 0.21, min: 0.07, max: 0.34, about: 'Fraction of each strip opened up by the passing wave.' },
    rings: { default: 3, min: 2, max: 5, about: 'Ripples sent across the reflection in one cycle.' },
    width: { default: 0.019, min: 0.011, max: 0.032, about: 'Thickness of the ripple crests in pool radii.' },
    reach: { default: 0.91, min: 0.59, max: 0.965, about: 'Farthest reach of the spreading ripples in pool radii.' },
  },
  variants: {
    pink: {
      about: 'A rose-pink chameleon whose reflection breaks into broad ribbons under a passing ripple.',
      colors: ['#ff72b1', '#9e235f', '#ffd4e9', '#fff3fa'],
      params: { bands: 9, gap: 0.25, slip: 0.112, depth: 1.08 },
    },
    glassPool: {
      about: 'A slow jade reflection on clear water with only two fine rings.',
      colors: ['#77e3ad', '#197c83', '#deffb1'], speed: 0.62,
      params: { rings: 2, gap: 0.07, slip: 0.025, width: 0.011, depth: 1.02 },
    },
    reflectionOnly: {
      about: 'Short restless strips of reflected color for a lizard already on the bank.',
      parts: { lizard: { off: true } }, speed: 1.28,
      params: { rings: 5, bands: 15, depth: 0.74, reach: 0.75 },
    },
  },
  build(fx) {
    const { radius, bands, depth, slip, gap, rings, width, reach } = fx.p as Record<
      'radius' | 'bands' | 'depth' | 'slip' | 'gap' | 'rings' | 'width' | 'reach', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.range(0, turn);
    const calm = fx.reduced;
    const phase = (u: number) => start + (calm ? 0.23 * Math.sin(turn * u) : turn * u);
    const breath = (u: number) => 0.019 * Math.sin(phase(u) * 2);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.2) ** 2 };
    const paint = (name: string) => fx.recoloured(name)
      ? { color: 'primary', color2: 'secondary', color3: 'accent' } as const
      : { color: 'accent', color2: 'secondary', color3: 'primary' } as const;
    fx.shape(bankLizard, {
      name: 'reflection', space: 'ground', pos: [0, 0, 0], size, close, ...paint('reflection'),
      p: { mirror: 1, phase, breath, depth, bands, gap, slip: slip * (calm ? 0.35 : 1) },
    });
    const count = Math.round(rings);
    for (let i = 0; i < count; i++) {
      const origin = fx.rand.range(-0.24, 0.36);
      fx.shape(pondCrests, {
        name: 'ripples', space: 'ground', pos: [0, 0, 0.01], size, close, color: 'secondary', color2: 'accent',
        p: {
          age: (u: number) => calm ? (i + 0.5 + 0.08 * Math.sin(turn * u)) / count : (u + i / count) % 1,
          width: width * Math.sqrt(3 / count), reach, origin, phase,
        },
      });
    }
    fx.shape(bankLizard, {
      name: 'lizard', facing: 'upright', pos: [0, 0, 0], size, close, ...paint('lizard'), p: { breath },
    });
    fx.sound('rain', { loop: true, volume: 0.1 });
  },
});

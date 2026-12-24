import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shadeBanks } from '../../shapes/shade-banks.ts';

type Controls = 'count' | 'area' | 'depth' | 'radius' | 'travel' | 'feather' | 'curl' | 'merge';

function drift(fx: Fx<Controls>, calm: boolean): void {
  const { count, area, depth, radius, travel, feather, curl, merge } = fx.p;
  const half = area * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const motion = calm ? 0.14 : 1;
  const angle = (u: number) => TAU * u + 0.24 * Math.sin(phase);
  const cross = (u: number) => motion * Math.sin(angle(u));
  const surge = (u: number) => motion * Math.cos(angle(u));
  const soft = fx.look.edge > 0.2;
  const light = fx.look.backdrop === 'light';
  const open = keys([0, 1], [0.19, 0.91], [0.67, 0.19], [0.82, 0], [1, 0]);
  // Each contour follows the same field, with a progressively darker centre.
  for (const [bank, name] of ['penumbra', 'shade', 'umbra'].entries()) {
    const styled = fx.recoloured(name);
    const tint = styled ? 1 : (light ? 0.46 : soft ? 0.67 : 0.54) * (1.16 - 0.26 * bank);
    const chroma = styled ? 1 : soft ? 0.61 : 0.27;
    fx.shape(shadeBanks, {
      name, space: 'ground', size: [half, half * depth], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        count: Math.round(count), radius, curl, feather, tint, chroma, bank, cross, surge,
        density: [0.28, 0.47, 0.62][bank] ?? 0.5,
        drift: u => travel * cross(u),
        spread: u => 0.41 - merge * (0.5 - 0.5 * surge(u)),
      },
      close: { size: keys([0, 1], [0.62, 1], [0.82, 0], [1, 0]), p: { open, density: soft ? open : 1 } },
    });
  }
  fx.sound('sweep', { volume: 0.09, pitch: 0.6 });
}

export default defineEffect({
  id: 'shadow.drifting-shade',
  title: 'Drifting shade patches',
  category: 'shadow', kind: 'shadow', objects: [],
  use: 'Place on open ground where passing clouds cast patches of shade that merge and drift apart.',
  find: {
    en: ['drifting shade patches merging', 'passing cloud shadows', 'moving patches of shade', 'shadows pooling together'],
    zh: ['飘动融合的阴影', '掠过地面的云影', '移动的阴凉斑块', '云影汇聚'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 8, release: 1,
  extent: 3.6, extentMax: 5,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of separate banks before they meet.' },
    area: { default: 3.6, min: 2.4, max: 5, about: 'Half-width of the ground covered by the breeze.' },
    depth: { default: 0.76, min: 0.48, max: 1, about: 'Depth of the projection relative to its width.' },
    radius: { default: 0.225, min: 0.18, max: 0.275, about: 'Size of each shadow relative to the ground area.' },
    travel: { default: 0.14, min: 0.05, max: 0.23, about: 'Distance the wind carries the whole group sideways.' },
    feather: { default: 0.072, min: 0.035, max: 0.105, about: 'Width of the fading contours at the edge of the shade.' },
    curl: { default: 0.075, min: 0.015, max: 0.115, about: 'How strongly wind frays the outlines.' },
    merge: { default: 0.32, min: 0.19, max: 0.4, about: 'How far the two outer patches slide together each cycle.' },
  },
  variants: {
    sunlight: {
      about: 'A single soft patch of warm sunlight drifts over a clearing.',
      colors: ['#ffca63', '#fff2bb', '#ffe897'], blend: 'normal', speed: 0.72,
      params: { count: 1, radius: 0.275, feather: 0.105, travel: 0.23, curl: 0.035 },
    },
    overcast: {
      about: 'Slow, wide banks of deep blue shade close over an exposed hillside.',
      colors: ['#334875', '#293755', '#465c81'], speed: 0.58,
      params: { count: 4, radius: 0.27, depth: 0.96, merge: 0.39 },
    },
    crosswind: {
      about: 'A pair of long broken shadows sweep past each other in a gust.',
      speed: 1.65, params: { count: 2, depth: 0.5, travel: 0.22, curl: 0.11, feather: 0.042 },
    },
    kickboard: {
      about: 'A single long board-shaped shadow glides steadily across pool tiles with a crisp dark edge.',
      colors: ['#1a4763', '#0c2738', '#286785'], speed: 1.45, scale: 1.2,
      params: { count: 1, depth: 0.48, radius: 0.275, travel: 0.23, feather: 0.035, curl: 0.015, merge: 0.19 },
    },
    sunriseClouds: {
      about: 'Warm sunrise light is dimmed again and again as soft cloud shadows pass across it.',
      colors: ['#ffd27d', '#ff9b5a', '#7d568f'], speed: 1.2,
      params: { count: 4, radius: 0.26, depth: 0.82, travel: 0.21, feather: 0.09, curl: 0.06, merge: 0.38 },
    },
  },
  build: fx => drift(fx, false),
  reduced: fx => drift(fx, true),
});

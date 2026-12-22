import { defineEffect, type Fx } from '../../core/index.ts';
import { poleProjection } from '../../shapes/parallel-pole-sway.ts';

type Controls = 'radius' | 'count' | 'span' | 'reach' | 'thickness' | 'swing' | 'gust' | 'softness' | 'current';

function project(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, count, span, reach, thickness, swing, gust, softness, current } = fx.p as Record<Controls, number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const grain = fx.rand.range(1, 24);
    const motion = calm ? 0 : 1;
    const angle = (u: number) => {
      if (calm) return swing * 0.42 * Math.cos(phase);
      const t = u * Math.PI * 2 + phase;
      return swing * motion * (Math.sin(t) + gust * Math.sin(2 * t + 0.7)) / (1 + gust);
    };
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 1.6 };
    for (const [layer, name] of (['ground', 'penumbra', 'shadows', 'footings'] as const).entries()) {
      fx.shape(poleProjection, {
        name, size, close, space: 'ground', glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { layer, count: Math.round(count), span, reach, thickness, angle, softness, grain,
          current, motion, phase: u => phase + u * Math.PI * 2 },
      });
    }
    if (current > 0.4) fx.sound('water', { loop: true, volume: current * 0.14 });
    else fx.sound('sweep', { at: 0, volume: 0.09, pitch: 0.64 });
  };
}

export default defineEffect({
  id: 'shadow.parallel-pole-sway', title: 'Swaying parallel pole shadows', category: 'shadow',
  kind: 'shadow', objects: ['ground', 'footings'], events: ['level.start'],
  use: 'Place at the centre of a sunlit path to swing a row of long parallel shadows about the feet of the poles.',
  find: {
    en: ['swaying parallel pole shadows', 'row of post shadows rocking together', 'picket shadows swaying in unison', 'moving shadows of poles'],
    zh: ['平行摇摆的杆影', '成排柱子的影子一起晃动', '摇曳的桩影', '阳光下摆动的杆子投影'],
  },
  timing: 'loop', duration: 4, release: 0.65, extent: 2.6, extentMax: 3.8,
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.8, about: 'Half size of the patch of ground in scene units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of parallel shadows in the row.' },
    span: { default: 0.94, min: 0.72, max: 1.08, about: 'Distance between the outer bases in patch radii.' },
    reach: { default: 1.13, min: 0.72, max: 1.25, about: 'Projected pole length in patch radii.' },
    thickness: { default: 0.039, min: 0.027, max: 0.061, about: 'Shadow half width before the posts would touch.' },
    swing: { default: 0.34, min: 0.1, max: 0.43, about: 'Peak angle of the shared swing in radians.' },
    gust: { default: 0.18, min: 0, max: 0.48, about: 'Strength of a shorter return gust, 0 for a steady pendulum.' },
    softness: { default: 0.55, min: 0.2, max: 1, about: 'Spread of the penumbra toward each far end.' },
    current: { default: 0, min: 0, max: 1, about: 'Underwater refraction and moving bands of light, 0 for dry ground.' },
  },
  variants: {
    underwater: {
      about: 'Dark piling shadows sway over a rippled seabed under slowly moving caustics.',
      colors: ['#288ea2', '#102b54', '#80f6d9'], speed: 0.71,
      params: { count: 3, current: 1, thickness: 0.061, softness: 1, swing: 0.26, gust: 0.32 },
      parts: { footings: { off: true } },
    },
    pickets: {
      about: 'A close row of thin fence shadows rocks briskly across warm sand.',
      colors: ['#edb767', '#644064', '#ffe6ac'], speed: 1.38,
      params: { count: 7, span: 1.08, thickness: 0.027, reach: 0.84, softness: 0.24, gust: 0.42 },
    },
    longEvening: {
      about: 'Four broad shadows stretch across rose stone in a slow evening breeze.',
      colors: ['#ce827b', '#49315e', '#ffcb93'], speed: 0.58,
      params: { count: 4, thickness: 0.053, swing: 0.18, reach: 1.25, softness: 0.84 },
    },
    hullScaffold: {
      about: 'Long parallel scaffold shadows swing across a ship hull with no ground patch or sockets beneath them.',
      colors: ['#a9c4dc', '#16283e', '#ffd29a'], speed: 0.86,
      params: { count: 7, span: 1.08, reach: 1.25, thickness: 0.048, swing: 0.43, gust: 0.46, softness: 0.3, radius: 3.0 },
      parts: { ground: { off: true }, footings: { off: true } },
    },
  },
  build: project(false), reduced: project(true),
});

import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { galleryStone, pedestalShade, sentinelCast } from '../../shapes/statue-wall-stretch.ts';

type Key = 'reach' | 'rise' | 'travel' | 'breadth' | 'shield' | 'softness' | 'courses' | 'pool';

function build(fx: Fx<Key>) {
  const { reach, rise, travel, breadth, shield, softness, courses, pool } = fx.p as Record<Key, number>;
  const grain = fx.rand.range(0.1, 8);
  const yaw = fx.rand.range(-0.042, 0.042);
  const radius = 2.55 * Math.sqrt(fx.intensity);
  const size = (u: number) => radius * ease.outCubic(clamp01(u / 0.15)) * ease.smooth(clamp01((0.98 - u) / 0.2));
  const sweep = (u: number) => {
    const t = ease.smooth(clamp01((u - 0.055) / travel));
    return fx.reduced ? 0.73 + 0.17 * t : t;
  };
  const stone = { rows: Math.round(courses), grain, aim: (u: number) => -0.1 + 0.21 * sweep(u), aperture: pool };
  const projection = {
    rayX: (u: number) => 0.42 + (reach - 0.42) * sweep(u) + yaw,
    rayY: (u: number) => 0.21 + (rise - 0.21) * sweep(u),
    breadth, shield, softness, aim: stone.aim, aperture: pool,
  };
  const surface = {
    size, pos: (u: number): [number, number] => [0, 0.72 * size(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
  } as const;
  fx.shape(galleryStone, { ...surface, name: 'joints', p: stone });
  fx.shape(galleryStone, { ...surface, name: 'wall', p: { ...stone, face: 1 } });
  fx.shape(sentinelCast, { ...surface, name: 'penumbra', p: { ...projection, fringe: 1 } });
  fx.shape(sentinelCast, { ...surface, name: 'shadow', p: projection });
  fx.shape(pedestalShade, {
    name: 'footing', space: 'ground', pos: (u) => [-0.52 * size(u), 0],
    size: [u => 0.34 * breadth * size(u), u => 0.052 * size(u)],
    color: 'secondary', color2: 'primary', glow: 0,
  });
  fx.shape(sentinelCast, { ...surface, name: 'statue', p: { ...projection, carving: 1 } });
  fx.sound('whoosh', { at: 0.32 * travel * fx.duration, volume: 0.11, pitch: 0.48 });
}

export default defineEffect({
  id: 'shadow.statue-wall-stretch', title: 'Statue shadow stretching across a wall', category: 'shadow',
  use: 'Place at the foot of a gallery wall as a passing light stretches a stone guardian’s shadow across the blocks.',
  find: {
    en: ['statue shadow stretches across wall', 'long cast shadow of a statue', 'stone guardian silhouette on masonry', 'moving light past a monument', 'spear and shield shadow'],
    zh: ['雕像的影子在墙上拉长', '石墙上的雕塑投影', '持矛卫士雕像的长影', '灯光扫过石像'],
  },
  events: ['checkpoint'], timing: 'once', duration: 3.6, extent: 2.55, center: [0, 1.836],
  kind: 'shadow', objects: ['joints', 'wall', 'footing', 'statue'],
  params: {
    reach: { default: 1.92, min: 1.08, max: 2.16, about: 'Final horizontal ray displacement per unit of carving depth.' },
    rise: { default: 0.96, min: 0.53, max: 1.12, about: 'Upward slope of the light at the end of the sweep.' },
    travel: { default: 0.65, min: 0.36, max: 0.76, about: 'Fraction of the play the lamp takes to cross the statue.' },
    breadth: { default: 1, min: 0.78, max: 1.16, about: 'Width of the guardian and its stepped pedestal.' },
    shield: { default: 0.13, min: 0.086, max: 0.158, about: 'Radius of the round shield in wall units.' },
    softness: { default: 0.028, min: 0.009, max: 0.055, about: 'Width of the half-shadow around the carving.' },
    courses: { default: 6, min: 4, max: 10, about: 'Number of stone courses lit behind the statue.' },
    pool: { default: 0.94, min: 0.79, max: 1.08, about: 'Radius of the light pool revealing the wall.' },
  },
  variants: {
    sundown: { about: 'Low amber light throws a broad shield far across rough sandstone.', colors: ['#db8848', '#603748', '#ffe1a4'], params: { reach: 2.15, rise: 0.59, courses: 4, shield: 0.155 } },
    moonlit: { about: 'A high narrow blue silhouette creeps across fine blocks.', colors: ['#77a3dc', '#36355f', '#c7e9ec'], speed: 0.72, params: { rise: 1.12, reach: 1.24, courses: 9, breadth: 0.8 } },
    torchPass: { about: 'A quick passing torch casts a soft-edged shadow behind a heavy sentinel.', speed: 1.35, params: { travel: 0.4, softness: 0.054, pool: 0.81, breadth: 1.15 } },
  },
  build, reduced: build,
});

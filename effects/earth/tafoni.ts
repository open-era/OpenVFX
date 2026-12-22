import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { tafoni } from '../../shapes/tafoni.ts';

const ROCK_HEIGHT = 1.6;
const ROCK_INSET = ROCK_HEIGHT * (2 - Math.sqrt(3));
const ROCK_DEPTH = 0.68;
const ROCK_HALF = ROCK_DEPTH * 0.5;
const ROCK_OCTAGON: readonly Vec2[] = [
  [0.88, -0.305], [0.88, 0.305], [0.75, 0.5], [0.443, 0.65],
  [-0.443, 0.65], [-0.75, 0.5], [-0.88, 0.305], [-0.88, -0.305],
  [-0.75, -0.5], [-0.443, -0.65], [0.443, -0.65], [0.75, -0.5],
];
// Unshear and tilt to match tafoni.ts rock coords, tucked inside noise and saltLedge stretch.
const ROCK_OUTLINE: readonly Vec2[] = ROCK_OCTAGON.map(([fx, fy]): Vec2 => {
  const rx = fx - 0.12 * fy;
  return [rx * 0.86, (fy - 0.04 + 0.12 * rx) * 0.8];
});
const ROCK_SOLID = { kind: 'extrude', outline: ROCK_OUTLINE, depth: ROCK_DEPTH, bevel: 0.12 } as const;

export default defineEffect({
  id: 'earth.tafoni',
  title: 'Honeycomb hollows forming in rock',
  category: 'earth',
  use: 'Centre on a sandstone face to show salt weathering eating clusters of deep pockets between thin stone ribs.',
  find: {
    en: ['honeycomb hollows forming in rock', 'tafoni weathering', 'salt erosion in sandstone', 'alveolar rock cavities', 'pitted coastal cliff', 'stone pockets spreading'],
    zh: ['岩石表面形成蜂窝状凹洞', '蜂窝状风化', '砂岩盐蚀', '海岸岩壁风化穴', '岩石蚀坑扩散'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.8,
  extent: 2.35, extentMax: 3.2,
  center: [0, ROCK_HEIGHT],
  kind: 'creep', objects: ['rock'],
  params: {
    radius: { default: 2.35, min: 1.5, max: 3.2, about: 'Half size of the weathered outcrop in world units.' },
    count: { default: 7, min: 4, max: 11, about: 'Approximate number of pockets across the widest bed of stone.' },
    mouth: { default: 0.86, min: 0.55, max: 0.96, about: 'Fraction of the space between ribs hollowed away.' },
    depth: { default: 0.88, min: 0.42, max: 1, about: 'Depth of the overhang shadow inside each pocket.' },
    warp: { default: 0.35, min: 0.08, max: 0.56, about: 'How far the rows of cavities bend around harder grains.' },
    bedding: { default: 0.78, min: 0.57, max: 1.05, about: 'Height of a row of hollows relative to its width.' },
    spreadTime: { default: 1.52, min: 0.82, max: 1.86, about: 'Seconds for erosion to spread out from the first pinholes.' },
  },
  variants: {
    sandstone: {
      about: 'Broad amber caves open slowly in a soft coastal sandstone ledge.',
      colors: ['#d29359', '#733c29', '#ffe1a3'], params: { count: 5, mouth: 0.95, warp: 0.51, spreadTime: 1.82 },
    },
    pumice: {
      about: 'Fine round pores rapidly pit a cool grey volcanic rock.',
      colors: ['#98a0ae', '#494859', '#dbe6ea'], params: { count: 11, mouth: 0.64, bedding: 1.04, spreadTime: 0.9 },
    },
    saltLedge: {
      about: 'Long pale shelves divide deep horizontal rows along a low cliff.',
      colors: ['#cdaf87', '#614540', '#fff5cf'], params: { bedding: 0.57, warp: 0.14, depth: 1, mouth: 0.9 }, stretch: [1.16, 0.78],
    },
  },
  build(fx) {
    const { radius, count, mouth, depth, warp, bedding, spreadTime } = fx.p as
      Record<'radius' | 'count' | 'mouth' | 'depth' | 'warp' | 'bedding' | 'spreadTime', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(1, 27);
    const size = (u: number) => span * ease.outCubic(Math.min(1, u / 0.085))
      * ease.inOut(Math.min(1, Math.max(0, (0.97 - u) / 0.19)));
    const front = (u: number) => (2.8 * u - 0.19) / spreadTime;
    const p = { salt, count: Math.round(count), mouth, depth, warp, bedding, front };
    const face = { size, glow: 0, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    const atZ = (z: number) => (u: number): [number, number, number] => [0, ROCK_HEIGHT, z * size(u) - ROCK_INSET];
    fx.mesh({
      name: 'rock', geometry: ROCK_SOLID, fallback: 'none',
      pos: [0, ROCK_INSET, ROCK_HEIGHT], rot: 0, tilt: 0, variation: 0, size,
      color: 'secondary', color2: 'secondary', color3: 'primary',
      rim: 0.45, emissive: fx.look.solid > 0 ? 0.02 : 0.05,
    });
    fx.shape(tafoni, { ...face, name: 'rock', pos: atZ(-(ROCK_HALF + 0.012)), p: { ...p, coat: 0 } });
    fx.shape(tafoni, { ...face, name: 'rock', pos: atZ(ROCK_HALF + 0.012), p: { ...p, coat: 0 } });
    fx.shape(tafoni, { ...face, name: 'hollows', color: 'secondary', color2: 'primary', pos: atZ(ROCK_HALF + 0.025), p: { ...p, coat: 2 } });
    fx.shape(tafoni, { ...face, name: 'rims', color: 'accent', color3: 'primary', pos: atZ(ROCK_HALF + 0.055), p: { ...p, coat: 1 } });
    fx.shape(tafoni, { ...face, name: 'rims', color: 'accent', color3: 'primary', pos: atZ(ROCK_HALF + 0.09), p: { ...p, coat: 1 } });
    fx.sound('hit', { at: 0.24, volume: 0.15, pitch: 0.66 });
    fx.sound('hit', { at: 0.24 + spreadTime * 0.46, volume: 0.09, pitch: 0.84 });
  },
});

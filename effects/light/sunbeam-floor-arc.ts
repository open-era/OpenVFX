import { defineEffect } from '../../core/index.ts';
import { sunlitFloor, sunShaft, sunSpill } from '../../shapes/sunbeam-floor-arc.ts';

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const duration = 3.6;

function cast(fx: Fx, quiet: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 6.283);
  const travel = (u: number) => (quiet ? 0.18 : 1) * Math.sin((u - 0.5) * 2.55);
  const x = (u: number) => p.reach! * travel(u);
  const y = (u: number) => -p.bend! * travel(u) ** 2;
  const open = (u: number) => {
    const t = Math.min(1, u / p.fade!, (1 - u) / p.fade!);
    return t * t * (3 - 2 * t);
  };
  const radius = (u: number) => p.radius! * k * open(u);
  const warm = fx.recoloured() ? 'primary' : 'gold';
  const foot = (u: number): [number, number] => [x(u), y(u)];

  fx.shape(sunSpill, {
    name: 'halo', dur: duration, space: 'ground', pos: foot,
    size: u => 1.86 * radius(u), color: 'accent', color2: 'secondary', glow: 0.9,
    p: { depth: p.depth!, spread: p.spread! },
  });
  fx.shape(sunlitFloor, {
    name: 'disk', dur: duration, space: 'ground', pos: foot,
    size: radius, color: warm, color2: 'core', color3: 'secondary', glow: 0.32,
    p: { depth: p.depth!, xFloor: x, yFloor: y, radius, grain: p.seams! },
  });
  // The beam leans back towards the skylight as the footprint passes beneath it.
  const box = Math.max(p.height! * 0.6, p.radius! * (0.99 + Math.abs(p.angle!)));
  fx.shape(sunShaft, {
    name: 'beam', dur: duration, space: 'ground',
    pos: u => [x(u), y(u) + 0.5 * p.height! * k * open(u)], size: u => box * k * open(u),
    color: warm, color2: 'accent', color3: 'core', glow: 0.72,
    p: {
      lean: u => (p.angle! - 0.38 * travel(u)) * p.radius! / box,
      halfWidth: 0.83 * p.radius! / box, height: p.height! / box, haze: p.haze!,
      phase: u => phase + (quiet ? 0 : 4 * u),
    },
  });
  fx.sound('shimmer' as Parameters<typeof fx.sound>[0], { volume: 0.16 });
}

export default defineEffect({
  id: 'light.sunbeam-floor-arc',
  title: 'Sunbeam arcing across the floor',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Place at the high point of a sunlit patch’s path to show time passing as it sweeps across the floor.',
  find: {
    en: ['bright sunbeam disk arcing floor', 'moving circle of sunlight', 'skylight sweeping across floorboards', 'sun patch time lapse'],
    zh: ['地板上弧形移动的阳光光斑', '天窗光束', '日照延时', '圆形光斑扫过地面'],
  },
  events: ['level.start'],
  timing: 'once', duration, extent: 3.6, extentMax: 5.1,
  params: {
    reach: { default: 1.8, min: 0.85, max: 2.45, about: 'How far the disk travels on each side of the origin.' },
    bend: { default: 1.05, min: 0.35, max: 1.7, about: 'Drop from the crest of the arc to its ends.' },
    radius: { default: 1.22, min: 0.72, max: 1.6, about: 'Radius of the sunlit opening on the floor.' },
    depth: { default: 0.5, min: 0.3, max: 0.86, about: 'Depth of the footprint relative to its width.' },
    spread: { default: 0.35, min: 0.16, max: 0.5, about: 'Distance the coloured halo spills past the rim.' },
    height: { default: 2.6, min: 1.4, max: 3.4, about: 'Height of the visible shaft above the floor.' },
    angle: { default: -0.5, min: -0.85, max: 0.7, about: 'Sideways lean of the shaft in disk radii.' },
    haze: { default: 0.82, min: 0.35, max: 1, about: 'How strongly the air catches the slanting rays.' },
    seams: { default: 0.72, min: 0.1, max: 1, about: 'Contrast of floorboard joints inside the moving light.' },
    fade: { default: 0.16, min: 0.09, max: 0.32, about: 'Fraction of the pass spent entering and leaving the light.' },
  },
  variants: {
    afternoon: { about: 'A slow amber sweep from a low sun across long boards.', colors: ['#ffbf46', '#ef6828', '#ff9631', '#fff5ad'], speed: 0.62, params: { angle: -0.85, depth: 0.35, reach: 2.35 } },
    skylight: { about: 'A round, pale pool from a high skylight in a dusty hall.', colors: ['#a4edff', '#5296cf', '#bbddff', '#f9ffff'], params: { angle: 0, depth: 0.8, height: 3.25, bend: 0.45, haze: 1 } },
    pinhole: { about: 'A small bright opening traces a tight curve over a smooth floor.', params: { radius: 0.76, bend: 1.6, seams: 0.1, spread: 0.19, height: 1.65 }, speed: 1.35 },
    tombStrip: {
      about: 'A broad, flat strip of pale sunlight opens across a tomb floor instead of sweeping in an arc.',
      colors: ['#ffe6a3', '#c27a2c', '#ffc95e', '#fffbe8'],
      speed: 0.66,
      params: { reach: 0.85, bend: 0.35, radius: 1.6, depth: 0.3, spread: 0.46, height: 2.3, angle: 0, haze: 0.78, seams: 0.62, fade: 0.32 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});

import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { loopingStairs } from '../../shapes/shadow-looping-stairs.ts';

type Params = 'span' | 'steps' | 'pattern' | 'reach' | 'breadth' | 'sway' | 'pace';
const period = 6;

// 3D-first: solid treads climb away from the viewer through two solid archways standing on the floor,
// with a contact shadow under them and the painted passage lifted upright behind as the far corridor.
// The floor shadow and solids are drawn first and start once the painted arch is opaque, so the 2D
// picture keeps its original position, size, colour and timing.
const LIFT = 3;
const STAIR_W = 2.4;
const STEP_RISE = 0.24;
const STEP_RUN = 0.62;
const CLOSE_SOLID = keys([0, 1], [0.02, 0], [1, 0]);
const START_SOLID = 0.2;
const STEP_SOLID = {
  kind: 'extrude' as const,
  outline: [[-STAIR_W / 2, 0], [STAIR_W / 2, 0], [STAIR_W / 2, STEP_RISE], [-STAIR_W / 2, STEP_RISE]] as Vec2[],
  depth: STEP_RUN,
};

function archOutline(outer: number, inner: number, leg: number): Vec2[] {
  const pts: Vec2[] = [[-outer, 0], [-outer, leg]];
  const arc = 10;
  for (let k = 1; k < arc; k += 1) {
    const a = Math.PI - (Math.PI * k) / arc;
    pts.push([outer * Math.cos(a), leg + outer * Math.sin(a)]);
  }
  pts.push([outer, leg], [outer, 0], [inner, 0], [inner, leg]);
  for (let k = 1; k < arc; k += 1) {
    const a = (Math.PI * k) / arc;
    pts.push([inner * Math.cos(a), leg + inner * Math.sin(a)]);
  }
  pts.push([-inner, leg], [-inner, 0]);
  return pts;
}
const NEAR_ARCH = { kind: 'extrude' as const, outline: archOutline(1.75, 1.42, 1.5), depth: 0.55 };
const FAR_ARCH = { kind: 'extrude' as const, outline: archOutline(1.7, 1.38, 0.62), depth: 0.42 };

function passage(fx: Fx<Params>, calm: boolean): void {
  const { span, steps, pattern, reach, breadth, sway, pace } = fx.p;
  const phase = fx.rand.range(0, 2 * Math.PI);
  const cycles = Math.round(pace) * 2;
  const close = { size: keys([0, 1], [0.16, 0.94], [0.68, 0.13], [0.87, 0]) };
  const layer = { size: 3 * Math.sqrt(fx.intensity), dur: period, glow: 0, close };
  const shared = {
    span, steps, pattern,
    travel: (u: number) => calm ? 0.22 : cycles * u,
  };
  // Solid treads climbing away from the viewer through the passage.
  const treads = Math.max(2, Math.round(steps));
  const run = Math.min(STEP_RUN, 3 / Math.max(1, treads - 1));
  for (let i = 0; i < treads; i += 1) {
    fx.mesh({
      name: 'stairs', geometry: STEP_SOLID, size: 1, pos: [0, 1.2 + i * run, i * STEP_RISE],
      at: START_SOLID, dur: period, close: { alpha: CLOSE_SOLID }, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.28, emissive: 0.02, fallback: 'none',
    });
  }
  // Two solid archways standing over the stepped flight at different depths, the near one violet against
  // the cyan treads and the far one darker so the flight reads back through both openings.
  fx.mesh({
    name: 'arches', geometry: NEAR_ARCH, size: 1, pos: [0, 1.4, 0], at: START_SOLID, dur: period,
    close: { alpha: CLOSE_SOLID }, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'arches', geometry: FAR_ARCH, size: 1, pos: [0, 2.4, 0], at: START_SOLID, dur: period,
    close: { alpha: CLOSE_SOLID }, variation: 0,
    color: 'secondary', color2: 'dark', color3: 'accent', rim: 0.3, emissive: 0.03, fallback: 'none',
  });
  // Contact shadow on the floor under the staircase; the painted arch hides it in flat views.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 2.9], size: [1.6, 1.6], at: START_SOLID, dur: period,
    close: { alpha: CLOSE_SOLID }, color: 'dark', color2: 'dark', glow: 0, alpha: 0.85,
    p: { radius: 0.86, hole: -0.1, bloom: 0.2 },
  });
  const back = (z: number) => ({ pos: [0, LIFT, z] as [number, number, number], facing: 'upright' as const });
  fx.shape(loopingStairs, {
    ...layer, ...back(-7), name: 'arches', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, layer: 0 },
  });
  fx.shape(loopingStairs, {
    ...layer, ...back(-6.96), name: 'stairs', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...shared, layer: 1 },
  });
  fx.shape(loopingStairs, {
    ...layer, ...back(-6.92), name: 'runner', color: 'primary', color2: 'accent', color3: 'core',
    p: { ...shared, layer: 2 },
  });
  fx.shape(loopingStairs, {
    ...layer, ...back(-6.88), name: 'shadow', color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'secondary',
    p: {
      ...shared, layer: 3, breadth,
      reach: u => reach * (0.79 - (calm ? 0.025 : 0.21) * Math.cos(u * Math.PI * 2)),
      lean: u => sway * (calm ? 0.11 : 1) * Math.sin(phase + u * Math.PI * 2),
    },
  });
  fx.sound('whoosh', { loop: true, volume: 0.13, pitch: 0.58 });
}

export default defineEffect({
  id: 'shadow.looping-stairs',
  title: 'Stretching shadow on looping stairs',
  category: 'shadow',
  use: 'Centre on a haunted stairwell to send a long walking shadow up a flight that never reaches its landing.',
  find: {
    en: ['stretching shadow on looping stairs', 'endless staircase', 'elongating human shadow', 'infinite stairwell', 'repeating archway corridor'],
    zh: ['循环楼梯上的拉长人影', '无限楼梯', '楼梯间的影子', '重复拱门走廊'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, release: 0.65,
  extent: 3, center: [0, LIFT], kind: 'shadow', objects: ['stairs', 'arches', 'runner'],
  params: {
    span: { default: 0.81, min: 0.61, max: 0.94, about: 'Half-width of the passage relative to its frame.' },
    steps: { default: 6, min: 4, max: 9, about: 'Number of treads between successive archways.' },
    pattern: { default: 0.45, min: 0.06, max: 1, about: 'Strength of the diamond weave on the wall and carpet.' },
    reach: { default: 1.03, min: 0.77, max: 1.11, about: 'Distance the head of the shadow climbs at full stretch.' },
    breadth: { default: 1, min: 0.74, max: 1.23, about: 'Width of the projected figure relative to the staircase.' },
    sway: { default: 0.062, min: 0.012, max: 0.105, about: 'Sideways swing as the light moves behind the walker.' },
    pace: { default: 3, min: 1, max: 5, about: 'Pairs of steps passing beneath the walker in each loop.' },
  },
  variants: {
    patternedHallway: {
      about: 'A repeating red and gold carpet climbs through a bright patterned hallway without a walker.',
      colors: ['#ffe5a4', '#643747', '#c53548', '#ffce67'],
      params: { pattern: 1, steps: 4, span: 0.89, pace: 2 }, parts: { shadow: { off: true } },
    },
    cellar: {
      about: 'A squat shadow rocks on steep, narrow stone steps in a cold cellar.',
      colors: ['#78b7c3', '#11283e', '#599790', '#def8ee'],
      params: { steps: 9, reach: 0.8, breadth: 1.22, span: 0.64, pace: 1 }, parts: { runner: { off: true } },
    },
    pursuit: {
      about: 'A thin shadow races up broad violet steps as the light swings wildly.',
      colors: ['#ad87ff', '#261548', '#ff9761', '#fedcca'],
      params: { span: 0.93, breadth: 0.76, reach: 1.09, sway: 0.098, pace: 5, pattern: 0.12 }, speed: 1.32,
    },
    lanternSwing: {
      about: 'A broad shadow rocks slowly from side to side across warm lantern-lit steps.',
      colors: ['#ffd27a', '#3a2016', '#ff8a3c', '#fff1c9'],
      params: { sway: 0.105, breadth: 1.22, reach: 1.06, steps: 7, pace: 2, pattern: 0.28, span: 0.84 }, speed: 0.85,
    },
  },
  build(fx) { passage(fx, false); },
  reduced(fx) { passage(fx, true); },
});

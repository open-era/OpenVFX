import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sandCanopy, sandColumn, sandSkirt } from '../../shapes/sand-tower.ts';

type Params = 'height' | 'girth' | 'arms' | 'reach' | 'fork' | 'swirl' | 'grains' | 'rise';

/** Two whole seconds and a bit: clearly finished before it ends, with the whole tower on screen in the middle. */
const DUR = 2.4;
/** How hard the column sways off its axis (shape design, shared by the shader and the ribbons). */
const BEND = 0.08;

const sm = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const frac = (x: number): number => x - Math.floor(x);

/** Radius of the sand column at height fraction h (0 foot .. 1 lip) for growth g; the shader uses the same profile. */
const trunkRadius = (h: number, girth: number, g: number): number =>
  girth * (0.34 * (1 - 0.3 * h) + 0.64 * Math.exp(-4.2 * h) + 0.26 * sm(0.64, 1, h) * sm(0.78, 1, g));

interface Arm {
  side: number;
  k: number;
  y0: number;
  y1: number;
  r: number;
  phase: number;
  growAt: number;
}

/** One branch's layout, mirrored by sandCanopy in shapes/sand-tower.ts. */
function armAt(i: number, arms: number, H: number, reach: number, fork: number): Arm {
  const side = i % 2 === 0 ? -1 : 1;
  const k = Math.floor(i / 2);
  const nt = Math.max(1, Math.ceil(arms / 2) - 1);
  const tf = Math.min(1, k / nt);
  const jit = frac(i * 0.618 + 0.31);
  const y0 = H * (fork + 0.1 * tf + 0.045 * jit);
  const y1 = H * Math.min(0.99, 0.8 + 0.17 * tf + 0.03 * (1 - jit));
  const r = reach * H * (0.24 + 0.05 * tf + 0.04 * jit);
  // The fraction of the branch growth curve at which the arm is out far enough to shed grains.
  const growAt = (0.7 + 0.1 * k) / (1 + 0.1 * k);
  return { side, k, y0, y1, r, phase: i * 1.7, growAt };
}

/** Point on a branch's centreline at parameter q (0 fork .. 1 tip), for growth 1. */
function armPoint(arm: Arm, q: number, turn: number, girth: number): [number, number] {
  const x = arm.side * (arm.r * Math.pow(q, 1.35) + 0.1 * girth * Math.sin(q * 4.5 + arm.phase + turn * 0.35) * q);
  const y = arm.y0 + (arm.y1 - arm.y0) * Math.pow(q, 1.75);
  return [x, y];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const girth = fx.p.girth;
  const armsN = Math.max(3, Math.min(7, Math.round(fx.p.arms)));
  const reach = fx.p.reach;
  const fork = fx.p.fork;
  const swirl = fx.p.swirl;
  const grainAmt = fx.p.grains;
  const rise = fx.p.rise;
  const T = fx.duration;
  const spinScale = calm ? 0.3 : 1;
  const phase = fx.rand.next() * TAU;

  // Clock of the vortex, shared by the shapes and the ribbons so their streaks stay in step.
  const turn = (u: number): number => phase + TAU * 1.45 * swirl * spinScale * u;

  // A sand tower rises quickly, forks, holds a moment and breaks apart into grains.
  const growSkirt = (u: number): number => sm(0, 0.16, u);
  const growTrunk = (u: number): number => sm(0.03, 0.3, u);
  const growArms = (u: number): number => sm(0.14, 0.46, u);
  const dissolve = (u: number): number => sm(0.74, 0.965, u);

  // The shapes and ribbons stop at their own shorter layer duration, once their dissolve or width has reached 0.
  const D_SHAPE = DUR * 0.965;
  const D_RIB = DUR * 0.955;
  // Curves in whole-effect time, mapped onto a layer's own u.
  const onShape = (f: (ug: number) => number) => (u: number): number => f(clamp01((u * D_SHAPE) / DUR));
  const ribU = (u: number): number => clamp01((u * D_RIB) / DUR);

  const trunkBot = -0.14;
  const trunkTop = H + 0.1;
  const trunkMid = (trunkBot + trunkTop) / 2;
  const trunkHalfH = (trunkTop - trunkBot) / 2;
  const trunkHalfW = girth * 1.28;

  const canopyBot = H * (fork - 0.12) - 0.25;
  const canopyTop = H * 1.03 + 0.45;
  const canopyMid = (canopyBot + canopyTop) / 2;
  const canopyHalfH = (canopyTop - canopyBot) / 2;
  const canopyHalfW = H * reach * 0.335 + girth * 0.45 + 0.15;

  const skirtW = girth * 1.15 + reach * 0.4 + 0.25;
  const skirtH = skirtW * 0.3;

  // 1. The ground pool of sand the tower erupts from.
  fx.shape(sandSkirt, {
    name: 'base',
    dur: D_SHAPE,
    pos: [0, 0.12],
    size: [skirtW, skirtH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.18,
    p: { grow: onShape(growSkirt), turn: onShape(turn), dissolve: onShape(dissolve), inner: 0.18 },
  });

  // 2. The branching arms, drawn behind the trunk so their roots melt into it.
  fx.shape(sandCanopy, {
    name: 'branches',
    dur: D_SHAPE,
    pos: [0, canopyMid],
    size: [canopyHalfW, canopyHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.2,
    p: { mid: canopyMid, height: H, girth, arms: armsN, reach, fork, grow: onShape(growArms), turn: onShape(turn), dissolve: onShape(dissolve) },
  });

  // 3. The central sand funnel.
  fx.shape(sandColumn, {
    name: 'trunk',
    dur: D_SHAPE,
    pos: [0, trunkMid],
    size: [trunkHalfW, trunkHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.2,
    p: { mid: trunkMid, height: H, girth, grow: onShape(growTrunk), bend: BEND, turn: onShape(turn), dissolve: onShape(dissolve) },
  });

  // 4. Two sand spirals winding up the trunk, one each way.
  const ribW = 0.16 * girth;
  const spiralW = (u: number): number => {
    const ug = ribU(u);
    const g = growTrunk(ug);
    return ribW * g * (1 - sm(0.76, 0.92, ug));
  };
  const spiralPath = (a0: number, turns: number) => (s: number, u: number): [number, number] => {
    const ug = ribU(u);
    const g = growTrunk(ug);
    if (g <= 0.001) return [0, -0.2];
    const q = s;
    const rad = trunkRadius(q, girth, g) * 1.06 + 0.035 * girth;
    const ang = a0 + TAU * turns * q + turn(ug);
    const lean = BEND * Math.sin(q * 3.4 + turn(ug) * 0.32) * q * q * girth;
    return [lean + rad * Math.sin(ang), q * g * H + rad * 0.09 * Math.cos(ang)];
  };
  const taper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.55);

  fx.ribbon({
    name: 'spirals',
    dur: D_RIB,
    segments: 26,
    path: spiralPath(phase, 1.55),
    width: spiralW,
    taper,
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1,
    glow: 0.5,
  });
  fx.ribbon({
    name: 'spirals',
    dur: D_RIB,
    segments: 26,
    path: spiralPath(phase + Math.PI, -1.3),
    width: (u: number): number => spiralW(u) * 0.78,
    taper,
    color: ['primary', 'accent', 'core', 'accent'],
    alpha: 1,
    glow: 0.42,
  });

  // 5. Loose sand grains rising all through the body of the tower.
  fx.field({
    name: 'grains',
    sprite: 'mote',
    count: Math.max(1, Math.round(420 * grainAmt * fx.intensity)),
    at: 0.06,
    emit: 1.05,
    life: [0.5, 0.9],
    from: { shape: 'box', w: 1.55 * girth + 0.45 * reach + 0.25, h: H * 0.85, at: [0, H * 0.52] },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.45, 1.3 * rise],
    gravity: -1.2,
    drag: 1.25,
    size: [0.032, 0.07],
    sizeOver: (u: number): number => 1 - 0.35 * u,
    alphaOver: fade(0.12, 0.45),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.55,
  });

  // 6. A stream of grains peeling off each branch as it grows.
  const grainCount = Math.max(1, Math.round(15 * grainAmt * fx.intensity));
  for (let i = 0; i < armsN; i += 1) {
    const arm = armAt(i, armsN, H, reach, fork);
    const [x0, y0] = armPoint(arm, 0.14, 0, girth);
    const [x1, y1] = armPoint(arm, 0.86, 0, girth);
    // Arms finish growing when growArms reaches growAt; start shedding grains just after that.
    const startU = 0.14 + 0.32 * arm.growAt + 0.02 * arm.k;
    fx.sprites({
      name: 'grains',
      sprite: 'mote',
      count: grainCount,
      at: T * startU,
      emit: 0.48,
      life: [0.4, 0.7],
      from: { shape: 'line', from: [x0, y0], to: [x1, y1] },
      dir: Math.PI / 2 - arm.side * 0.42,
      spread: 0.55,
      speed: [0.4, 1.15 * rise],
      gravity: -1.1,
      drag: 1.15,
      size: [0.035, 0.08],
      sizeOver: (u: number): number => 1 - 0.3 * u,
      alphaOver: fade(0.12, 0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.55,
      spin: [-1.5, 1.5],
    });
  }

  // 7. Dust kicked out across the ground as the foot erupts.
  fx.sprites({
    name: 'base',
    sprite: 'puff',
    count: Math.max(1, Math.round(16 * grainAmt * fx.intensity)),
    at: 0,
    emit: 0.22,
    life: [0.3, 0.62],
    from: { shape: 'arc', r: skirtW * 0.68, a0: 0, a1: Math.PI, at: [0, 0.12] },
    speed: [0.45, 1.35],
    gravity: -0.7,
    drag: 2.4,
    size: [0.06, 0.13],
    sizeOver: (u: number): number => 1 - 0.3 * u,
    alphaOver: fade(0.1, 0.5),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.35,
  });

  // 8. Grains lifted off the lip once the column reaches its full height.
  fx.sprites({
    name: 'grains',
    sprite: 'mote',
    count: Math.max(1, Math.round(18 * grainAmt * fx.intensity)),
    at: T * 0.26,
    emit: 0.62,
    life: [0.4, 0.72],
    from: { shape: 'ring', r: 0.36 * girth, at: [0, H * 0.98] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.4, 0.95 * rise],
    gravity: -1.05,
    drag: 1.35,
    size: [0.032, 0.075],
    sizeOver: (u: number): number => 1 - 0.3 * u,
    alphaOver: fade(0.12, 0.45),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.55,
    spin: [-1.2, 1.2],
  });

  fx.sound('sweep', { at: 0.02, volume: 0.45 });
  fx.sound('rise', { at: 0.32, volume: 0.6, pitch: 0.95 });
}

export default defineEffect<Params>({
  id: 'earth.branching-sand-tower',
  title: 'Branching sand tower',
  category: 'earth',
  use: 'Play when a swirling sand column erupts from the ground and forks into branches of rising grains, such as an earth summon or a desert spire.',
  find: {
    en: ['branching sand tower', 'sand tower', 'branching sand column', 'rising sand grains', 'sand funnel tree', 'branched dust column'],
    zh: ['分枝沙塔', '沙尘塔', '分叉沙柱', '沙粒升起', '沙尘涡柱'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 3,
  extentMax: 4,
  center: [0, 2.5],
  kind: 'grains',
  objects: [],
  params: {
    height: { default: 4.4, min: 3.2, max: 5.6, about: 'Height of the sand tower in units.' },
    girth: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the trunk and the branches.' },
    arms: { default: 5, min: 3, max: 7, about: 'Number of branch streams forking off the trunk.' },
    reach: { default: 1, min: 0.55, max: 1.5, about: 'How far the branches fan out from the trunk.' },
    fork: { default: 0.42, min: 0.28, max: 0.62, about: 'Height along the trunk where the first branches start.' },
    swirl: { default: 1, min: 0.35, max: 1.8, about: 'Spin speed of the sand vortex.' },
    grains: { default: 1, min: 0.4, max: 1.8, about: 'Amount of rising sand grains.' },
    rise: { default: 1, min: 0.5, max: 1.6, about: 'Upward speed of the freed grains.' },
  },
  variants: {
    mini: {
      about: 'A small shrine-sized tower with just three arms that rises quickly.',
      params: { height: 3.3, girth: 0.7, reach: 0.65, arms: 3, grains: 0.7 },
      speed: 1.25,
    },
    blossom: {
      about: 'A tall, wide fan of seven dense branches shedding thick grains.',
      params: { height: 5.4, girth: 1.25, reach: 1.35, arms: 7, grains: 1.6, fork: 0.34 },
    },
    gust: {
      about: 'A slow, sparsely spinning thin tower with a few drifting grains.',
      params: { height: 4.9, girth: 0.8, swirl: 0.4, grains: 0.45, rise: 0.7, reach: 0.85 },
      speed: 0.8,
    },
    crimson: {
      about: 'A thick red sand spire that spins fast and forks high on the trunk.',
      colors: '#ff4d2e',
      params: { girth: 1.35, reach: 1.2, fork: 0.52, swirl: 1.6, grains: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

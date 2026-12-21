import { clamp01, defineEffect, ease, keys, ramp, type Fx, type MarkShape } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { woodStep } from '../../shapes/leaf-steps.ts';

type Params = 'steps' | 'run' | 'width' | 'thick' | 'leaves' | 'leafSize' | 'leafReach' | 'cascade' | 'shock' | 'splinters';

const DURATION = 2.3;
// The assembled staircase holds briefly, then shrinks and fades out before the end.
const END_START = 1.72;
const END_MARGIN = 0.05;

function leafSteps(fx: Fx<Params>, calm: boolean): void {
  const { steps, run, width, thick, leaves, leafSize, leafReach, cascade, shock, splinters } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(steps));
  const motion = calm ? 0.42 : 1;
  const soft = fx.look.edge > 0.2;
  const leafMark: MarkShape = soft ? 'diamond' : 'petal';
  const aspect: readonly [number, number] = soft ? [1.45, 1.95] : [1.1, 1.6];
  const leafLen = leafSize * k * (soft ? 1.05 : 1);
  const depth = width * 0.62;
  const dx = 0.85 * run;
  const dy = 0.58 * run;
  const reach = leafReach * k;
  const shockR = shock * k;
  const chipPer = Math.max(1, Math.round(splinters * fx.intensity * (calm ? 0.6 : 1)));

  // Step anchors: a short flight of wooden blocks climbing up and away from the footfall, seeded per play.
  const px: number[] = [];
  const py: number[] = [];
  const grain: number[] = [];
  const lock: number[] = [];
  for (let i = 0; i < n; i++) {
    px.push((i + 0.42) * dx + fx.rand.range(-0.05, 0.05) * run);
    py.push((i + 0.65) * dy + fx.rand.range(-0.04, 0.04) * run);
    grain.push(fx.rand.range(0.08, 0.92));
    lock.push(0.16 + cascade * (i / (n - 1)));
  }
  const x0 = px[0]!;
  const y0 = py[0]!;
  const xN = px[n - 1]!;
  const yN = py[n - 1]!;
  const lastLock = lock[n - 1]!;
  const stairW = (xN - x0) + width * 1.1;
  const stairH = (yN - y0) + width * 0.62 * 1.3;
  const midX = (x0 + xN) / 2;
  const midY = (y0 + yN) / 2;

  // ---- Footfall pressure ring spreading over the ground.
  fx.shape(ring, {
    name: 'shock', space: 'ground', dur: 0.86,
    size: shockR,
    color: 'primary', color2: 'core', glow: 0.7,
    alpha: keys([0, 0], [0.08, 1], [0.5, 0.82], [1, 0]),
    p: { radius: ramp(0.16, 0.97, ease.outCubic), width: ramp(0.12, 0.022, ease.out), bloom: 0.9 },
  });

  // ---- Leaves wake and spiral in toward the footfall, gathering where the first block will land.
  fx.field({
    name: 'leaves', sprite: leafMark,
    count: Math.max(8, Math.round(leaves * 1.9 * fx.intensity * (calm ? 0.55 : 1))),
    emit: 0.5, life: [0.8, 1.22],
    from3d: { shape: 'sphere', at: [0, 0.3, 0], r: reach * 0.8 },
    speed: [0.3 * motion, 0.85 * motion],
    gravity: 1.5 * motion,
    drag: 1.7,
    orbit: [1.1 * motion, 2.2 * motion],
    pull: { to: [0, 0.12], over: ramp(0, 0.78, ease.inOut) },
    size: [leafLen * 0.58, leafLen],
    aspect,
    rot: [0, Math.PI * 2],
    spin: [-2.8 * motion, 2.8 * motion],
    color: ['primary', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.66, 0.94], [1, 0]),
    glow: 0.22,
  });

  // ---- Wooden blocks assemble into the steps, each popping in a beat after the last.
  for (let i = 0; i < n; i++) {
    const x = px[i]!;
    const y = py[i]!;
    const lockAt = lock[i]!;
    const dur = DURATION - lockAt;
    const tau = (u: number): number => lockAt + u * dur;
    const pop = (u: number): number => clamp01((tau(u) - lockAt) / 0.34);
    const grow = (u: number): number => Math.max(0, ease.outBack(pop(u)));
    const slide = (u: number): number => (1 - ease.outCubic(pop(u))) * motion;
    const vanish = (u: number): number => clamp01((DURATION - END_MARGIN - tau(u)) / (DURATION - END_MARGIN - END_START));
    const alpha = (u: number): number => {
      const up = ease.out(clamp01((tau(u) - lockAt) / 0.16));
      return up * ease.in(vanish(u));
    };
    const shrink = (u: number): number => 0.7 + 0.3 * vanish(u);
    const shape = (u: number): number => width * k * grow(u) * shrink(u);
    const shapeY = (u: number): number => depth * k * grow(u) * shrink(u);

    fx.shape(woodStep, {
      name: 'steps', space: 'ground', at: lockAt, dur,
      pos: (u): [number, number] => [x - 0.16 * slide(u), y - 0.12 * slide(u)],
      rot: (u): number => 0.05 * slide(u),
      size: [shape, shapeY],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
      alpha,
      p: { thick, grain: grain[i]! },
    });
  }

  // ---- Leaves flutter off the stitching blocks as the staircase takes shape.
  fx.sprites({
    name: 'leaves', sprite: leafMark,
    count: Math.max(4, Math.round(leaves * 0.75 * fx.intensity * (calm ? 0.6 : 1))),
    emit: 0.14 + cascade * 0.9, life: [0.52, 0.9],
    from: { shape: 'box', at: [midX, midY], w: stairW, h: stairH },
    flight: { from3d: { shape: 'sphere', at: [midX, 0.35, -midY], r: Math.max(width, 0.45) * 1.5 }, tilt: 0.55, dragZ: 1.4 },
    speed: [0.35 * motion, 1.1 * motion],
    gravity: 2.0 * motion, drag: 1.7,
    rot: [0, Math.PI * 2], spin: [-3 * motion, 3 * motion],
    size: [leafLen * 0.58, leafLen],
    aspect,
    color: ['accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.9], [1, 0]),
    glow: 0.24,
  });

  // ---- Wood splinters kicked out of each block as it locks, tumbling and falling under gravity.
  for (let i = 0; i < n; i++) {
    const x = px[i]!;
    const y = py[i]!;
    fx.sprites({
      name: 'splinters', sprite: 'shard',
      at: lock[i]!, emit: 0.08, life: [0.28, 0.5],
      count: chipPer,
      from: { shape: 'disc', at: [x, y], r: width * 0.35 },
      flight: { from3d: { shape: 'sphere', at: [x, 0.12, -y], r: width * 0.45 }, tilt: 0.5, dragZ: 1.2 },
      speed: [0.7 * motion, 1.6 * motion],
      gravity: 5.5 * motion, drag: 1.0,
      rot: [0, Math.PI * 2], spin: [-9 * motion, 9 * motion],
      size: [0.045 * k, 0.1 * k],
      aspect: [1.15, 1.8],
      color: ['accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.9], [1, 0]),
      glow: 0.22,
    });
  }

  // ---- Bright motes drift up along the finished flight as the last step settles.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: lastLock + 0.02, emit: 0.16, life: [0.38, 0.64],
    count: Math.max(4, Math.round(4 * k * fx.intensity * (calm ? 0.6 : 1))),
    from: { shape: 'box', at: [midX, midY], w: stairW * 0.8, h: stairH * 0.8 },
    flight: { from3d: { shape: 'sphere', at: [midX, 0.5, -midY], r: Math.max(width, 0.5) * 1.4 }, tilt: 0.3 },
    speed: [0.2 * motion, 0.8 * motion],
    gravity: -1.3 * motion, drag: 1.5,
    size: [0.05 * k, 0.1 * k],
    aspect: [1, 1.3],
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.72], [1, 0]),
    glow: 0.9,
  });

  fx.feel({ shake: 0.12 });
  fx.sound('step', { volume: 0.34, pitch: 0.9 });
  for (let i = 0; i < n; i++) fx.sound('tick', { at: lock[i]!, volume: 0.16, pitch: 0.82 + 0.06 * i });
  fx.sound('chime', { at: lastLock + 0.06, volume: 0.2, pitch: 1.02 });
}

export default defineEffect({
  id: 'footstep.leaf-steps',
  title: 'Leaf steps',
  category: 'footstep',
  use: 'Play under a footstep on leaf-strewn ground when leaves should whip in and wooden blocks assemble into a short staircase of footholds.',
  find: {
    en: ['leaves form steps underfoot', 'leaves gather into wooden steps', 'footstep assembles a staircase', 'wooden blocks form steps', 'leaf swirl makes footholds', 'assembling staircase underfoot'],
    zh: ['脚下落叶聚成木阶', '落叶化作垫脚木阶', '脚步下木块拼成台阶', '落叶旋聚台阶', '踩着落叶升起台阶'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.85,
  center: [0.85, 0.45],
  kind: 'debris',
  objects: [],
  elemental: true,
  params: {
    steps: { default: 4, min: 2, max: 5, about: 'Number of wooden blocks in the flight of steps.' },
    run: { default: 0.74, min: 0.55, max: 0.88, about: 'Spacing between successive steps, in units.' },
    width: { default: 0.72, min: 0.52, max: 0.86, about: 'Half-width of each wooden block, in units.' },
    thick: { default: 0.3, min: 0.15, max: 0.45, about: 'Height of each block\u2019s front riser.' },
    leaves: { default: 26, min: 10, max: 44, about: 'Number of leaves whirling in around the footfall.' },
    leafSize: { default: 0.18, min: 0.12, max: 0.24, about: 'Half-length of each leaf, in units.' },
    leafReach: { default: 1.05, min: 0.75, max: 1.3, about: 'How far out leaves start before they gather, in units.' },
    cascade: { default: 0.7, min: 0.35, max: 0.95, about: 'Seconds over which the steps lock in from first to last.' },
    shock: { default: 1.0, min: 0.65, max: 1.2, about: 'Radius of the pressure ring spreading from the footfall, in units.' },
    splinters: { default: 7, min: 2, max: 12, about: 'Wood splinters thrown from each block as it locks.' },
  },
  variants: {
    autumn: {
      about: 'Amber and russet leaves gather into broad oak steps.',
      colors: ['#e08a2c', '#7a3b16', '#ffd67a', '#fff6dc'],
      params: { leaves: 38, leafSize: 0.22, leafReach: 1.2, width: 0.82 },
    },
    whirl: {
      about: 'A wide green flurry of leaves spirals in before the steps slowly lock.',
      colors: ['#5ad6a0', '#1d6b59', '#d8ffe8', '#f4fff9'],
      params: { leaves: 44, leafReach: 1.3, cascade: 0.9, splinters: 10 },
    },
    hasty: {
      about: 'A small quick flight of two low steps snaps together with few chips.',
      speed: 1.15,
      params: { steps: 2, run: 0.62, width: 0.6, thick: 0.22, cascade: 0.36, splinters: 3, leaves: 14 },
    },
    grand: {
      about: 'Five wide timber steps climb high with a heavy cascade of chips and dust.',
      scale: 1.1,
      speed: 0.85,
      params: { steps: 5, run: 0.88, width: 0.86, thick: 0.42, cascade: 0.9, splinters: 11, shock: 1.2 },
    },
  },
  build: (fx) => leafSteps(fx, false),
  reduced: (fx) => leafSteps(fx, true),
});

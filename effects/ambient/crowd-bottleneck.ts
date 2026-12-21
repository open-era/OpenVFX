import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { laneBarrier, pedestrian, routeArrow } from '../../shapes/crowd-bottleneck.ts';

type Params = 'count' | 'size' | 'spread' | 'gap' | 'stride' | 'fan' | 'reach' | 'railLength';
const period = 7;
const close = { size: keys([0, 1], [0.66, 0], [1, 0]) };
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

function procession(fx: Fx<Params>, calm: boolean) {
  const { size, spread, gap, stride, fan, reach, railLength } = fx.p;
  const n = 3 * Math.max(4, Math.min(8, Math.round(fx.p.count * Math.sqrt(fx.intensity) / 3)));
  const phase = fx.rand.next();
  const envelope = fade(0.063, 0.071);
  const halfGap = gap / 2;
  // 3D staging: the top-down procession lives in a shallow depth tableau. The incoming queue waits
  // behind on the left, crosses the gate at z = 0 and fans out toward the viewer on the right, so every
  // trio travels through depth as it walks, and its card stays upright with a slight turn. The rails
  // flank the gate at staggered depths, and the route arrows sit outbound at the stream's own depth.
  // Flat hosts ignore z and facing, so the 2D view keeps every position, size, colour and timing.
  const DEPTH = 1.5;
  const yaw = 0.12;
  const streamFacing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
  const streamZ = (x: number) => DEPTH * (x / reach);
  for (const side of [-1, 1]) {
    const railYaw = 0.06 - side * 0.1;
    fx.shape(laneBarrier, {
      name: 'rails', dur: period, size: [0.23, railLength / 2],
      pos: [0, side * (halfGap + railLength / 2), side * 0.22],
      facing: [Math.sin(railYaw), 0, Math.cos(railYaw)],
      color: 'secondary', color2: 'primary', color3: 'core',
      close, glow: 0,
    });
    for (let j = 0; j < 2; j++) {
      const arrowX = 0.53 + 0.32 * j;
      fx.shape(routeArrow, {
        name: 'arrows', dur: period, pos: [arrowX, side * (halfGap + 0.42), streamZ(arrowX) + side * 0.12],
        facing: streamFacing, color: j ? 'accent' : 'primary', glow: 0.1, close,
        size: u => 0.29 * (calm ? 1 : 1 + 0.17 * Math.cos(TAU * (u * 7 - j * 0.23))),
      });
    }
  }

  // Each triple enters abreast. The stagger between lanes becomes the spacing
  // between walkers once they slip into single file.
  function walker(i: number) {
    const lane = i % 3 - 1;
    const offset = (i + phase) / n;
    const scale = size * fx.rand.range(0.91, 1.07) * Math.sqrt(18 / n);
    const wobble = fx.rand.angle();
    const progress = (u: number) => (1 + offset + (calm ? 0.009 * Math.sin(TAU * u) : u)) % 1;
    // A rounded corner in the distance curve makes the queue speed up at the gate.
    const distance = (t: number) => {
      const d = t - 0.67;
      return reach * (2.25 * d + 0.76 * (Math.sqrt(d * d + 0.0064) - 0.08)
        + 0.53 * d * Math.exp(-28 * d * d));
    };
    const lateral = (x: number) => lane * (
      spread * smooth((-x - 0.24) / 1.48) + fan * smooth((x - 0.28) / 2.6)
      + (halfGap - 0.39) * 0.62
    );
    const gait = (u: number) => Math.sin(TAU * progress(u) * Math.round(stride) + wobble) * (calm ? 0.15 : 1);
    return (u: number) => {
      const t = progress(u);
      const x = distance(t);
      const step = gait(u);
      const rot = Math.atan((lateral(x + 0.05) - lateral(x - 0.05)) * 10) + 0.07 * step;
      return { x, y: lateral(x) + 0.036 * step, rot, step, size: scale * envelope(t) };
    };
  }

  // Limit each draw to the square occupied by a trio, even as the lanes separate.
  for (let i = 0; i < n; i += 3) {
    const a = walker(i), b = walker(i + 1), c = walker(i + 2);
    function group(u: number) {
      const p = a(u), q = b(u), r = c(u);
      const left = Math.min(p.x, q.x, r.x), right = Math.max(p.x, q.x, r.x);
      const x = (left + right) / 2;
      const radius = Math.max((right - left) / 2, Math.abs(p.y), Math.abs(q.y), Math.abs(r.y))
        + Math.max(p.size, q.size, r.size);
      const z = streamZ(x) + 0.05 * (p.step + q.step + r.step);
      return { x, radius, z };
    }
    const inputs = (key: string, pose: typeof a) => ({
      [key + 'x']: (u: number) => pose(u).x - group(u).x,
      [key + 'y']: (u: number) => pose(u).y,
      [key + 'rot']: (u: number) => pose(u).rot,
      [key + 'step']: (u: number) => pose(u).step,
      [key + 'size']: (u: number) => pose(u).size,
    });
    fx.shape(pedestrian, {
      name: 'walkers', dur: period, close, glow: 0,
      color: i % 6 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
      pos: (u): [number, number, number] => [group(u).x, 0, group(u).z], facing: streamFacing,
      size: u => group(u).radius,
      p: { radius: u => group(u).radius, ...inputs('a', a), ...inputs('b', b), ...inputs('c', c) },
    });
  }
  fx.sound('rain', { loop: true, pitch: 0.6, volume: 0.12 });
}

export default defineEffect({
  id: 'ambient.crowd-bottleneck',
  title: 'Crowd squeezing through a gate',
  category: 'ambient',
  use: 'Place at a narrow entrance to show a top-down crowd merging into single file and spreading out beyond it.',
  find: {
    en: ['crowded moving line squeezing through', 'people queuing at gate', 'pedestrian bottleneck', 'crowd funnel', 'single file procession'],
    zh: ['人群挤过窄门', '排队通行', '行人汇流', '拥挤的人流'],
  },
  events: ['objective'],
  timing: 'loop', duration: period, release: 0.56,
  // The outer trios span the width of the entry lanes as well as their path.
  extent: 4.3, extentMax: 6.8,
  kind: 'flock', objects: ['rails', 'arrows'],
  params: {
    count: { default: 18, min: 12, max: 24, about: 'Number of walkers in the queue, rounded to groups of three.' },
    size: { default: 0.49, min: 0.36, max: 0.54, about: 'Size of each walker before spacing for the crowd density.' },
    spread: { default: 0.84, min: 0.7, max: 1.45, about: 'How widely the incoming lanes are separated.' },
    gap: { default: 0.91, min: 0.78, max: 1.46, about: 'Width of the opening between the rails.' },
    stride: { default: 9, min: 5, max: 14, about: 'Walking cycles per crossing, rounded to a whole cycle.' },
    fan: { default: 0.68, min: 0.19, max: 1.3, about: 'How far the walkers spread out beyond the entrance.' },
    reach: { default: 3.86, min: 3.45, max: 4.55, about: 'Distance from the gate to the edge of the queue.' },
    railLength: { default: 1.84, min: 1.05, max: 2.85, about: 'Length of each striped barrier.' },
  },
  variants: {
    rushHour: { about: 'A dense, quick stream fans out into an open station.', params: { count: 24, stride: 13, spread: 1.42, fan: 1.2 }, speed: 1.26 },
    checkpoint: { about: 'A slow trickle walks between long rails and stays in line.', params: { count: 12, railLength: 2.7, fan: 0.2 }, speed: 0.68, colors: ['#ed962d', '#406487', '#9bc1aa'] },
    procession: { about: 'A tightly bunched parade threads a gap in existing scenery.', objects: false, params: { spread: 0.8, size: 0.39, fan: 0.42 }, colors: ['#f04260', '#8126bb', '#fdca64'] },
    sheepFlock: {
      about: 'A plump, woolly flock of cream and dark-brown sheep pours through the gate, for a farmyard or pasture scene.',
      colors: { primary: '#f2ead6', secondary: '#7a6855', accent: '#efe4cc', core: '#3a2e25' },
      params: { count: 24, size: 0.54, stride: 8, spread: 0.8, fan: 0.6 },
      stretch: [1, 1.12], speed: 0.9,
    },
  },
  build(fx) { procession(fx, false); },
  reduced(fx) { procession(fx, true); },
});

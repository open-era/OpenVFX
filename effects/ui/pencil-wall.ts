import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
type Point = [number, number];
type Point3 = [number, number, number];
const duration = 1.8;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

function draw(fx: Parameters<Builder>[0], calm: boolean) {
  const { span, rise, ramp, pencil, weight, hatches, scratch, drawTime } = fx.p as Record<'span' | 'rise' | 'ramp' | 'pencil' | 'weight' | 'hatches' | 'scratch' | 'drawTime', number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 1) * 6.28;
  const end = drawTime / duration;
  const wallDepth = k * (0.48 + 0.14 * Math.min(1.6, rise));
  const halfD = wallDepth * 0.5;
  const head = (u: number) => {
    const t = clamp(u / end);
    return calm ? 1 : 0.62 * t + 0.38 * smooth(t);
  };
  const tail = (u: number) => calm ? 0 : smooth((u - 0.72) / 0.2);
  const pressure = (u: number) => smooth(u / 0.055) * (1 - smooth((u - (calm ? 0.68 : 0.8)) / (calm ? 0.23 : 0.11)));

  // Move the foot of the wall left to unfold the corner into a curved takeoff.
  const path = (s: number): Point => {
    const floor = clamp(s / 0.49);
    const face = clamp((s - 0.49) / 0.32);
    const top = clamp((s - 0.81) / 0.19);
    const wall = 0.72 * floor + 0.02 * face + 0.26 * top;
    const bend = clamp((s - 0.31) / 0.69);
    const x = wall * (1 - ramp) + ramp * (s + 0.24 * bend * (1 - bend));
    const y = face * (1 - ramp) + ramp * bend ** 2.65;
    const grain = scratch * (Math.sin(53 * s + phase) + 0.52 * Math.sin(117 * s - phase));
    return [k * (span * (x - 0.62) + grain * face), k * (rise * (y - 0.52) + grain)];
  };

  // Short diagonals slant across the extruded solid side of the stroke as the lead passes.
  const count = Math.round(hatches);
  for (let i = 0; i < count; i++) {
    const at = (i + 0.45 + fx.rand.range(0, 1) * 0.1) / count;
    const [x, y] = path(at);
    const reach = k * fx.rand.range(0.24, 0.42);
    const growth = (u: number) => smooth((head(u) - at) / 0.06) * (1 - smooth((tail(u) - at + 0.07) / 0.07));
    const back = (i % 2 === 0 ? 1 : 0.65);
    fx.ribbon({
      name: 'hatching', dur: duration, segments: 2, color: ['secondary', 'accent'], glow: 0,
      path: (s) => [x + s * reach * 0.76, y - s * reach, halfD - s * wallDepth * back], head: growth,
      width: u => k * weight * 0.68 * pressure(u) * growth(u), taper: s => 1 - 0.55 * s,
    });
  }
  // Extruded front and rear profile rails for the drawn wall, plus corner depth rungs.
  for (const offset of [1, 0]) {
    const planes = offset ? [halfD - 0.05 * k, -halfD + 0.05 * k] : [-halfD, halfD];
    for (let pi = 0; pi < planes.length; pi++) {
      const z = planes[pi]!;
      const backScale = pi === 0 && !offset ? 0.84 : (offset ? (pi === 0 ? 1 : 0.72) : 1);
      fx.ribbon({
        name: offset ? 'sketch' : 'line', dur: duration, glow: 0,
        color: offset ? 'secondary' : ['primary', 'core', 'primary'],
        head, tail, width: u => k * weight * (offset ? 0.46 : 1) * backScale * pressure(u),
        taper: s => 0.92 + 0.08 * Math.sin(s * 38 + phase),
        path: s => {
          const [x, y] = path(s);
          const d = offset * k * (weight * 0.91 + scratch * Math.sin(s * 41 + phase));
          return [x + d * 0.92, y - d, z];
        },
      });
    }
  }
  const tieStops = [0, 0.49 * (1 - ramp) + 0.44 * ramp, 0.81 * (1 - ramp) + 0.76 * ramp, 1];
  for (const at of tieStops) {
    const [x, y] = path(at);
    const growth = (u: number) => smooth((head(u) - at + 0.01) / 0.06) * (1 - smooth((tail(u) - at + 0.07) / 0.07));
    fx.ribbon({
      name: 'line', dur: duration, segments: 2, color: ['primary', 'core', 'primary'], glow: 0,
      path: (s) => [x, y, halfD - s * wallDepth], head: growth,
      width: u => k * weight * 0.72 * pressure(u) * growth(u), taper: () => 0.92,
    });
  }

  // All facets are measured from the graphite point on the front rail, leaning forward in z.
  const lift = (u: number) => smooth((u - end) / 0.14);
  const scale = (u: number) => k * pencil * smooth(u / 0.078) * (1 - smooth((u - end - 0.022) / 0.135));
  const vertex = (u: number, along: number, across: number, depth = 0): Point3 => {
    const [x, y] = path(head(u));
    const angle = calm ? 1.06 - 0.46 * ramp
      : 1.05 + 0.09 * Math.sin(16 * u + phase) - 0.26 * lift(u) - 0.46 * ramp * smooth((head(u) - 0.55) / 0.45);
    const c = Math.cos(angle), s = Math.sin(angle);
    const size = scale(u);
    const leanZ = 0.42 * along;
    return [
      x + size * (along * c - across * s),
      y + size * (along * s + across * c) + (calm ? 0 : 0.18 * k * lift(u)),
      halfD + size * (leanZ + depth),
    ];
  };
  const pencilEnd = end + 0.157;
  function facet(from: number, to: number, width: number, shift: number, depth: number,
    color: 'primary' | 'secondary' | 'accent' | 'core' | 'ink', start = 1, finish = 1) {
    fx.ribbon({
      name: 'pencil', dur: duration * pencilEnd, segments: 2, color, glow: 0,
      path: (s, u) => vertex(u * pencilEnd, from + (to - from) * s, shift, depth),
      width: u => width * scale(u * pencilEnd), taper: s => start + s * (finish - start),
    });
  }
  // Tight back-to-front barrel & tip slices form a solid 3D hexagonal pencil with no split seam.
  facet(0, 0.23, 0.21, 0, -0.04, 'ink', 0.04);
  facet(0.22, 1.23, 0.21, 0, -0.06, 'ink');
  facet(0.225, 1.015, 0.178, 0, -0.052, 'secondary');
  facet(1.015, 1.126, 0.186, 0, -0.052, 'core');
  facet(1.126, 1.216, 0.177, 0, -0.052, 'accent');
  facet(0.22, 1.23, 0.21, 0, -0.025, 'ink');
  facet(0.225, 1.015, 0.178, 0, -0.022, 'primary');
  facet(1.015, 1.126, 0.186, 0, -0.022, 'core');
  facet(1.126, 1.216, 0.177, 0, -0.022, 'accent');
  facet(0, 0.23, 0.21, 0, 0, 'ink', 0.04);
  facet(0.22, 1.23, 0.21, 0, 0, 'ink');
  facet(0.012, 0.235, 0.179, 0, 0.01, 'core', 0.02);
  facet(0, 0.096, 0.078, 0, 0.014, 'secondary', 0.06);
  facet(0.225, 1.015, 0.178, 0, 0.014, 'primary');
  facet(0.225, 1.015, 0.056, -0.061, 0.036, 'secondary');
  facet(0.225, 1.015, 0.03, 0.056, 0.036, 'core');
  facet(0.225, 1.015, 0.155, 0, 0.048, 'primary');
  facet(0.012, 0.235, 0.135, 0, 0.036, 'core', 0.02);
  facet(1.015, 1.126, 0.186, 0, 0.018, 'core');
  facet(1.015, 1.126, 0.168, 0, 0.048, 'core');
  facet(1.052, 1.076, 0.188, 0, 0.052, 'secondary');
  facet(1.126, 1.216, 0.177, 0, 0.018, 'accent');
  facet(1.126, 1.216, 0.162, 0, 0.048, 'accent');
  fx.sound('click' as Parameters<typeof fx.sound>[0]);
  fx.sound('click' as Parameters<typeof fx.sound>[0], { at: drawTime });
}

export default defineEffect({
  id: 'ui.pencil-wall',
  title: 'Pencil drawing a level wall',
  category: 'ui',
  use: 'Play at the centre of a level edit to sketch a floor, a wall and its upper ledge from left to right.',
  find: {
    en: ['pencil drawing level wall line', 'sketch platform edge', 'hand drawn terrain', 'draw a wall', 'pencil stroke'],
    zh: ['铅笔画关卡墙线', '手绘地形', '画平台边缘', '铅笔划线'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.05, extentMax: 3,
  kind: 'trace', objects: ['pencil'],
  params: {
    span: { default: 2.85, min: 1.95, max: 3.65, about: 'Horizontal length of the drawn terrain.' },
    rise: { default: 1.18, min: 0.52, max: 1.62, about: 'Height of the step above the floor.' },
    ramp: { default: 0, min: 0, max: 1, about: 'Unfold the wall into a curved ramp; 0 keeps the square corner.' },
    pencil: { default: 1, min: 0.65, max: 1.24, about: 'Scale the pencil about its writing tip.' },
    weight: { default: 0.094, min: 0.057, max: 0.155, about: 'Thickness of the graphite stroke and its shading.' },
    hatches: { default: 16, min: 7, max: 24, about: 'Number of slanted strokes on the solid side.' },
    scratch: { default: 0.014, min: 0, max: 0.04, about: 'Hand wobble in the outline; 0 draws a ruled edge.' },
    drawTime: { default: 1.06, min: 0.68, max: 1.24, about: 'Seconds before the pencil lifts off the finished line.' },
  },
  variants: {
    skateJump: {
      about: 'Sketch a sweeping quarter pipe for a skateboard jump.',
      params: { ramp: 1, rise: 1.37, hatches: 12, scratch: 0.007 }, colors: ['#34b5db', '#2864b8', '#fa8455'],
    },
    charcoal: {
      about: 'Draw a heavy broken edge for a rough terrain draft.',
      params: { weight: 0.15, scratch: 0.039, pencil: 1.19, hatches: 23, drawTime: 1.21 },
      colors: ['#8994a5', '#53617a', '#d6bfad'],
    },
    curb: {
      about: 'Mark a low obstacle with a quick bold stroke.',
      params: { span: 2.6, rise: 0.52, pencil: 1.09, weight: 0.138, drawTime: 0.83, hatches: 10 },
      parts: { sketch: { off: true } },
    },
    lipPencil: {
      about: 'Draw a fine grainy rose pencil stroke that curves and thins to a point like a cosmetic swatch.',
      params: { ramp: 1, span: 3.65, rise: 0.62, hatches: 7, weight: 0.083, scratch: 0.04, pencil: 0.9, drawTime: 1.24 },
      parts: { hatching: { off: true } },
      colors: ['#d13d6e', '#a62e58', '#f6b0c4'],
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});

import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { loomSkein } from '../../shapes/loom-skein.ts';

const duration = 1.92;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const full = () => 1;

function build(fx: Fx) {
  const { span, warpCount, hops, height, radius, gauge, flight, slack } = fx.p as
    Record<'span' | 'warpCount' | 'hops' | 'height' | 'radius' | 'gauge' | 'flight' | 'slack', number>;
  const calm = fx.reduced;
  const count = Math.round(warpCount);
  const n = Math.round(hops);
  const half = span / 2;
  const reach = half - 0.29;
  const weight = Math.sqrt(fx.intensity);
  const yarn = gauge * weight;
  const ball = radius * (0.75 + weight * 0.25);
  const twist = fx.rand.angle();
  const lift = height * fx.rand.range(0.94, 1.06);
  const start = 0.11;
  const floor = -0.65;
  const top = 1.4;
  const bottom = -1.31;
  const show = (u: number) => ease.outCubic(clamp(u / 0.09)) * ease.smooth(clamp((1 - u) / 0.18));
  const loomY = (y: number, u: number) => bottom + (y - bottom) * show(u);
  const progress = (u: number) => clamp((u * duration - start) / flight);
  const head = (u: number) => calm ? 0.88 + 0.12 * progress(u) : progress(u);
  const xAt = (t: number) => (2 * t - 1) * reach;
  const arc = (t: number) => {
    const local = t * n % 1;
    return 4 * local * (1 - local) * lift * (1 - 0.33 * t) * (calm ? 0.58 : 1);
  };
  const squeeze = (t: number) => 1 - (calm ? 0 : 0.22) * Math.max(0, 1 - Math.abs(t * n - Math.round(t * n)) * 8);
  const remaining = (t: number) => ball * (1 - 0.12 * t);
  const centre = (t: number) => floor + remaining(t) * squeeze(t) + arc(t);

  // A row passes behind every other warp. Each string bows briefly as the ball passes it.
  for (let row = 0; row < 3; row++) {
    fx.ribbon({
      name: 'cloth', dur: duration, segments: 2 * (count - 1), taper: full,
      path: (s, u) => [
        (2 * s - 1) * half,
        loomY(floor - 0.09 - row * 0.16 + 0.025 * Math.cos(Math.PI * (s * (count - 1) + row)), u),
        0.07 * Math.cos(Math.PI * (s * (count - 1) + row)),
      ],
      width: u => 0.145 * show(u), color: row === 1 ? 'accent' : 'primary', glow: 0,
    });
  }
  for (let i = 0; i < count; i++) {
    const x = half * (2 * i / (count - 1) - 1);
    const tension = fx.rand.range(0.8, 1.2);
    const width = (i === 0 || i === count - 1 ? 0.10 : 0.056) * tension;
    fx.ribbon({
      name: 'warp', dur: duration, segments: 4, taper: full,
      path(s, u) {
        const delta = xAt(head(u)) - x;
        const bow = calm ? 0 : Math.sin(delta * 7) * Math.exp(-4 * Math.abs(delta)) * tension * 0.12;
        const sway = Math.sin(Math.PI * s);
        return [x + bow * sway, loomY(bottom + (top - bottom) * s, u), bow * sway * 0.9];
      },
      width: u => width * show(u), color: 'secondary', glow: 0,
    });
    for (let row = i % 2; row < 3; row += 2) {
      const y = floor - 0.09 - row * 0.16 + 0.025;
      fx.ribbon({
        name: 'cloth', dur: duration, segments: 2, taper: full,
        path: (s, u) => [x + (s - 0.5) * 0.13, loomY(y, u), 0.08], width: u => 0.145 * show(u),
        color: row === 1 ? 'accent' : 'primary', glow: 0,
      });
    }
  }
  for (const y of [bottom, top]) {
    fx.ribbon({
      name: 'beams', dur: duration, segments: 6, taper: full,
      path: (s, u) => [(half + 0.22) * (2 * s - 1), loomY(y, u), -0.05],
      width: u => 0.19 * show(u), color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'beams', dur: duration, segments: 2, taper: full,
        path: (s, u) => [sign * (half + 0.12), loomY(y + (s - 0.5) * 0.34, u), 0.04],
        width: u => 0.12 * show(u), color: 'accent', glow: 0,
      });
    }
  }

  const hopZ = (t: number) => 0.12 + 0.42 * arc(t) / Math.max(0.1, lift);
  // Pin the foot of each loop to the woven edge. Older loops gradually pull tight.
  const strand = (s: number, u: number, ply: number): [number, number, number] => {
    const t = s * head(u);
    const age = (head(u) - t) * n + Math.max(0, u * duration - start - flight) * 4;
    const rest = ease.smooth(clamp(age / slack));
    const wrap = Math.sin(t * (count - 1) * Math.PI + twist);
    const y = floor + 0.025 + arc(t) * (1 - 0.86 * rest) + (remaining(t) * squeeze(t) - 0.025) * (1 - ease.smooth(clamp(age * 2.8)));
    const z = 0.08 + (hopZ(t) - 0.08) * (1 - 0.85 * rest) + wrap * 0.05 * rest + ply * 0.03;
    return [xAt(t), loomY(y + wrap * (rest * 0.055 + ply * yarn * 0.24), u), z];
  };
  for (const ply of [0, 1]) {
    fx.ribbon({
      name: 'yarn', dur: duration, segments: 20 * n,
      path: (s, u) => strand(s, u, ply), taper: s => 0.62 + 0.38 * s,
      width: u => yarn * (ply ? 0.33 : 1) * show(u),
      color: ply ? 'core' : 'accent', glow: 0,
    });
  }
  for (let j = 1; j <= n; j++) {
    const at = start + j * flight / n;
    const x = xAt(j / n);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'tufts', at, dur: 0.22, segments: 5,
        path(s, u) {
          const f = (0.3 + 0.7 * s) * ease.outCubic(u) * (calm ? 0.45 : 1);
          return [x + side * f * 0.34, loomY(floor + f * (0.36 - s * 0.14), (at + u * 0.22) / duration), 0.14 + side * f * 0.26];
        },
        width: u => yarn * 0.7 * (1 - u), color: ['primary', 'accent'], glow: 0,
      });
    }
    fx.sound('pop', { at, volume: 0.32, pitch: 0.92 + j * 0.13 });
  }
  const ballSize = (u: number) => remaining(head(u)) / 0.85 * show(u);
  fx.shape(loomSkein, {
    name: 'ball', dur: duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    pos: u => [xAt(head(u)), loomY(centre(head(u)), u), hopZ(head(u))],
    size: [u => ballSize(u) / squeeze(head(u)), u => ballSize(u) * squeeze(head(u))],
    rot: u => twist - head(u) * reach * 2 / ball * 0.68,
    p: { turns: 3.7 },
  });
}

export default defineEffect({
  id: 'trail.loom-yarn-bounce', title: 'Bouncing yarn trail on a loom', category: 'trail',
  use: 'Place at the centre of a loom as a ball skips across the warp and draws its loose loops into the weave.',
  find: {
    en: ['bouncing yarn trail on loom', 'wool ball skipping across warp threads', 'springy weft loops', 'weaving yarn bounce'],
    zh: ['织布机上弹跳的毛线轨迹', '毛线球跳过经线', '回弹的纬线', '织布线圈'],
  },
  events: ['projectile.fire'], timing: 'once', duration: 2, extent: 2.5, extentMax: 2.95,
  kind: 'trail', objects: ['cloth', 'warp', 'beams', 'ball'], elemental: true,
  params: {
    span: { default: 4, min: 3.4, max: 5, about: 'Width of the warp between the outer cords.' },
    warpCount: { default: 15, min: 9, max: 19, about: 'Number of upright threads on the loom.' },
    hops: { default: 3, min: 2, max: 4, about: 'Number of bounces in one crossing.' },
    height: { default: 1.21, min: 0.65, max: 1.48, about: 'Lift of the first loose loop above the cloth.' },
    radius: { default: 0.31, min: 0.22, max: 0.4, about: 'Radius of the wound ball before it unrolls.' },
    gauge: { default: 0.15, min: 0.11, max: 0.21, about: 'Thickness of the twisted yarn.' },
    flight: { default: 1.35, min: 1.05, max: 1.52, about: 'Seconds for the ball to cross the loom.' },
    slack: { default: 2.6, min: 1.1, max: 4, about: 'How many hops a loop takes to pull tight.' },
  },
  variants: {
    chunky: { about: 'Thick wool makes two generous loops across a coarse warp.', params: { radius: 0.4, gauge: 0.17, warpCount: 9, hops: 2, slack: 4 } },
    silk: { about: 'A fine silk thread skips close to the fabric in four quick hops.', params: { height: 0.68, flight: 1.06, gauge: 0.11, radius: 0.23, hops: 4, warpCount: 19 } },
    freehand: { about: 'A loose strand bounces over existing artwork without the loom.', objects: false, params: { height: 1.45, slack: 3.9, span: 4.6 } },
    grid: { about: 'The unraveling thread weaves a tight grid of crossing rows and columns.', params: { warpCount: 19, hops: 3, height: 0.65, span: 3.4, gauge: 0.13, radius: 0.28, flight: 1.38, slack: 4 } },
  },
  build, reduced: build,
});

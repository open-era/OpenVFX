import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ceilingPath, pilgrim } from '../../shapes/ambient-inverted-procession.ts';

function unfold(t: number): number {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'ambient.inverted-procession',
  title: 'Upside-down procession',
  category: 'ambient',
  use: 'Place beneath a vault or an enchanted bridge to send hooded pilgrims marching along the underside.',
  find: {
    en: ['robed figures marching upside down', 'inverted procession', 'hooded walkers on the ceiling', 'upside down monks', 'cloaked pilgrims marching in line'],
    zh: ['倒挂行走的长袍人', '倒立游行', '天花板上行走的僧侣', '倒悬朝圣队伍'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.52,
  extent: 3.55, extentMax: 5.6,
  kind: 'figure', objects: ['pilgrims', 'ceiling'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of pilgrims passing through the procession.' },
    spacing: { default: 1.5, min: 1.32, max: 1.72, about: 'Distance between successive walkers.' },
    height: { default: 1.22, min: 0.96, max: 1.39, about: 'Half-height of the walking figures.' },
    cadence: { default: 4, min: 3, max: 6, about: 'Whole stride cycles over one crossing.' },
    stride: { default: 0.285, min: 0.16, max: 0.36, about: 'Reach of each boot and counter-swing of its sleeve.' },
    hem: { default: 0.38, min: 0.29, max: 0.45, about: 'Width of the flared robe at the ankles.' },
    cowl: { default: 1, min: 0.81, max: 1.12, about: 'Size of the hood and its folded collar.' },
    seal: { default: 0.27, min: 0.14, max: 0.39, about: 'Radius of the luminous footprint under a planted boot.' },
  },
  variants: {
    vigil: { about: 'Three tall, deep-hooded pilgrims take slow, deliberate steps.', speed: 0.68, params: { count: 3, height: 1.39, cowl: 1.12, spacing: 1.7, cadence: 3 } },
    pursuit: { about: 'A close file of six small runners hurries along the ceiling.', speed: 1.28, params: { count: 6, height: 0.99, spacing: 1.34, cadence: 6, stride: 0.36 } },
    apparitions: { about: 'Violet robes and broad luminous footmarks cross an invisible vault.', colors: ['#9d84ff', '#442896', '#83fff4'], parts: { ceiling: { off: true } }, params: { hem: 0.45, seal: 0.39, stride: 0.19 } },
  },
  build(fx) {
    const { count, spacing, height, cadence, stride, hem, cowl, seal } = fx.p as Record<
      'count' | 'spacing' | 'height' | 'cadence' | 'stride' | 'hem' | 'cowl' | 'seal', number>;
    const calm = !!fx.reduced;
    const n = Math.round(count);
    const scale = Math.sqrt(fx.intensity);
    const span = n * spacing * scale;
    const roof = 0.86 * height * scale;
    const offset = fx.rand.range(0.32, 0.68);
    const steps = calm ? 1 : Math.round(cadence);
    const close = { size: keys([0, 1], [0.3, 0.83], [0.8, 0], [1, 0]) };
    // The procession marches along the underside in depth: each walker holds its own lane across the vault and
    // turns a little to follow it, the overhead seam stands along the vault ridge above them, and every luminous
    // footmark lies flat on the vault plane under its own walker. Flat hosts ignore z and facing, so the 2D sheet
    // is unchanged.
    const laneStep = spacing * 0.3;
    fx.shape(ceilingPath, {
      name: 'ceiling', size: [span * 0.53, 0.128 * scale], pos: [0, roof, 0], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', p: { count: 3 * n },
      close: { size: keys([0, 1], [0.59, 1], [0.87, 0], [1, 0]) },
    });
    for (let i = 0; i < n; i++) {
      const h = height * scale * fx.rand.range(0.93, 1.03);
      const delay = fx.rand.range(-0.28, 0.28) + i * 0.37;
      const travel = (u: number) => ((i + offset) / n + (calm ? 0 : u)) % 1;
      const x = (u: number) => (travel(u) - 0.5) * span;
      const grow = (u: number) => unfold(Math.min(travel(u), 1 - travel(u)) * n * 1.48);
      const phase = (u: number) => TAU * steps * u + delay;
      const reach = stride * (calm ? 0.38 : 1);
      const size = (u: number) => h * grow(u);
      const lane = ((n - 1) / 2 - i) * laneStep;
      const yaw = lane * 0.24;
      const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
      fx.shape(pilgrim, {
        name: 'pilgrims', pos: (u): Vec3 => [x(u), roof - 0.86 * size(u), lane], facing,
        size: [u => 0.72 * size(u), size], color: 'primary', color2: 'secondary', color3: 'accent',
        p: { phase, stride: reach, lift: calm ? 0.045 : 0.17, flare: hem, hood: cowl, flutter: calm ? 0.012 : fx.rand.range(0.035, 0.085), fold: 1 },
        close: { p: { fold: keys([0, 1], [0.25, 0.82], [0.59, 0], [1, 0]) }, size: keys([0, 1], [0.59, 1], [0.68, 0], [1, 0]) },
      });
      // Transfer one print to the supporting foot, closing it as the weight shifts.
      const contact = (u: number) => seal * scale * grow(u) * unfold(2.8 * Math.abs(Math.cos(phase(u))));
      fx.shape(disc, {
        name: 'footprints', color: 'accent', color2: 'core', glow: 0.24, facing: 'floor',
        pos: (u): Vec3 => [x(u) + size(u) * (0.06 - Math.sign(Math.cos(phase(u))) * reach * Math.sin(phase(u))), roof, lane],
        size: [u => 1.35 * contact(u), u => 0.42 * contact(u)],
        p: { hole: -0.1, radius: 0.61, bloom: 0.32 }, close,
      });
    }
    fx.sound('whoosh', { loop: true, pitch: 0.57, volume: 0.13 });
  },
});

import { defineEffect, keys, TAU } from '../../core/index.ts';
import { lurcher, stalledCab } from '../../shapes/zombie-truck-gap.ts';

const period = 6;
const close = { size: keys([0, 1], [0.62, 0], [1, 0]) };
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'ambient.zombie-truck-gap', category: 'ambient',
  title: 'Zombies squeezing between stalled trucks',
  use: 'Place at a blocked road where a horde turns sideways between two broken-down trucks and lurches out toward the player.',
  find: {
    en: ['zombies squeezing between stalled trucks', 'undead horde shuffling through a traffic jam', 'infected slipping between abandoned lorries', 'zombie roadblock bottleneck'],
    zh: ['丧尸从熄火的卡车之间挤过', '僵尸群穿过堵塞的公路', '丧尸挤过货车缝隙'],
  },
  events: ['objective'], timing: 'loop', duration: period, release: 0.6,
  extent: 2.95, extentMax: 3.4, kind: 'figure', objects: ['trucks', 'horde'],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of shamblers passing the trucks in each wave.' },
    size: { default: 0.55, min: 0.43, max: 0.64, about: 'Half height of a shambler in the gap.' },
    gap: { default: 0.44, min: 0.32, max: 0.65, about: 'Clearance on either side of the centreline between the mirrors.' },
    truck: { default: 1.02, min: 0.83, max: 1.16, about: 'Width and wheelbase of the stalled trucks.' },
    spread: { default: 1.24, min: 0.65, max: 1.66, about: 'How far the horde fans out on open road.' },
    stride: { default: 6, min: 3, max: 9, about: 'Number of uneven dragging steps per crossing.' },
    reach: { default: 0.96, min: 0.46, max: 1.28, about: 'Length of the grasp and the trailing arm swing.' },
    fumes: { default: 0.16, min: 0.08, max: 0.26, about: 'Radius of each puff of engine smoke.' },
  },
  variants: {
    stampede: { about: 'A fast, tightly packed swarm forces its way past nearly touching mirrors.', speed: 1.45, params: { count: 10, gap: 0.33, stride: 9, size: 0.49 }, colors: ['#d2e685', '#593653', '#ff8e46'] },
    stragglers: { about: 'A handful of heavy limping stragglers drift through a wider opening.', speed: 0.73, params: { count: 4, size: 0.64, gap: 0.61, stride: 4, reach: 1.24 } },
    quarantine: { about: 'Green infected emerge from thick engine fumes around amber emergency trucks.', params: { spread: 1.62, fumes: 0.25, truck: 1.13 }, colors: ['#a7eb74', '#414764', '#ffb63c'], parts: { trucks: { colors: ['#ef8628', '#283648', '#fff3a3'] } } },
  },
  build(fx) {
    const { count, size, gap, truck, spread, stride, reach, fumes } = fx.p as Record<'count' | 'size' | 'gap' | 'truck' | 'spread' | 'stride' | 'reach' | 'fumes', number>;
    const calm = fx.reduced;
    const n = Math.max(4, Math.min(11, Math.round(count * Math.sqrt(fx.intensity))));
    const offset = fx.rand.next();
    const lane = gap + truck * 0.94;
    for (const side of [-1, 1]) {
      const x = side * lane;
      const z = 0.19 + side * 0.12;
      fx.shape(stalledCab, {
        name: 'trucks', space: 'ground', pos: [x, z], size: [truck, 1.19 * truck],
        color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0, close,
        p: { side, dent: fx.rand.range(-0.38, 0.4), lamp: u => calm ? 0.84 : 0.5 + 0.49 * Math.cos(TAU * (u * 5 + side * 0.17)) },
      });
      // The engine sits just behind the grille. Smoke escapes above its ground footprint.
      fx.field({
        name: 'fumes', space: 'ground', sprite: 'puff', rate: 9 * fx.intensity, life: [0.68, 1.5], prewarm: true,
        from3d: { shape: 'sphere', at: [x + side * 0.62 * truck, z - 0.4 * truck, 0.36 * truck], r: 0.075 },
        speed: [0.33, calm ? 0.44 : 0.77], dir: 1.57 - side * 0.82, spread: 0.55, tilt: 0.53,
        gravity: -0.48, gravityZ: 0.47, drag: 0.4, size: [0.7 * fumes, 1.25 * fumes],
        sizeOver: keys([0, 0], [0.27, 0.9], [0.62, 1.4], [1, 0]), color: ['secondary', 'primary', 'core'],
        alpha: 0.68, glow: 0, close,
      });
    }

    // Each footfall is located on the road (right, away). The shoulder span
    // contracts as the forearm brushes a mirror, then opens after the bumper.
    for (let i = 0; i < n; i++) {
      const start = (i + offset) / n;
      const side = i % 2 ? -1 : 1;
      const phase = fx.rand.angle();
      const stature = size * fx.rand.range(0.91, 1.07) * Math.min(1, Math.sqrt(7 / n));
      const drift = side * fx.rand.range(0.61, 1);
      const route = (u: number) => {
        const t = (start + (calm ? 0.009 * Math.sin(TAU * u) : u) + 1) % 1;
        const gait = Math.sin(TAU * t * Math.round(stride) + phase) * (calm ? 0.1 : 1);
        const z = 2.45 - 4.9 * t + 0.044 * gait;
        const open = smooth((Math.abs(z - 0.22) - 1.06 * truck) / 1.07);
        const turn = (1 - open) * (1.29 - gap);
        const x = drift * (open * spread + (1 - open) * (gap - 0.27)) + 0.055 * gait;
        const r = stature * (0.75 + 0.53 * t) * smooth(t / 0.105) * smooth((1 - t) / 0.105);
        return { x, z, r, gait, turn };
      };
      fx.shape(lurcher, {
        name: 'horde', space: 'ground', pos: u => [route(u).x, route(u).z], size: u => 1.17 * route(u).r,
        color: 'accent', color2: i % 3 === 0 ? 'primary' : 'secondary', color3: 'core', glow: 0, close,
        p: { gait: u => route(u).gait, lean: u => route(u).gait * 0.085, lead: side, reach, pinch: u => route(u).turn },
      });
    }
    fx.sound('rain', { loop: true, pitch: 0.48, volume: 0.14 });
  },
});

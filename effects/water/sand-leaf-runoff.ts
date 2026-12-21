import { defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { runLeaf, sandRun } from '../../shapes/water-sand-leaf-runoff.ts';

type Param = 'width' | 'bend' | 'bank' | 'count' | 'size' | 'turn' | 'rain' | 'wake';
const period = 4;

function runoff(fx: Fx<Param>) {
  const { width, bend, bank, count, size, turn, rain, wake } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const ground = { space: 'ground', dur: period, glow: 0 } as const;
  const reach = 2.55 * Math.sqrt(fx.intensity);
  const offset = fx.rand.range(-0.45, 0.45);
  const phase = (u: number) => calm ? 0.08 * Math.sin(TAU * u) : TAU * u;
  const close = { size: keys([0, 1], [0.16, 0.98], [0.77, 0]) };
  const settle = { size: keys([0, 1], [0.33, 0]) };
  const bed = (x: number) => bend * Math.sin(4.4 * x + offset) - 0.22 * x;
  const warmBank = fx.look.solid > 0 && !fx.recoloured();
  const water = warmBank ? 'accent' : 'primary';
  const sand = warmBank ? 'primary' : 'accent';
  fx.shape(sandRun, {
    ...ground, name: 'sand', size: reach, close, color: sand, color2: 'secondary', color3: 'core',
    p: { shore: 1, width, bank, bend, offset },
  });
  fx.shape(sandRun, {
    ...ground, name: 'current', size: reach, close, color: water, color2: warmBank ? 'core' : 'secondary', color3: 'core',
    p: { width, bend, offset, phase },
  });

  // Each blade follows a different streamline as the water slows at the bends.
  const n = Math.max(2, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
  const start = fx.rand.next();
  for (let i = 0; i < n; i++) {
    const seed = fx.rand.angle();
    const lane = (i % 2 ? 1 : -1) * fx.rand.range(0.19, 0.53);
    const shift = (start + (i + fx.rand.range(-0.13, 0.13)) / n) % 1;
    const broad = i % 4 === 0;
    const r = reach * size * (broad ? fx.rand.range(1.06, 1.14) : fx.rand.range(0.83, 1));
    const travel = (u: number) => calm ? 0.1 + 0.8 * shift + 0.012 * Math.sin(seed + TAU * u) : (u + shift) % 1;
    const xAt = (t: number) => 1.77 * (t - 0.5) + 0.032 * Math.sin(TAU * t * 2);
    const pos = (u: number): Vec2 => {
      const t = travel(u);
      const x = xAt(t);
      return [reach * x, reach * (bed(x) + width * (lane + 0.10 * Math.sin(seed + TAU * t)))];
    };
    const radius = (u: number) => r * ease.smooth(Math.min(1, 9 * Math.min(travel(u), 1 - travel(u))));
    const yaw = (u: number) => Math.atan(4.4 * bend * Math.cos(4.4 * xAt(travel(u)) + offset) - 0.22);
    if (broad) fx.shape(ring, {
      ...ground, name: 'wakes', pos, close: settle, size: [u => radius(u) * wake * 1.65, u => radius(u) * wake],
      rot: yaw, color: 'core', color2: water, p: { radius: 0.78, width: 0.074, bloom: 0 },
    });
    fx.shape(runLeaf, {
      ...ground, name: 'leaves', pos, close: settle, size: radius,
      rot: u => yaw(u) + seed + turn * Math.sin(2 * TAU * travel(u) + seed),
      color: sand, color2: 'secondary', color3: 'core',
      p: { breadth: broad ? 0.56 : fx.rand.range(0.38, 0.48), curl: fx.rand.range(-0.18, 0.18) },
    });
  }

  // Births fill a whole cycle instead of repeating one short flight of rain.
  if (!calm) {
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 0.29;
      const h = reach * 0.57;
      fx.sprites({
        name: 'rain', sprite: 'spark', count: Math.round(rain * fx.intensity / 6), emit: period, dur: period,
        from: { shape: 'box', at: [x * reach, h], w: reach * 0.29, h: reach * 0.14 },
        flight: { from3d: { shape: 'sphere', at: [x * reach, h, bed(x) * reach], r: reach * 0.17 } },
        life: 0.5, gravity: reach * 4.5, dir: 0, spread: 0.16, speed: reach * 0.12,
        size: [0.022, 0.037], aspect: [3, 5], rot: -1.46, sizeOver: keys([0, 0], [0.24, 1], [0.8, 1], [1, 0]),
        color: [water, 'core', water], glow: 0.15, close: settle,
      });
    }
  }
  fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.85 });
}

export default defineEffect({
  id: 'water.sand-leaf-runoff', title: 'Rainwater carrying leaves across sand', category: 'water',
  use: 'Place on a sandy slope during a shower to carry fallen leaves downstream along the positive x axis.',
  find: {
    en: ['rainwater carrying leaves across sand', 'leaves floating down a sandy rivulet', 'rain runoff on a beach', 'wet sand stream'],
    zh: ['雨水冲着落叶流过沙地', '雨后沙滩上的小溪', '漂流的树叶', '沙地径流'],
  },
  events: ['weather.rain'], timing: 'loop', duration: period, release: 0.6, extent: 2.65, extentMax: 2.95,
  kind: 'liquid', objects: ['sand'],
  params: {
    width: { default: 0.24, min: 0.17, max: 0.32, about: 'Half-width of the stream relative to the patch.' },
    bend: { default: 0.18, min: 0.06, max: 0.25, about: 'Depth of the bends in the stream bed.' },
    bank: { default: 0.25, min: 0.12, max: 0.34, about: 'Breadth of damp sand beside the water.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of drifting leaves per crossing.' },
    size: { default: 0.155, min: 0.092, max: 0.185, about: 'Length of a blade relative to the channel length.' },
    turn: { default: 1.1, min: 0.18, max: 2.6, about: 'Swing of each floating leaf in radians.' },
    rain: { default: 115, min: 45, max: 240, about: 'Drops falling over the channel per cycle.' },
    wake: { default: 1, min: 0.71, max: 1.24, about: 'Spread of the surface ripple around the broad leaves.' },
  },
  variants: {
    trickle: { about: 'A thin slow trickle with a few small leaves after a shower.', speed: 0.66, params: { width: 0.17, count: 3, size: 0.093, rain: 50 } },
    downpour: { about: 'A broad rushing current in a heavy downpour.', speed: 1.35, params: { width: 0.32, bend: 0.09, count: 8, rain: 240, turn: 2 } },
    autumn: { about: 'Large russet leaves circle in bends between golden banks.', parts: { leaves: { colors: ['#e16a26', '#873115', '#fff2a3'] }, sand: { colors: ['#dfb26d', '#956338', '#ffedba'] }, current: { colors: ['#59b9c0', '#27506b', '#dcffff'] } }, params: { bend: 0.24, size: 0.16, bank: 0.31, turn: 1.65 } },
  },
  build: runoff, reduced: runoff,
});

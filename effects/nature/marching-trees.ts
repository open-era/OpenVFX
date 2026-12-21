import { defineEffect, ease } from '../../core/index.ts';
import { walkingOak, turnedSoil } from '../../shapes/marching-trees.ts';

const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'nature.marching-trees', title: 'Marching trees leaving a soil trail', category: 'nature',
  use: 'Place at ground level midway along the route of two walking oaks to show their roots ploughing through the soil.',
  find: {
    en: ['trees moving leaving soil trail', 'walking trees', 'uprooted trees dragging dirt', 'marching forest', 'moving roots ploughing a furrow'],
    zh: ['树木移动留下泥土痕迹', '行走的树', '森林行军', '树根翻土', '树木拖出土沟'],
  },
  events: ['hit.heavy'], kind: 'strips', objects: ['trees'],
  timing: 'once', duration: 2.4, center: [0, 0.92], extent: 3.25, extentMax: 4.05,
  params: {
    travel: { default: 3.0, min: 2.1, max: 4.0, about: 'Distance the roots travel along the track.' },
    march: { default: 1.67, min: 1.25, max: 1.86, about: 'Seconds the trees take to cross the ground.' },
    height: { default: 2.42, min: 1.82, max: 2.85, about: 'Height of the leading oak from root to crown.' },
    crown: { default: 0.96, min: 0.72, max: 1.1, about: 'Breadth of the leafy branches.' },
    stride: { default: 0.08, min: 0.025, max: 0.14, about: 'Sideways sway as the weight shifts between roots.' },
    width: { default: 0.57, min: 0.37, max: 0.81, about: 'Width of the broken soil and its raised banks.' },
    count: { default: 8, min: 4, max: 14, about: 'Number of dirt flecks kicked up per footfall.' },
    throw: { default: 1.9, min: 1.1, max: 2.5, about: 'Launch speed of the clods behind each root.' },
  },
  variants: {
    woodland: { about: 'Broad green oaks churn a deep bed of brown loam.', colors: ['#60b449','#673823','#d3ed72'], params: { width: 0.79, crown: 1.09, count: 13 }, parts: { furrow: { colors: ['#ab6940','#643621','#e1aa73'] }, clods: { colors: ['#bb7549','#76432c','#d29552'] } } },
    saplings: { about: 'A pair of young saplings hurry along a narrow shallow groove.', colors: ['#bce359','#456646','#ffea96'], params: { height: 1.84, march: 1.25, travel: 3.8, width: 0.37, count: 5 } },
    autumn: { about: 'Tall copper trees lumber through heavy clay in short swaying steps.', colors: ['#ed762f','#782f26','#ffce52'], params: { travel: 2.2, height: 2.8, march: 1.85, stride: 0.13, throw: 2.4 } },
  },
  build(fx) {
    const { travel, march, height, crown, stride, width, count, throw: kick } = fx.p as Record<
      'travel' | 'march' | 'height' | 'crown' | 'stride' | 'width' | 'count' | 'throw', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const gap = 0.42 + 0.51 * height * crown;
    const run = travel * (calm ? 0.54 : 1);
    const phase = fx.rand.angle();
    const walk = (t: number) => {
      const p = Math.min(1, Math.max(0, t / march));
      return run * (p - 0.5 - 0.063 * Math.sin(2 * Math.PI * p));
    };
    const end = march + 0.45;
    const tail = (u: number) => -0.5 * (run + gap) - 0.17 + (run + gap + 0.35) * smooth((u * end - march + 0.12) / 0.57);
    const lead = (u: number) => walk(u * end) + gap * 0.5 + 0.18;
    const span = (u: number) => 0.5 * (lead(u) - tail(u));
    fx.shape(turnedSoil, {
      name: 'furrow', space: 'ground', dur: end, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: u => [0.5 * (lead(u) + tail(u)), 0],
      size: [u => 1.18 * span(u), u => 1.18 * width * k * smooth(u * 13) * smooth((1 - u) * 5)],
      p: { start: tail, span },
    });

    // A root plants, splits a clod at the surface and scatters the loose topsoil backwards.
    for (let tree = 0; tree < 2; tree++) {
      const offset = (tree - 0.5) * gap;
      for (let step = 0; step < 5; step++) {
        const at = march * (0.09 + step * 0.19 + tree * 0.055);
        const x = offset + walk(at) - 0.11;
        const z = width * (step % 2 ? -0.36 : 0.36);
        const speed = kick * (calm ? 0.48 : 1);
        fx.mesh({
          name: 'clods', geometry: 'chunks', at, dur: 0.45, pos: [x, z, 0.04], count: 3 * fx.intensity,
          size: u => 0.17 * k * (1 - u * u), speed: speed * 0.33, lift: speed * 0.72, gravity: 7.4,
          spin: 5, variation: 0.48, drag: 0.9, color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
        });
        fx.sprites({
          name: 'grit', at, sprite: 'shard', count: count * fx.intensity, life: [0.23, 0.43],
          from: { shape: 'point', at: [x, 0.07] },
          flight: { from3d: { shape: 'sphere', at: [x, 0.07, -z], r: 0.085 }, tilt: z, dragZ: 1.2 },
          dir: 2.19, spread: 1.14, gravity: 7, drag: 1.05, speed: [speed * 0.63, speed * 1.37],
          size: [0.045 * k, 0.097 * k], sizeOver: u => 1 - u * u, spin: [-7, 7],
          color: ['accent', 'primary', 'secondary'], glow: 0,
        });
      }
      const scale = (tree ? 1 : 0.75) * height / 1.86;
      const twist = fx.rand.range(-0.055, 0.055);
      const dur = march + 0.33;
      const gait = (u: number) => Math.min(1, u * dur / march) * 5 * Math.PI + phase + tree * 1.5;
      const size = (u: number) => scale * (0.38 + 0.62 * smooth(u * 9)) * smooth((1 - u) * dur / 0.34);
      fx.shape(walkingOak, {
        name: 'trees', dur, pos: u => [walk(u * dur) + offset, 0.94 * size(u)],
        size: [u => (tree ? 0.87 : 1.02) * size(u), size], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          spread: crown, twist, step: u => Math.sin(gait(u)) * (calm ? 0.18 : 1),
          lean: u => stride * (0.76 * Math.cos(gait(u)) - 0.38) * (calm ? 0.15 : 1),
        },
      });
    }
    fx.sound('hit', { at: march * 0.145, volume: 0.38 });
    fx.sound('hit', { at: march * 0.525, volume: 0.26 });
    fx.feel({ shake: 0.055 });
  },
});

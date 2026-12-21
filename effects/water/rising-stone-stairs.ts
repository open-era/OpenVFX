import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { floodedPier, stairPool } from '../../shapes/rising-stone-stairs.ts';

const duration = 3.6;
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'water.rising-stone-stairs',
  title: 'Stone stairs emerging from water', category: 'water',
  use: 'Place at the waterline where a puzzle unlocks a stairway that rises one wet block at a time.',
  find: {
    en: ['stone stairs emerging from water', 'submerged staircase rises', 'water draining off stone steps', 'sunken temple passage'],
    zh: ['石阶从水中升起', '浮出水面的石梯', '水从台阶流下', '水下神殿通道'],
  },
  events: ['water.splash'], timing: 'once', duration, elemental: true,
  extent: 3.1, extentMax: 4.45, center: [0, 0.78],
  kind: 'liquid', objects: ['stairs'],
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of stone treads that break the surface in sequence.' },
    width: { default: 1.85, min: 1.15, max: 2.45, about: 'Width across a tread in world units.' },
    run: { default: 0.72, min: 0.5, max: 0.86, about: 'Front to back depth of one stone block.' },
    rise: { default: 0.37, min: 0.23, max: 0.47, about: 'Vertical distance between successive treads.' },
    cadence: { default: 0.23, min: 0.13, max: 0.28, about: 'Seconds between the first ripples of neighboring steps.' },
    spray: { default: 16, min: 6, max: 32, about: 'Droplets flung from each breaking edge.' },
    drain: { default: 0.68, min: 0.35, max: 0.95, about: 'Seconds a sheet of water clings to each riser.' },
    pool: { default: 2.78, min: 2.3, max: 3.3, about: 'Radius of disturbed water around the stairway.' },
  },
  variants: {
    ford: { about: 'Three broad shallow slabs lift across a quiet ford.', params: { steps: 3, width: 2.4, rise: 0.24, run: 0.86, spray: 7 } },
    spire: { about: 'A steep narrow stair climbs quickly out of a deep well.', params: { steps: 6, width: 1.17, rise: 0.46, cadence: 0.14, run: 0.54 } },
    deluge: { about: 'A heavy surge drenches the steps as they heave slowly into place.', params: { drain: 0.95, pool: 3.3, spray: 32, cadence: 0.28 }, speed: 0.8 },
  },
  build(fx) {
    const { steps, width, run, rise, cadence, spray, drain, pool } = fx.p as Record<
      'steps' | 'width' | 'run' | 'rise' | 'cadence' | 'spray' | 'drain' | 'pool', number>;
    const n = Math.round(steps);
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 6);
    const reach = Math.max(pool, 0.3 * (n - 1) * run + 0.46 * width + 0.47);
    const tide = (u: number) => reach * (0.8 + 0.2 * ease.outCubic(clamp01(u * 3))) * (1 - smooth((u - 0.86) / 0.12));
    fx.shape(stairPool, {
      name: 'pool', space: 'ground', size: [tide, u => 0.55 * tide(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, surge: u => u * (calm ? 0.6 : 2.5) },
    });

    const piers = Array.from({ length: n }, (_, i) => {
      const depth = (i - (n - 1) / 2) * run;
      return { i, depth, x: 0.6 * depth, y: 0.352 * depth, at: 0.12 + i * cadence,
        lift: (calm ? 0.78 : 0.48) + i * 0.038, maxH: rise * (i + 1) };
    });
    // The run axis advances away from the viewer; paint the far pier first.
    for (let i = n - 1; i >= 0; --i) {
      const { x, y, at, lift, maxH } = piers[i]!;
      const end = 3.13 - (n - 1 - i) * 0.04;
      const dur = end - at;
      const h = (u: number) => maxH * smooth(u * dur / lift) * smooth((1 - u) * dur / 0.62);
      const halfW = 0.4 * width + 0.3 * run + 0.16;
      const halfH = (u: number) => h(u) * 0.5 + 0.132 * width + 0.176 * run + 0.16;
      const show = (u: number) => smooth(u * dur / 0.15) * smooth((1 - u) * dur / 0.19);
      fx.shape(floodedPier, {
        name: 'stairs', at, dur, pos: u => [x, y + h(u) * 0.5],
        size: [halfW, halfH],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { across: width, run, height: h, reveal: show, wet: u => 1 - smooth((u * dur - lift * 0.45) / drain), grain: fx.rand.range(0, 9) },
      });
      const wake = Math.min(width * 0.85, reach * 0.91 - Math.hypot(x, y / 0.55));
      fx.shape(ring, {
        name: 'wake', at, dur: 0.84, space: 'ground', pos: [x, y],
        size: [wake, wake * 0.43], color: 'primary', color2: 'core', glow: 0.16,
        p: { radius: u => 0.32 + 0.6 * ease.outCubic(u), width: u => 0.11 * (1 - u), bloom: 0.25 },
        alpha: u => 1 - u * u,
      });
    }

    // Put all spray after the solids so flat hosts can batch the marks together.
    for (const { i, depth, x, y, at, lift, maxH } of piers) {
      for (const sign of [-1, 1]) {
        const sx = x + sign * width * 0.4;
        const sy = y - sign * width * 0.132;
        const z = 0.6 * sign * width * 0.5 - 0.8 * depth;
        fx.sprites({
          name: 'spray', at: at + 0.06, count: spray * 0.5 * fx.intensity, emit: lift * 0.48,
          from: { shape: 'box', at: [sx, sy], w: run * 0.5, h: 0.11 },
          flight: { from3d: { shape: 'sphere', at: [sx, 0, z], r: 0.16 * run }, tilt: sign * 0.35 },
          sprite: 'drop', dir: Math.PI * 0.5 - sign * 0.55, spread: 1.15,
          speed: calm ? [0.55, 1.25] : [1.3, 3.4], gravity: 9, drag: 0.9, life: [0.23, 0.56],
          size: [0.033, 0.076], sizeOver: u => 1 - u*u, color: ['core', 'primary', 'accent'], glow: 0.28,
        });
      }
      fx.sprites({
        name: 'drips', at: at + lift * 0.91, count: spray * fx.intensity, emit: drain * 0.46,
        from: { shape: 'box', at: [x + width * 0.4, y - width * 0.132 + maxH], w: 0.16, h: 0.09 },
        flight: { from3d: { shape: 'sphere', at: [x + width * 0.4, maxH, width * 0.3 - 0.8 * depth], r: 0.12 * run }, tilt: 0.4 },
        sprite: 'drop', dir: -1.15, spread: 0.72, speed: [0.26, 0.78], gravity: 10,
        life: [0.21 * Math.sqrt(maxH), 0.43 * Math.sqrt(maxH)], size: [0.042, 0.08], aspect: [1.4, 2.6],
        sizeOver: u => 1 - u*u, color: ['core', 'primary', 'secondary'], glow: 0.12,
      });
      fx.sound('hit', { at: at + lift, volume: 0.21, pitch: 0.58 + 0.06 * i });
    }
    fx.sound('pop', { at: 0.15, pitch: 0.65, volume: 0.24 });
    fx.feel({ at: 0.15 + cadence * (n - 1), shake: 0.08 });
  },
});

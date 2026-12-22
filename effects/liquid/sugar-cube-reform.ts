import { defineEffect, TAU, type Vec3 } from '../../core/index.ts';
import { pressedSugar, syrupEddies } from '../../shapes/sugar-cube-reform.ts';

type Controls = 'radius' | 'pool' | 'count' | 'grainSize' | 'curl' | 'gather' | 'depth';

function smooth(t: number): number {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'liquid.sugar-cube-reform',
  title: 'Dissolved sugar cube reforms',
  category: 'liquid',
  use: 'Place at the centre of a recovered sugar cube as grains leave the syrup and pack back together.',
  find: {
    en: ['dissolved sugar cube reforms', 'sugar grains gather from solution', 'reverse dissolving sugar', 'syrup crystallizes into a cube', 'reconstitute a sugar lump'],
    zh: ['溶解的方糖重新凝聚', '糖粒从糖水中聚成方糖', '方糖逆向溶解', '糖浆结晶成块'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, extent: 2.05, extentMax: 2.65,
  kind: 'grains', objects: ['cube'],
  params: {
    radius: { default: 1.15, min: 0.8, max: 1.44, about: 'Scale of the finished block and its landing surface.' },
    pool: { default: 1.95, min: 1.58, max: 2.55, about: 'Half-width of the syrup and reach of the outermost grains.' },
    count: { default: 58, min: 24, max: 86, about: 'Number of loose grains drawn out of solution.' },
    grainSize: { default: 0.115, min: 0.075, max: 0.17, about: 'Width of a loose sugar grain and coarseness of the packed surface.' },
    curl: { default: 0.85, min: -1.4, max: 1.7, about: 'Radians of bend in the incoming paths, negative for the opposite current.' },
    gather: { default: 1.42, min: 1.05, max: 1.7, about: 'Seconds until the final layer of grains locks in place.' },
    depth: { default: 0.42, min: 0.28, max: 0.6, about: 'Visible depth of the syrup ellipse relative to its width.' },
  },
  variants: {
    brownSugar: { about: 'A coarse amber lump pressed from a slow swirl of molasses.', colors: ['#d89555', '#703922', '#f9b643', '#ffe7b2'], params: { grainSize: 0.165, count: 36, curl: -1.25, gather: 1.68 } },
    powdered: { about: 'Fine pale grains stream straight out of a wide shallow pool.', colors: ['#b2d6ee', '#58739f', '#98bffe', '#fffdf7'], params: { count: 86, grainSize: 0.078, pool: 2.42, depth: 0.31, curl: 0.12 } },
    quickLump: { about: 'A small tight spiral packs into a miniature cube for a quick pickup.', speed: 1.35, params: { radius: 0.84, pool: 1.6, count: 34, curl: 1.65, gather: 1.08 } },
  },
  build(fx) {
    const { radius, pool, count, grainSize, curl, gather, depth } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const W = pool * k;
    const floor = -0.48 * R;
    const pull = (t: number) => smooth((t / gather - 0.19) / 0.81);
    const wet = gather + 0.32;
    const span = (u: number) => W * smooth(u / 0.12) * (1 - 0.2 * pull(u * wet)) * (1 - smooth((u - 0.72) / 0.28));
    fx.shape(syrupEddies, {
      name: 'syrup', dur: wet, pos: [0, floor], size: [span, u => span(u) * depth],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { pull: u => pull(u * wet), depth: 0.52 },
    });

    const start = 0.19 * gather;
    const life = 2.33 - start;
    const pack = (u: number) => pull(start + u * life);
    const close = (u: number) => 1 - smooth((u * life + start - 1.96) / 0.37);
    const cubeSize = (u: number) => R * (0.24 + 0.76 * smooth(pack(u) * 2.3)) * close(u);
    fx.shape(pressedSugar, {
      name: 'cube', at: start, dur: life,
      size: cubeSize,
      pos: u => [0, floor * 0.76 * (1 - smooth(pack(u) * 2.3)) * close(u)],
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
      p: { packed: pack, grain: 2.15 * radius / grainSize, shine: u => calm ? -2 : -1.4 + 2.8 * smooth((start + u * life - gather + 0.12) / 0.48) },
    });

    // Each grain ends on the current diamond, not the centre of the block.
    // Short ribbons keep the sugar on this path even under external wind.
    const n = Math.round(count * k * (calm ? 0.56 : 1));
    const phase = fx.rand.range(0, TAU);
    for (let i = 0; i < n; i++) {
      const order = (i + fx.rand.next()) / n;
      const angle = phase + i * 2.39996 + fx.rand.range(-0.21, 0.21);
      const reach = W * fx.rand.range(0.56, 0.96) * (calm ? 0.72 : 1);
      const at = 0.08 * wet + gather * order * fx.rand.range(0.04, 0.31);
      const landing = gather * (0.24 + order * 0.76);
      const h = pull(landing);
      const side = fx.rand.range(-0.77, 0.77);
      const sideZ = fx.rand.range(-0.36, 0.36);
      const blockScale = 0.24 + 0.76 * smooth(h * 2.3);
      const tx = R * side * blockScale;
      const ty = floor + R * (0.96 * h + (0.8 - Math.abs(side)) * fx.rand.range(-0.36, 0.36));
      const tz = R * sideZ * blockScale;
      const turn = curl * fx.rand.range(0.6, 1.1) * (calm ? 0.1 : 1);
      const arc = R * fx.rand.range(0.19, 0.82) * (calm ? 0.18 : 1);
      const tilt = fx.rand.range(-0.72, 0.72);
      const size = k * grainSize * fx.rand.range(0.92, 1.55);
      const width = (u: number) => size * smooth(u * 8) * (1 - smooth((u - 0.87) / 0.13));
      fx.ribbon({
        name: 'grains', at, dur: landing - at, segments: 2, width,
        color: i % 3 === 0 ? ['secondary', 'accent'] : i % 3 === 1 ? ['primary', 'core'] : ['accent', 'core'], glow: 0.08,
        path(s, u): Vec3 {
          const f = smooth(u);
          const a = angle + turn * f;
          const x = Math.cos(a) * reach;
          const y = floor + Math.sin(a) * reach * depth;
          const z = Math.sin(a) * reach * 0.56;
          const along = (s - 0.5) * width(u) * 1.12;
          const roll = tilt + turn * (1 - f);
          return [x + (tx - x) * f + along * Math.cos(roll),
            y + (ty - y) * f + arc * 4 * f * (1 - f) + along * Math.sin(roll),
            z + (tz - z) * f + along * Math.sin(roll * 0.7) * 0.3];
        },
      });
    }
    fx.sound('hit', { at: gather, pitch: 1.7, volume: 0.23 });
  },
});

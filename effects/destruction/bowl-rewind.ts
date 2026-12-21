import { defineEffect, ease } from '../../core/index.ts';
import { bowlSherd, porcelainGlint } from '../../shapes/bowl-rewind.ts';

const clamp = (v: number) => Math.max(0, Math.min(1, v));

// Pivot and cut coordinates in the finished ceramic, foot first, rim last.
const pieces = [
  [0, -0.28, -0.29, 0.27, -1],
  [-0.56, -0.28, -2, -0.29, -1],
  [0.56, -0.28, 0.27, 2, -1],
  [-0.7, 0.235, -2, -0.5, 1],
  [0.7, 0.235, 0.49, 2, 1],
  [-0.24, 0.235, -0.5, 0.055, 1],
  [0.27, 0.235, 0.055, 0.49, 1],
] as const;

export default defineEffect({
  id: 'destruction.bowl-rewind',
  title: 'Broken bowl rebuilding in reverse',
  category: 'destruction',
  use: 'Play at the centre of a shattered bowl when time rewinds and the pottery snaps back together.',
  find: {
    en: ['broken bowl rebuilding in reverse', 'rewind shattered pottery', 'ceramic shards reassemble', 'repair a porcelain dish', 'unbreak a bowl'],
    zh: ['破碗倒放复原', '碎瓷片重新拼合', '陶碗修复', '时间倒流瓷碗复原', '碎碗重组'],
  },
  events: ['break.glass'],
  timing: 'once', duration: 2, extent: 2.45, extentMax: 3.6,
  kind: 'debris', objects: [], elemental: true,
  params: {
    radius: { default: 1.24, min: 0.85, max: 1.6, about: 'Size of the restored bowl and all seven pieces.' },
    depth: { default: 1, min: 0.74, max: 1.26, about: 'Depth of the vessel from a saucer to a soup bowl.' },
    scatter: { default: 0.72, min: 0.34, max: 1.05, about: 'Initial separation of the fragments in bowl radii.' },
    twist: { default: 1.1, min: 0.25, max: 2.15, about: 'Turn of the loose ceramic in radians before it aligns.' },
    joinTime: { default: 1.1, min: 0.76, max: 1.34, about: 'Seconds until the last piece locks into the rim.' },
    band: { default: 1, min: 0.64, max: 1.36, about: 'Height of the painted scallops around the belly.' },
    glints: { default: 5, min: 2, max: 9, about: 'Number of reflections that wink along the joined lip.' },
  },
  variants: {
    porcelain: { about: 'A deep white bowl with blue scallops settles slowly into place.',
      colors: ['#e9f8ff', '#5276b1', '#2445ac', '#ffffff'], params: { depth: 1.2, joinTime: 1.32, band: 1.22 } },
    lacquer: { about: 'A shallow red lacquer dish with a gilt lip snaps together in a short turn.',
      colors: ['#dd4026', '#49102b', '#ffc765', '#fff9cc'], params: { depth: 0.76, scatter: 0.44, twist: 0.43, joinTime: 0.79 } },
    whirlwind: { about: 'A widely scattered jade bowl spins back into a shower of glints.',
      colors: ['#50d3af', '#154c65', '#d8ffbf'], params: { twist: 2.1, scatter: 1, glints: 9, band: 0.7 } },
    ironBoiler: { about: 'A deep iron boiler shell with copper bands and brass glints winds heavily back together.',
      colors: ['#a3adaf', '#26201d', '#d9822b', '#ffe8b0'], params: { radius: 1.45, depth: 1.26, scatter: 0.88, twist: 1.55, joinTime: 1.31, band: 0.72, glints: 9 } },
  },
  build(fx) {
    const { radius, depth, scatter, twist, joinTime, band, glints } = fx.p as Record<
      'radius' | 'depth' | 'scatter' | 'twist' | 'joinTime' | 'band' | 'glints', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const chip = fx.rand.next();
    const size = (u: number) => r * ease.smooth(clamp((0.95 - u) / 0.16));
    const weld = (u: number) => ease.smooth(clamp((u * fx.duration - joinTime + 0.04) / 0.16));
    const gleam = (u: number) => -1.3 + 2.6 * clamp((u * fx.duration - joinTime + 0.05) / 0.45);
    for (let i = 0; i < pieces.length; ++i) {
      const [cx, cy, left, right, row] = pieces[i]!;
      const arrive = joinTime * (0.58 + 0.07 * i);
      const start = arrive * fx.rand.range(0.015, 0.17);
      const turn = twist * fx.rand.sign() * fx.rand.range(0.54, 1.1) * (calm ? 0.12 : 1);
      const distance = scatter * fx.rand.range(0.8, 1.06) * (calm ? 0.26 : 1);
      const dx = (cx * 1.07 + fx.rand.range(-0.18, 0.18)) * distance;
      const dy = (row * (0.93 - Math.abs(cx) * 0.92) + fx.rand.range(-0.26, 0.26) + cx * 0.26) * distance;
      const loose = (u: number) => 1 - ease.inOut(clamp((u * fx.duration - start) / (arrive - start)));
      const grow = (u: number) => size(u) * ease.outCubic(clamp(u * 13));
      fx.shape(bowlSherd, {
        name: row < 0 ? 'foot' : 'rim', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        pos: u => {
          const f = loose(u), arc = 0.8 * f * (1 - f) * distance;
          return [size(u) * (cx + f * dx - arc * row), size(u) * (cy * depth + f * dy + arc)];
        },
        size: [u => 0.53 * grow(u), u => 0.42 * depth * grow(u)], rot: u => turn * loose(u),
        p: { cx, cy, left, right, row, chip, band, weld, gleam },
      });
    }
    const count = Math.ceil(glints * Math.sqrt(fx.intensity));
    for (let i = 0; i < count; ++i) {
      const x = 1.76 * ((i + fx.rand.range(0.18, 0.82)) / count - 0.5);
      const y = (0.31 - 0.215 * Math.sqrt(1 - (x / 0.93) ** 2)) * depth;
      const length = fx.rand.range(0.16, 0.26) * (calm ? 0.65 : 1);
      const at = joinTime + 0.11 + x * 0.16;
      const scale = (u: number) => size((at + u * 0.31) / fx.duration);
      fx.shape(porcelainGlint, {
        name: 'glints', at, dur: 0.31, pos: u => [x * scale(u), y * scale(u)],
        size: u => scale(u) * length * Math.sin(Math.PI * u), rot: u => 0.35 * (u - 0.5),
        color: 'core', color2: 'accent', glow: 0.6,
      });
    }
    fx.sound('hit', { at: joinTime * 0.58, pitch: 1.32, volume: 0.26 });
    fx.sound('hit', { at: joinTime * 0.86, pitch: 1.55, volume: 0.36 });
    fx.sound('hit', { at: joinTime, pitch: 1.8, volume: 0.48 });
  },
});

import { defineEffect, keys } from '../../core/index.ts';

type Point = [number, number];

// Walk each contour by distance, so short bends get the same dust spacing as the long rim.
function contour(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]!;
    const [a, b] = points[i - 1]!;
    lengths.push(lengths[i - 1]! + Math.hypot(x - a, y - b));
  }
  const length = lengths[lengths.length - 1]!;
  return { length, point(s: number): Point {
    const d = s * length;
    let i = 1;
    while (i < points.length - 1 && d > lengths[i]!) i++;
    const [a, b] = points[i - 1]!;
    const [x, y] = points[i]!;
    const t = (d - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!);
    return [a + (x - a) * t, b + (y - b) * t];
  } };
}

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'summon.dust-tortoise',
  title: 'Dust gathers into a tortoise',
  category: 'summon',
  use: 'Play at the centre of a guardian summon as drifting dust gathers into the outline of a tortoise and scatters again.',
  find: {
    en: ['drifting dust forms tortoise outline', 'sand gathers into turtle silhouette', 'dust tortoise summon', 'particles forming a domed shell', 'turtle spirit materializes'],
    zh: ['飘尘汇聚成陆龟轮廓', '沙粒凝聚成龟形', '尘土灵龟召唤', '粒子勾勒龟甲'],
  },
  events: ['spawn', 'spell.cast'], timing: 'once', duration: 3, extent: 2.55, extentMax: 3.35,
  elemental: true, kind: 'motes', objects: [],
  params: {
    radius: { default: 1.12, min: 0.82, max: 1.38, about: 'Scale of the assembled tortoise and its drifting dust.' },
    dome: { default: 1, min: 0.75, max: 1.22, about: 'Height of the shell above its lower rim.' },
    count: { default: 330, min: 170, max: 490, about: 'Number of grains drawn toward the outline.' },
    grain: { default: 0.062, min: 0.042, max: 0.087, about: 'Radius of the larger dust grains.' },
    gather: { default: 1.52, min: 1.05, max: 1.87, about: 'Seconds until the last grains find the head and feet.' },
    spread: { default: 1, min: 0.48, max: 1.21, about: 'Width of the drifting cloud before it gathers.' },
    width: { default: 0.066, min: 0.043, max: 0.092, about: 'Thickness of the packed dust along the silhouette.' },
  },
  variants: {
    sandstone: { about: 'A tall ochre shell condenses slowly out of coarse desert sand.', colors: ['#ffb643', '#bf5730', '#ffec99'], params: { dome: 1.2, grain: 0.082, gather: 1.84, width: 0.09 } },
    jade: { about: 'Fine green powder traces a small jade guardian in one quick sweep.', colors: ['#54eabc', '#188890', '#e3ff93'], params: { radius: 0.86, gather: 1.08, spread: 0.6, count: 225 }, speed: 1.18 },
    moonDust: { about: 'A wide silver cloud settles into a low, thin blue shell.', colors: ['#95caff', '#866ce1', '#c8fff7'], params: { dome: 0.78, width: 0.046, spread: 1.19, grain: 0.046, count: 475 }, speed: 0.82 },
    emeraldSpirit: { about: 'A luminous emerald spirit tortoise swells out of a wide drift of glowing green dust.', colors: ['#22dd55', '#0c8a44', '#a8ffe0'], params: { radius: 1.26, dome: 1.16, count: 470, grain: 0.073, gather: 1.72, spread: 1.17, width: 0.063 }, speed: 0.86, intensity: 1.12, glow: 1.7 },
  },
  build(fx) {
    const { radius, dome, count, grain, gather, spread, width } = fx.p as Record<
      'radius' | 'dome' | 'count' | 'grain' | 'gather' | 'spread' | 'width', number>;
    const flat = fx.look.solid > 0;
    const motion = fx.reduced ? 0.23 : 1;
    const phase = fx.rand.next() * 6.283;
    const weight = Math.sqrt(fx.intensity);
    const shell = (x: number, y: number): Point => [x, -0.21 + (y + 0.21) * dome];
    // Ellipsoid carapace bulge: 0 along the central spine arch, widest (+/-0.62) at the mid-body rim.
    const shellZ = (x: number, y: number, side: number): number => {
      if (side === 0) return 0;
      const nx = (x + 0.3) / 1.28;
      const ny = Math.max(0, (y + 0.21) / (1.22 * dome));
      return side * 0.62 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny * 0.94));
    };
    const arch: Point[] = [];
    for (let j = 0; j <= 32; j++) {
      const angle = Math.PI * j / 32;
      arch.push(shell(-0.3 - 1.28 * Math.cos(angle), -0.21 + 1.22 * Math.sin(angle)));
    }
    type LineSpec = { name: string; points: Point[]; tone: 'primary' | 'secondary' | 'accent' | 'core'; delay: number; thickness: number; depth: (x: number, y: number) => number; segs?: number };
    const domed = (side: number) => (x: number, y: number) => shellZ(x, y, side);
    const flatZ = (z: number) => () => z;
    const baseLines: LineSpec[] = [
      { name: 'shell', points: arch, tone: 'primary', delay: 0, thickness: 1.25, depth: flatZ(0), segs: 24 },
      { name: 'shell', points: [[-1.58,-0.21],[-1.35,-0.26],[-0.8,-0.3],[-0.3,-0.31],[0.35,-0.29],[0.98,-0.21]], tone: 'accent', delay: 0.06, thickness: 1.1, depth: domed(1), segs: 10 },
      { name: 'plates', points: [shell(-1.49,0.24),shell(-1.11,0.33),shell(-0.75,0.16),shell(-0.26,0.27),shell(0.18,0.15),shell(0.52,0.33),shell(0.89,0.24)], tone: 'secondary', delay: 0.13, thickness: 0.76, depth: domed(1), segs: 10 },
      { name: 'plates', points: [shell(-1.11,0.33),shell(-0.99,0.81)], tone: 'accent', delay: 0.09, thickness: 0.71, depth: domed(1), segs: 5 },
      { name: 'plates', points: [shell(-0.26,0.27),shell(-0.26,1.01)], tone: 'accent', delay: 0.12, thickness: 0.71, depth: domed(1), segs: 5 },
      { name: 'plates', points: [shell(0.52,0.33),shell(0.4,0.81)], tone: 'accent', delay: 0.16, thickness: 0.71, depth: domed(1), segs: 5 },
      { name: 'plates', points: [shell(-0.75,0.16),[-0.82,-0.3]], tone: 'secondary', delay: 0.16, thickness: 0.71, depth: domed(1), segs: 5 },
      { name: 'plates', points: [shell(0.18,0.15),[0.23,-0.29]], tone: 'secondary', delay: 0.18, thickness: 0.71, depth: domed(1), segs: 5 },
      { name: 'feet', points: [[-1.46,-0.24],[-1.77,-0.46],[-1.34,-0.38],[-1.22,-0.43]], tone: 'secondary', delay: 0.19, thickness: 0.95, depth: flatZ(0), segs: 4 },
      { name: 'feet', points: [[-0.76,-0.49],[-0.58,-0.55],[-0.17,-0.57],[0.12,-0.55],[0.3,-0.49]], tone: 'secondary', delay: 0.2, thickness: 1.04, depth: flatZ(0.28), segs: 5 },
      { name: 'feet', points: [[-1.17,-0.29],[-1.26,-0.55],[-1.35,-0.8],[-1.33,-0.89],[-1.21,-0.92],[-0.88,-0.92],[-0.82,-0.84],[-0.88,-0.67],[-0.75,-0.51],[-0.65,-0.31]], tone: 'primary', delay: 0.2, thickness: 1.04, depth: flatZ(0.36), segs: 12 },
      { name: 'feet', points: [[0.22,-0.29],[0.32,-0.57],[0.44,-0.87],[0.52,-0.92],[0.89,-0.92],[0.96,-0.84],[0.86,-0.65],[0.79,-0.45],[0.74,-0.25]], tone: 'primary', delay: 0.23, thickness: 1.04, depth: flatZ(0.36), segs: 12 },
      { name: 'head', points: [[0.94,-0.04],[1.07,0.06],[1.15,0.27],[1.28,0.4],[1.46,0.45],[1.64,0.42],[1.78,0.31],[1.84,0.16],[1.82,0.02],[1.73,-0.08],[1.57,-0.12],[1.38,-0.12],[1.22,-0.35],[1.04,-0.46],[0.79,-0.46]], tone: 'accent', delay: 0.24, thickness: 1.1, depth: flatZ(0), segs: 16 },
      { name: 'head', points: [[1.49,0.2],[1.61,0.2]], tone: 'core', delay: 0.32, thickness: 1.24, depth: flatZ(0.075), segs: 2 },
    ];
    // Mirror the carapace rim, scute plates, belly, legs, and eyes across z = 0 for a full 3D guardian.
    const lines: LineSpec[] = [];
    for (const line of baseLines) {
      lines.push(line);
      const isCenter = line.points === arch || line.name === 'head' && line.tone === 'accent' || line.delay === 0.19;
      if (!isCenter) {
        lines.push({ ...line, depth: (x, y) => -line.depth(x, y) });
      }
    }
    const paths = lines.map(line => ({ ...line, ...contour(line.points) }));
    const dustPaths = paths.slice(0, baseLines.length);
    const total = dustPaths.reduce((sum, path) => sum + path.length, 0);
    for (const path of paths) {
      const { point, length, delay, tone, thickness, name, depth, segs } = path;
      const at = gather * (0.46 + delay);
      const dur = 2.82 - at;
      const seam = radius * width * thickness * weight * (flat ? 1.72 : 1.35);
      fx.ribbon({ name, at, dur, path: s => {
        const [x, y] = point(s);
        return [x * radius, y * radius, depth(x, y) * radius];
      }, segments: segs ?? Math.max(4, Math.ceil(length * 8)),
        head: u => smooth(u * dur / (0.31 * gather)),
        width: u => seam * smooth(u * dur / 0.26) * smooth((1 - u) * dur / 0.59),
        taper: s => 0.94 + 0.06 * Math.cos(19 * s + phase),
        color: tone, glow: 0.24,
      });
    }
    // Keep all loose grains above the packed lines in a single sprite batch.
    for (const { point, length, delay } of dustPaths) {
      const samples = Math.round(length * 7.4);
      for (let j = 0; j < samples; j++) {
        const s = (j + fx.rand.next()) / samples;
        const [x, y] = point(s);
        const angle = phase + fx.rand.next() * Math.PI * 2;
        const drift = spread * motion;
        const reach = (0.22 + 0.78 * fx.rand.next()) * drift;
        const px = radius * x, py = radius * y;
        const start: Point = [px * (1 - motion) + radius * 1.58 * reach * Math.cos(angle),
          py * (1 - motion) + radius * 1.24 * reach * Math.sin(angle)];
        const birth = fx.rand.next() * 0.28;
        const life = 2.56 + fx.rand.next() * 0.36 - birth;
        const arrival = Math.min(0.74, (gather * (0.57 + delay + s * 0.27) - birth) / life);
        const size = grain * radius * (flat ? 0.86 : 0.76 + fx.look.edge) * (0.58 + fx.rand.next() * 0.55);
        fx.sprites({ name: 'dust', sprite: 'mote', at: birth,
          count: count * fx.intensity * length / (total * samples), life,
          from: { shape: 'disc', at: start, r: radius * drift * 0.26 },
          depthOffset: radius * (0.18 + 0.14 * drift),
          dir: 0.3 * Math.sin(angle), spread: 1.5, speed: [0.12 * drift, 0.52 * drift], drag: 1.3,
          pull: { to: [px, py], over: u => 0.984 * smooth(u / arrival) * (1 - motion * 0.38 * smooth((u - 0.76) / 0.23)) },
          size: [size * 0.56, size], sizeOver: keys([0,0],[0.1,1],[arrival,0.82],[0.77,0.7],[0.87,0.86],[0.98,0]),
          alphaOver: u => smooth((0.97 - u) / 0.12),
          color: j % 3 === 0 ? ['accent','primary','accent'] : j % 3 === 1 ? ['secondary','accent','core'] : ['primary','secondary','primary'],
          glow: 0.22,
        });
      }
    }
    fx.sound('sweep', { volume: 0.26, pitch: 0.83 });
  },
});

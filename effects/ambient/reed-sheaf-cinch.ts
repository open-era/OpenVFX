import { defineEffect } from '../../core/index.ts';

const dur = 1.65;
const strand = { dur, head: (u: number) => 1 - smooth((u - 0.89) / 0.07), tail: 0, taper: () => 1, glow: 0 };
function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.reed-sheaf-cinch',
  title: 'Straw band tightening around reeds',
  category: 'ambient',
  use: 'Play at the waist of a freshly gathered sheaf as a harvester ties it for storage.',
  find: {
    en: ['straw band tightening around reeds', 'tie a sheaf', 'bind rushes with straw', 'cinch a reed bundle', 'harvest binding'],
    zh: ['草绳收紧捆住芦苇', '扎芦苇束', '收割捆扎', '稻草绑带'],
  },
  events: ['ui.confirm'], timing: 'once', duration: dur, extent: 1.86, extentMax: 2.32,
  kind: 'cord', objects: ['reeds', 'blades'],
  params: {
    count: { default: 9, min: 6, max: 12, about: 'Number of cut reeds held in the band.' },
    length: { default: 1.56, min: 1.18, max: 1.94, about: 'Reach of the longest stems above the tie.' },
    spread: { default: 0.88, min: 0.65, max: 1.16, about: 'Half span of the untied stems.' },
    radius: { default: 0.39, min: 0.29, max: 0.5, about: 'Radius of the bound waist.' },
    width: { default: 0.115, min: 0.08, max: 0.16, about: 'Thickness of each twisted straw course.' },
    pull: { default: 0.52, min: 0.35, max: 0.65, about: 'Fraction of the play at which the knot catches.' },
    tails: { default: 0.72, min: 0.45, max: 1, about: 'Length of straw pulled past the knot.' },
  },
  variants: {
    rushes: { about: 'A small handful of green rushes bound with a single quick tug.', speed: 1.35,
      params: { count: 6, length: 1.24, radius: 0.3, spread: 0.68, width: 0.085 }, parts: { reeds: { colors: ['#9dbd52', '#386a49', '#d9e997'] } } },
    harvest: { about: 'A wide sheaf of ripe stalks with an extra heavy binding.', params: { count: 12, spread: 1.15, width: 0.155, radius: 0.49 },
      colors: ['#edb64f', '#99502d', '#ffec96', '#fff9ce'] },
    longTie: { about: 'A slow draw leaves two long split ends dangling over tall reeds.', speed: 0.78, params: { tails: 1, length: 1.93, pull: 0.64, width: 0.09 } },
  },
  build(fx) {
    const { count, length, spread, radius, width, pull, tails } = fx.p as Record<'count' | 'length' | 'spread' | 'radius' | 'width' | 'pull' | 'tails', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * Math.PI * 2;
    const size = (u: number) => k * (0.74 + 0.26 * smooth(u / 0.13)) * (1 - smooth((u - 0.77) / 0.21));
    const tension = (u: number) => {
      const t = u / pull;
      if (calm) return 0.36 + 0.64 * smooth(t);
      return 0.35 * smooth((t - 0.14) / 0.4) + 0.71 * smooth((t - 0.57) / 0.43) - 0.06 * smooth((t - 1) / 0.16);
    };
    const waist = (u: number) => radius + (spread - radius) * (1 - tension(u));
    const loop = (u: number) => waist(u) + 0.06 + 0.29 * (1 - tension(u));
    // A tilted view of the sheaf: z points toward the viewer. Split each turn at its silhouettes.
    const project = (x: number, y: number, z: number, u: number): [number, number] => {
      const a = size(u);
      return [a * (x + 0.085 * y), a * (y - 0.26 * z)];
    };
    const n = Math.round(count);
    const stalks = Array.from({ length: n }, (_, i) => {
      const lane = 2 * i / (n - 1) - 1;
      const depth = (i % 2 ? 0.64 : -0.54) * Math.sqrt(1 - lane * lane) + 0.12 * fx.rand.next();
      const top = length * (0.79 + 0.26 * fx.rand.next() - 0.09 * Math.abs(lane));
      const base = -length * (0.74 + 0.19 * fx.rand.next());
      const bow = 0.16 * (fx.rand.next() - 0.5);
      return { lane, depth, top, base, bow, i };
    }).sort((a, b) => a.depth - b.depth);
    for (const front of [false, true]) {
      if (front) {
        for (const { lane, depth, top, base, bow, i } of stalks) {
          const stem = (s: number, u: number, dx = 0, dy = 0) => {
            const y = base + (top - base) * s;
            const h = y / length;
            const flare = Math.abs(h) ** 1.6 * (y > 0 ? 0.42 : 0.24);
            const r = waist(u) + flare * (0.42 + 0.58 * tension(u));
            return project(lane * r + bow * h + dx, y + dy, depth * r, u);
          };
          const thick = (0.133 + 0.05 * radius) * Math.sqrt(9 / n);
          fx.ribbon({ ...strand, name: 'reeds', segments: 5, path: (s, u) => stem(s, u),
            width: u => thick * size(u), taper: s => 1.05 - 0.32 * s,
            color: i % 2 ? ['secondary', 'primary', 'secondary', 'primary'] : ['primary', 'secondary', 'primary', 'accent'] });
          fx.ribbon({ ...strand, name: 'reeds', segments: 5, path: (s, u) => stem(s, u, -thick * 0.23),
            width: u => 0.22 * thick * size(u), color: ['accent', 'primary', 'core'] });
          const side = lane < 0 ? -1 : 1;
          const joint = 0.63 + 0.11 * Math.sin(phase + i * 4);
          if (Math.abs(lane) > 0.45 || i === Math.floor(n / 2)) {
            fx.ribbon({ ...strand, name: 'blades', segments: 5, color: ['secondary', 'primary', 'accent'],
              path: (s, u) => stem(joint, u, side * s * (0.23 + 0.25 * s), length * s * (0.68 - 0.36 * s)),
              width: u => 0.13 * size(u), taper: s => (0.35 + 2.7 * s) * (1 - s) });
          }
          if (i % 3 === 1) {
            fx.ribbon({ ...strand, name: 'blades', segments: 5, path: (s, u) => stem(0.865 + 0.135 * s, u),
              width: u => 0.21 * size(u), taper: s => 1 - (2 * s - 1) ** 6, color: ['secondary', 'accent', 'primary'] });
          }
        }
      }
      for (let j = -1; j <= 1; j++) {
        const turn = (s: number, u: number, fibre: number) => {
          const a = Math.PI * s;
          const r = loop(u);
          const x = -r * Math.cos(a);
          const z = (front ? 1 : -1) * r * Math.sin(a);
          const twist = phase + 15 * x + tension(u) * 5 + j * 2;
          return project(x, 0.09 * x + width * (0.84 * j + fibre * Math.sin(twist)), z + width * fibre * Math.cos(twist), u);
        };
        fx.ribbon({ ...strand, name: 'band', segments: 14, path: (s, u) => turn(s, u, 0),
          width: u => 1.42 * width * size(u), color: front ? ['secondary', 'gold', 'gold', 'secondary'] : ['secondary', 'primary', 'secondary'] });
        if (front) {
          for (const f of [-1, 1]) {
            fx.ribbon({ ...strand, name: 'band', segments: 20, path: (s, u) => turn(s, u, 0.32 * f),
              width: u => 0.28 * width * size(u), color: f > 0 ? 'accent' : 'core' });
          }
        }
      }
    }
    for (const d of [-1, 1]) {
      const end = (s: number, u: number, split: number) => {
        const t = tension(u);
        const reach = tails * (0.32 + 0.68 * t);
        const flick = calm ? 0 : 0.36 * Math.sin(Math.PI * smooth((u - pull + 0.1) / 0.23));
        const curl = (0.19 + 0.08 * d) * Math.sin(Math.PI * s) * t;
        return project(0.19 * loop(u) + d * s * reach * (0.68 + flick + split * s + curl),
          -reach * s * (0.55 + 0.34 * s - flick + d * 0.13 + split), loop(u) + 0.07 + 0.1 * s, u);
      };
      for (const split of [-0.08, 0, 0.08]) {
        fx.ribbon({ ...strand, name: 'knot', segments: 5, path: (s, u) => end(s, u, split),
          width: u => width * (split === 0 ? 0.83 : 0.34) * size(u), taper: s => 1 - 0.78 * s ** 3,
          color: split === 0 ? 'gold' : split > 0 ? 'accent' : 'core' });
      }
      fx.ribbon({ ...strand, name: 'knot', segments: 5, width: u => 1.13 * width * size(u),
        path: (s, u) => project(0.19 * loop(u) + (2 * s - 1) * width, d * (2 * s - 1) * width * 1.58, loop(u) + 0.1, u),
        color: ['secondary', 'gold', 'core', 'gold', 'secondary'] });
    }
    fx.field({ name: 'chaff', sprite: 'shard', at: pull * dur, emit: 0.055, count: 14 * fx.intensity,
      from3d: { shape: 'box', at: [0.08, -0.12, radius], w: radius * 2.2, h: width * 2, d: radius }, life: [0.26, 0.46],
      size: [0.042, 0.069], aspect: [1.6, 3.3], spin: [-9, 9], speed: calm ? 0.8 : [2.1, 3.6], gravity: 4, drag: 1.6,
      sizeOver: u => 1 - u * u, color: ['core', 'gold', 'accent'], glow: 0 });
    fx.sound('whoosh', { at: pull * dur * 0.62, volume: 0.35 });
    fx.sound('hit', { at: pull * dur, volume: 0.23 });
  },
});

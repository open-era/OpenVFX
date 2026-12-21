import { clamp01, defineEffect, fade } from '../../core/index.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'weather.rain-stitch',
  title: 'Rain stitching a gap',
  category: 'weather',
  use: 'Place along the middle of a torn floor seam as falling rain draws the two lips together with crossed water threads.',
  find: {
    en: ['rain strands stitching a gap', 'rainwater lacing a fissure', 'water threads sewing a rift shut', 'crossed liquid stitches', 'rain mending a crack'],
    zh: ['雨丝缝合裂缝', '雨水交叉缝合', '水线缝补裂隙', '雨滴织成水线'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2, extent: 2.35, extentMax: 3.05,
  elemental: true, kind: 'cord', objects: [],
  params: {
    length: { default: 3.7, min: 2.6, max: 4.9, about: 'Length of the seam along the ground.' },
    gap: { default: 1.8, min: 1.2, max: 2.35, about: 'Distance between wet edges before the stitches pull tight.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of crossed pairs of water threads.' },
    width: { default: 0.094, min: 0.066, max: 0.128, about: 'Thickness of each strand of water.' },
    pull: { default: 0.38, min: 0.12, max: 0.58, about: 'Fraction of the opening closed behind the leading stitch.' },
    speed: { default: 1, min: 0.78, max: 1.45, about: 'Speed of the stitching front along the tear.' },
    rain: { default: 112, min: 48, max: 190, about: 'Number of falling drops feeding the laces.' },
    splash: { default: 0.18, min: 0.12, max: 0.26, about: 'Radius of the ripples where the threads enter the edges.' },
  },
  variants: {
    downpour: { about: 'Heavy rain ties thick, quick stitches across a wide breach.', params: { rain: 190, gap: 2.3, width: 0.125, count: 4, speed: 1.4, splash: 0.25 } },
    drizzle: { about: 'A few slender threads slowly draw a short split together.', params: { rain: 49, length: 2.7, gap: 1.3, width: 0.07, count: 3, speed: 0.82 }, colors: ['#6ed9f2', '#3476b4', '#c6f7fa'] },
    fineSeam: { about: 'Closely spaced laces cinch a long tear almost shut.', params: { length: 4.85, count: 7, pull: 0.57, width: 0.078, splash: 0.13 } },
  },
  build(fx) {
    const { length, gap, count, width, pull, speed, rain, splash } = fx.p as Record<
      'length' | 'gap' | 'count' | 'width' | 'pull' | 'speed' | 'rain' | 'splash', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(0, Math.PI * 2);
    const pitch = length / n;
    const w = width * k * (1.22 + 0.1 * fx.look.solid);
    const drop = k * (fx.look.theme.pixel > 0 ? 0.042 : 0.063);
    const pace = 0.39 / speed;
    const start = (s: number) => 0.105 + pace * s;
    const finish = (s: number, u: number) => 1 - smooth((u - 0.7 - 0.11 * s) / 0.12);
    // Each stitch and both lips sample the same travelling tension front, even between pins.
    function lip(s: number, side: number, u: number): [number, number] {
      const tension = smooth((u - start(s) - 0.09) / 0.15);
      const bend = Math.sin(9 * s + phase) * 0.095 + Math.sin(23 * s - phase) * 0.045;
      const serration = 0.045 * Math.cos(2 * Math.PI * s * n) + 0.035 * Math.sin(31 * s + side * phase);
      const opening = gap * 0.5 * (1 - pull * tension * (calm ? 0.45 : 1));
      return [length * (s - 0.5), bend + side * (opening + serration)];
    }

    // Split the shower along the two banks, leaving the opening clear until the threads cross it.
    for (const side of [-1, 1]) {
      for (let i = 0; i <= n; i++) {
        const [x, z] = lip(i / n, side, 0);
        const y = fx.rand.range(1.46, 1.72);
        const r = Math.min(0.28, pitch * 0.4);
        fx.sprites({
          name: 'rain', sprite: 'spark', count: rain * fx.intensity / (2 * (n + 1)), emit: 1.23, life: 0.46,
          from: { shape: 'disc', r, at: [x, y] },
          flight: { from3d: { shape: 'sphere', r, at: [x, y, z] }, flowZ: 0.09 },
          gravity: calm ? 12 : 21, dir: -1.49, spread: 0.08, speed: 0,
          size: [drop * 0.64, drop], aspect: calm ? [2, 3] : [3.5, 5.8], rot: -1.49,
          sizeOver: fade(0.17, 0.24), color: ['primary', 'accent', 'primary'], alpha: 0.91, glow: 0.4,
        });
      }
      fx.ribbon({
        name: 'wetEdges', space: 'ground', segments: 48,
        path: (s, u) => lip(s, side, u), head: u => smooth(u / 0.17), tail: u => smooth((u - 0.81) / 0.16),
        width: u => w * 1.62 * smooth(u / 0.07) * (1 - smooth((u - 0.83) / 0.13)),
        taper: s => (0.54 + 0.46 * Math.sin(Math.PI * s)) * (0.87 + 0.13 * Math.cos(n * 6.283 * s)),
        color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0.24,
      });
    }
    for (let i = 0; i < n; i++) {
      const when = start(i / n);
      const bow = fx.rand.range(0.15, 0.32) * pitch;
      for (const side of [-1, 1]) {
        const birth = when + (side === 1 ? 0.035 : 0);
        const run = (u: number) => smooth((u - birth) / (calm ? 0.17 : 0.11));
        const thread = (s: number, u: number): [number, number] => {
          const [x0, y0] = lip(i / n, side, u);
          const [x1, y1] = lip((i + 1) / n, -side, u);
          const loose = 1 - smooth((u - birth - 0.07) / 0.15);
          const arc = side * bow * Math.sin(Math.PI * s) * (0.22 + loose);
          return [x0 + (x1 - x0) * s + arc, y0 + (y1 - y0) * s];
        };
        fx.ribbon({
          name: 'stitches', space: 'ground', path: thread, segments: 9, head: run,
          tail: u => 1 - finish(i / n, u),
          width: u => w * smooth((u - birth) / 0.04) * finish(i / n, u),
          taper: s => 0.8 + 0.4 * Math.cos(s * Math.PI) ** 2,
          color: side === 1 ? ['accent', 'primary', 'accent'] : ['primary', 'secondary', 'primary'], glow: 0.52,
        });
        // A short meniscus moves with the advancing tip, rather than drifting like a free particle.
        fx.ribbon({
          name: 'beads', space: 'ground', path: thread, segments: 3, head: run,
          tail: u => Math.max(0, run(u) - 0.15 * (1 - smooth((u - birth - 0.105) / 0.1))),
          width: u => w * 1.6 * smooth((u - birth) / 0.045) * (1 - smooth((u - birth - 0.105) / 0.1)),
          taper: s => 0.75 + 0.25 * Math.cos(2 * Math.PI * s), color: ['accent', 'core'], glow: 0.66,
        });
      }
    }
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const at = start(s) + 0.025;
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'ripples', space: 'ground', segments: 10,
          path: (t, u) => {
            const [x, y] = lip(s, side, u);
            const a = 2 * Math.PI * t;
            const r = splash * k * (0.76 - 0.31 * smooth((u - at - 0.07) / 0.125));
            return [x + r * Math.cos(a), y + r * Math.sin(a)];
          },
          head: u => smooth((u - at) / 0.07), tail: u => 1 - finish(s, u),
          width: u => splash * k * 0.34 * smooth((u - at) / 0.05) * finish(s, u),
          taper: t => 0.88 + 0.12 * Math.cos(2 * Math.PI * t),
          color: ['accent', 'primary', 'accent'], glow: 0.36,
        });
      }
    }
    fx.sound('rain', { volume: 0.46, pitch: 0.96 });
  },
});

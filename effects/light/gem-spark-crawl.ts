import { defineEffect, keys, TAU } from '../../core/index.ts';
import { cutJewel, jewelGeometry, jewelSpark } from '../../shapes/gem-spark-crawl.ts';

type Point = readonly [number, number, number];

// A closed route, measured along the stone rather than by vertex index. This keeps the
// small crown facets from taking as long to cross as the whole face of the stone.
function route(points: Point[]) {
  const ends = [0];
  for (let i = 0; i < points.length; i++) {
    const [x, y, z] = points[i]!;
    const [a, b, c] = points[(i + 1) % points.length]!;
    ends.push(ends[i]! + Math.hypot(x - a, y - b, z - c));
  }
  return (turn: number, scale: number): Point => {
    const distance = (turn - Math.floor(turn)) * ends[points.length]!;
    let i = 0;
    while (i + 1 < points.length && distance > ends[i + 1]!) i++;
    const f = (distance - ends[i]!) / (ends[i + 1]! - ends[i]!);
    const [x, y, z] = points[i]!;
    const [a, b, c] = points[(i + 1) % points.length]!;
    return [(x + (a - x) * f) * scale, (y + (b - y) * f) * scale, (z + (c - z) * f) * scale];
  };
}

export default defineEffect({
  id: 'light.gem-spark-crawl',
  title: 'Colored sparks crawling across a gem',
  category: 'light',
  use: 'Play over the center of a newly revealed jewel as sparks trace its facets, or hide the gem to light up your own stone.',
  find: {
    en: ['colored sparks crawling across gem', 'sparkling cut diamond', 'jewel facet glints', 'prismatic gem trails', 'magic gemstone sparkle'],
    zh: ['彩色火花沿宝石表面游走', '钻石切面闪光', '宝石流光', '宝石闪烁'],
  },
  events: ['pickup.gem', 'reward.big'],
  timing: 'once', duration: 3, extent: 1.58, extentMax: 2.42, center: [0, 1],
  kind: 'pathpulse', objects: ['gem'], elemental: true,
  params: {
    radius: { default: 1.25, min: 0.85, max: 1.65, about: 'Half-size of the cut and its spark routes in units.' },
    table: { default: 0.54, min: 0.36, max: 0.72, about: 'Half-width of the flat top relative to the cut.' },
    seam: { default: 0.36, min: 0.24, max: 0.52, about: 'Spacing of the two facet ridges that meet at the tip.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of separate sparks running around the stone.' },
    speed: { default: 1.08, min: 0.45, max: 1.8, about: 'Circuits of the main facet during the reveal.' },
    flare: { default: 0.22, min: 0.14, max: 0.31, about: 'Reach of the spark rays relative to the stone.' },
    tail: { default: 0.105, min: 0.045, max: 0.19, about: 'Fraction of a circuit left glowing behind each spark.' },
  },
  variants: {
    ruby: { about: 'Three broad gold sparks linger on a wide ruby.', colors: ['#ff5474', '#800835', '#ffbe45', '#fff6cb'], params: { count: 3, speed: 0.54, table: 0.71, flare: 0.29 } },
    storm: { about: 'Fine violet tracers race over a narrow blue stone.', colors: ['#53caff', '#27228b', '#fa70ff', '#faffff'], params: { count: 8, flare: 0.16, tail: 0.15, speed: 1.65, table: 0.4 } },
    mint: { about: 'Short bright glints catch on the close-set facets of a small green jewel.', colors: ['#45ffa7', '#056456', '#d5f754', '#fffed9'], params: { radius: 0.9, seam: 0.24, tail: 0.05, count: 4 } },
    pyrite: { about: 'Quick gold flashes bounce across the broad blocky faces of a rough ore crystal.', colors: ['#c9971a', '#3a2500', '#ffd700', '#fff8cc'], params: { radius: 1.48, table: 0.72, seam: 0.24, count: 8, speed: 1.8, flare: 0.31, tail: 0.045 } },
    prismFlecks: { about: 'Rainbow glints flash in fast prismatic bursts with the jewel hidden, for mineral flecks glittering among broken rock.', colors: ['#ffb02e', '#39d5ff', '#ff4fb8', '#fffbe0'], scale: 0.72, glow: 1.6, params: { radius: 1.65, table: 0.36, seam: 0.52, count: 8, speed: 1.8, flare: 0.31, tail: 0.045 }, parts: { gem: { off: true }, trails: { off: true } } },
    opal: { about: 'Broad red and green bands drift slowly across a pale milky opal stone while the star sparks shrink to faint glints.', colors: ['#ff3030', '#22dd55', '#ff6a55', '#fffaf0'], glow: 1.6, edge: 0.55, params: { radius: 1.35, table: 0.58, seam: 0.42, count: 6, speed: 0.45, flare: 0.31, tail: 0.19 }, parts: { gem: { colors: ['#ffb3a6', '#9cecc0', '#fff6ea', '#ffffff'], brightness: 1.15, glow: 1.3 }, sparks: { size: 0.4, opacity: 0.4 }, trails: { size: 2, glow: 2 } } },
  },
  build(fx) {
    const { radius, table, seam, count, speed, flare, tail } = fx.p as Record<'radius' | 'table' | 'seam' | 'count' | 'speed' | 'flare' | 'tail', number>;
    const calm = !!fx.reduced;
    const open = keys([0, 0], [0.045, 0.78], [0.10, 1], [0.84, 1], [0.89, 0.9], [0.965, 0]);
    const size = (u: number) => radius * open(u);
    const geo = jewelGeometry(table, seam);
    const { left, right, tip, a, b, top, l, r, ba, bl, br, bb } = geo;
    const tracks = [route([left, l, r, right, b, top, a]), route([top, r, tip, l]), route([right, tip, left, ba, bl, br, bb])];
    fx.mesh({
      name: 'gem', geometry: geo.crown, size, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 1.05, emissive: 0.10,
      fallback: {
        shape: cutJewel,
        spec: {
          size, pos: u => [0, geo.lift * size(u)],
          color: 'primary', color2: 'secondary', color3: 'accent',
          p: { table, seam, light: u => calm ? -0.4 : -1.4 + 2.8 * u },
        },
      },
    });
    fx.mesh({
      name: 'gem', geometry: geo.pavilionLeft, size, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 1.15, emissive: 0.08,
      fallback: 'none',
    });
    fx.mesh({
      name: 'gem', geometry: geo.pavilionRight, size, variation: 0,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 1.15, emissive: 0.08,
      fallback: 'none',
    });

    const n = Math.min(8, Math.max(1, Math.round(count * Math.sqrt(fx.intensity))));
    const phase = fx.rand.next();
    for (let i = 0; i < n; i++) {
      const path = tracks[i % 3]!;
      const tint = (['accent', 'primary', 'secondary'] as const)[i % 3]!;
      // Keep sparks on the same circuit spaced apart as they pass the other routes.
      const lane = i % 3;
      const lanes = Math.ceil((n - lane) / 3);
      const start = phase + 0.31 * lane + Math.floor(i / 3) / lanes + 0.035 * fx.rand.next();
      const travel = speed * [1, -0.88, 0.76][lane]!;
      const turn = (u: number) => start + (calm ? 0.012 * Math.sin(TAU * u) : travel * u);
      const wave = (u: number) => 0.5 + 0.5 * Math.sin(TAU * (start + u * (calm ? 1 : 4 + i % 3)));
      const weight = flare * (0.8 + 0.4 * fx.rand.next()) / Math.sqrt(Math.max(1, n / 6));
      const shine = (u: number) => size(u) * weight * (0.85 + 0.63 * wave(u) ** 2);
      // Extra sparks are small satellites; leave gaps between the five main tails.
      if (i < 5) fx.ribbon({
        name: 'trails', segments: 18,
        tail: keys([0, 1], [0.09, 0], [0.82, 0], [0.93, 1]),
        alpha: keys([0, 0], [0.07, 1], [0.85, 1], [0.93, 0]),
        path: (s, u) => path(turn(u) - (1 - s) * Math.sign(travel) * tail * (calm ? 0.4 : 1), size(u)),
        width: u => size(u) * weight * (0.29 + 0.11 * wave(u)), taper: s => s ** 0.68,
        color: ['secondary', tint, tint, 'core'], glow: 0.28,
      });
      fx.shape(jewelSpark, {
        name: 'sparks', pos: u => path(turn(u), size(u)), size: shine,
        rot: u => 0.12 + 0.28 * wave(u), color: tint, color2: 'core', glow: 0.48,
        p: { pinch: fx.look.solid > 0 ? 0.26 : 0.19 },
      });
    }
    fx.sound('hit', { at: 0.11, volume: 0.16, pitch: 1.8 });
  },
});

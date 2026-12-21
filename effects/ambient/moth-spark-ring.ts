import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { mothThread, sparkMoth } from '../../shapes/spark-moth.ts';

const phase = (t: number, start: number, end: number): number =>
  ease.smooth(Math.max(0, Math.min(1, (t - start) / (end - start))));
const polar = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

export default defineEffect({
  id: 'ambient.moth-spark-ring',
  title: 'Glowing moths form a spark ring',
  category: 'ambient',
  use: 'Place at the centre of a woodland blessing as luminous moths gather and stitch a circle of sparks around it.',
  find: {
    en: ['glowing moths forming spark ring', 'moths gather into a circle', 'fluttering moths weave a halo', 'luminous insect wreath', 'swarm draws a spark ring'],
    zh: ['发光飞蛾聚成火花环', '飞蛾围成光圈', '光蛾聚集', '虫群编织光环'],
  },
  events: ['debuff.clear'], timing: 'once', duration: 2.4,
  extent: 2.85, extentMax: 3.85, elemental: true, kind: 'flock', objects: [],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of moths sharing the circle.' },
    radius: { default: 1.38, min: 1.05, max: 1.92, about: 'Radius of the completed spark ring in units.' },
    wingSize: { default: 0.44, min: 0.3, max: 0.55, about: 'Half span of each moth with its wings open.' },
    approach: { default: 0.98, min: 0.4, max: 1.38, about: 'How far the outer moths fly to reach the ring.' },
    gather: { default: 0.38, min: 0.24, max: 0.46, about: 'Share of the flight spent gathering before tracing the circle.' },
    flutter: { default: 4.2, min: 2, max: 6, about: 'Wing beats per second in flight.' },
    width: { default: 0.084, min: 0.04, max: 0.125, about: 'Thickness of the luminous thread between sparks.' },
    sparks: { default: 68, min: 28, max: 115, about: 'Number of sparks shed along the arcs as the moths draw them.' },
  },
  variants: {
    moonGarden: {
      about: 'Four broad silver moths slowly trace a fine blue circle for a moonlit shrine.',
      colors: ['#b1edff', '#5366d9', '#fff2bd', '#f0fffd'], speed: 0.8,
      params: { count: 4, wingSize: 0.55, flutter: 2.2, width: 0.04, sparks: 38 },
    },
    fireDance: {
      about: 'A quick swarm draws a wide gold ring that sheds a shower of cinders.',
      colors: ['#ffb02d', '#ed4624', '#ffef76', '#fffad2'], speed: 1.3,
      params: { count: 10, radius: 1.78, wingSize: 0.35, gather: 0.27, sparks: 112, width: 0.095 },
    },
    bud: {
      about: 'A compact pink wreath gathers around the target for a gentle cleanse.',
      colors: ['#db3189', '#632697', '#15956d', '#fff0ad'], scale: 0.94,
      params: { radius: 1.19, count: 6, approach: 0.46, flutter: 3, wingSize: 0.5, sparks: 48 },
    },
    constellation: {
      about: 'Small bright thread specks stitch a glowing star-map circle on their own, with no moths in sight.',
      colors: ['#fff2b0', '#7fe3ff', '#ffc65c', '#ffffff'],
      glow: 1.5, density: 1.6, particleSize: 1.1, saturation: 1.15,
      params: { count: 5, radius: 1.42, approach: 0.5, gather: 0.24, flutter: 2.2, width: 0.115, sparks: 115 },
      parts: { moths: { off: true }, thread: { opacity: 0.55 }, sparks: { size: 1.45 }, pollen: { density: 1 } },
    },
  },
  build(fx) {
    const { count, radius, wingSize, approach, gather, flutter, width, sparks } = fx.p as Record<
      'count' | 'radius' | 'wingSize' | 'approach' | 'gather' | 'flutter' | 'width' | 'sparks', number>;
    const calm = fx.reduced === true;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.angle();
    const sector = TAU / n;
    const seal = gather + 0.245;
    const duration = fx.duration;
    const r = radius * k;
    const thickness = width * k * (fx.look.solid > 0 ? 1.18 : 1);
    const trace = (u: number): number => phase(u, gather, seal);
    const thread = keys([0, 0], [gather, 0], [gather + 0.05, 0.76], [seal, 1.35], [seal + 0.09, 0.9], [0.85, 0.6], [0.91, 0]);

    // Each moth draws exactly the distance to the next one's starting point.
    const quad = r / 0.78;
    fx.shape(mothThread, {
      name: 'thread', dur: duration, size: u => u > gather && u < 0.89 ? quad : 0,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.75,
      p: { count: n, offset: start, head: trace, tail: u => phase(u, seal + 0.065, 0.89),
        width: u => Math.max(0.0001, thickness * thread(u) / quad) },
    });
    for (let i = 0; i < n; i++) {
      const a = start + i * sector;
      const glint = (seal - 0.12 + 0.08 * fx.rand.next()) * duration;
      fx.sprites({
        name: 'sparks', sprite: 'flare', count: 1, at: glint, life: 0.61,
        from: { shape: 'point', at: polar(a + sector * 0.5, r) },
        size: (0.21 + width * 0.8) * k / fx.look.chunk, rot: a, spin: calm ? 0 : 1.7,
        sizeOver: keys([0, 0], [0.23, 1], [0.48, 0.56], [0.68, 0.82], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.92,
      });
    }

    // Each stitch glints when the wing reaches it. The loose dust can drift off the thread.
    const stitches = Math.max(3, Math.round(sparks / (n * 1.8)));
    for (let j = 0; j < stitches; j++) {
      for (let i = 0; i < n; i++) {
        const s = (j + 0.32 + 0.36 * fx.rand.next()) / stitches;
        const at = (gather + (seal - gather) * s) * duration;
        const a = start + (i + ease.smooth(s)) * sector;
        const bright = j === Math.floor(stitches / 2);
        fx.sprites({
          name: 'sparks', at, sprite: bright ? 'flare' : 'spark', count: sparks * fx.intensity / (stitches * n),
          from: { shape: 'point', at: polar(a, r) }, life: [0.37, 0.63],
          dir: a, spread: 4.6, speed: calm ? 0.08 : [0.35 * k, 1.61 * k], drag: 2.2,
          size: bright ? [0.105 * k, 0.17 * k] : [0.056 * k, 0.089 * k],
          sizeOver: keys([0, 0.35], [0.12, 1], [0.44, 0.78], [1, 0]),
          color: ['core', 'accent', 'primary'], glow: 0.94,
        });
      }
    }
    fx.sprites({
      name: 'pollen', at: seal * duration, sprite: 'mote', count: sparks * fx.intensity * 0.7,
      from: { shape: 'ring', r }, life: [0.26, 0.64], speed: calm ? 0.06 : [0.12 * k, 1.55 * k],
      drag: 2.2, spread: 1.9, gravity: 0.5 * k, size: [0.028 * k, 0.067 * k],
      sizeOver: keys([0, 0], [0.18, 1], [0.52, 0.74], [1, 0]), color: ['accent', 'secondary', 'primary'], glow: 0.8,
    });

    for (let i = 0; i < n; i++) {
      const beat = fx.rand.angle();
      const delay = 0.067 * fx.rand.next();
      const bend = (0.3 + fx.rand.next() * 0.67) * (calm ? 0.08 : 1);
      const distance = (i % 3 === 1 ? -0.57 : 0.68 + fx.rand.next() * 0.32) * approach * k * (calm ? 0.12 : 1);
      const spread = Math.min(wingSize, 2.55 * radius / n) * k * (0.93 + 0.13 * fx.rand.next());
      const flight = (u: number): number => 1 - phase(u, delay, gather);
      const angle = (u: number): number => start + sector * (i + (calm ? 0 : trace(u))) - flight(u) * bend;
      const wings = (u: number): number => 0.5 + 0.5 * Math.sin(u * duration * TAU * flutter * (calm ? 0.16 : 1) + beat);
      fx.shape(sparkMoth, {
        name: 'moths', dur: duration,
        pos: u => polar(angle(u), r + flight(u) * (distance + 0.09 * k * Math.sin(beat + u * 21))),
        rot: u => angle(u) + flight(u) * (distance > 0 ? 0.95 : -0.75) - phase(u, seal, seal + 0.12) * 1.15,
        size: u => 1.22 * spread * phase(u, delay, delay + 0.09) * (1 - phase(u, seal + 0.045 + delay, 0.91 + delay)),
        color: i % 3 === 1 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.68,
        p: { open: u => 1 - (calm ? 0.12 : 0.57) * wings(u), shine: u => 0.65 + 0.35 * trace(u) },
      });
    }
    fx.sound('whoosh', { at: gather * duration * 0.45, pitch: 1.44, volume: 0.14 });
    fx.sound('sparkle', { at: seal * duration, pitch: 1.17, volume: 0.3 });
  },
});

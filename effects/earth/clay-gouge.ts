import { defineEffect, ease } from '../../core/index.ts';
import { clayGouge, clayHollow, clayPad } from '../../shapes/clay-gouge.ts';

export default defineEffect({
  id: 'earth.clay-gouge',
  title: 'Carving a curved hollow in clay',
  category: 'earth',
  use: 'Play at the centre of a clay tablet as a sculpting tool scoops out a curved hollow and lifts a shaving.',
  find: {
    en: ['carving curved hollow in clay', 'scoop a groove in wet clay', 'pottery gouge', 'peeling a curled clay shaving', 'sculpting a concave channel'],
    zh: ['在陶泥上挖出弧形凹槽', '泥塑雕刻', '刮出卷曲泥屑', '陶艺挖槽'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.65,
  extent: 1.7,
  extentMax: 2.05,
  kind: 'trace',
  objects: ['clay', 'gouge'],
  params: {
    radius: { default: 1.65, min: 1.2, max: 2, about: 'Size of the clay pad and the carving made on it.' },
    span: { default: 0.49, min: 0.34, max: 0.54, about: 'Half the distance between the ends of the cut on the pad.' },
    bend: { default: 1.04, min: 0.58, max: 1.19, about: 'Angle in radians swept on each side of the low point.' },
    width: { default: 0.16, min: 0.09, max: 0.2, about: 'Breadth of the scoop and its matching blade.' },
    depth: { default: 0.93, min: 0.5, max: 1, about: 'Strength of the shadows along the concave wall.' },
    strokeTime: { default: 0.79, min: 0.53, max: 0.94, about: 'Seconds from first contact to lifting the gouge.' },
    curl: { default: 0.14, min: 0.08, max: 0.19, about: 'Radius of the strip rolling off the blade.' },
    count: { default: 12, min: 4, max: 24, about: 'Number of small ridges pressed up along the two lips of the cut.' },
    thickness: { default: 0.105, min: 0.045, max: 0.2, about: 'Height of the visible side of the clay tablet.' },
  },
  variants: {
    terracotta: { about: 'A broad slow scoop in warm red potting clay.', colors: ['#c66540', '#612f27', '#ffbc83', '#fff1cd'], params: { width: 0.2, strokeTime: 0.92, curl: 0.18 } },
    engraving: { about: 'A fine shallow incision for decorating porcelain.', colors: ['#b3d9dc', '#45667b', '#e2f5eb'], params: { bend: 0.6, width: 0.09, depth: 0.64, count: 4 }, speed: 1.2 },
    deepScoop: { about: 'A short deep thumb-sized hollow with a tight curl and crumbling edges.', params: { span: 0.35, bend: 1.18, width: 0.19, thickness: 0.18, count: 22, curl: 0.1 }, scale: 0.85 },
    soilSlice: {
      about: 'A broad slice of brown soil curls up off the blade as it cuts a shallow furrow.',
      colors: ['#86512b', '#321c10', '#cb9558', '#eef6fc'],
      params: { span: 0.54, bend: 0.58, width: 0.2, depth: 0.78, strokeTime: 0.94, curl: 0.19, count: 21 },
      parts: {
        clay: { off: true }, hollow: { opacity: 0.7 }, shaving: { size: 1.8 }, ridges: { size: 1.45 },
        gouge: { colors: ['#ac7541', '#53331d', '#9aafc2', '#e4f6ff'] },
      },
    },
    dirtFurrow: {
      about: 'A thin furrow cuts across brown soil, then its loose edges fade as the groove closes.',
      colors: ['#935c32', '#2f1c10', '#dda361'],
      stretch: [1, 0.65],
      params: { span: 0.54, bend: 0.58, width: 0.09, depth: 0.98, strokeTime: 0.85, count: 16 },
      parts: { clay: { off: true }, gouge: { off: true }, shaving: { off: true }, hollow: { opacity: 0.74 } },
    },
  },
  build(fx) {
    const { radius, span, bend, width, depth, strokeTime, curl, count, thickness } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const duration = 1.65;
    const start = 0.21;
    const arc = span / Math.sin(bend);
    const unit = (v: number) => Math.min(1, Math.max(0, v));
    const smooth = (v: number) => unit(v) ** 2 * (3 - 2 * unit(v));
    const growth = (u: number) => size * ease.outCubic(unit(u * duration / start)) * (1 - smooth((u * duration - 1.23) / 0.38));
    const progress = (u: number) => smooth((u * duration - start) / strokeTime);
    const point = (cut: number): [number, number] => {
      const a = (2 * cut - 1) * bend;
      const x = arc * Math.sin(a);
      const y = arc * (1 - Math.cos(a)) - 0.21;
      return [(x - y * 0.2) / Math.sqrt(1.04), (y + x * 0.2) / Math.sqrt(1.04)];
    };
    // Back ply sits behind the clay tablet face so the slab has visible thickness from side angles.
    fx.shape(clayPad, {
      name: 'clay', dur: duration, pos: [0, 0, -0.22], facing: 'upright', size: growth,
      color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0,
      p: { thickness, grain: 0.43 },
    });
    fx.shape(clayPad, {
      name: 'clay', dur: duration, pos: [0, 0, -0.06], facing: 'upright', size: growth,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { thickness, grain: 0.43 },
    });
    fx.shape(clayHollow, {
      name: 'hollow', dur: duration, pos: [0, 0, -0.02], facing: 'upright', size: growth,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { cut: progress, bend, span, depth, width },
    });
    const toolScale = (u: number) => smooth((u * duration - 0.09) / 0.14) * (1 - smooth((u * duration - start - strokeTime) / 0.18));
    // Keep the gouge quad tight around its cutting tip so moving pos stays within extent and tilts around the blade.
    const toolQuad = 0.66;
    fx.shape(clayGouge, {
      name: 'gouge', dur: duration, size: u => growth(u) * toolQuad, facing: [0.14, -0.38, 1],
      pos: u => {
        const [px, py] = point(progress(u));
        const g = growth(u);
        return [px * g, (py + 0.09 * (1 - toolScale(u))) * g, 0.01 + 0.12 * (1 - toolScale(u)) * g];
      },
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        x: 0, y: 0,
        reach: u => (0.57 / toolQuad) * toolScale(u),
        breadth: u => ((0.05 + 0.42 * width) / toolQuad) * toolScale(u),
        lean: u => 0.24 + progress(u) * 0.55,
      },
      alpha: u => toolScale(u) > 0.025 ? 1 : 0,
    });
    // Spiral forward off the cutting edge into a 3D coil of shaved clay.
    const roll = (u: number) => smooth(progress(u) / 0.32) * (1 - smooth((u * duration - start - strokeTime - 0.03) / 0.2));
    for (const edge of [true, false]) {
      fx.ribbon({
        name: 'shaving', dur: duration, glow: 0, color: edge ? 'secondary' : ['primary', 'accent', 'primary', 'accent'],
        width: u => width * growth(u) * (edge ? 0.6 : 0.39) * roll(u),
        alpha: u => roll(u) > 0 ? 1 : 0,
        tail: u => smooth((u * duration - start - strokeTime - 0.10) / 0.13),
        taper: s => 1 - 0.47 * s,
        path(s, u) {
          const cut = progress(u);
          const [x, y] = point(cut);
          const g = growth(u);
          const a = s * (3.9 + cut * 5.4);
          const r = curl * roll(u);
          const coil = r * (1 - s * 0.81);
          const z = 0.01 + r * 1.15 * smooth(s * 2.5) + s * r * 1.65 + Math.sin(a) * coil * 0.65 + (edge ? -0.012 : 0.012);
          return [(x + Math.sin(a) * coil + r * 0.58 * smooth(s * 4)) * g, (y + r - Math.cos(a) * coil) * g, z * g];
        },
      });
    }
    // Interrupted beads of displaced clay stand slightly raised along the outside lips.
    for (const side of [-1, 1]) {
      const n = Math.max(2, Math.round(count * fx.intensity / 2));
      const phase = side * 0.23;
      fx.ribbon({
        name: 'ridges', dur: duration, glow: 0, color: side > 0 ? ['accent', 'primary', 'accent'] : ['secondary', 'primary', 'secondary'],
        width: u => growth(u) * width * 0.32 * smooth(progress(u) * 6),
        head: progress,
        tail: u => smooth((u * duration - 1.23) / 0.26),
        alpha: u => 1 - smooth((u * duration - 1.23) / 0.26),
        taper: s => smooth((Math.sin((s * n + phase) * Math.PI * 2) - 0.03) * 1.3) * Math.sin(Math.PI * s),
        path(s, u) {
          const [x, y] = point(s);
          const g = growth(u);
          const a = (2 * s - 1) * bend + Math.atan(0.2);
          const offset = side * width * (0.64 + 0.36 * Math.sin(2.82 * s)) * 1.28;
          const z = 0.02 + 0.025 * Math.sin(Math.PI * s);
          return [(x - Math.sin(a) * offset) * g, (y + Math.cos(a) * offset) * g, z * g];
        },
      });
    }
    fx.sound('hit', { at: start });
  },
});

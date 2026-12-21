import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Paint, Vec3 } from '../../core/types.ts';

type Param = 'span' | 'depth' | 'columns' | 'thread' | 'band' | 'sag' | 'flutter' | 'cycles' | 'folds';
const duration = 1.8;
const tau = 2 * Math.PI;

function build(fx: Fx<Param>) {
  const { span, depth, columns, thread, band, sag, flutter, cycles, folds } = fx.p as Record<Param, number>;
  const phase = fx.rand.angle();
  const echo = fx.rand.range(0.17, 0.32);
  const k = Math.sqrt(fx.intensity);
  const amplitude = flutter * Math.min(1, depth / 1.65) * (fx.reduced ? 0.14 : 1);
  const calm = fx.reduced ? 0.25 : 1;
  const beats = cycles * (fx.reduced ? 0.24 : 1);
  const draw = keys([0, 0.82], [0.05, 1], [0.78, 1], [0.85, 0.84], [0.94, 0], [1, 0]);
  const close = keys([0, 1], [0.94, 1], [0.95, 0], [1, 0]);
  const strands = Math.round(columns);
  const rows = Math.max(3, Math.round(strands * depth / (2 * span)));
  const cord = thread * (fx.look.theme.pixel > 0 ? 1.45 : 1 + 0.18 * fx.look.solid);

  // One surface for the cloth and the knots, in space: pinned at both posts
  // (s = 0 and 1) and billowing toward the viewer in z with a travelling
  // ripple as deep as the height swell. The anchoring cord at the foot stays
  // still; the top catches a gust and a smaller wave reflected off the post.
  function surface(s: number, d: number, u: number): Vec3 {
    const x = s * 2 - 1;
    const free = 1 - x * x;
    const t = tau * beats * u;
    const a = tau * folds * s + phase;
    const gust = (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 3))) * (1 - u ** 2);
    const lift = amplitude * free * (1 - d) ** 1.35 * gust;
    const wave = Math.sin(a - t - 1.1 * d) + echo * Math.sin(1.4 * a + 0.74 * t);
    const belly = free * (0.24 + 0.74 * d) * (0.2 + 0.42 * gust * calm);
    const swell = 0.46 * free * gust * calm * (0.4 + 0.6 * d)
      * (Math.sin(a - t - 1.05 * d) + 0.55 * echo * Math.sin(1.4 * a + 0.74 * t));
    return [span * x + lift * d * Math.cos(a - t), sag * (x * x + d * free * 0.6) - depth * d + lift * wave, belly + swell];
  }

  function strip(name: string, color: Paint, width: number, segments: number,
    point: (s: number, u: number) => Vec3) {
    fx.ribbon({ name, color, dur: duration, segments, glow: 0, head: close, tail: 0, taper: () => 1,
      width: u => width * k * draw(u),
      path(s, u) {
        const [x, y, z] = point(s, u);
        const size = k * draw(u);
        return [x * size, y * size, z * size];
      },
    });
  }

  for (let i = 1; i < strands; i++) {
    strip('mesh', 'secondary', cord, 8, (d, u) => surface(i / strands, d, u));
  }
  for (let i = 1; i <= rows; i++) {
    strip('mesh', i === rows ? 'primary' : ['secondary', 'primary', 'secondary'], cord * (i === rows ? 1.55 : 1), 30,
      (s, u) => surface(s, i / rows, u));
  }
  for (const side of [-1, 1]) {
    strip('posts', 'secondary', band * 0.69, 2, s => [side * span, sag + band - s * (depth + 2.3 * band), -0.08]);
    strip('posts', 'primary', band * 0.26, 2, s => [side * (span - band * 0.12), sag + band - s * (depth + 2.2 * band), 0.08]);
    strip('posts', 'accent', band * 0.82, 2, s => [side * span, sag + band * (1.06 - 0.6 * s), 0.14 - 0.28 * s]);
  }

  // The folded underside rolls into view just behind each crest. Both hems
  // converge on the same fittings at the posts, even when the gust is strongest.
  function hem(s: number, u: number): Vec3 {
    const [x, y, z] = surface(s, 0, u);
    const roll = Math.cos(tau * (folds * s - beats * u) + phase);
    const twist = Math.sin(Math.PI * s) * (1 - u) * amplitude;
    return [x, y - band * (0.42 + 0.62 * twist * roll),
      z + band * Math.sin(Math.PI * s) * (0.35 + 1.6 * twist * roll)];
  }
  strip('binding', 'primary', band * 1.26, 48, (s, u) => surface(s, 0, u));
  strip('binding', 'accent', band * 0.51, 48, hem);
  strip('tape', fx.recoloured('tape', true) ? 'primary' : 'core', band, 48, (s, u) => surface(s, 0, u));
  for (const side of [-1, 1]) {
    strip('binding', 'accent', band * 0.36, 2, s => [side * span, sag + band * (s - 0.5), 0.09]);
  }
  fx.sound('whoosh', { pitch: 1.26, volume: 0.18 });
}

export default defineEffect({
  id: 'wind.net-tape-flutter', category: 'wind', title: 'Fluttering white net tape',
  use: 'Place at the midpoint of a court net’s top band when a breeze or a grazing shot sets the tape fluttering.',
  find: {
    en: ['fluttering white net tape', 'tennis net top band rippling', 'volleyball net flutter', 'badminton net cord shaking', 'wind across a sports net'],
    zh: ['球网上沿白带飘动', '网球网白边颤动', '排球网上带起伏', '羽毛球网随风抖动'],
  },
  timing: 'once', duration, extent: 2.85, extentMax: 3.65, center: [0, -0.68],
  events: ['hit.light'], kind: 'strips', objects: ['posts', 'mesh'],
  params: {
    span: { default: 2.55, min: 2, max: 3.35, about: 'Distance from the middle of the tape to either post.' },
    depth: { default: 1.62, min: 1.12, max: 2, about: 'Depth of netting below the headband.' },
    columns: { default: 15, min: 9, max: 20, about: 'Number of openings across the mesh.' },
    thread: { default: 0.061, min: 0.043, max: 0.077, about: 'Thickness of each woven cord.' },
    band: { default: 0.23, min: 0.15, max: 0.32, about: 'Width of the cloth face and its end fittings.' },
    sag: { default: 0.19, min: 0.04, max: 0.38, about: 'Drop from the anchored ends to the resting midpoint.' },
    flutter: { default: 0.32, min: 0.1, max: 0.46, about: 'Height of the travelling ripple at full gust.' },
    cycles: { default: 4.2, min: 2, max: 6, about: 'Number of wave crests passing a knot during the play.' },
    folds: { default: 2.1, min: 1, max: 3.1, about: 'Number of ripples stretched between the fixed ends.' },
  },
  variants: {
    badminton: { about: 'A narrow fluttering hem over a short, finely woven badminton net.', params: { columns: 20, depth: 1.12, band: 0.15, thread: 0.044, flutter: 0.18 } },
    beach: { about: 'A broad windblown volleyball band with a loose open weave.', params: { columns: 10, band: 0.31, depth: 1.95, flutter: 0.45, folds: 1.6 } },
    tight: { about: 'A taut court net quivers quickly after a glancing shot.', params: { sag: 0.045, cycles: 5.8, flutter: 0.15, folds: 3, span: 3.24 } },
  },
  build, reduced: build,
});

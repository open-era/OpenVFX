import { defineEffect } from '../../core/index.ts';

const pi = Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(v: number) {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.net-twine-weave', title: 'Twine weaving through a fishing net', category: 'nature',
  use: 'Place at the centre of a hanging fishing net when a player stitches a row of knots back together.',
  find: {
    en: ['twine weaving through fishing net', 'mending a fishing net', 'thread lacing through diamond mesh', 'stitch net knots', 'netting shuttle'],
    zh: ['渔网穿线', '用麻绳织渔网', '修补渔网', '网梭穿过网结', '编织菱形网眼'],
  },
  events: ['item.drop'], timing: 'once', duration: 2.8, extent: 2.65, extentMax: 3.25,
  kind: 'cord', objects: ['mesh', 'hems', 'knots'], elemental: true,
  params: {
    knots: { default: 6, min: 4, max: 8, about: 'Number of mesh knots the strand threads in turn.' },
    span: { default: 4.6, min: 3.6, max: 5.6, about: 'Width between the side edges of the net.' },
    height: { default: 3.1, min: 2.3, max: 3.9, about: 'Height of the four half diamonds from hem to hem.' },
    sag: { default: 0.4, min: 0.1, max: 0.78, about: 'Drop in the middle of the suspended mesh.' },
    gauge: { default: 0.069, min: 0.047, max: 0.085, about: 'Thickness of the strands making up the fishing net.' },
    twine: { default: 0.135, min: 0.095, max: 0.19, about: 'Thickness of the working cord.' },
    loop: { default: 0.39, min: 0.2, max: 0.62, about: 'Bow of each stitch as a fraction of a half diamond.' },
    travel: { default: 0.68, min: 0.48, max: 0.75, about: 'Share of the play spent passing the shuttle through the net.' },
  },
  variants: {
    trawl: { about: 'Mend a heavy trawl with four broad loops and a thick cord.', params: { knots: 4, loop: 0.59, gauge: 0.082, twine: 0.185, height: 3.7 } },
    seine: { about: 'Run a fine cord quickly through a long narrow seine.', params: { span: 5.4, height: 2.4, knots: 8, travel: 0.49, sag: 0.15, twine: 0.102 } },
    hemp: { about: 'Draw golden hemp slowly across a slack sea-green net.', colors: ['#63bcad', '#226c78', '#f5ad49', '#ffefc2'], params: { sag: 0.76, span: 3.85, knots: 5, travel: 0.74 }, speed: 0.82 },
  },
  build(fx) {
    const { knots, span, height, sag, gauge, twine, loop, travel } = fx.p as Record<'knots' | 'span' | 'height' | 'sag' | 'gauge' | 'twine' | 'loop' | 'travel', number>;
    const n = Math.round(knots), step = height / 4, pitch = span / n;
    const tilt = fx.rand.range(-0.16, 0.16), phase = fx.rand.angle();
    const weight = Math.pow(fx.intensity, 0.32), still = fx.reduced;
    const start = 0.075;
    const head = (u: number) => {
      const p = n * clamp((u - start) / travel);
      return p + (still ? 0 : 0.085 * Math.sin(2 * pi * p));
    };
    const release = (u: number) => smooth((0.955 - u) / 0.12);
    const close = (u: number) => 1 - smooth((0.955 - u) / 0.055);
    const envelope = (u: number) => weight * smooth(u / 0.092) * Math.sqrt(release(u));
    const full = () => 1;

    // A half-cell is one row. The hanging panel cups away from the eye;
    // the shuttle crosses its surface midway between successive knots.
    function point(col: number, row: number, u: number, depth = 0): [number, number, number] {
      const a = 2 * col / n - 1, bow = 1 - a * a;
      const delta = col - head(u);
      const pull = still ? 0 : Math.exp(-5 * delta * delta) * (1 - 0.43 * Math.abs(row)) * smooth((start + travel - u) / 0.05);
      const sway = Math.sin(phase + 3.6 * a + 0.7 * row + (still ? 0 : 5 * u));
      const x = a * span / 2 + bow * (0.05 * sway + 0.085 * pull);
      const y = row * step + sag * (0.5 - bow) + tilt * a + 0.11 * pull + 0.034 * sway;
      const z = bow * (0.32 + 0.08 * row) + 0.1 * sway + depth - 0.17 * pull;
      return [x, y, z];
    }
    // Ribbon paths take two coordinates. Project from a slight side angle
    // and draw the far half-turns before the mesh to retain occlusion.
    function project(col: number, row: number, u: number, depth = 0): [number, number] {
      const [x, y, z] = point(col, row, u, depth);
      const fold = still ? 1 : release(u);
      return [(x + 0.15 * z) * Math.sqrt(fold), (y - 0.1 * z) * fold];
    }
    function stitch(col: number, u: number, ply: number): [number, number] {
      const t = pi * col;
      const slack = still ? 0 : 0.18 * clamp(1 - Math.abs(head(u) - col)) * smooth((start + travel - u) / 0.05);
      const strand = ply * twine * Math.sin(8 * t + phase);
      return project(col, -(loop + slack) * Math.cos(t) + strand / step, u, -0.32 * step * Math.sin(t));
    }
    function pass(i: number) {
      const near = i % 2 === 0;
      const progress = (u: number) => clamp(head(u) - i);
      for (const ply of [0, 0.27]) {
        fx.ribbon({ name: 'twine', segments: ply ? 14 : 10, head: progress, tail: close, taper: full,
          path: (s, u) => stitch(i + s, u, ply),
          width: u => twine * envelope(u) * (ply ? 0.26 : 1) * (near ? 1 : 0.84),
          color: ply ? 'core' : 'accent', glow: 0 });
      }
    }
    for (let i = 1; i < n; i += 2) pass(i);

    // Opposing diagonals terminate on the hems or on the side selvages.
    for (const sign of [-1, 1]) {
      for (let i = -1; i <= n; i++) {
        const centre = i + 0.5;
        const lo = Math.max(0, centre - 1), hi = Math.min(n, centre + 1);
        fx.ribbon({ name: 'mesh', segments: 5, tail: close, width: u => gauge * (1 + 0.26 * fx.look.solid) * envelope(u), taper: full,
          path: (s, u) => {
            const col = lo + (hi - lo) * s;
            return project(col, sign * 2 * (col - centre), u);
          }, color: sign > 0 ? 'primary' : 'secondary', glow: 0 });
      }
      fx.ribbon({ name: 'hems', segments: 10, tail: close, width: u => 1.65 * gauge * envelope(u), taper: full,
        path: (s, u) => project(n * s, 2 * sign, u), color: ['secondary', 'primary', 'secondary'], glow: 0 });
      fx.ribbon({ name: 'hems', segments: 5, tail: close, width: u => 1.28 * gauge * envelope(u), taper: full,
        path: (s, u) => project(sign > 0 ? n : 0, 4 * s - 2, u), color: 'secondary', glow: 0 });
    }
    for (let i = 0; i < n; i++) {
      const col = i + 0.5, at = (start + travel * col / n) * fx.duration;
      const radius = 1.8 * gauge;
      fx.ribbon({ name: 'knots', segments: 7, tail: close, taper: full, width: u => gauge * 1.65 * envelope(u),
        path: (s, u) => project(col + radius * Math.cos(2 * pi * s) / pitch, radius * Math.sin(2 * pi * s) / step, u),
        color: ['secondary', 'primary', 'secondary'], glow: 0 });
      if (!still) {
        fx.field({ name: 'fibers', at, sprite: 'spark', count: 4 * fx.intensity,
          from3d: { shape: 'sphere', at: point(col, 0, at / fx.duration), r: radius },
          speed: [0.6, 1.35], drag: 3, gravity: 2.3, life: [0.15, 0.29], size: [0.026, 0.045],
          sizeOver: u => 1 - u * u, aspect: 2.2, color: ['core', 'accent'], glow: 0.24 });
      }
      fx.sound('click', { at, volume: 0.09, pitch: 0.94 + 0.35 * col / n });
    }
    for (let i = 0; i < n; i += 2) pass(i);

    fx.ribbon({ name: 'shuttle', segments: 8, color: ['accent', 'core', 'core'], glow: 0.15,
      tail: u => smooth((u - start - travel) / 0.055),
      path: (s, u) => stitch(Math.max(0, head(u) - (1 - s) * 0.36), u, 0),
      width: u => twine * 1.85 * envelope(u) * smooth((start + travel + 0.055 - u) / 0.065),
      taper: s => Math.sin(pi * s) ** 0.7 });
    fx.sound('sweep', { at: start * fx.duration, volume: 0.16, pitch: 1.12 });
  },
});

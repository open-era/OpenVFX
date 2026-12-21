import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';

// Knots in pen order, including the return strokes of the ascenders. The last
// stroke is the long, backhanded flourish below the second baseline.
const strokes: Vec2[][] = [
  [[-2.12, .18], [-1.89, .26], [-1.42, .71], [-1.24, 1.06], [-1.35, 1.16], [-1.56, .98],
    [-1.79, .29], [-1.85, 0], [-1.6, .36], [-1.36, .51], [-1.26, .42], [-1.38, .08], [-1.24, .01],
    [-.89, .24], [-.68, .44], [-.75, .55], [-.97, .45], [-1.05, .16], [-.91, -.01], [-.59, .1],
    [-.15, .57], [.04, 1.05], [-.06, 1.16], [-.26, .99], [-.46, .36], [-.43, .06], [-.24, .01],
    [.09, .29], [.53, .94], [.52, 1.12], [.33, 1.04], [.1, .58], [.02, .13], [.15, -.03],
    [.42, .06], [.83, .49], [1.07, .51], [.96, .59], [.69, .44], [.6, .15], [.77, -.03],
    [1.04, .06], [1.17, .39], [1.07, .51], [1.38, .31], [1.74, .39], [2.03, .58]],
  [[-1.94, .26], [-1.5, .42], [-1.05, .93], [-1.07, 1.17], [-1.28, 1.05], [-1.57, .51],
    [-1.62, .09], [-1.44, -.02], [-1.12, .14], [-.78, .51], [-.58, .52], [-.74, .6], [-1, .42],
    [-1.04, .12], [-.86, -.01], [-.59, .11], [-.5, .43], [-.58, .52], [-.34, .4], [-.13, .55],
    [-.16, .27], [-.12, .02], [.05, .02], [.4, .43], [.39, .58], [.28, .45], [.43, .27],
    [.73, .32], [1, .5], [.9, .6], [.64, .43], [.62, .12], [.81, -.02], [1.19, .07], [1.65, .41], [1.94, .53]],
  [[1.72, -.05], [1.99, .04], [1.87, .12], [1.21, .11], [.22, .05], [-.97, -.09], [-1.53, -.27],
    [-1.24, -.32], [-.45, -.24], [.37, -.19], [.75, -.27]],
];

function point(line: Vec2[], t: number): Vec2 {
  const i = Math.min(line.length - 2, Math.floor(t));
  const a = line[Math.max(0, i - 1)]!, b = line[i]!, c = line[i + 1]!, d = line[Math.min(line.length - 1, i + 2)]!;
  const f = t - i, g = 1 - f;
  const at = (k: 0 | 1) => b[k] + f * f * (3 - 2 * f) * (c[k] - b[k])
    + .5 * f * g * (g * (c[k] - a[k]) + f * (b[k] - d[k]));
  return [at(0), at(1)];
}

const unit = (x: number) => Math.max(0, Math.min(1, x));

function write(fx: Fx) {
  const { width, tremor, spread, pace, pieces, spacing, slant } = fx.p as Record<
    'width' | 'tremor' | 'spread' | 'pace' | 'pieces' | 'spacing' | 'slant', number>;
  const calm = fx.reduced;
  const pressure = width * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const breakAt = .53 + .22 * pace;
  for (let row = 0; row < strokes.length; row++) {
    const line = strokes[row]!;
    const base = (row === 0 ? .5 : -.5) * spacing - (row === 2 ? .77 : .52);
    const start = (row === 0 ? 0 : row === 1 ? .47 : .87) * pace;
    const span = (row === 0 ? .44 : row === 1 ? .37 : .13) * pace;
    const count = Math.max(2, Math.round(pieces * (row === 2 ? .36 : row === 1 ? .83 : 1)));
    const tilt = slant + fx.rand.range(-.025, .025);
    for (let i = 0; i < count; i++) {
      const knots = (line.length - 1) / count;
      const [cx, cy] = point(line, (i + .5) * knots);
      const side = (i + row) % 2 ? 1 : -1;
      const dx = cx * .29 + fx.rand.range(-.29, .29);
      const dy = row === 2 ? fx.rand.range(-1.12, -.73)
        : side * fx.rand.range(.43, 1.12) + (row === 0 ? .49 : -.39);
      const dz = side * fx.rand.range(.55, 1.35) * (row === 2 ? .72 : 1) + fx.rand.range(-.32, .32);
      const twist = fx.rand.range(.32, 1.28) * side * (row === 2 ? .51 : 1);
      const rowZ = row === 0 ? .22 : row === 1 ? -.06 : .34;
      const fracture = breakAt + fx.rand.range(-.038, .038);
      const end = spread === 0 ? .94 : fx.rand.range(.88, .985);
      const split = (u: number) => ease.outCubic(unit((u - fracture) / (.998 - fracture))) * spread * (calm ? .21 : 1);
      const head = (u: number) => unit((u - start) * count / span - i);
      const tail = (u: number) => spread === 0 ? 0 : unit((u - end + .14) / .14) ** 2;
      const path = (s: number, u: number, zLayer = 0): [number, number, number] => {
        const t = (i + s) * knots;
        const [x, y] = point(line, t);
        const gap = split(u), angle = twist * gap;
        const c = Math.cos(angle), h = Math.sin(angle);
        const shake = calm ? 0 : tremor * (.28 + .72 * unit((u - .18) / .36)) * (1 - unit(gap)) / (1 + 4 * tremor);
        const wave = phase + row * 3 + u * 142;
        const archZ = rowZ - .14 * x * x + .12 * Math.sin(t * .42 + row) + .08 * (y - .4);
        const z = archZ + dz * gap + Math.sin(angle * .85) * (x - cx) * .72
          + shake * (Math.sin(wave * 1.13 + t * .68) + .4 * Math.cos(t * 2.4 + wave)) + zLayer;
        return [cx + (x - cx) * c - (y - cy) * h + dx * gap + tilt * (y - .3)
          + shake * (Math.sin(wave + t * .31) + .39 * Math.sin(t * 3 + wave * 1.7)),
          base + cy + (x - cx) * h + (y - cy) * c + dy * gap + x * .064
          + shake * (Math.cos(wave * 1.28 + t * .44) + .53 * Math.cos(t * 2.1 - wave)),
          z];
      };
      const band = {
        head, tail, dur: fx.duration, segments: Math.ceil(knots * 2.2),
        taper: (s: number) => {
          const j = i + s;
          return (.83 - .23 * Math.cos(j * knots * 1.12)) * (.22 + .78 * unit(Math.min(j, count - j) * 6));
        },
      };
      const weight = (u: number) => pressure * (row === 2 ? .8 : 1)
        * (spread === 0 ? unit((end - u) / .17) : 1 - tail(u))
        * (1 + .35 * (1 - unit(Math.abs(u - fracture) * 15)) * spread);
      fx.ribbon({ ...band, path: (s, u) => path(s, u, -.025), name: 'aura', width: u => weight(u) * (flat ? 1.52 : 2.85),
        color: ['secondary', 'primary', 'secondary'], alpha: flat ? 1 : .42, glow: flat ? 0 : .68 });
      fx.ribbon({ ...band, path: (s, u) => path(s, u, 0), name: 'ink', width: u => weight(u) * .81,
        color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: .71 });
      fx.ribbon({ ...band, path: (s, u) => path(s, u, .025), name: 'nib', width: u => weight(u) * 1.38, segments: 6,
        tail: u => head(u - .022), color: ['primary', 'core', 'core'], glow: 1 });
    }
  }
  fx.sound('chime', { at: fx.duration * breakAt, volume: .36, pitch: 1.32 });
}

export default defineEffect({
  id: 'light.handwriting-split', title: 'Shaky glowing handwriting splits apart', category: 'light',
  use: 'Place over a fading message or broken spell to let two lines of luminous cursive tremble and come apart.',
  find: {
    en: ['shaky glowing handwriting splits apart', 'trembling cursive strokes', 'breaking luminous script', 'glowing ink signature'],
    zh: ['发光手写字颤抖碎裂', '发光笔迹分离', '颤动的连笔字', '荧光签名消散'],
  },
  events: ['shield.break'], timing: 'once', duration: 2.5, extent: 3.15, extentMax: 4.15,
  elemental: true, kind: 'glow', objects: [],
  params: {
    width: { default: .126, min: .084, max: .16, about: 'Thickness of the pen at full pressure.' },
    tremor: { default: .052, min: 0, max: .103, about: 'Amplitude of the shaking hand, 0 for steady writing.' },
    spread: { default: .91, min: 0, max: 1.36, about: 'Distance and twist of the separated strokes, 0 to leave the script intact.' },
    pace: { default: .39, min: .23, max: .6, about: 'Share of the play spent tracing the two lines and underline.' },
    pieces: { default: 6, min: 4, max: 8, about: 'Number of fragments in the first line, with fewer in the shorter strokes.' },
    spacing: { default: 1.4, min: 1.24, max: 1.88, about: 'Distance between the two writing baselines.' },
    slant: { default: .08, min: -.18, max: .38, about: 'Lean of the tall loops relative to their feet.' },
  },
  variants: {
    lineByLine: { about: 'A steady pen lights up one line after the other and leaves them unbroken.',
      speed: .72, params: { spread: 0, tremor: 0, pace: .6, spacing: 1.61 } },
    panic: { about: 'A hurried scrawl shakes violently and flies into small curls.',
      speed: 1.3, params: { tremor: .1, spread: 1.3, pieces: 8, pace: .25, slant: .33 } },
    fineQuill: { about: 'A delicate upright script comes adrift in long, slow strands.',
      speed: .81, params: { width: .085, slant: -.14, pieces: 4, spread: .6, tremor: .019 }, parts: { nib: { off: true } } },
  },
  build: write, reduced: write,
});

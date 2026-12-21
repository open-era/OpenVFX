import { defineEffect } from '../../core/index.ts';

// Pen coordinates, before the nib leans and the baseline tilts. Each group of six
// numbers is a cubic's two handles and its landing point, in writing order.
const strokes = [
  // A looped capital with a low return through the foot of the stem.
  [0.03, 1.14, 0.21, 0.77, 1.38, 1.18, 1.25, 1.76,
    1.15, 2.18, 0.64, 1.88, 0.58, 1.45,
    0.51, 0.96, 0.79, 0.26, 0.25, 0.02,
    -0.29, -0.08, -0.03, 0.42, 0.43, 0.26,
    0.8, 0.13, 1.12, -0.16, 1.46, 0.26],
  [1.46, 0.26, 1.35, 0.63, 1.56, 1.02, 1.88, 0.98,
    2.46, 0.96, 2.26, -0.04, 1.78, 0.02,
    1.62, 0.03, 1.5, 0.11, 1.46, 0.26],
  [1.88, 0.98, 1.59, 0.87, 2.04, 0.56, 2.51, 0.96],
  [2.51, 0.96, 2.72, 0.98, 2.63, 0.16, 2.86, 0.02,
    3.16, 0.09, 3.52, 0.78, 3.32, 0.98,
    3.12, 1.09, 3.22, 0.46, 3.66, 0.52],
  [3.66, 0.52, 4.53, 0.65, 4.2, 1.3, 3.82, 0.88,
    3.53, 0.57, 3.65, -0.04, 4.11, 0.04,
    4.43, 0.09, 4.66, 0.4, 4.75, 0.61],
];

function point(line: number[], s: number): [number, number] {
  const count = (line.length - 2) / 6;
  const i = Math.min(count - 1, Math.floor(s * count));
  const t = s * count - i, a = 1 - t;
  const axis = (j: number) => a ** 3 * line[j]! + 3 * a * a * t * line[j + 2]!
    + 3 * a * t * t * line[j + 4]! + t ** 3 * line[j + 6]!;
  return [axis(i * 6), axis(i * 6 + 1)];
}

function smooth(t: number): number {
  const x = Math.max(0, Math.min(t, 1));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ui.fading-handwriting', title: 'Fading handwriting', category: 'ui',
  use: 'Center this cursive Love inscription on a note as the player closes it and the red ink fades one letter at a time.',
  find: {
    en: ['red handwriting fading letterwise', 'cursive message disappears letter by letter', 'vanishing love note', 'fading red ink', 'erasing a handwritten word'],
    zh: ['红色手写字逐字消失', '渐隐的情书', '连笔字逐个淡出', '红墨水字迹消退'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.4, extent: 2.9, extentMax: 3.6,
  kind: 'glyph', objects: [],
  params: {
    span: { default: 1, min: 0.8, max: 1.22, about: 'Horizontal scale of the joined script.' },
    height: { default: 1, min: 0.8, max: 1.35, about: 'Height of the letters above the baseline.' },
    slant: { default: 0.26, min: 0.04, max: 0.46, about: 'Forward lean of each pen stroke.' },
    nib: { default: 0.15, min: 0.1, max: 0.2, about: 'Width of the loaded pen on a downstroke.' },
    tilt: { default: 0.095, min: -0.12, max: 0.24, about: 'Slope of the handwritten line across the page.' },
    pause: { default: 0.53, min: 0.14, max: 0.94, about: 'Seconds to read the full word before the first letter fades.' },
    fadeTime: { default: 0.46, min: 0.22, max: 0.7, about: 'Seconds for one letter to lose its ink.' },
    sweep: { default: 0.54, min: 0.3, max: 0.92, about: 'Depth of the returning underline below the word.' },
  },
  variants: {
    valentine: { about: 'A slow, deep crimson signature with a generous swoop under the word.',
      colors: ['#ed1837', '#950627', '#ff7c76'], speed: 0.78, params: { sweep: 0.88, height: 1.2, pause: 0.85 } },
    pencil: { about: 'A quick narrow graphite note written almost upright without an underline.',
      colors: ['#82879a', '#53546a', '#bbc1cd'], speed: 1.4, params: { slant: 0.08, nib: 0.11, span: 0.84 }, parts: { flourish: { off: true } } },
    fountainPen: { about: 'A broad blue fountain pen runs downhill with overlapping fades.',
      colors: ['#346ce1', '#2123a1', '#62d4ff'], params: { tilt: -0.1, nib: 0.19, slant: 0.41, fadeTime: 0.68 } },
  },
  build(fx) {
    const { span, height, slant, nib, tilt, pause, fadeTime, sweep } = fx.p as Record<
      'span' | 'height' | 'slant' | 'nib' | 'tilt' | 'pause' | 'fadeTime' | 'sweep', number>;
    const lean = slant + Math.cos(fx.rand.angle()) * 0.035;
    const slope = tilt + Math.sin(fx.rand.angle()) * 0.024;
    const pressure = nib * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const finish = 2.22;
    const step = (finish - pause - fadeTime) / 3;
    const flourish = [0.47, -0.47, 1.36, -sweep, 3.96, -0.02, 4.46, -0.37,
      4.74, -0.6, 3.92, -sweep * 1.65, 3.32, -sweep * 1.2];
    for (const [index, line] of [...strokes, flourish].entries()) {
      const underline = index === strokes.length;
      const letter = [0, 1, 1, 2, 3, 3][index]!;
      const end = pause + letter * step + fadeTime;
      const remaining = (u: number) => smooth((1 - u) * end / fadeTime);
      const path = (s: number): [number, number] => {
        const [x, y] = point(line, s);
        return [(x - 2.45 + lean * y) * span, (y - 0.46) * height + (x - 2.45) * slope];
      };
      const taper = (s: number) => {
        const a = point(line, Math.max(0, s - 0.005)), b = point(line, Math.min(1, s + 0.005));
        const dy = a[1] - b[1];
        const down = Math.max(0, dy / Math.max(0.0001, Math.hypot(b[0] - a[0], dy)));
        const thin = flat ? 0.76 : 0.61;
        return underline ? 0.94 * Math.sin(Math.PI * s) ** 0.65 : (thin + (1.12 - thin) * down) * (0.7 + 0.3 * smooth(Math.min(s, 1 - s) * 16));
      };
      const band = { dur: end, segments: (line.length - 2) * 2, path, taper, head: 1,
        tail: (u: number) => {
          const lift = flat ? smooth(1 - remaining(u) / 0.36) : 0;
          const retreat = underline ? 0.84 * smooth((u * end - pause) / (end - pause)) : 0;
          return retreat + (1 - retreat) * lift;
        },
        alpha: flat ? 1 : remaining, glow: 0 };
      const width = (u: number) => pressure * (flat ? remaining(u) : Math.sqrt(remaining(u)));
      if (underline) {
        fx.ribbon({ ...band, name: 'flourish', width, color: fx.recoloured('flourish') ? ['secondary', 'primary', 'accent'] : 'bad' });
      } else {
        fx.ribbon({ ...band, name: 'downstrokes', width: u => 1.32 * width(u), color: fx.recoloured('downstrokes') ? 'secondary' : 'bad' });
        fx.ribbon({ ...band, name: 'lettering', width, color: fx.recoloured('lettering') ? ['primary', 'accent', 'primary'] : ['bad', 'bad', 'core', 'bad', 'bad', 'bad', 'bad', 'bad', 'bad'] });
      }
    }
    fx.sound('hit', { at: pause, volume: 0.1 });
  },
});

import { defineEffect } from '../../core/index.ts';
import { paperHallway } from '../../shapes/paper-hallway.ts';

const duration = 2.4;
function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function foldPaper(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const lean = 0.16;
  const peak = p.peak!;
  const press = (u: number) => smooth((u - 0.16) / (peak - 0.18)) * smooth((0.84 - u) / (0.8 - peak));
  const fold = (u: number) => calm ? p.bend! * (0.22 + 0.16 * press(u)) : p.bend! * press(u);
  const size = (u: number) => p.radius! * Math.sqrt(fx.intensity) * smooth(u / 0.14) * smooth((0.95 - u) / 0.15);
  const shared = {
    fold, height: p.height!, ridges: Math.round(p.pleats!), depth: p.depth!, seam: p.line!,
    gleam: (u: number) => 0.14 + 0.86 * press(u), lean,
  };
  // Split each sheet into overlapping ridge bands so mountain folds push forward and valleys recede in 3D.
  const bands: readonly [number, number, number][] = [
    [-0.01, 0.26, -0.36],
    [0.16, 0.46, -0.18],
    [0.36, 0.66, 0],
    [0.56, 0.86, 0.18],
    [0.76, 1.01, 0.36],
  ];
  const pose = { dur: duration, size, facing: 'upright' as const };
  for (let i = 0; i < bands.length; i++) {
    const [bandLo, bandHi, depthSign] = bands[i]!;
    const bias = (i - 2) * 0.001;
    const zPaper = (u: number): [number, number, number] => [0, 0, bias + depthSign * fold(u) * 0.56 - 0.008];
    const zHall = (u: number): [number, number, number] => [0, 0, bias + depthSign * fold(u) * 0.56 + 0.006];
    fx.shape(paperHallway, {
      ...pose, name: 'paper', pos: zPaper, color: 'core', color2: 'secondary', color3: 'primary',
      glow: 0, p: { ...shared, pass: 0, bandLo, bandHi },
    });
    fx.shape(paperHallway, {
      ...pose, name: 'hallway', pos: zHall, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...shared, pass: 1, bandLo, bandHi },
    });
  }
  fx.shape(paperHallway, {
    ...pose, name: 'crease', pos: (u: number): [number, number, number] => [0, 0, 0.36 * fold(u) * 0.56 + 0.022],
    color: 'core', color2: 'accent', glow: 0.65,
    p: { ...shared, pass: 2, bandLo: 0, bandHi: 1 },
  });
  fx.sound('whoosh', { at: duration * (peak - 0.15) });
}

export default defineEffect({
  id: 'ambient.paper-hallway',
  title: 'Folding paper hallway',
  category: 'ambient',
  use: 'Place at the centre of a dream passage to fold its doors and tiled floor into a paper concertina and reopen it.',
  find: {
    en: ['hallway folding like paper', 'accordion corridor', 'folding architecture', 'pleated hallway', 'paper folds and unfolds'],
    zh: ['纸张折叠的走廊', '折纸长廊', '空间折叠', '手风琴折页', '纸张展开'],
  },
  events: ['teleport.out'],
  timing: 'once', duration, extent: 2.5, extentMax: 3.2,
  kind: 'deform', objects: ['hallway'],
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.2, about: 'Half-size of the unfolded sheet including its outer clearance.' },
    height: { default: 0.62, min: 0.43, max: 0.69, about: 'Height of the paper relative to its open width.' },
    bend: { default: 0.86, min: 0.25, max: 1, about: 'How tightly the paper squeezes together at the deepest fold.' },
    pleats: { default: 2, min: 1, max: 4, about: 'Number of mountain folds across the sheet.' },
    depth: { default: 0.23, min: 0.14, max: 0.36, about: 'Size of the far wall, larger for a shorter passage.' },
    peak: { default: 0.48, min: 0.34, max: 0.65, about: 'Fraction of the play when the creases pinch shut.' },
    line: { default: 0.023, min: 0.012, max: 0.065, about: 'Width of the light along each paper ridge.' },
  },
  variants: {
    glowingFold: {
      about: 'One broad gold crease lights a dark sheet for a magical paper seal.',
      params: { pleats: 1, line: 0.065, bend: 0.38 }, colors: { core: '#fffabc', secondary: '#342057', primary: '#8056aa', accent: '#ffab20' },
      parts: { hallway: { off: true }, paper: { colors: ['#644585', '#221538', '#4e3469'] } },
    },
    reopen: {
      about: 'An unprinted sheet folds in half and slowly opens out again.',
      params: { pleats: 1, bend: 1, peak: 0.38, line: 0.012 }, speed: 0.82,
      colors: { core: '#fff0cb', primary: '#f9ca91', secondary: '#a85840', accent: '#ffdfae' }, parts: { hallway: { off: true } },
    },
    accordionStack: {
      about: 'A blank strip of warm paper bunches into four tight accordion pleats before springing open.',
      params: { radius: 2.72, height: 0.43, pleats: 4, bend: 1, peak: 0.65 },
      colors: { core: '#fffbea', primary: '#e4bc86', secondary: '#815639', accent: '#fce6bb' },
      parts: { hallway: { off: true }, crease: { off: true } },
    },
    maze: {
      about: 'Four quick pleats compress a long blue passage for a maze that shifts its walls.',
      params: { pleats: 4, depth: 0.15, height: 0.49, peak: 0.59 }, speed: 1.35, colors: ['#67b5d9', '#263571', '#ffb069'],
    },
  },
  build(fx) { foldPaper(fx, false); },
  reduced(fx) { foldPaper(fx, true); },
});

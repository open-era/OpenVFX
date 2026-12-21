import { defineEffect } from '../../core/index.ts';
import { dampPaper } from '../../shapes/damp-paper-curl.ts';

const duration = 3.2;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.damp-paper-curl', category: 'ambient', title: 'Damp paper corners curling',
  use: 'Play at the centre of a letter or journal page when water seeps through and its corners roll inward.',
  find: {
    en: ['paper corners curling from moisture', 'wet page curling up', 'damp letter', 'water stains spreading on paper', 'humidity warping a sheet'],
    zh: ['纸张受潮卷角', '湿纸翘边', '纸上水渍扩散', '信纸受潮卷曲'],
  },
  kind: 'peel', objects: ['paper'], events: ['pickup.item'],
  timing: 'once', duration, extent: 1.55, extentMax: 2.15,
  params: {
    radius: { default: 1.38, min: 0.88, max: 1.84, about: 'Half-size of the page and its curled edges.' },
    angle: { default: -0.11, min: -0.36, max: 0.36, about: 'Turn of the whole sheet in radians.' },
    curl: { default: 0.52, min: 0.27, max: 0.66, about: 'Reach of the largest rolled corner across the paper.' },
    spread: { default: 0.76, min: 0.48, max: 1.04, about: 'Distance the damp front wicks into the page.' },
    soak: { default: 0.42, min: 0.22, max: 0.56, about: 'Fraction of the play spent soaking through before the folds settle.' },
    lines: { default: 8, min: 4, max: 12, about: 'Number of rows of writing on the sheet.' },
    beadSize: { default: 0.083, min: 0.048, max: 0.126, about: 'Radius of the largest water bead as a fraction of page size.' },
  },
  variants: {
    downpour: { about: 'Large drops quickly buckle a rain-soaked letter.', params: { curl: 0.65, spread: 1.04, soak: 0.24, beadSize: 0.12 }, colors: ['#94c6da', '#24496c', '#5aa3b9', '#ecfbff'] },
    oldNote: { about: 'A few lines on a small sepia note slowly curl at the tips.', params: { radius: 1.04, angle: 0.24, lines: 4, soak: 0.55, curl: 0.31 }, colors: ['#dbb470', '#613e31', '#ac7748', '#fff1c9'] },
    blotter: { about: 'An upright sheet absorbs a broad stain without visible beads.', params: { angle: 0.01, spread: 1, curl: 0.43 }, parts: { beads: { off: true } }, speed: 0.8 },
  },
  build(fx) {
    const { radius, angle, curl, spread, soak, lines, beadSize } = fx.p as Record<'radius' | 'angle' | 'curl' | 'spread' | 'soak' | 'lines' | 'beadSize', number>;
    const seed = fx.rand.range(1, 21);
    const rot = angle + fx.rand.range(-0.035, 0.035);
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * smooth(u / 0.12) * smooth((0.97 - u) / 0.2);
    const progress = (u: number) => (u - 0.065) / soak;
    const sheet = { dur: duration, size, rot, glow: 0 };
    const inputs = { seed, progress, spread, lines: Math.round(lines), beadSize,
      curl: curl * (fx.reduced ? 0.68 : 1) };
    fx.shape(dampPaper, { ...sheet, name: 'paper', color: 'core', color2: 'primary', color3: 'secondary', p: { ...inputs, layer: 0 } });
    fx.shape(dampPaper, { ...sheet, name: 'stains', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...inputs, layer: 1 } });
    fx.shape(dampPaper, { ...sheet, name: 'corners', color: 'accent', color2: 'core', color3: 'secondary', p: { ...inputs, layer: 2 } });
    fx.shape(dampPaper, { ...sheet, name: 'beads', color: 'primary', color2: 'core', color3: 'secondary', p: { ...inputs, layer: 3 } });
    fx.sound('hit', { at: duration * 0.12, volume: 0.12, pitch: 1.8 });
    fx.sound('whoosh', { at: duration * (0.1 + soak * 0.35), volume: 0.1, pitch: 1.4 });
  },
});

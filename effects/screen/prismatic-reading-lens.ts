import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { readingGlass, readingReflex, readingRim, readingSample } from '../../shapes/prismatic-reading-lens.ts';

export default defineEffect({
  id: 'screen.prismatic-reading-lens', title: 'Prismatic reading lens', category: 'screen',
  use: 'Centre on a small word in the scene to enlarge the lettering and split its edges into colours; overlays without a scene show a type specimen instead.',
  find: {
    en: ['magnified letters with colored fringes', 'chromatic magnifying glass', 'prismatic reading lens', 'enlarge text with RGB split', 'loupe with chromatic aberration'],
    zh: ['放大文字边缘带彩边', '色散放大镜', '文字放大镜', '阅读透镜', '镜头色差'],
  },
  events: ['ui.select'], timing: 'once', duration: 1.55, extent: 1.75, extentMax: 2.5,
  kind: 'shimmer', objects: [], needs: ['scene-image'],
  params: {
    radius: { default: 1.42, min: 0.76, max: 2.04, about: 'Radius of the reading area in effect units.' },
    zoom: { default: 2, min: 1.38, max: 2.32, about: 'Central magnification; stronger glass also spreads the colour channels farther apart.' },
    bevel: { default: 0.16, min: 0.08, max: 0.31, about: 'Fraction of the lens rolling back to normal scale at the edge.' },
    rim: { default: 0.058, min: 0.032, max: 0.105, about: 'Thickness of the polished border relative to the lens frame.' },
    sweep: { default: 0.8, min: 0.38, max: 1.32, about: 'Half angle of the broad reflection in radians.' },
    focus: { default: 0.24, min: 0.13, max: 0.48, about: 'Fraction of the play taken to focus on the lettering.' },
  },
  variants: {
    proofreader: { about: 'A broad, thin rim and a gentle zoom for reading a whole line.', params: { radius: 2, zoom: 1.48, rim: 0.035, sweep: 0.43 }, speed: 0.74 },
    jeweller: { about: 'A tight brass loupe for inspecting one tiny engraving.', colors: ['#ffd477', '#a3472b', '#fff2b5'], params: { radius: 0.93, zoom: 2.3, rim: 0.1, bevel: 0.09 } },
    prism: { about: 'A deep blue lens with broad rose reflections for a highlighted clue.', colors: ['#53d5ff', '#465fff', '#ff4684'], params: { focus: 0.39, sweep: 1.3, zoom: 2.2, bevel: 0.26 } },
  },
  build(fx) {
    const { radius, zoom, bevel, rim, sweep, focus } = fx.p as Record<'radius' | 'zoom' | 'bevel' | 'rim' | 'sweep' | 'focus', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const tilt = 2.1 + Math.sin(fx.rand.angle()) * 0.38;
    const close = (u: number) => 1 - ease.smooth(clamp01((u - 0.71) / 0.24));
    const open = (u: number) => ease.outCubic(clamp01(u / (0.76 * focus)));
    const size = (u: number) => r * open(u) * close(u) / 0.84;
    const power = (u: number) => (1 - 1 / zoom) * ease.smooth(clamp01(u / focus)) * close(u);
    const angle = (u: number) => tilt - (fx.reduced ? 0 : 0.74 * ease.smooth(clamp01(u / 0.74)));
    const sample = {
      name: 'glass', size, color: 'core', color2: 'primary', color3: 'accent', p: { power },
    } as const;
    if (fx.reduced) {
      fx.shape(readingSample, { ...sample, p: { power: 1 - 1 / zoom } });
    } else {
      fx.post(readingGlass, {
        name: 'glass', anchored: true, p: { radius: u => 0.84 * size(u), power, bevel },
        fallback: { shape: readingSample, spec: sample },
      });
    }
    fx.shape(readingRim, {
      name: 'rim', size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { width: rim, angle }, glow: 0.16,
    });
    fx.shape(readingReflex, {
      name: 'reflections', size, color: 'core', color2: 'accent', glow: 0.26,
      p: { angle, sweep, width: rim + 0.45 * (bevel - 0.16) },
    });
    fx.sound('hit', { at: fx.duration * focus * 0.62, pitch: 1.65, volume: 0.1 });
  },
});

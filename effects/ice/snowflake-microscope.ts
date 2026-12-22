import { defineEffect } from '../../core/index.ts';
import { dendriteSlide, slideFacet, slideOcular } from '../../shapes/snowflake-microscope.ts';

function smooth(u: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ice.snowflake-microscope', category: 'ice', title: 'Snowflake microscope',
  use: 'Place at the centre of a microscope view to magnify one snowflake until the tiny forks on its six arms come into focus.',
  find: {
    en: ['microscope zoom into snowflake', 'magnify a single snow crystal', 'ice dendrites under a lens', 'snowflake close up'],
    zh: ['显微镜放大雪花', '雪花特写', '冰晶枝杈逐渐清晰', '微观雪晶'],
  },
  events: ['ui.select'], timing: 'once', duration: 2.4, extent: 3, extentMax: 4,
  kind: 'branch', objects: ['crystal', 'facets'], elemental: true,
  params: {
    radius: { default: 3, min: 2, max: 4, about: 'Half-width of the microscope field in game units.' },
    magnification: { default: 4.5, min: 2, max: 7, about: 'Ratio of final to initial snowflake diameter.' },
    focusTime: { default: 1.42, min: 0.88, max: 1.78, about: 'Seconds until the objective reaches its sharpest focus.' },
    levels: { default: 4, min: 2, max: 5, about: 'Pairs of side branches on each arm.' },
    spread: { default: 1, min: 0.66, max: 1.13, about: 'Length of the side branches relative to their stem.' },
    thickness: { default: 0.044, min: 0.03, max: 0.058, about: 'Width of the crystalline ridges relative to the arm length.' },
    ticks: { default: 10, min: 6, max: 18, about: 'Graduations in each quarter of the eyepiece.' },
  },
  variants: {
    fern: { about: 'Five delicate tiers of forks resolve slowly under high magnification.',
      params: { levels: 5, thickness: 0.03, spread: 1.12, focusTime: 1.73, magnification: 6.5 } },
    plates: { about: 'A quick inspection of a broad six-pointed crystal with short, thick branches.',
      params: { levels: 2, spread: 0.7, thickness: 0.057, focusTime: 0.94, magnification: 2.6 } },
    darkField: { about: 'A violet specimen with turquoise edges stands alone without the measuring scale.',
      colors: ['#976aff', '#42389e', '#59ffea'], parts: { eyepiece: { off: true } }, params: { levels: 3, spread: 1.1 } },
  },
  build(fx) {
    const { radius, magnification, focusTime, levels, spread, thickness, ticks } = fx.p as
      Record<'radius' | 'magnification' | 'focusTime' | 'levels' | 'spread' | 'thickness' | 'ticks', number>;
    const dur = 2.4;
    const field = radius * Math.sqrt(fx.intensity);
    const rot = fx.rand.angle();
    const calm = fx.reduced;
    const focus = (u: number) => smooth(u * dur, 0.14, focusTime);
    const size = (u: number) => field * 0.846 * (1 - (calm ? 0.14 : 1 - 1 / magnification) * (1 - focus(u)));
    // Close the light path across the enlarged specimen, never zoom it back out.
    const shutter = (u: number) => 1.12 - 2.24 * smooth(u, 0.79, 0.96);
    const alpha = (u: number) => smooth(u, 0, 0.055) * (1 - smooth(u, 0.9, 0.98));
    // Separate eyepiece reticle, focusing snow crystal and tip facets along z, with six arched 3D crystal spines.
    const crystalZ = (u: number) => -0.26 * field * (1 - focus(u)) - 0.04 * field;
    const facetZ = (u: number) => crystalZ(u) + 0.065 * field;
    fx.shape(slideOcular, {
      name: 'eyepiece', dur, pos: [0, 0, 0.24 * field], facing: 'upright', size: field,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
      alpha: u => 1 - smooth(u, 0.93, 0.985),
      p: { ticks: 2 * Math.round(ticks / 2), opening: u => 0.86 * (smooth(u, 0, 0.085) - smooth(u, 0.81, 0.94)) - 0.035 },
    });
    fx.shape(dendriteSlide, {
      name: 'crystal', dur, pos: u => [0, 0, crystalZ(u)], facing: 'upright', size, rot,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.23, alpha,
      p: { thickness, spread, levels: Math.round(levels), detail: u => smooth(focus(u), 0.27, 0.93),
        focus: u => calm ? 0.52 : 1.32 * smooth(u * dur, focusTime * 0.67, focusTime + 0.32) - 0.16, shutter },
    });
    const ribEnv = (u: number) => smooth(u, 0, 0.08) * (1 - smooth(u, 0.78, 0.86));
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      fx.ribbon({
        name: 'crystal', dur, segments: 10,
        path: (s, u) => {
          const r = (0.14 + 0.74 * s) * size(u);
          const arch = (0.06 - 0.16 * s * s) * size(u);
          return [r * ca, r * sa, crystalZ(u) + arch];
        },
        width: u => thickness * 0.7 * size(u) * ribEnv(u),
        taper: s => 1 - 0.6 * s,
        color: ['core', 'primary', 'secondary'],
        glow: 0.28,
        alpha: u => (ribEnv(u) > 0 ? 1 : 0),
      });
    }
    fx.shape(slideFacet, {
      name: 'facets', dur, pos: u => [0, 0, facetZ(u)], facing: 'upright', size, rot,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.34, alpha,
      p: { shine: u => calm ? 0.18 : 0.82 * Math.exp(-(((u * dur - focusTime) / 0.16) ** 2)), shutter },
    });
    fx.sound('hit', { at: focusTime, volume: 0.14, pitch: 1.85 });
  },
});

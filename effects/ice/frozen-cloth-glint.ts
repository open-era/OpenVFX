import { defineEffect } from '../../core/index.ts';
import { frozenHem } from '../../shapes/frozen-cloth-glint.ts';

const duration = 1.15;

function hem(calm: number): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
  const { span, folds, depth, sag, crystals, frost, needle, star, sweep } = fx.p as Record<'span' | 'folds' | 'depth' | 'sag' | 'crystals' | 'frost' | 'needle' | 'star' | 'sweep', number>;
  const scale = span * Math.sqrt(fx.intensity);
  const reveal = (u: number) => Math.min(1, 0.35 + u * 4, Math.max(0, (0.97 - u) * 4.8));
  const travel = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.12) / sweep));
    return calm ? 0.02 : 1.44 * (t + 0.04 * Math.sin(2 * Math.PI * t) - 0.5);
  };
  const common = { folds, depth, sag, crystals, frost, needle, star, travel, open: reveal };
  const size = (u: number) => scale * Math.min(1, Math.max(0, (0.97 - u) * 5.2));
  // Stand the hem upright in space: the fabric sits at the back, the fern rime is raised
  // off its frozen seam, and the glint skims in front of both, following the pleat contour.
  const creaseAt = (x: number) => {
    const a = (x + 0.8) * 3.927 * folds;
    return Math.sin(a + 0.38 * Math.sin(a));
  };
  const glintZ = (u: number) => 0.24 + 0.07 * creaseAt(travel(u));
  fx.shape(frozenHem, {
    name: 'cloth', dur: duration, size, color: 'secondary', color2: 'primary', color3: 'accent',
    pos: [0, 0, 0], facing: 'upright',
    p: { ...common, pass: 0 },
  });
  fx.shape(frozenHem, {
    name: 'rime', dur: duration, size, color: 'accent', color2: 'primary', color3: 'core',
    pos: [0, 0, 0.12], facing: 'upright',
    p: { ...common, pass: 1, frost: u => frost * Math.min(1, 0.16 + 3.6*u) },
  });
  fx.shape(frozenHem, {
    name: 'glint', dur: duration, size, color: 'core', color2: 'accent', color3: 'core', glow: 0.8,
    pos: u => [0, 0, glintZ(u)], facing: 'upright',
    p: { ...common, pass: 2, star: u => star * Math.sin(Math.PI * Math.min(1, u / (sweep + 0.18))),
      needle: u => needle * Math.max(0.001, Math.min(1, (u - 0.07) * 8, (sweep + 0.2 - u) * 7)) },
  });
  fx.sound('sparkle', { at: duration * (0.12 + sweep * 0.48) });
  };
}

export default defineEffect({
  id: 'ice.frozen-cloth-glint',
  title: 'Thin glint on frozen cloth',
  category: 'ice',
  use: 'Place at the hem of a cloak as a freezing spell stiffens the weave and a fine glint runs over the ice.',
  find: {
    en: ['frozen cloth thin glint', 'icy fabric edge', 'frost on a cloak', 'frozen hem shimmer', 'rime on pleated textile'],
    zh: ['冰冻布料细闪光', '霜冻衣摆', '结冰斗篷微光', '织物冰晶反光'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 1.8, extentMax: 2.45,
  kind: 'sweep', objects: ['cloth'], elemental: true,
  params: {
    span: { default: 1.7, min: 1.1, max: 2.3, about: 'Half span of the cloth and its frozen edge in units.' },
    depth: { default: 0.57, min: 0.32, max: 0.74, about: 'Height of the pleated fabric above the seam.' },
    folds: { default: 4, min: 2, max: 7, about: 'Number of pleats gathered across the fabric.' },
    sag: { default: 0.19, min: 0.04, max: 0.34, about: 'How deeply the hem hangs in the middle.' },
    crystals: { default: 7, min: 4, max: 12, about: 'Number of ice ferns rooted in the stitching.' },
    frost: { default: 0.29, min: 0.12, max: 0.37, about: 'Length of the hanging frost branches.' },
    needle: { default: 0.41, min: 0.19, max: 0.72, about: 'Length of the hairline reflection along the seam.' },
    star: { default: 0.21, min: 0.09, max: 0.28, about: 'Reach of the pointed cross at the brightest crystal.' },
    sweep: { default: 0.62, min: 0.38, max: 0.73, about: 'Fraction of the play taken by the glint crossing the hem.' },
  },
  variants: {
    silk: { about: 'A quick, narrow line glances over a fine silk scarf with a few short crystals.', params: { depth: 0.33, sag: 0.08, crystals: 5, frost: 0.13, sweep: 0.4, needle: 0.24 }, colors: ['#81c7ee', '#293564', '#c5faff'] },
    winterCloak: { about: 'A long silver gleam follows a heavy blue cloak edged with dense hoarfrost.', params: { folds: 6, depth: 0.71, sag: 0.31, crystals: 11, frost: 0.36, needle: 0.64 }, speed: 0.79, colors: ['#457da8', '#192545', '#9eeafa'] },
    bareEdge: { about: 'Only the ice and its sharp glint remain for layering over an existing garment.', objects: false, params: { star: 0.24, needle: 0.54, frost: 0.3 } },
  },
  build: hem(0),
  reduced: hem(1),
});

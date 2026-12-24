import { defineEffect, keys } from '../../core/index.ts';
import { metalRunoff } from '../../shapes/metal-runoff.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function drain(fx: Builder, calm: boolean) {
  const { span, fingers, depth, lag, gloss, drops, bead } = fx.p as Record<'span' | 'fingers' | 'depth' | 'lag' | 'gloss' | 'drops' | 'bead', number>;
  const k = Math.sqrt(fx.intensity);
  const radius = 1.55 * k;
  const size = keys([0, 0], [0.1, radius], [0.76, radius], [0.93, 0], [1, 0]);
  const slide = (a: number) => {
    const t = Math.max(0, Math.min(1, a));
    return t*t*(3-2*t);
  };
  // A delayed rear contact line lets the same surface take a lasting coat instead.
  const advance = (u: number) => (calm ? 0.68 : 0.19) + 1.39*slide((u-0.045)/(calm ? 0.54 : 0.39));
  const retreat = (u: number) => -0.22 + (calm ? 1.45 : 2.02)*slide((u-lag)/0.49);
  const p = { span, lobes: fingers, depth: depth*(calm ? 0.55 : 1), shine: gloss, advance, retreat };
  const dur = 1.8;
  const slabDepth = 0.2 + fx.rand.range(-0.02, 0.02);
  const backScale = (f: number) => (u: number) => size(u) * f;
  const plateColors = { color: 'secondary', color2: 'accent', color3: 'core' } as const;
  const plateParams = { pass: 0, span, steel: fx.recoloured('plate') ? 0 : 0.88 };
  for (const [z, f] of [[-slabDepth, 0.99], [-slabDepth * 0.72, 0.992], [-slabDepth * 0.44, 0.995], [-slabDepth * 0.18, 0.998]] as const) {
    fx.shape(metalRunoff, {
      name: 'plate', dur, size: backScale(f), pos: [0, 0, z], facing: 'upright', ...plateColors, glow: 0, p: plateParams,
    });
  }
  fx.shape(metalRunoff, {
    name: 'plate', dur, size, pos: [0, 0, 0], facing: 'upright', ...plateColors, glow: 0, p: plateParams,
  });
  fx.shape(metalRunoff, {
    name: 'film', dur, size, pos: [0, 0, 0.032], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...p, pass: 1 },
  });
  fx.shape(metalRunoff, {
    name: 'reflections', dur, size, pos: [0, 0, 0.06], facing: 'upright',
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.2,
    p: { ...p, pass: 2 },
  });
  fx.shape(metalRunoff, {
    name: 'beads', dur, size, pos: [0, 0, 0.088], facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { ...p, pass: 3, drops: Math.max(1, Math.round(drops*k)), bead },
  });
  fx.sound('hit', { at: 0, volume: 0.16 });
}

export default defineEffect({
  id: 'liquid.metal-runoff',
  title: 'Water film sliding off metal',
  category: 'liquid',
  use: 'Place at the centre of a wet steel panel as a sheet of water slips down and drips off the lip.',
  find: {
    en: ['water film sliding off metal', 'sheet of water draining', 'wet steel runoff', 'water slipping off a plate'],
    zh: ['金属表面水膜滑落', '钢板流水', '水膜下滑', '金属板滴水'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 1.65, extentMax: 1.8,
  kind: 'liquid', objects: ['plate'], elemental: true,
  params: {
    span: { default: 0.83, min: 0.54, max: 0.96, about: 'Half width of the wet face relative to its frame.' },
    fingers: { default: 4, min: 2, max: 8, about: 'Number of scallops along the travelling waterline.' },
    depth: { default: 0.19, min: 0.06, max: 0.29, about: 'Length of the fingers that hang over the lip.' },
    lag: { default: 0.24, min: 0.12, max: 0.91, about: 'Fraction of the play before the trailing edge starts to drain.' },
    gloss: { default: 1, min: 0.48, max: 1.55, about: 'Width of the moving highlights across the film.' },
    drops: { default: 9, min: 2, max: 19, about: 'Number of beads left on the exposed steel.' },
    bead: { default: 0.064, min: 0.04, max: 0.092, about: 'Radius of the largest clinging bead.' },
  },
  variants: {
    blackMetal: {
      about: 'A dark metallic film grows over the plate and holds like a layer of gunmetal plating.',
      params: { lag: 0.9, depth: 0.09, fingers: 6, gloss: 0.72 },
      parts: { beads: { off: true }, film: { colors: ['#243041', '#080e18', '#596878'] }, reflections: { colors: '#97b2be' } },
    },
    washdown: {
      about: 'A broad rinse rushes off a wide panel in a shower of fine drops.',
      speed: 1.35, params: { span: 0.95, drops: 19, fingers: 7, lag: 0.15, bead: 0.046 },
      colors: ['#1397cc', '#064686', '#77f9ff'],
    },
    oil: {
      about: 'Thick amber oil crawls down a narrow plate and sheds a few heavy beads.',
      speed: 0.68, params: { span: 0.61, fingers: 2, depth: 0.28, drops: 4, bead: 0.09, lag: 0.37 },
      colors: ['#d57c13', '#773712', '#ffe985'],
    },
    windshield: {
      about: 'Clear water trickles down a transparent windscreen in many narrow glassy streams with clinging droplets.',
      params: { span: 0.7, fingers: 8, depth: 0.29, drops: 14, bead: 0.055, gloss: 1.45 },
      parts: { plate: { off: true }, film: { opacity: 0.84 } },
      colors: ['#3fbfee', '#0b5c8f', '#e6fbff'],
    },
    mudslide: {
      about: 'A heavy, slow layer of brown mud slips off a stone bridge pillar and sheds a few thick clods.',
      speed: 0.55,
      params: { span: 0.64, fingers: 3, depth: 0.29, lag: 0.14, gloss: 0.48, drops: 4, bead: 0.092 },
      parts: {
        plate: { colors: ['#847c6c', '#4c4740', '#a89d8a'], brightness: 0.9 },
        film: { colors: ['#5e4024', '#2e1c0c', '#8c6a3c'] },
        reflections: { colors: '#7d6138', brightness: 0.42 },
        beads: { colors: ['#573b1b', '#2d1b0a', '#96733f'] },
      },
      colors: ['#5e4024', '#2e1c0c', '#8c6a3c'],
    },
    tubSlosh: {
      about: 'A broad wave of pale water surges up over a white porcelain tub rim and slides back, leaving a few clinging drops.',
      speed: 0.68,
      params: { span: 0.96, fingers: 3, depth: 0.24, lag: 0.17, gloss: 1.3, drops: 5, bead: 0.082 },
      parts: {
        plate: { colors: ['#ffffff', '#e6f1f4', '#ffffff'], brightness: 1.45, rotation: Math.PI },
        film: { rotation: Math.PI },
        reflections: { rotation: Math.PI },
        beads: { rotation: Math.PI },
      },
      colors: ['#63cdf2', '#1e82b8', '#f0fdff'],
    },
  },
  build(fx) { drain(fx, false); },
  reduced(fx) { drain(fx, true); },
});

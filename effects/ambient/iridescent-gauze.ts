import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { gauzeFigure, gauzeMantle } from '../../shapes/iridescent-gauze.ts';

function build(fx: Fx) {
  const { folds, spread, sway, depth, sheen, trim, speed, reach } = fx.p as Record<
    'folds' | 'spread' | 'sway' | 'depth' | 'sheen' | 'trim' | 'speed' | 'reach', number>;
  const phase = TAU * fx.rand.next();
  const drift = TAU * fx.rand.next();
  const size = 1.72 * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.17, 0.93], [0.62, 0.14], [0.8, 0]) };
  const cloth = {
    folds, spread, sway, depth, sheen, trim, drift,
    phase: (u: number) => phase + (fx.reduced ? 0.14 * Math.sin(TAU*u) : TAU*u*Math.round(speed)),
  };
  fx.shape(gauzeFigure, {
    name: 'figure', size, close, color: 'secondary', color2: 'primary', color3: 'accent', p: { reach },
  });
  fx.shape(gauzeMantle, {
    name: 'folds', size, close, color: 'primary', color2: 'accent', color3: 'core',
    p: cloth, glow: 0.16,
  });
  fx.shape(gauzeMantle, {
    name: 'hem', size, close, color: 'accent', color2: 'primary', color3: 'core',
    p: { ...cloth, border: 1 }, glow: 0.32,
  });
  fx.sound('shield', { volume: 0.12, pitch: 1.34 });
}

export default defineEffect({
  id: 'ambient.iridescent-gauze', title: 'Iridescent gauze over a figure', category: 'ambient',
  use: 'Center on a standing character to drape a protective translucent veil over their head and shoulders.',
  find: {
    en: ['iridescent gauze folds over figure', 'pearlescent veil draped over a person', 'shimmering sheer fabric', 'translucent pleated cloak', 'opalescent shroud'],
    zh: ['虹彩薄纱披在人身上', '珠光面纱', '半透明披风', '流光纱幔褶皱'],
  },
  events: ['buff.defense'], elemental: true, kind: 'strips', objects: ['figure'],
  timing: 'loop', duration: 5, release: 0.83, extent: 1.72,
  params: {
    folds: { default: 7, min: 4, max: 10, about: 'Number of pleats gathered over the crown.' },
    spread: { default: 0.71, min: 0.53, max: 0.79, about: 'Flare of the veil at its lower edge.' },
    sway: { default: 0.095, min: 0.018, max: 0.14, about: 'Sideways billow of the loose fabric.' },
    depth: { default: 0.054, min: 0.018, max: 0.084, about: 'Depth of the scallops along the hem.' },
    sheen: { default: 0.92, min: 0.32, max: 1.5, about: 'Strength of the pearl reflections on each crest.' },
    trim: { default: 0.015, min: 0.008, max: 0.032, about: 'Width of the reflective thread edging the gauze.' },
    speed: { default: 1, min: 1, max: 3, about: 'Whole ripples travelling down the veil per cycle.' },
    reach: { default: 0.42, min: 0.32, max: 0.49, about: 'How far the figure stretches its hands out to either side.' },
  },
  variants: {
    gossamer: { about: 'A loose, almost still veil with a fine silver border.', params: { folds: 4, trim: 0.009, sway: 0.03, sheen: 0.5 }, colors: ['#97def0', '#594287', '#dfc3ff'] },
    peacock: { about: 'Many narrow green and violet folds fan out over open arms.', params: { folds: 10, spread: 0.79, reach: 0.49, depth: 0.031 }, colors: ['#19edc3', '#1e4488', '#c77aff'] },
    sunSilk: { about: 'A close golden wrap with deep ripples and a wide embroidered edge.', params: { spread: 0.56, depth: 0.078, trim: 0.03, speed: 2, reach: 0.34 }, colors: ['#ffb740', '#823152', '#ff7396'] },
  },
  build, reduced: build,
});

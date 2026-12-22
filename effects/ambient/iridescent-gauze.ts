import { defineEffect, keys, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { gauzeFigure, gauzeMantle } from '../../shapes/iridescent-gauze.ts';

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx) {
  const { folds, spread, sway, depth, sheen, trim, speed, reach } = fx.p as Record<
    'folds' | 'spread' | 'sway' | 'depth' | 'sheen' | 'trim' | 'speed' | 'reach', number>;
  const phase = TAU * fx.rand.next();
  const drift = TAU * fx.rand.next();
  const size = 1.72 * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.17, 0.93], [0.62, 0.14], [0.8, 0]) };
  const ribbonClose = { size: close.size, alpha: keys([0, 1], [0.14, 0.58], [0.28, 0]) };
  const phaseAt = (u: number) => phase + (fx.reduced ? 0.14 * Math.sin(TAU * u) : TAU * u * Math.round(speed));
  const cloth = {
    folds, spread, sway, depth, sheen, trim, drift,
    phase: phaseAt,
  };
  const mantlePoint = (tNorm: number, sNorm: number, u: number, zMul: number): Vec3 => {
    const drop = tNorm * 1.685;
    const t = Math.min(1, drop / 1.67);
    const wave = phaseAt(u) - t * 5.6;
    const crown = Math.sqrt(Math.max(0, 0.0361 - Math.max(0, 0.19 - drop) ** 2));
    const span = crown
      + 0.147 * smoothstep(0.19, 0.61, drop)
      + (spread - 0.337) * smoothstep(0.41, 1.76, drop)
      + t * 0.03 * Math.sin(wave * 2 + 1.3);
    const swayOff = -0.025 * (1 - t) + sway * t * (Math.sin(wave) + 0.29 * Math.sin(2 * wave + 1.7));
    const x = sNorm * span + swayOff;
    const bend = 0.68 * Math.sin(4.8 * sNorm + wave) + 0.47 * Math.sin(8.1 * sNorm - 3 * t + drift);
    const fold = Math.PI * folds * (0.82 * sNorm + 0.18 * sNorm * sNorm * sNorm) + bend + drift;
    const scallop = Math.cos(fold + 0.6) * Math.min(1, 6 / folds);
    const hemY = -0.795 + 0.16 * sNorm * sNorm + depth * (scallop + 0.52 * Math.sin(wave + 4.2 * sNorm));
    const y = 0.89 - tNorm * (0.89 - hemY);
    const zWave = 0.11 * Math.cos(fold) * t;
    const zBase = zMul * (0.14 + 0.28 * t) * Math.sqrt(Math.max(0.08, 1 - sNorm * sNorm * 0.72));
    return [x * size, y * size, (zBase + zWave) * size];
  };

  fx.shape(gauzeFigure, {
    name: 'figure', facing: 'upright', pos: [0, 0, 0], size, close, color: 'secondary', color2: 'primary', color3: 'accent', p: { reach },
  });
  fx.shape(gauzeMantle, {
    name: 'folds', facing: 'upright', pos: [0, 0, -0.22 * size], size, close, alpha: 0.55, color: 'secondary', color2: 'primary', color3: 'accent',
    p: cloth, glow: 0.14,
  });
  fx.shape(gauzeMantle, {
    name: 'folds', facing: 'upright', pos: [0, 0, 0.15 * size], size, close, color: 'primary', color2: 'accent', color3: 'core',
    p: cloth, glow: 0.16,
  });
  const count = Math.min(10, Math.round(folds));
  for (let i = 0; i < count; i++) {
    const sNorm = ((i + 0.5) / count) * 2 - 1;
    const zMul = i % 2 === 0 ? 1 : -1;
    fx.ribbon({
      name: 'folds', segments: 14, glow: 0.26, close: ribbonClose,
      color: i % 2 === 0 ? ['primary', 'accent', 'core'] : ['accent', 'primary', 'core'],
      width: (0.032 + 0.038 * sheen) * size * 0.55,
      alpha: 0.36,
      taper: (q) => 0.3 + 0.7 * Math.sin(Math.PI * q) ** 0.45,
      path: (q, u) => mantlePoint(0.06 + 0.92 * q, sNorm, u, zMul),
    });
  }
  fx.shape(gauzeMantle, {
    name: 'hem', facing: 'upright', pos: [0, 0, 0.24 * size], size, close, color: 'accent', color2: 'primary', color3: 'core',
    p: { ...cloth, border: 1 }, glow: 0.32,
  });
  fx.ribbon({
    name: 'hem', segments: 34, glow: 0.3, close: ribbonClose,
    color: ['accent', 'core', 'primary'],
    width: Math.max(0.018, trim * 1.45) * size,
    alpha: 0.56,
    taper: () => 0.92,
    path: (q, u): Vec3 => {
      const a = q * TAU;
      const sNorm = Math.cos(a);
      const sn = Math.sin(a);
      const pt = mantlePoint(1, sNorm, u, sn >= 0 ? 1 : -1);
      return [pt[0], pt[1] + 0.014 * sn * size, (0.38 * sn) * size];
    },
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

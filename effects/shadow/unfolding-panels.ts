import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { foldingScreen } from '../../shapes/unfolding-panels.ts';

export default defineEffect({
  id: 'shadow.unfolding-panels',
  title: 'Unfolding panels casting shadows',
  category: 'shadow',
  use: 'Place at the floor centre of a folding partition as its wings open and cast a zigzag shadow toward the viewer.',
  find: {
    en: ['unfolding panels casting shadows', 'accordion screen opening', 'hinged divider spreading out', 'folding partition shadow'],
    zh: ['面板展开投下阴影', '折叠屏风展开', '手风琴式隔断', '移动的锯齿投影'],
  },
  events: ['level.start'],
  timing: 'once', duration: 3.2,
  extent: 3, extentMax: 4,
  kind: 'shadow', objects: ['panels', 'trim'],
  params: {
    radius: { default: 3, min: 1.6, max: 4, about: 'Scale of the divider and its projection in world units.' },
    pairs: { default: 3, min: 1, max: 4, about: 'Pairs of panels hinged into a concertina.' },
    height: { default: 0.74, min: 0.48, max: 0.82, about: 'Panel height as a fraction of the radius.' },
    angle: { default: 0.52, min: 0.24, max: 0.94, about: 'Angle in radians each panel keeps after the screen opens.' },
    opening: { default: 0.52, min: 0.3, max: 0.68, about: 'Fraction of the play spent opening the screen.' },
    cast: { default: 0.81, min: 0.44, max: 0.94, about: 'Length of the floor shadow relative to panel height.' },
    slant: { default: 0.32, min: -0.26, max: 0.37, about: 'Sideways travel per unit of shadow toward the viewer.' },
    border: { default: 0.09, min: 0.045, max: 0.16, about: 'Width of the raised frame relative to each leaf.' },
  },
  variants: {
    diptych: {
      about: 'A tall pair of lacquer panels swings out quickly in a high sun.',
      colors: ['#e45837', '#62213e', '#ffc649'], params: { pairs: 1, height: 0.82, opening: 0.32, cast: 0.5, angle: 0.82 },
    },
    moonlit: {
      about: 'A low silver and blue partition throws a long shadow to the left.',
      colors: ['#65aee6', '#323971', '#d7f4ff'], params: { height: 0.56, cast: 0.94, slant: -0.26, angle: 0.27 },
    },
    pleated: {
      about: 'Eight narrow, deeply folded leaves open slowly one pair at a time.',
      params: { pairs: 4, opening: 0.67, angle: 0.91, border: 0.055 }, speed: 0.82,
    },
  },
  build(fx) {
    const { radius, pairs, height, angle, opening, cast, slant, border } = fx.p as Record<
      'radius' | 'pairs' | 'height' | 'angle' | 'opening' | 'cast' | 'slant' | 'border', number>;
    const phase = fx.rand.range(-0.08, 0.08);
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.15)) * ease.smooth(clamp01((0.98 - u) / 0.22));
    const travel = (u: number) => clamp01((u - 0.07) / opening);
    const fold = fx.reduced ? 0.26 : 1;
    const p = { pairs: Math.round(pairs), height, angle, travel, cast, slant, border, phase, fold };
    fx.shape(foldingScreen, {
      name: 'shadow', space: 'ground', size, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 },
    });
    fx.shape(foldingScreen, {
      name: 'panels', size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 },
    });
    fx.shape(foldingScreen, {
      name: 'trim', size, glow: 0, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 },
    });
    fx.sound('sweep', { at: 0.22, volume: 0.18, pitch: 0.88 });
    fx.sound('hit', { at: (0.07 + opening) * fx.duration, volume: 0.09, pitch: 1.32 });
  },
});

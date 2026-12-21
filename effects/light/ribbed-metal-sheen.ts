import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { ribbedMetalSheen } from '../../shapes/ribbed-metal-sheen.ts';

type Control = 'span' | 'height' | 'count' | 'groove' | 'skew' | 'bend' | 'band' | 'crossing';

function build(fx: Fx<Control>) {
  const { span, height, count, groove, skew, bend, band, crossing } = fx.p as Record<Control, number>;
  const radius = span * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.08, 0.91], [0.15, 1], [0.77, 1], [0.88, 0.66], [0.96, 0]);
  const size = [(u: number) => radius * open(u), (u: number) => radius * height * open(u)] as const;
  const reach = 1 + Math.abs(skew) + bend + 1.8 * band;
  const travel = (u: number) => {
    const phase = Math.max(-1, Math.min(1, 2 * (u - 0.46) / crossing));
    return fx.reduced ? phase * 0.12 : reach * phase;
  };
  const surface = { ribs: Math.round(count), groove, skew, bend, band, travel, grain: fx.rand.range(1, 32) };
  const slab = (u: number) => 0.14 * (radius / 2.4) * open(u);
  const wAt = size[0];
  const hAt = size[1];
  // Layered upright metal faces and perimeter walls turn the panel into a solid corrugated slab.
  const ribStyle = { name: 'ribs', size, facing: 'upright' as const, color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, glow: 0, p: { ...surface, pass: 0 } };
  fx.shape(ribbedMetalSheen, { ...ribStyle, pos: (u) => [0, 0, -2.0 * slab(u)] });
  fx.shape(ribbedMetalSheen, { ...ribStyle, pos: (u) => [0, 0, -1.05 * slab(u)] });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'ribs', segments: 12, color: ['secondary', 'primary', 'secondary'], glow: 0.04,
      alpha: (u) => 0.92 * open(u),
      width: (u) => 0.12 * hAt(u),
      path: (s, u) => [(s * 2 - 1) * 0.88 * wAt(u), side * 0.87 * hAt(u), -slab(u)],
    });
    fx.ribbon({
      name: 'ribs', segments: 8, color: 'secondary', glow: 0.04,
      alpha: (u) => 0.92 * open(u),
      width: (u) => 0.16 * hAt(u),
      path: (s, u) => [side * 0.89 * wAt(u), (s * 2 - 1) * 0.83 * hAt(u), -slab(u)],
    });
  }
  fx.shape(ribbedMetalSheen, { ...ribStyle, pos: (u) => [0, 0, -0.15 * slab(u)] });
  fx.shape(ribbedMetalSheen, {
    name: 'reflection', size, facing: 'upright', pos: (u) => [0, 0, 0.05 * slab(u)],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.24,
    p: { ...surface, pass: 1 },
  });
  fx.shape(ribbedMetalSheen, {
    name: 'glints', size, facing: 'upright', pos: (u) => [0, 0, 0.25 * slab(u)],
    color: 'accent', color2: fx.recoloured('glints') ? 'primary' : 'light', glow: 0.57,
    p: { ...surface, pass: 2 },
  });
  fx.sound('whoosh', { at: 0.22 * fx.duration, volume: 0.19, pitch: 1.48 });
}

export default defineEffect({
  id: 'light.ribbed-metal-sheen',
  title: 'Moving highlights on ribbed metal',
  category: 'light',
  use: 'Centre on a corrugated panel as it catches the light, or hide the ribs to sweep reflections across existing metalwork.',
  find: {
    en: ['moving highlights on ribbed metal', 'corrugated steel reflection', 'light sweeping across parallel ridges', 'fluted metal glints', 'shimmer on grooved aluminium'],
    zh: ['金属条纹移动高光', '波纹钢板反光', '平行凸棱扫光', '沟槽金属闪光'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.35, extent: 2.4, extentMax: 3.2,
  kind: 'sweep', objects: ['ribs'],
  params: {
    span: { default: 2.4, min: 1.5, max: 3.2, about: 'Half-width of the reflection field in units.' },
    height: { default: 0.66, min: 0.42, max: 0.96, about: 'Height of the panel relative to its width.' },
    count: { default: 7, min: 3, max: 11, about: 'Number of parallel metal ribs.' },
    groove: { default: 0.14, min: 0.06, max: 0.32, about: 'Share of each rib spacing occupied by its dark seam.' },
    skew: { default: 0.38, min: -0.65, max: 0.65, about: 'Horizontal offset of the light from the centre rib to the top one.' },
    bend: { default: 0.14, min: 0.04, max: 0.34, about: 'Distance the reflection curls back over each curved shoulder.' },
    band: { default: 0.24, min: 0.1, max: 0.43, about: 'Half-width of the bright strip relative to the panel half-width.' },
    crossing: { default: 0.84, min: 0.54, max: 0.92, about: 'Fraction of the play for a full pass of the light.' },
  },
  variants: {
    chrome: {
      about: 'A tight white reflection races over closely spaced chrome trim.',
      colors: ['#89a2b7', '#152d45', '#ddf7ff', '#ffffff'], params: { count: 10, height: 0.48, band: 0.14, crossing: 0.63 },
    },
    copper: {
      about: 'A broad amber streak rolls slowly over four deep copper flutes.',
      colors: ['#ce7136', '#612332', '#ffbc66', '#fff1c9'], params: { count: 4, bend: 0.31, band: 0.39, skew: -0.48 }, speed: 0.73,
    },
    grille: {
      about: 'Wide recesses split the light into separate glints on a tall metal grille.',
      params: { height: 0.93, count: 6, groove: 0.31, skew: 0.07, bend: 0.23 }, reverse: true,
    },
    soapShavings: {
      about: 'A soft pearly sheen curls over many pale thin ivory shavings, like light sliding across soap flakes.',
      colors: ['#fdf7ea', '#d6c5a8', '#eaf5ff', '#ffffff'],
      params: { count: 11, height: 0.56, groove: 0.07, skew: 0.18, bend: 0.34, band: 0.43, crossing: 0.92 }, speed: 0.85, glow: 1.35,
    },
  },
  build,
  reduced: build,
});

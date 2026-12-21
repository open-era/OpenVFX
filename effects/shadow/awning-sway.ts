import { defineEffect, TAU } from '../../core/index.ts';
import { awningCast } from '../../shapes/awning-cast.ts';

export default defineEffect({
  id: 'shadow.awning-sway',
  title: 'Moving awning shadows on ground',
  category: 'shadow',
  use: 'Centre on the pavement outside a shop to let the shade of a striped awning ripple across the stones.',
  find: {
    en: ['moving awning shadows on ground', 'shop canopy shadow', 'scalloped shade on pavement', 'striped awning swaying in the breeze', 'market stall shadow'],
    zh: ['地面上移动的遮阳篷影子', '店铺雨篷投影', '随风摆动的条纹遮阳棚', '石板路上的波浪边阴影'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 5, release: 0.7,
  extent: 3, extentMax: 4.2,
  kind: 'shadow', objects: ['paving'],
  params: {
    radius: { default: 3, min: 1.9, max: 4.2, about: 'Half span of the paved patch in world units.' },
    bays: { default: 7, min: 4, max: 10, about: 'Number of canvas panels and corresponding scallops.' },
    depth: { default: 0.78, min: 0.46, max: 1, about: 'Shadow length as a fraction of the patch radius.' },
    skew: { default: 0.24, min: -0.32, max: 0.32, about: 'Signed sideways projection of the canopy in patch radii.' },
    drop: { default: 0.12, min: 0.055, max: 0.16, about: 'Depth of each rounded lobe of the valance.' },
    sway: { default: 0.09, min: 0.02, max: 0.135, about: 'Sideways travel of the free edge in the breeze.' },
    flutter: { default: 0.068, min: 0.014, max: 0.095, about: 'Height of the travelling wave along the hem.' },
  },
  variants: {
    noon: {
      about: 'A high sun leaves a short, nearly still shadow under a broad cafe awning.',
      params: { depth: 0.46, skew: 0.02, bays: 5, sway: 0.028, flutter: 0.022 }, speed: 0.65,
    },
    sunset: {
      about: 'Warm stones show through the long slanting shade of a west-facing market stall.',
      colors: ['#694561', '#302d52', '#edaf76'], params: { depth: 1, skew: -0.32, bays: 8 },
    },
    gust: {
      about: 'A brisk gust rolls down four deep scallops over bare ground.',
      parts: { paving: { off: true } }, speed: 1.55,
      params: { bays: 4, drop: 0.16, sway: 0.135, flutter: 0.095 },
    },
  },
  build(fx) {
    const { radius, bays, depth, skew, drop, sway, flutter } = fx.p as Record<
      'radius' | 'bays' | 'depth' | 'skew' | 'drop' | 'sway' | 'flutter', number>;
    const start = fx.rand.range(0, TAU);
    const offset = fx.rand.range(0, TAU);
    const motion = fx.reduced ? 0.14 : 1;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = (u: number) => TAU * u + start;
    const gust = (u: number) => sway * motion * (0.76 * Math.sin(phase(u)) + 0.24 * Math.sin(phase(u) * 2 + offset));
    const close = { size: (u: number) => Math.max(0, 1 - 1.28 * u * u) ** 2 };
    const flat = fx.look.solid > 0 ? 1 : 0;
    const parts = ['paving', 'shade', 'stripes', 'hem', 'paving'] as const;
    const tones = ['accent', 'secondary', 'primary', 'secondary', 'secondary'] as const;
    for (const [layer, name] of parts.entries()) {
      const tone = fx.recoloured(name, true) ? 'primary' : tones[layer]!;
      const tinted = fx.recoloured(name);
      fx.shape(awningCast, {
        name, space: 'ground', size, close, glow: 0,
        color: tone, color2: layer === 0 ? 'core' : tinted ? tone : 'dark', color3: 'core',
        p: {
          layer, bays: Math.round(bays), depth, skew, drop, sway: gust, flutter: flutter * motion,
          phase: u => phase(u) * 2 + offset, flat, tint: tinted ? 1 : [1, 0.32, 0.4, 0.13, 1][layer]!,
          density: [1, 0.81, 0.72, 0.92, 1][layer]!,
        },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.09 });
  },
});

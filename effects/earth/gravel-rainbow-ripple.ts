import { defineEffect, keys } from '../../core/index.ts';
import { gravelBed, gravelPrism } from '../../shapes/gravel-rainbow-ripple.ts';

export default defineEffect({
  id: 'earth.gravel-rainbow-ripple',
  title: 'Rainbow ripple across gravel',
  category: 'earth',
  use: 'Place at a footfall or magical impact to send a spectral ripple over loose stones.',
  find: {
    en: ['rainbow ripple across gravel', 'iridescent pebble wave', 'prismatic rings on loose stones', 'spectrum pulse on gravel'],
    zh: ['碎石地上的彩虹涟漪', '彩色波纹掠过砂砾', '鹅卵石上的虹彩光圈'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.3, extent: 2.5, extentMax: 3.6,
  kind: 'rings', objects: ['gravel'],
  params: {
    radius: { default: 2.5, min: 1.5, max: 3.6, about: 'Half-span of the gravel patch in ground units.' },
    depth: { default: 0.71, min: 0.46, max: 1, about: 'Depth of the wave and gravel relative to their width.' },
    grain: { default: 8, min: 5, max: 12, about: 'Approximate number of pebble centres per radius.' },
    width: { default: 0.2, min: 0.12, max: 0.3, about: 'Breadth of the spectrum as a fraction of the patch radius.' },
    roughness: { default: 0.044, min: 0.01, max: 0.09, about: 'How much the wave bends around the gravel.' },
    travel: { default: 1, min: 0.78, max: 1.12, about: 'Seconds for the first wave to cross the stones.' },
    shine: { default: 0.95, min: 0.3, max: 1.5, about: 'Strength of the reflection on the pebble facets.' },
    spacing: { default: 0.31, min: 0.21, max: 0.42, about: 'Distance to the broken second crest in patch radii.' },
  },
  variants: {
    riverbed: { about: 'A low, slow wash over broad river pebbles.', params: { grain: 5, depth: 0.48, width: 0.28, travel: 1.12 } },
    sunshower: { about: 'A quick, tight golden ripple over fine grit.', colors: ['#ff713e', '#ffd52e', '#fffaba'], params: { radius: 1.8, grain: 11, travel: 0.8, width: 0.13 } },
    moonPool: { about: 'A round pool of violet and turquoise light with a wide wake.', colors: ['#9d6dff', '#3ddbea', '#e4f8ff'], params: { depth: 1, spacing: 0.33, roughness: 0.014, shine: 1.4 } },
    dustBand: {
      about: 'Slow, wide dusty spectrum bands bent and broken by fine drifting grit, with muted warm rainbow light.',
      colors: { primary: '#a56d3f', secondary: '#6f5c4a', accent: '#ecd9b6', core: '#f8ecd8' },
      saturation: 0.55,
      glow: 0.72,
      params: { grain: 12, width: 0.3, roughness: 0.09, travel: 1.12, shine: 0.3, spacing: 0.36 },
    },
  },
  build(fx) {
    const { radius, depth, grain, width, roughness, travel, shine, spacing } = fx.p as Record<
      'radius' | 'depth' | 'grain' | 'width' | 'roughness' | 'travel' | 'shine' | 'spacing', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.next() * 26;
    const ground = { space: 'ground' as const, size: [span, span * depth] as const };
    const calm = fx.reduced;
    const front = (u: number) => {
      const t = Math.min(1, u);
      return calm ? 0.52 + 0.15 * t : 0.075 + 0.83 * t * (1.7 - 0.7 * t);
    };
    const life = travel + 0.16;
    // Flat themes already thin a shape by alpha. Keep the width curve for
    // geometry and take the last sliver away only once it has tapered.
    const envelope = (value: number) => fx.look.solid > 0 ? Math.min(1, 5 * value) : value;
    const bed = keys([0, 0.1], [0.12, 1], [0.6, 1], [0.97, 0], [1, 0]);
    fx.shape(gravelBed, {
      ...ground, name: 'gravel', dur: life, color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: u => envelope(bed(u)), p: { grain, seed, front: u => front(u * life / travel), width: bed, band: width, shine },
    });
    const crest = keys([0, 0.2], [0.14, 1], [0.58, 1], [0.82, 0.55], [1, 0]);
    fx.shape(gravelPrism, {
      ...ground, name: 'spectrum', dur: travel, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.32, alpha: u => envelope(crest(u)),
      p: { front, seed, grain, width: u => width * crest(u), roughness, prism: fx.recoloured('spectrum') ? 0 : 1 },
    });
    const wake = keys([0, 0], [0.2, 1], [0.64, 0.85], [1, 0]);
    fx.shape(gravelPrism, {
      ...ground, name: 'wake', at: travel * 0.09, dur: travel, color: 'accent', color2: 'primary', color3: 'core',
      alpha: u => envelope(wake(u)), glow: 0.22,
      p: { front: u => front(u + 0.09) - spacing, seed, grain, width: u => width * 0.38 * wake(u),
        roughness: roughness * 1.2, prism: fx.recoloured('wake') ? 0 : 0.6, echo: 1 },
    });
    fx.sound('hit', { volume: 0.23, pitch: 1.45 });
  },
});

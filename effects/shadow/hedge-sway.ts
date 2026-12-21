import { defineEffect, type Fx } from '../../core/index.ts';
import { hedgeSway } from '../../shapes/hedge-sway.ts';

type Knob = 'radius' | 'reach' | 'sway' | 'crowns' | 'openings' | 'tufts' | 'shade' | 'gust';

function build(fx: Fx<Knob>) {
  const { radius, reach, sway, crowns, openings, tufts, shade, gust } = fx.p as Record<Knob, number>;
  const seed = fx.rand.range(1, 24);
  const start = fx.rand.range(0, Math.PI * 2);
  const phase = (u: number) => start + 2 * Math.PI * u;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.max(0, 1 - 1.25 * u * u) ** 2 };
  // All three samples lie on the same ground footprint. The grass stays rooted
  // while the projected hedge passes over both the turf and the blade tips.
  for (const [layer, name] of (['lawn', 'hedgeShadow', 'blades'] as const).entries()) {
    const grass = fx.recoloured(name) ? 'primary' : 'good';
    fx.shape(hedgeSway, {
      name, space: 'ground', size, close, glow: 0,
      color: layer === 0 ? grass : layer === 1 ? 'secondary' : 'accent',
      color2: layer === 1 ? grass : 'secondary', color3: layer === 2 ? grass : 'accent',
      p: { layer, seed, phase, reach, sway: sway * (fx.reduced ? 0.12 : 1), crowns, openings, tufts, shade, gust,
        turfTint: fx.recoloured(name) ? 0.06 : 0.38 },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.04, pitch: 0.62 });
}

export default defineEffect({
  id: 'shadow.hedge-sway', title: 'Swaying hedge shadows across grass', category: 'shadow',
  use: 'Place on the lawn beside a hedge to let its leafy shadow rock across the grass in the breeze.',
  find: {
    en: ['swaying hedge shadows across grass', 'wind moving a hedgerow shadow', 'dappled shrub shade on lawn', 'bush shadows rippling over turf'],
    zh: ['树篱的影子在草地上摇曳', '微风吹动绿篱投影', '草坪上斑驳的灌木影子'],
  },
  kind: 'shadow', objects: ['lawn', 'blades'], events: [],
  timing: 'loop', duration: 5, attack: 0, release: 0.7, extent: 3, extentMax: 4,
  params: {
    radius: { default: 3, min: 1.8, max: 4, about: 'Half span of the grassy patch in world units.' },
    reach: { default: 0.68, min: 0.44, max: 0.93, about: 'Distance the hedge reaches from the rear of the lawn in patch radii.' },
    sway: { default: 0.14, min: 0.045, max: 0.22, about: 'Travel of the outer sprays of leaves in patch radii.' },
    crowns: { default: 4.6, min: 2.5, max: 7, about: 'Number of bush crowns per patch radius.' },
    openings: { default: 0.49, min: 0.23, max: 0.76, about: 'Amount of sunlight that leaks through gaps in the hedge.' },
    tufts: { default: 8, min: 5, max: 12, about: 'Grass clumps per patch radius.' },
    shade: { default: 0.82, min: 0.56, max: 0.96, about: 'Depth of the shade on the turf and grass blades.' },
    gust: { default: 0.42, min: 0.1, max: 0.85, about: 'Strength of the quick second gust relative to the slow swing.' },
  },
  variants: {
    boxwood: { about: 'A clipped, tight hedge barely stirs over short grass.', speed: 0.7,
      colors: ['#95ca52', '#234451', '#eeef85'], params: { crowns: 7, openings: 0.24, reach: 0.48, sway: 0.06, tufts: 12 } },
    squall: { about: 'Fast gusts toss loose branches across a long, windblown lawn.', speed: 1.45,
      colors: ['#69a890', '#203964', '#c4df97'], params: { sway: 0.22, gust: 0.83, crowns: 2.8, openings: 0.69, tufts: 5 } },
    lateSun: { about: 'A low sun stretches deep violet shade over warm dry grass.', speed: 0.82,
      colors: ['#d59b46', '#493260', '#ffe894'], params: { reach: 0.93, shade: 0.92, openings: 0.55, crowns: 3.4 } },
  },
  build, reduced: build,
});

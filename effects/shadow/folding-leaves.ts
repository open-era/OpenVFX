import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { foldingLeaves } from '../../shapes/folding-leaves.ts';

export default defineEffect({
  id: 'shadow.folding-leaves',
  title: 'Folding leaves casting moving shadows',
  category: 'shadow',
  use: 'Centre over a patch of ground to show a sensitive plant folding at a touch and slowly opening again.',
  find: {
    en: ['folding leaves casting moving shadows', 'sensitive plant closing up', 'moving leaf shadows', 'mimosa leaflets folding and reopening'],
    zh: ['叶片折叠投下移动的影子', '含羞草合拢', '摇曳的叶影', '叶片重新舒展'],
  },
  events: ['level.start'],
  timing: 'once', duration: 3.6,
  extent: 3, extentMax: 4.25,
  kind: 'shadow', objects: ['stem', 'leaves'],
  params: {
    radius: { default: 3, min: 1.8, max: 4.25, about: 'Half span of the patch around the sprig in world units.' },
    pairs: { default: 3, min: 1, max: 3, about: 'Pairs of lateral leaves below the terminal blade.' },
    breadth: { default: 0.143, min: 0.095, max: 0.18, about: 'Half width of an open basal leaf relative to the stalk length.' },
    spread: { default: 1.23, min: 0.98, max: 1.48, about: 'Opening angle of the lowermost blades in radians.' },
    fold: { default: 0.86, min: 0.36, max: 1, about: 'How tightly the leaf halves and their joints close.' },
    lag: { default: 0.19, min: 0.04, max: 0.27, about: 'Fraction of a cycle between the first and last leaf closing.' },
    cast: { default: 0.41, min: 0.22, max: 0.54, about: 'Sideways shadow displacement at the top of the stalk in stalk lengths.' },
  },
  variants: {
    touchMeNot: {
      about: 'A quick ripple seals narrow green leaflets tightly against the stalk.',
      colors: ['#64b35b', '#173e44', '#dcf178'], speed: 1.45,
      params: { breadth: 0.099, fold: 1, lag: 0.26, spread: 1.44 },
    },
    clover: {
      about: 'Three wide blades cup together in a shallow fold under a high sun.',
      colors: ['#249f82', '#16395d', '#b7e558'],
      params: { pairs: 1, breadth: 0.18, fold: 0.47, cast: 0.23, spread: 0.99 },
    },
    dusk: {
      about: 'Two pairs of copper leaves pull long violet shadows across the ground at dusk.',
      colors: ['#e66237', '#48254e', '#ffd56a'], speed: 0.74,
      params: { pairs: 2, cast: 0.54, lag: 0.08, breadth: 0.17 },
    },
  },
  build(fx) {
    const { radius, pairs, breadth, spread, fold, lag, cast } = fx.p as Record<
      'radius' | 'pairs' | 'breadth' | 'spread' | 'fold' | 'lag' | 'cast', number>;
    const seed = fx.rand.next();
    const strength = fx.reduced ? 0.24 : 1;
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.98 - u) / 0.16));
    const swing = (u: number) => 0.046 * strength * Math.sin(TAU * (u + seed));
    const clock = (u: number) => (u - 0.09) * 1.27;
    // The sprig stays centred on the play origin; its cast shadow lies horizontally (`facing: 'floor'`) while the
    // stem and folding leaves stand upright in 3D with a slight z separation.
    for (const [layer, name] of (['shadows', 'stem', 'leaves'] as const).entries()) {
      fx.shape(foldingLeaves, {
        name, size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
        ...(layer === 0
          ? { facing: 'floor' as const, pos: [0, 0, 0] as const }
          : { facing: 'upright' as const, pos: [0, 0, layer * 0.015 * reach] as const }),
        p: { layer, seed, pairs: Math.round(pairs), breadth, spread, fold: fold * strength, clock, lag, cast, swing },
      });
    }
    fx.sound('sweep', { at: 0.57, volume: 0.14, pitch: 1.24 });
  },
});

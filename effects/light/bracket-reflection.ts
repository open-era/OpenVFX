import { defineEffect, keys } from '../../core/index.ts';
import { bracketMirror } from '../../shapes/bracket-reflection.ts';

export default defineEffect({
  id: 'light.bracket-reflection', category: 'light', title: 'Wooden brackets reflected in the floor',
  use: 'Place at floor level between two timber supports to catch their inverted outlines and a passing window light on the varnish.',
  find: {
    en: ['wooden brackets reflected in floor', 'timber corbels mirrored in polished tiles', 'wooden shelf braces on a glossy floor', 'varnished floor reflection'],
    zh: ['木托架在地板上的倒影', '抛光地面反射木支架', '木质牛腿倒影', '地板反光'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 5, release: 0.65,
  extent: 2.3, extentMax: 2.9, kind: 'lightcast', objects: ['brackets'],
  params: {
    radius: { default: 2.3, min: 1.6, max: 2.9, about: 'Overall half width of the floor glint in world units.' },
    spacing: { default: 0.64, min: 0.56, max: 0.75, about: 'Distance from the centre to each upright as a share of the radius.' },
    height: { default: 0.77, min: 0.6, max: 0.85, about: 'Height of the timber arms above the floor in radii.' },
    beam: { default: 0.072, min: 0.052, max: 0.092, about: 'Half thickness of the timbers in radii.' },
    depth: { default: 0.82, min: 0.48, max: 1, about: 'Length of the image cast along the floor relative to the timber height.' },
    polish: { default: 0.72, min: 0.28, max: 1, about: 'Clarity and brightness of the reflected wood grain.' },
    travel: { default: 0.74, min: 0.32, max: 0.95, about: 'Sideways travel of the reflected window light in radii.' },
    streaks: { default: 8, min: 4, max: 14, about: 'Number of fine horizontal glints across the polished surface.' },
  },
  variants: {
    oak: { about: 'Thick oak braces glow in a long honey-coloured reflection.', colors: ['#ca7736', '#58301e', '#ffca76', '#fff3c7'], params: { beam: 0.09, depth: 1, polish: 1 } },
    slate: { about: 'A short, muted reflection on cool slate under widely spaced posts.', colors: ['#977054', '#383547', '#6f9db6', '#c2e4ef'], params: { spacing: 0.74, depth: 0.51, streaks: 5, polish: 0.36 }, speed: 0.6 },
    lacquer: { about: 'Slender red lacquer brackets catch a quick succession of bright streaks.', colors: ['#c73d24', '#501732', '#ff9450', '#ffe2a3'], params: { height: 0.84, beam: 0.053, streaks: 14, spacing: 0.57 }, speed: 1.3 },
  },
  build(fx) {
    const { radius, spacing, height, beam, depth, polish, travel, streaks } = fx.p as Record<
      'radius' | 'spacing' | 'height' | 'beam' | 'depth' | 'polish' | 'travel' | 'streaks', number>;
    const phase = fx.rand.angle();
    const grain = fx.rand.angle();
    const sweep = (u: number) => travel * (fx.reduced ? 0.12 : 1) * Math.sin(phase + 2 * Math.PI * u);
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.24, 0.83], [0.74, 0], [1, 0]) };
    const profile = { spacing, height, beam, depth, polish, sweep, grain, streaks: Math.round(streaks) };
    fx.shape(bracketMirror, { name: 'reflection', space: 'ground', size, close, glow: 0,
      color: 'gold', color2: 'secondary', color3: 'primary', p: { ...profile, layer: 1 } });
    fx.shape(bracketMirror, { name: 'polish', space: 'ground', size, close, glow: 0.23,
      color: 'accent', color2: 'primary', color3: 'core', p: { ...profile, layer: 2 } });
    fx.shape(bracketMirror, { name: 'brackets', size, close, glow: 0,
      color: 'gold', color2: 'secondary', color3: 'accent', p: { ...profile, layer: 0 } });
    fx.sound('hit', { volume: 0.08, pitch: 0.66 });
  },
});

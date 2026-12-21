import { defineEffect, keys } from '../../core/index.ts';
import { cutBasin, fireMirror, poolSurface } from '../../shapes/stone-basin-firelight.ts';

export default defineEffect({
  id: 'water.stone-basin-firelight',
  title: 'Firelight on a stone basin',
  category: 'water',
  use: 'Place at the waterline of a shrine basin to reflect a small rim flame in the moving water.',
  find: {
    en: ['firelight wobbling in stone basin', 'flickering flame reflected in water', 'stone bowl with rippling firelight', 'shrine pool lamp reflection'],
    zh: ['石盆中摇曳的火光', '水面晃动的火焰倒影', '石碗里的粼粼波光', '祭坛水池灯影'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: 4,
  release: 0.56,
  extent: 2,
  extentMax: 2.6,
  kind: 'reflect',
  objects: ['basin'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.2, max: 2.6, about: 'Half the span of the basin including its outer bevel.' },
    depth: { default: 0.49, min: 0.34, max: 0.56, about: 'How much of the pool is visible from above.' },
    stones: { default: 13, min: 8, max: 21, about: 'Number of wedge stones making up the rim.' },
    height: { default: 0.38, min: 0.21, max: 0.46, about: 'Height of the flame above the far edge of the water.' },
    spread: { default: 0.24, min: 0.14, max: 0.39, about: 'Width of the reflected fire across the pool.' },
    wobble: { default: 0.1, min: 0.025, max: 0.18, about: 'Sideways travel of the broken bars of light.' },
    waves: { default: 8, min: 5, max: 12, about: 'Number of wave crests crossing the reflection.' },
    flutter: { default: 1, min: 0.3, max: 1.5, about: 'How far the fire bends and dips as it burns.' },
  },
  variants: {
    vigil: { about: 'A low votive flame leaves a thin, quiet path of light in still water.', speed: 0.6, params: { height: 0.23, spread: 0.15, waves: 5, flutter: 0.4, wobble: 0.03 } },
    spiritWell: { about: 'A tall blue spirit light ripples across a deep, many-sided well.', colors: ['#3cdaff', '#344297', '#92fff0', '#eafffa'], params: { depth: 0.55, stones: 19, height: 0.45, waves: 10 } },
    torchlight: { about: 'A gust scatters a wide copper reflection over a shallow trough.', colors: ['#ff8521', '#6e3354', '#ffc352', '#fff5bd'], speed: 1.35, params: { spread: 0.37, depth: 0.36, stones: 8, wobble: 0.17, flutter: 1.45 } },
  },
  build(fx) {
    const { radius, depth, stones, height, spread, wobble, waves, flutter } = fx.p as Record<
      'radius' | 'depth' | 'stones' | 'height' | 'spread' | 'wobble' | 'waves' | 'flutter', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.24, 0.93], [0.78, 0], [1, 0]) };
    const common = { space: 'ground' as const, size, dur: 4, close };
    const motion = fx.reduced ? 0.18 : 1;
    const surface = { depth, waves: Math.round(waves), wobble: wobble * motion };
    const sway = flutter * motion;
    fx.shape(cutBasin, {
      ...common, name: 'basin', color: 'secondary', color2: 'accent', color3: 'core',
      p: { depth, stones: Math.round(stones) },
    });
    fx.shape(poolSurface, {
      ...common, name: 'water', color: 'secondary', color2: 'primary', color3: 'accent', p: surface,
    });
    fx.shape(fireMirror, {
      ...common, name: 'reflection', color: 'gold', color2: 'primary', color3: 'core', glow: 0.28,
      p: { ...surface, spread, sway },
    });
    // A column of overlapping puffs rooted at the same lip in both projections.
    const lip = 0.82 * size * depth;
    const h = size * height;
    const phase = fx.rand.angle();
    const quench = { size: keys([0, 1], [0.23, 0], [1, 0]) };
    // Renew the wick every second. Drag keeps the root close to the stone
    // while the short-lived tongues still respond to wind and buoyancy.
    const wick = {
      name: 'flame', life: 1, dur: 1, drag: 12, close: quench, sizeOver: 1, alphaOver: 1,
      from: { shape: 'point', at: [0, lip] },
      flight: { from3d: { shape: 'sphere', at: [0, 0, -lip], r: h * 0.018 } },
    } as const;
    fx.sprites({
      ...wick, sprite: 'glow', color: 'gold', glow: 1, alpha: 0.48, count: 1, size: h * 0.85,
      each(p) { p.y += 0.37 * h; },
    });
    for (const [color, width, reach] of [['primary', 0.66, 0.8], ['gold', 0.72, 1], ['core', 0.31, 0.6]] as const) {
      fx.sprites({
        ...wick, sprite: 'drop', color, glow: 0.22, count: 1, size: h * width,
        each(p) {
          const t = p.u * 2 * Math.PI;
          const bend = sway * (0.25 * Math.sin(t + phase) + 0.11 * Math.sin(2 * t + phase));
          const length = h * reach * (1 + 0.075 * sway * Math.sin(t + phase));
          const lean = bend * reach;
          p.rot = -Math.PI / 2 - lean;
          p.aspect = 0.54 * length / p.size;
          p.x += 0.46 * length * Math.sin(lean);
          p.y += 0.46 * length * Math.cos(lean);
          p.z += length * 0.09 * sway * Math.cos(t + phase);
        },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.7 });
  },
});

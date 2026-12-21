import { defineEffect, keys } from '../../core/index.ts';
import { sleeveLens, sleeveWater } from '../../shapes/refraction-sleeve.ts';

export default defineEffect({
  id: 'water.refraction-sleeve', title: 'Wobbling water refraction sleeve', category: 'water',
  use: 'Centre on a target to wrap it in a wavering tube of water that bends the scene until released.',
  find: {
    en: ['wobbling water refraction sleeve', 'rippling water sheath', 'water wrap around a target', 'wavering liquid barrier', 'distorting water column'],
    zh: ['晃动的水折射套筒', '水膜包裹目标', '波动的水柱', '扭曲折射水幕', '水流护罩'],
  },
  events: ['shield.on'], timing: 'sustained', duration: 2, attack: 0.16, release: 0.48,
  extent: 1.84, extentMax: 2.42, kind: 'liquid', objects: [], needs: ['scene-image'], elemental: true,
  params: {
    radius: { default: 0.88, min: 0.57, max: 1.25, about: 'Inside radius of the water tube around the target.' },
    height: { default: 1.28, min: 0.86, max: 1.69, about: 'Distance from the target centre to either open lip.' },
    wobble: { default: 0.143, min: 0.035, max: 0.225, about: 'Sideways sway and swelling of the water walls.' },
    waves: { default: 4.1, min: 2.1, max: 6.8, about: 'Wave phase in radians from the centre to each end.' },
    thickness: { default: 0.18, min: 0.095, max: 0.29, about: 'Thickness of the rolled lips and coloured side walls.' },
    bend: { default: 0.12, min: 0.025, max: 0.21, about: 'Displacement of the scene and the reflected streaks in the film.' },
    depth: { default: 0.155, min: 0.1, max: 0.235, about: 'Foreshortened depth of each open end relative to half the height.' },
    bubbles: { default: 16, min: 6, max: 32, about: 'Number of air beads released per second inside the sleeve.' },
  },
  variants: {
    undertow: { about: 'A broad sea-green column rolls in deep folds around a large target.',
      colors: ['#2cecca', '#126591', '#99ffe2'], params: { radius: 1.18, thickness: 0.27, wobble: 0.215, depth: 0.21, waves: 2.65 }, speed: 0.81 },
    glassVeil: { about: 'A tall fine veil of clear water barely stirs around a stationary target.',
      params: { radius: 0.68, height: 1.55, thickness: 0.105, wobble: 0.046, bubbles: 6, bend: 0.04 }, speed: 0.65 },
    whitewater: { about: 'A short churning cuff of froth throws up clusters of bright air beads.',
      params: { height: 0.89, waves: 6.5, bubbles: 31, bend: 0.2, wobble: 0.185 }, speed: 1.38, colors: ['#82cdff', '#306cd1', '#edffff'] },
  },
  build(fx) {
    const { radius, height, wobble, waves, thickness, bend, depth, bubbles } = fx.p as Record<
      'radius' | 'height' | 'wobble' | 'waves' | 'thickness' | 'bend' | 'depth' | 'bubbles', number>;
    const calm = fx.reduced;
    const r = radius * (0.85 + 0.15 * Math.sqrt(fx.intensity));
    const water = { phase: fx.rand.angle(), motion: calm ? 0 : 1, wobble: wobble * (calm ? 0.38 : 1), waves, depth, bend };
    const size = [r * 1.54, height * 1.38] as const;
    const close = { size: keys([0, 1], [0.18, 0.93], [0.72, 0], [1, 0]) };
    // The same shell and its reflections remain visible without a scene image.
    fx.post(sleeveLens, { name: 'film', anchored: true, p: { ...water, radius: r, height },
      close: { alpha: keys([0, 1], [0.2, 0], [1, 0]) }, fallback: 'none' });
    fx.shape(sleeveWater, { name: 'film', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...water, thickness }, glow: 0.15 });
    // Air catches in opposite quadrants, both near and behind the centre plane.
    for (const side of [-1, 1]) {
      fx.field({ name: 'bubbles', sprite: side < 0 ? 'ring' : 'mote', rate: bubbles * fx.intensity * 0.5, life: 1,
        from3d: { shape: 'box', at: [side * r * 0.44, -0.45 * height, -side * r * 0.24], w: 0.72 * r, h: 0.84 * height, d: r * 0.92 },
        speed: 0, gravity: -(calm ? 0.4 : 3.2) * height, drag: 0.62,
        flow: { strength: calm ? 0.01 : 0.13, z: 0.18, scale: 0.48 },
        size: side < 0 ? [0.065 * r, 0.128 * r] : [0.046 * r, 0.083 * r], sizeOver: keys([0, 0], [0.19, 1], [0.68, 0.9], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.34, close: { size: keys([0, 1], [0.32, 0], [1, 0]) } });
    }
    fx.shape(sleeveWater, { name: 'gleam', size, close, color: 'primary', color2: 'core', color3: 'accent',
      p: { ...water, thickness, reflection: 1 }, glow: 0.38 });
    fx.sound('rain', { loop: true, volume: 0.2, pitch: 0.84 });
    fx.sound('pop', { when: 'stop', pitch: 1.31, volume: 0.32 });
  },
});

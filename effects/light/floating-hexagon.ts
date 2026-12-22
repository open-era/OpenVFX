import { defineEffect, keys, TAU } from '../../core/index.ts';
import { floatingHexagon } from '../../shapes/floating-hexagon.ts';

export default defineEffect({
  id: 'light.floating-hexagon',
  title: 'Glowing mid-air hexagon outline',
  category: 'light',
  use: 'Place the centre at a suspended target or shield node and stop the hovering outline when it deactivates.',
  find: {
    en: ['glowing mid-air hexagon outline', 'floating neon hexagon', 'hollow six-sided light frame', 'hovering hexagonal rim', 'luminous hex marker'],
    zh: ['空中发光六边形轮廓', '悬浮霓虹六边形', '空心六角光框', '六边形发光标记'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'sustained', duration: 3, attack: 0.16, release: 0.48,
  extent: 1.82, extentMax: 2.68,
  kind: 'rim', objects: [], elemental: true,
  params: {
    radius: { default: 1.18, min: 0.65, max: 1.65, about: 'Distance from the centre to each corner in units.' },
    width: { default: 0.074, min: 0.042, max: 0.115, about: 'Width of the light tube as a fraction of the radius.' },
    spread: { default: 0.18, min: 0.09, max: 0.27, about: 'Reach of the coloured glow on either side of the tube in radii.' },
    hover: { default: 0.09, min: 0, max: 0.21, about: 'Vertical travel each way in radii, with 0 for a stationary frame.' },
    angle: { default: 0, min: -0.26, max: 0.524, about: 'Turn the frame in radians, from a slight tilt to a point at the top.' },
    count: { default: 2, min: 1, max: 4, about: 'Number of bright crests circulating along the edges.' },
    point: { default: 0.12, min: 0.055, max: 0.21, about: 'Length of each corner glint in radii.' },
  },
  variants: {
    beacon: { about: 'An upright amber point marks a distant objective with one broad sweep.', colors: ['#ff9028', '#ac391b', '#ffde59', '#fff9cf'], params: { angle: 0.524, radius: 1.49, count: 1, spread: 0.25 } },
    lock: { about: 'A compact, stationary red lock for a selected target.', colors: ['#ff4054', '#8f1249', '#ffae8e'], params: { radius: 0.74, hover: 0, width: 0.105, count: 4 }, speed: 1.35 },
    frost: { about: 'A fine icy filament with long corner glints floats slowly above a ward.', colors: ['#59caff', '#4250ce', '#acfaff'], params: { width: 0.045, point: 0.2, hover: 0.16, angle: -0.19 }, speed: 0.68 },
  },
  build(fx) {
    const { radius, width, spread, hover, angle, count, point } = fx.p as Record<
      'radius' | 'width' | 'spread' | 'hover' | 'angle' | 'count' | 'point', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.next() * TAU;
    const bob = fx.rand.next() * TAU;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const close = {
      size: keys([0, 1], [0.12, 1.025], [0.4, 0.65], [0.62, 0.12], [0.7, 0]),
      p: { width: keys([0, 1], [0.4, 1.18], [0.65, 2.8]) },
    };
    const outerClose = { ...close, alpha: keys([0, 1], [0.22, 0]) };
    const layer = (zf: number, a: number, g: number) => ({
      size: r / 0.72,
      facing: 'upright' as const,
      pos: (u: number): [number, number, number] => [0, calm ? 0 : r * hover * Math.sin(TAU * u + bob), zf * r],
      close: zf === 0 ? close : outerClose,
      alpha: soft ? a : 1,
      glow: g,
    });
    const tube = {
      angle, width: 0.72 * width, spread: 0.72 * spread, point: 0.72 * point, count: Math.round(count),
      phase: (u: number) => start + (calm ? 0 : TAU * u),
    };
    for (const [zf, a, g] of [[-0.14, 0.25, 0.18], [0, 0.65, 0.44], [0.14, 0.25, 0.18]] as const) {
      fx.shape(floatingHexagon, { ...layer(zf, a, soft ? g : (zf === 0.14 ? 0.68 : 0)), name: 'halo', color: 'secondary', color2: 'primary', p: { ...tube, pass: 0 } });
    }
    for (const [zf, a, g] of [[-0.14, 0.42, 0.08], [-0.07, 0.46, 0.08], [0, 0.78, 0.14], [0.07, 0.46, 0.08], [0.14, 0.42, 0.08]] as const) {
      fx.shape(floatingHexagon, { ...layer(zf, a, soft ? g : (zf === 0.14 ? 0.32 : 0)), name: 'rim', color: 'primary', color2: 'accent', p: { ...tube, pass: 1 } });
    }
    for (const [zf, a, g] of [[-0.15, 0.28, 0.18], [0, 0.68, 0.42], [0.15, 0.28, 0.18]] as const) {
      fx.shape(floatingHexagon, { ...layer(zf, a, soft ? g : (zf === 0.15 ? 0.62 : 0)), name: 'filament', color: 'accent', color2: 'core', p: { ...tube, pass: 2 } });
    }
    fx.sound('shield', { volume: 0.48 });
  },
});

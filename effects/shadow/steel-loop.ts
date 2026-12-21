import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { loopCast } from '../../shapes/steel-loop.ts';

export default defineEffect({
  id: 'shadow.steel-loop',
  title: 'Steel loop casting a sharp shadow',
  category: 'shadow',
  use: 'Place at the pickup point to show a steel hoop turning in hard light above its hollow shadow.',
  find: {
    en: ['steel loop casting sharp shadow', 'metal hoop in hard light', 'ring with a hollow cast shadow', 'polished steel ring silhouette'],
    zh: ['钢环投下清晰阴影', '金属圈投影', '硬边空心环影', '强光下的钢圈'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.4, extent: 2.58, extentMax: 4.38, center: [0.27, 0.42],
  kind: 'shadow', objects: ['steel', 'bevel'],
  params: {
    radius: { default: 1.14, min: 0.85, max: 1.38, about: 'Outside radius of the steel loop.' },
    height: { default: 1.29, min: 0.98, max: 1.5, about: 'Height of the centre above the floor in radii.' },
    lean: { default: 0.64, min: 0.36, max: 0.83, about: 'Angle of the loop above the floor in radians.' },
    reach: { default: 0.55, min: 0.24, max: 0.82, about: 'Sideways shadow displacement per unit height.' },
    sweep: { default: 0.26, min: 0.06, max: 0.46, about: 'Range of the moving light across the loop.' },
    crossing: { default: 0.62, min: 0.32, max: 0.9, about: 'Fraction of the reveal occupied by the light sweep.' },
    polish: { default: 0.72, min: 0.18, max: 1, about: 'Strength of the reflected light along the steel edges.' },
    beam: { default: 1.84, min: 1.56, max: 2.12, about: 'Width of the illuminated ground in loop radii.' },
  },
  variants: {
    lowSun: { about: 'A long oblique cast from a high hoop in late sunlight.', params: { height: 1.36, reach: 0.8, lean: 0.79, beam: 2.1 }, colors: ['#ebbc83', '#82563f', '#fff0ce'] },
    overhead: { about: 'A low ring with a broad shadow directly underneath.', params: { height: 0.98, lean: 0.36, reach: 0.24, sweep: 0.1, polish: 0.38 } },
    quickSilver: { about: 'A small bright loop catches a fast sweep of cold light.', params: { radius: 0.88, crossing: 0.34, sweep: 0.43, polish: 1 }, speed: 1.4, colors: ['#97b6c9', '#40516a', '#deefff'] },
  },
  build(fx) {
    const { radius, height, lean, reach, sweep, crossing, polish, beam } = fx.p as Record<
      'radius' | 'height' | 'lean' | 'reach' | 'sweep' | 'crossing' | 'polish' | 'beam', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const h = r * height;
    const x = -0.29 * r;
    const phase = fx.rand.range(-0.045, 0.045);
    const open = (u: number) => ease.inOut(clamp01((u - 0.025) / 0.16)) * ease.inOut(clamp01((0.935 - u) / 0.18));
    const size = (u: number) => r * open(u);
    const pass = (u: number) => (ease.inOut(clamp01((u - 0.48) / crossing + 0.5)) - 0.5) * (fx.reduced ? 0.14 : 1);
    const angle = (u: number) => lean + phase + 0.28 * pass(u);
    const dx = (u: number) => reach + phase + sweep * pass(u);
    const dy = -0.22;
    const castX = (u: number) => x + h * dx(u);
    const castY = h * dy;
    const pool = (u: number) => r * ease.inOut(clamp01(u / 0.155)) * ease.inOut(clamp01((0.949 - u) / 0.184));
    fx.shape(loopCast, {
      name: 'sunlight', space: 'ground', pos: u => [castX(u) * 0.88, castY],
      size: [u => beam * pool(u), u => 1.38 * pool(u)], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { pool: 1, rake: u => 0.35 * dx(u) },
    });
    // The torus is tipped around the right axis. Project each unit of bar height
    // along (dx, dy, -1) to obtain both the shear and foreshortening of the cast.
    fx.shape(loopCast, {
      name: 'shadow', space: 'ground', pos: u => [castX(u), castY], size: u => 1.45 * size(u),
      color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary', glow: 0,
      p: { shear: u => dx(u) * Math.sin(angle(u)), depth: u => Math.cos(angle(u)) + dy * Math.sin(angle(u)) },
    });
    for (const outer of [true, false]) {
      const name = outer ? 'steel' : 'bevel';
      const band = (u: number) => size(u) * (outer ? 1 : 0.875);
      const face = outer ? 'primary' : 'core';
      fx.mesh({
        name, geometry: 'ring3', pos: [x, 0, h], size: band, rot: Math.PI / 2, tilt: u => -angle(u),
        color: face, color2: outer ? 'secondary' : 'primary', color3: outer ? 'core' : 'accent',
        rim: (outer ? 0.85 : 0.55) * polish, emissive: 0.035,
        fallback: { shape: ring, spec: {
          pos: [x, h * Math.sqrt(0.75)], size: [u => band(u) * 1.1, u => band(u) * 1.1 * Math.sin(Math.PI / 6 + angle(u))],
          color: face, color2: 'secondary', p: { radius: 0.835, width: 0.15, bloom: 0 },
        } },
      });
    }
    fx.sound('sparkle', { at: 0.28, pitch: 0.82, volume: 0.19 });
  },
});

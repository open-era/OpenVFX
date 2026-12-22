import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { cactusSweep } from '../../shapes/cactus-sweep.ts';

export default defineEffect({
  id: 'shadow.cactus-sweep',
  title: 'Cactus shadows sweeping sand',
  category: 'shadow',
  use: 'Centre on a patch of desert to show the hours passing as long saguaro shadows turn across the dunes.',
  find: {
    en: ['cactus shadows sweeping sand', 'saguaro shadow time lapse', 'desert sun moving over dunes', 'cacti casting long shadows'],
    zh: ['仙人掌影子扫过沙地', '沙漠日影移动', '仙人掌长影', '沙丘上的光影流逝'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4.5,
  extent: 3.2, extentMax: 4.6,
  kind: 'shadow', objects: ['sand', 'cacti'],
  params: {
    radius: { default: 3.2, min: 1.9, max: 4.6, about: 'Half span of the sandy clearing in world units.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of saguaros casting shadows.' },
    girth: { default: 1, min: 0.72, max: 1.28, about: 'Thickness of the trunks and their branching arms.' },
    spread: { default: 0.26, min: 0.21, max: 0.33, about: 'Distance from each trunk to its raised arms as a fraction of height.' },
    reach: { default: 1.14, min: 0.76, max: 1.34, about: 'Length of the low-sun shadows relative to cactus height.' },
    sweep: { default: 0.78, min: 0.32, max: 1.06, about: 'Sideways travel of each shadow tip per unit of cactus height.' },
    crossing: { default: 0.74, min: 0.42, max: 0.84, about: 'Fraction of the play spent crossing the clearing.' },
    ripples: { default: 8, min: 4, max: 14, about: 'Number of wind-carved sand ridges per unit of dune depth.' },
  },
  variants: {
    highNoon: {
      about: 'A single stout cactus casts a short shadow on pale, fine sand.',
      colors: ['#f6c879', '#54364b', '#ffeeb0'],
      params: { count: 1, girth: 1.25, sweep: 0.36, reach: 0.77, ripples: 13 },
    },
    redMesa: {
      about: 'Three narrow shadows fan across iron-red dunes in the last light.',
      colors: ['#e5743e', '#392445', '#ffb356'],
      params: { count: 3, reach: 1.29, spread: 0.3, girth: 0.8, ripples: 5, crossing: 0.82 },
    },
    moonrise: {
      about: 'Slow silver-blue shadows cross the sand under an unseen moon.',
      colors: ['#6487b6', '#272550', '#b6eaff'], speed: 0.72,
      params: { sweep: 1, spread: 0.32, crossing: 0.8, ripples: 10 },
    },
  },
  build(fx) {
    const { radius, count, girth, spread, reach, sweep, crossing, ripples } = fx.p as Record<
      'radius' | 'count' | 'girth' | 'spread' | 'reach' | 'sweep' | 'crossing' | 'ripples', number>;
    const phase = fx.rand.next();
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * ease.outCubic(clamp01(u / 0.15)) * ease.smooth(clamp01((0.97 - u) / 0.18));
    const swing = (u: number) => fx.reduced ? -0.28 : sweep * (2 * ease.smooth(clamp01((u - 0.065) / crossing)) - 1);
    const n = Math.round(count);
    // The dune is a slope tilted back from the viewer; each saguaro stands upright where its root meets it.
    const tilt: [number, number, number] = [0, 0.643, 0.766];
    const common = { phase, swing, reach, girth, spread, ripples, count: n };
    for (const [layer, name] of (['sand', 'shadows'] as const).entries()) {
      fx.shape(cactusSweep, {
        name, size, glow: 0, facing: tilt, pos: [0, 0, 0],
        color: name === 'sand' && !fx.recoloured(name) ? 'gold' : 'primary',
        color2: 'secondary', color3: 'accent',
        p: { ...common, layer },
      });
    }
    // Back to front: the far cactus, the left cactus, then the leading one.
    const roots: readonly [number, number][] = [[1, 0.155], [2, 0.075], [0, 0.035]];
    for (const [only, root] of roots) {
      fx.shape(cactusSweep, {
        name: 'cacti', size, glow: 0, facing: 'upright', pos: u => [0, 0, -0.643 * root * size(u)],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...common, layer: 2, only },
      });
    }
    fx.sound('sweep', { volume: 0.2, pitch: 0.62 });
  },
});

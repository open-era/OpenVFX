import { defineEffect } from '../../core/index.ts';
import { acornShell } from '../../shapes/light-barnacle-sunset-rim.ts';

// Right, away and size on the tidal shelf, in order of importance.
const colony = [
  [-0.21, 0.22, 0.94], [0.86, -0.25, 0.70], [-0.73, -0.74, 0.58],
  [-1.16, 0.19, 0.55], [0.63, 0.69, 0.55], [0.12, -0.88, 0.45],
  [-0.76, 0.88, 0.41],
] as const;

export default defineEffect({
  id: 'light.barnacle-sunset-rim',
  title: 'Sunset glow outlining barnacles',
  category: 'light',
  use: 'Place on a tidal rock to catch the last sunlight along a colony of chipped barnacle shells.',
  find: {
    en: ['sunset glow outlining barnacles', 'golden rim light on barnacle shells', 'rock pool at dusk', 'sunlit crustacean shell edges', 'low tide glints'],
    zh: ['夕阳勾勒藤壶轮廓', '藤壶壳缘金光', '潮间带岩石暮光', '落日下的潮池'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65, attack: 0.22,
  extent: 1.92, extentMax: 2.5,
  kind: 'rim', objects: ['shells'],
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of barnacles on the rock.' },
    radius: { default: 1, min: 0.68, max: 1.25, about: 'Scale of the colony and its reflections.' },
    lip: { default: 0.48, min: 0.36, max: 0.59, about: 'Mouth radius relative to the flared shell base.' },
    rise: { default: 0.3, min: 0.16, max: 0.41, about: 'Lift of the opening above the skirt.' },
    tooth: { default: 1, min: 0.36, max: 1.45, about: 'Depth of the chips and ridges around each lip.' },
    line: { default: 0.118, min: 0.045, max: 0.18, about: 'Thickness of the sunlit edge.' },
    sweep: { default: 0.86, min: 0.26, max: 1.32, about: 'Angular travel of the reflection in radians on either side of its resting angle.' },
    spray: { default: 12, min: 4, max: 24, about: 'Salt glints shed each second in the breeze.' },
  },
  variants: {
    copper: { about: 'Broad copper rims on tall shells in the last red light.', colors: ['#fe833b', '#6d3145', '#ffcb63', '#fff3ca'], params: { rise: 0.4, line: 0.14, sweep: 0.46 } },
    tidePool: { about: 'A dense bed of low shells glistens blue under reflected sky.', colors: ['#42cbdc', '#303563', '#ffb97b', '#faf0de'], params: { count: 7, rise: 0.18, lip: 0.56, spray: 20 } },
    outcrop: { about: 'Three large jagged shells catch a narrow, slow reflection.', speed: 0.72, params: { count: 3, radius: 1.24, line: 0.055, tooth: 1.4, spray: 5 } },
  },
  build(fx) {
    const { count, radius, lip, rise, tooth, line, sweep, spray } = fx.p as Record<
      'count' | 'radius' | 'lip' | 'rise' | 'tooth' | 'line' | 'sweep' | 'spray', number>;
    const k = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const close = { size: (u: number) => Math.max(0, 1 - (u / 0.8) ** 2) ** 2 };
    const arc = sweep * (fx.reduced ? 0.22 : 1);
    const bed = colony.slice(0, Math.round(count)).sort((a, b) => b[1] - a[1]);
    for (const [x, z, r] of bed) {
      const seed = fx.rand.angle();
      const common = {
        space: 'ground' as const, pos: [x*k, z*k] as const, close,
        size: r * k * fx.rand.range(0.95, 1.05), rot: fx.rand.range(-0.32, 0.32),
      };
      const contour = { seed, tooth, lip: lip * fx.rand.range(0.92, 1.07), rise: rise * fx.rand.range(0.86, 1.08) };
      const angle = (u: number) => phase + 2 * Math.PI * u - x * 0.83 + z * 0.33;
      const beam = (u: number) => -0.6 + arc * Math.sin(angle(u)) + common.rot;
      fx.shape(acornShell, {
        ...common, name: 'shells', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...contour, beam },
      });
      fx.shape(acornShell, {
        ...common, name: 'sunlight', color: 'accent', color2: fx.recoloured('sunlight') ? 'primary' : 'gold',
        color3: fx.recoloured('sunlight', true) ? 'primary' : 'core', glow: 0.68,
        p: { ...contour, pass: 1, beam, line: u => line * (1 + 0.31 * Math.cos(angle(u))),
          strength: u => 0.68 + 0.32 * Math.sin(angle(u) + seed) },
      });
    }
    fx.field({
      name: 'salt', sprite: 'mote', rate: spray * fx.intensity, life: [0.46, 1],
      from3d: { shape: 'box', at: [0, 0.28*k, 0], w: 2.5*k, h: 0.54*k, d: 1.85*k },
      speed: [0.05*k, 0.28*k], dir: 0.46, spread: 1.1, tilt: 0.25, gravity: 0.44*k,
      size: [0.026*k, 0.061*k], sizeOver: u => Math.sin(Math.PI*u) ** 2,
      color: ['primary', 'core', 'accent'], glow: 0.8, close: { size: u => Math.max(0, 1 - u*3) },
    });
    fx.sound('sparkle', { at: 0.12, volume: 0.18, pitch: 0.8 });
  },
});

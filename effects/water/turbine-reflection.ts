import { defineEffect, type Fx } from '../../core/index.ts';
import { turbineMirror } from '../../shapes/turbine-reflection.ts';

type Controls = 'radius' | 'span' | 'chord' | 'speed' | 'moon' | 'chop' | 'waves' | 'shine';

// Only the reflected image is drawn. The host can put its turbine at the far end of the pool.
function build(fx: Fx<Controls>) {
  const { radius, span, chord, speed, moon, chop, waves, shine } = fx.p as Record<Controls, number>;
  const size = radius * Math.sqrt(fx.intensity);
  const ground = {
    space: 'ground' as const, size, dur: fx.duration, glow: 0,
    close: { size: (u: number) => Math.max(0, 1 - u * u * (3 - 2 * u)) },
  };
  const calm = fx.reduced;
  const water = {
    phase: fx.rand.range(0, 6.283185), start: fx.rand.range(0, 2.094395),
    span, chord, moon, waves, shine, chop: chop * (calm ? 0.32 : 1),
    // A third of a turn exchanges identical blades, so the seam is independent of start angle.
    turns: calm ? 0 : Math.round(speed), drift: calm ? 1 : 2,
  };
  fx.shape(turbineMirror, { ...ground, name: 'swell', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...water, layer: 0 } });
  fx.shape(turbineMirror, { ...ground, name: 'moonlight', color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.16, p: { ...water, layer: 1 } });
  fx.shape(turbineMirror, { ...ground, name: 'reflection', color: 'secondary', color2: 'primary', color3: 'core',
    p: { ...water, layer: 2 } });
  fx.shape(turbineMirror, { ...ground, name: 'crests', color: 'primary', color2: 'core', color3: 'accent',
    glow: 0.24, p: { ...water, layer: 3 } });
  fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.65 });
}

export default defineEffect({
  id: 'water.turbine-reflection', title: 'Moonlit wind turbine reflection', category: 'water',
  use: 'Center on the water in front of an offshore wind turbine to mirror its turning blades in a broken path of moonlight.',
  find: {
    en: ['turbine reflections rippling in moonlight', 'offshore wind farm reflection', 'windmill blades mirrored on waves', 'moonlit rotor silhouette', 'wind turbine on rippling water'],
    zh: ['月光下风力发电机的倒影', '海上风电场倒影', '水面波纹中的风车叶片', '月夜风机剪影'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 6, release: 0.6,
  extent: 2.5, extentMax: 3.2, kind: 'reflect', objects: [], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.2, about: 'Half-width of the reflected scene in world units.' },
    span: { default: 0.55, min: 0.39, max: 0.62, about: 'Reach of each blade as a fraction of the reflection radius.' },
    chord: { default: 0.052, min: 0.036, max: 0.078, about: 'Width of the blade shoulders and weight of the mirrored tower.' },
    speed: { default: 3, min: 1, max: 5, about: 'Number of blades passing the mast per cycle, rounded to whole blades.' },
    moon: { default: 0.39, min: 0.22, max: 0.49, about: 'Radius of the full moon reflected behind the rotor.' },
    chop: { default: 0.048, min: 0.012, max: 0.086, about: 'Sideways displacement of the mirror image on a wave face.' },
    waves: { default: 11, min: 6, max: 17, about: 'Wave rows across the reflection from far to near.' },
    shine: { default: 0.54, min: 0.2, max: 0.94, about: 'Breadth of silver highlights along the moving crests.' },
  },
  variants: {
    glassBay: { about: 'A slow rotor turns across a large pearl moon in sheltered water.', speed: 0.75,
      params: { speed: 1, moon: 0.49, chop: 0.014, waves: 6, shine: 0.26 }, colors: ['#4e9ebf', '#192d60', '#9edaff', '#f1fcff'] },
    gale: { about: 'Short choppy waves fragment the broad blades of a fast rotor.',
      params: { speed: 5, chord: 0.074, waves: 16, chop: 0.081, moon: 0.26, shine: 0.87 }, colors: ['#42b2b8', '#193455', '#91d9dc', '#d4ffff'] },
    harvestMoon: { about: 'A copper moon rises behind a smaller turbine in long rolling swells.',
      params: { moon: 0.46, span: 0.41, speed: 2, waves: 8, shine: 0.76 }, colors: ['#bd6382', '#372859', '#ff9f58', '#ffecbb'] },
  },
  build, reduced: build,
});

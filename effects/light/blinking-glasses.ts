import { defineEffect, keys } from '../../core/index.ts';
import { buildTempleArmSolid, spectacleGlass, spectacleRims, lensSweep, mirroredLamps } from '../../shapes/blinking-glasses.ts';

type Control = 'radius' | 'height' | 'rim' | 'count' | 'bulb' | 'duty' | 'drift' | 'streak' | 'lean';

export default defineEffect({
  id: 'light.blinking-glasses',
  title: 'Blinking lights reflected in glasses',
  category: 'light', kind: 'lamprow', objects: ['lenses', 'frames'],
  use: 'Place at the bridge of a pair of glasses to show a row of blinking lights reflected in both lenses.',
  find: {
    en: ['blinking lights reflected in glasses', 'flashing lights on eyeglasses', 'spectacle lens glints', 'city lights mirrored in sunglasses', 'blinking dashboard reflections'],
    zh: ['眼镜上闪烁的灯光倒影', '镜片反光', '墨镜中的霓虹灯', '眼镜上闪动的光点', '镜片映出指示灯'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.56,
  extent: 2.2, extentMax: 3,
  params: {
    radius: { default: 2.2, min: 1.35, max: 3, about: 'Half-width of the glasses including their hinges.' },
    height: { default: 0.29, min: 0.21, max: 0.37, about: 'Height of the lens relative to the frame width.' },
    rim: { default: 0.037, min: 0.019, max: 0.062, about: 'Thickness of the rims and bridge.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of lamps reflected in each lens.' },
    bulb: { default: 0.055, min: 0.032, max: 0.079, about: 'Size of each light before the reflections touch.' },
    duty: { default: 0.4, min: 0.18, max: 0.72, about: 'How long each lamp shines during a blink.' },
    drift: { default: 0.043, min: 0.01, max: 0.072, about: 'Sideways travel of the reflected lights as the viewing angle shifts.' },
    streak: { default: 0.049, min: 0.022, max: 0.085, about: 'Breadth of the reflected skylight on each lens.' },
    lean: { default: 0.46, min: 0.14, max: 0.85, about: 'Slant of the twin streaks across the curved glass.' },
  },
  variants: {
    patrol: { about: 'Broad red and blue beacons alternate on low, heavy sunglasses.', colors: ['#3a93ff', '#202351', '#ff3649'],
      params: { count: 2, bulb: 0.079, height: 0.22, rim: 0.057, duty: 0.29 }, speed: 1.4 },
    cockpit: { about: 'A bank of tiny green instrument lights reflects in tall, wire-rimmed glasses.', colors: ['#63ffb1', '#104854', '#ffb854'],
      params: { count: 6, bulb: 0.037, height: 0.35, rim: 0.02, drift: 0.012, lean: 0.2 } },
    boulevard: { about: 'Warm shop lights linger under long bands of moving evening sky.', colors: ['#ffb552', '#542859', '#fe77c1'],
      params: { count: 3, bulb: 0.074, streak: 0.08, lean: 0.78, duty: 0.69, drift: 0.071 }, speed: 0.68 },
    headlightGlare: { about: 'Paired headlights flash across dark, thick-rimmed goggles in broad bands of cold white glare.',
      colors: ['#d6edff', '#0c192b', '#fff4d8'], speed: 1.25, glow: 2, parts: { frames: { colors: ['#49647b', '#0e1a29', '#96b7c8'] } },
      params: { height: 0.33, rim: 0.058, count: 2, bulb: 0.079, duty: 0.66, drift: 0.072, streak: 0.085, lean: 0.78 } },
  },
  build(fx) {
    const { radius, height, rim, count, bulb, duty, drift, streak, lean } = fx.p as Record<Control, number>;
    const width = radius * Math.sqrt(fx.intensity);
    const size = [width, width * 0.5] as const;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, 1);
    const level = fx.rand.range(-0.12, 0.28);
    const roll = fx.rand.range(-0.06, 0.06);
    const travel = (u: number) => drift * (fx.reduced ? 0.1 : 1) * Math.sin((u + phase) * 2 * Math.PI);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.77, 0], [1, 0]) };
    const meshClose = { size: keys([0, 1], [0.18, 0.88], [0.64, 0], [1, 0]) };
    for (const side of [-1, 1] as const) {
      fx.mesh({
        name: 'frames', size: width, rot: 0, tilt: roll, variation: 0, close: meshClose,
        geometry: buildTempleArmSolid(side, height, rim),
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.06, fallback: 'none',
      });
    }
    fx.shape(spectacleGlass, {
      name: 'lenses', size, rot: roll, facing: 'upright', pos: [0, 0, 0], close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { height, tint: flat ? 1 : 0.84 }, glow: 0,
    });
    fx.shape(lensSweep, {
      name: 'sheen', size, rot: roll, facing: 'upright', pos: [0, 0, 0.03], close, color: 'accent', color2: 'primary',
      p: { height, rim, width: streak, lean, shift: u => 1.5 * travel(u) }, glow: flat ? 0 : 0.15,
    });
    fx.shape(mirroredLamps, {
      name: 'lights', size, rot: roll, facing: 'upright', pos: [0, 0, 0.055], close, color: 'primary', color2: 'accent', color3: 'core',
      p: { height, rim, count: Math.round(count), radius: bulb, duty, level, shift: travel,
        phase: u => phase + u * (fx.reduced ? 1 : 3), calm: fx.reduced ? 1 : 0 }, glow: flat ? 0 : 0.45,
    });
    fx.shape(spectacleRims, {
      name: 'frames', size, rot: roll, facing: 'upright', pos: [0, 0, 0.08], close, color: 'primary', color2: 'secondary', color3: 'core', p: { height, rim }, glow: 0,
    });
    fx.sound('hit', { when: 'stop', volume: 0.048, pitch: 1.7 });
  },
});

import { defineEffect, ease } from '../../core/index.ts';
import { raftDusk, raftGleams, raftSun } from '../../shapes/bamboo-raft-sunset.ts';

export default defineEffect({
  id: 'nature.bamboo-raft-sunset',
  title: 'Bamboo raft darkens at sunset',
  category: 'nature',
  use: 'Place at the waterline for a river crossing as the last sunlight leaves a lashed bamboo raft in silhouette.',
  find: {
    en: ['bamboo raft darkens at sunset', 'bamboo raft silhouette', 'last light on a river raft', 'bamboo poles in fading sunlight', 'raft at dusk'],
    zh: ['夕阳下渐暗的竹筏', '竹排剪影', '落日余晖', '黄昏河面上的竹筏'],
  },
  events: ['level.complete', 'water.splash'],
  timing: 'once', duration: 4, extent: 3.2, extentMax: 4.2,
  kind: 'sky', objects: ['raft'],
  params: {
    radius: { default: 3.2, min: 2.2, max: 4.2, about: 'Half span of the crossing in scene units.' },
    poles: { default: 6, min: 4, max: 8, about: 'Number of hollow canes bound side by side.' },
    length: { default: 0.62, min: 0.46, max: 0.69, about: 'Half length of the canes relative to the crossing.' },
    tilt: { default: 0.27, min: 0.1, max: 0.42, about: 'Slope of the receding deck across the water.' },
    sunset: { default: 0.72, min: 0.48, max: 0.87, about: 'Fraction of the play before the sun slips below the river.' },
    sunSize: { default: 0.25, min: 0.15, max: 0.32, about: 'Radius of the sun relative to the crossing.' },
    ripples: { default: 16, min: 10, max: 24, about: 'Number of broken bands of reflected light on the river.' },
    swell: { default: 0.026, min: 0.006, max: 0.06, about: 'Height of the swell rocking the raft.' },
  },
  variants: {
    copperRiver: {
      about: 'A broad ferry crosses under a large copper sun that lingers on the horizon.',
      params: { poles: 8, tilt: 0.14, sunSize: 0.32, sunset: 0.85, ripples: 12 },
      colors: ['#e67038', '#472038', '#ffb532', '#fff2be'],
    },
    blueHour: {
      about: 'A small raft loses the last silver light early on a still indigo river.',
      params: { length: 0.49, swell: 0.008, sunset: 0.49, sunSize: 0.17, ripples: 22 },
      colors: ['#608ecd', '#362560', '#a7d7ef', '#fff0df'], speed: 0.78,
    },
    swiftCurrent: {
      about: 'Four long canes pitch high over the broken reflections of a fast crossing.',
      params: { poles: 4, length: 0.68, tilt: 0.41, swell: 0.06, ripples: 24 }, speed: 1.38,
    },
    rollingSwell: {
      about: 'A wide raft lifts, pitches and settles over rolling swells as successive crests pass beneath a low amber sun.',
      params: { poles: 7, length: 0.57, tilt: 0.1, swell: 0.06, ripples: 19, sunset: 0.7, sunSize: 0.23 },
      colors: ['#ff9f43', '#123f4e', '#e0854a', '#ffedc0'], speed: 1.22,
    },
  },
  build(fx) {
    const { radius, poles, length, tilt, sunset, sunSize, ripples, swell } = fx.p as Record<
      'radius' | 'poles' | 'length' | 'tilt' | 'sunset' | 'sunSize' | 'ripples' | 'swell', number>;
    const phase = fx.rand.angle();
    const sunX = fx.rand.range(-0.36, -0.13);
    const motion = fx.reduced ? 0.15 : 1;
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.smooth(Math.min(1, Math.max(0, (0.99 - u) / 0.18)));
    const dusk = (u: number) => ease.smooth(Math.min(1, u / sunset));
    // Separate the setting sun, tilted river reflections and thick 3D raft in depth; 2D ignores facing/z.
    fx.shape(raftSun, {
      name: 'sun', facing: 'upright', pos: u => [0, 0, -0.44 * size(u)],
      size, color: fx.recoloured('sun') ? 'primary' : 'gold', color2: 'core', color3: 'accent',
      glow: 0.18, p: { sunX, sunSize, dusk },
    });
    fx.shape(raftGleams, {
      name: 'reflections', facing: [0, 0.78, 0.625], pos: u => [0, 0, -0.16 * size(u)],
      size, color: 'secondary', color2: 'accent', color3: fx.recoloured('reflections') ? 'primary' : 'gold',
      glow: 0.06, p: { sunX, ripples: Math.round(ripples), phase, dusk, motion },
    });
    for (const [zf, shade] of [[0.02, 0.64], [0.045, 0.76], [0.07, 0.86], [0.095, 0.94], [0.12, 1]] as const) {
      fx.shape(raftDusk, {
        name: 'raft', facing: [0, 0.72, 0.694], pos: u => [0, 0, zf * size(u)],
        size, color: 'primary', color2: 'secondary', color3: fx.recoloured('raft') ? 'accent' : 'gold', glow: 0,
        p: { poles: Math.round(poles), span: length, tilt, dusk, phase, swell: swell * motion, shade },
      });
    }
    fx.sound('rain', { volume: 0.12 });
  },
});

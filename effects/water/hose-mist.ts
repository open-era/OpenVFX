import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'water.hose-mist',
  title: 'Falling hose mist',
  category: 'water',
  use: 'Place at a garden hose nozzle pointing right and stop when the valve closes to let the fine spray settle.',
  find: {
    en: ['water hose mist drifting down', 'garden hose mist', 'fine spray falling from a nozzle', 'settling water droplets', 'misting hose'],
    zh: ['水管喷出的水雾缓缓落下', '花园水管喷雾', '喷头细雾', '飘落的水珠'],
  },
  events: [],
  timing: 'sustained',
  duration: 2,
  release: 0.85,
  center: [1.45, -1.05],
  extent: 2.95,
  extentMax: 4.25,
  kind: 'spray',
  objects: [],
  elemental: true,
  params: {
    rate: { default: 145, min: 80, max: 230, about: 'Number of fine droplets leaving the hose each second.' },
    speed: { default: 6, min: 4.2, max: 7.4, about: 'Speed of the leading water at the mouth in units per second.' },
    spread: { default: 0.32, min: 0.14, max: 0.48, about: 'Radius of the spray cone per unit of forward travel.' },
    gravity: { default: 6.3, min: 4, max: 8.2, about: 'Downward acceleration of the spray in units per second squared.' },
    dropSize: { default: 0.057, min: 0.038, max: 0.076, about: 'Radius of the largest beads of water.' },
    haze: { default: 0.33, min: 0.15, max: 0.45, about: 'Radius of the veils of atomized water as they spread.' },
    bore: { default: 0.045, min: 0.025, max: 0.08, about: 'Radius of the concentrated spray at the hose mouth.' },
  },
  variants: {
    dew: { about: 'A quiet, broad fan of fine dew for watering seedlings.', speed: 0.8, params: { rate: 190, speed: 4.6, spread: 0.46, dropSize: 0.047, haze: 0.4, gravity: 4.6 } },
    pressure: { about: 'A long, narrow spray with a bright spine for rinsing a path.', params: { rate: 200, speed: 7.4, spread: 0.19, gravity: 4.2, bore: 0.067, haze: 0.29, dropSize: 0.065 } },
    drench: { about: 'A dense curtain of large drops for soaking a flower bed.', params: { rate: 215, dropSize: 0.061, gravity: 8, speed: 5.2, bore: 0.075 } },
  },
  build(fx) {
    const { rate, speed, spread, gravity, dropSize, haze, bore } = fx.p as Record<
      'rate' | 'speed' | 'spread' | 'gravity' | 'dropSize' | 'haze' | 'bore', number>;
    const flat = fx.look.solid > 0;
    const aim = fx.rand.range(0.035, 0.12);
    const tilt = fx.rand.range(-0.08, 0.08);
    const pace = fx.reduced ? 0.78 : 1;
    const v = speed * pace;
    const g = gravity * pace;
    const density = rate * fx.intensity;
    const cone = { shape: 'cone' as const, h: bore * 2, r: bore * 2 * spread };

    // Tiny droplets shed momentum first. They open into a slow, curling veil behind the leading beads.
    const radius = haze * (flat ? 0.48 : 1.14) * (fx.reduced ? 1.15 : 1);
    fx.field({
      name: 'mist', sprite: 'puff', from3d: cone, dir: aim, tilt, spread: 0,
      rate: density * (flat ? 0.85 : 1.25), life: [0.85, 1.25], speed: [v * 0.48, v], drag: 2.55, gravity: g,
      flow: { strength: 0.16 * pace, scale: 0.6, scroll: 1.4, z: 0.18 },
      size: [radius * 0.55, radius], sizeOver: keys([0, 0.08], [0.32, 0.72], [0.7, 1], [1, 0]),
      color: ['primary', 'secondary', 'secondary', 'accent'], alpha: flat ? 0.58 : 0.25, glow: 0.06,
      alphaOver: keys([0, 0], [0.22, 1], [0.54, 0.85], [1, 0]),
      close: { size: keys([0, 1], [0.18, 0.8], [0.62, 0]) },
    });

    // The denser outer beads coast farther, turning from streaks into round drops in the falling fan.
    fx.field({
      name: 'droplets', sprite: 'mote', from3d: cone, dir: aim, tilt, spread: 0,
      rate: density, life: [0.82, 1.2], speed: [v * 0.58, v], drag: 1.85, gravity: g,
      size: [dropSize * 0.46, dropSize], sizeOver: keys([0, 0.18], [0.22, 1], [0.66, 0.9], [1, 0]),
      rot: 'velocity', aspect: [1, 1.65], color: ['core', 'accent', 'primary', 'secondary'], glow: 0.28,
      close: { size: keys([0, 1], [0.22, 0.76], [0.68, 0]) },
    });

    // Short liquid threads keep the source tight, rather than filling the whole fan with fog.
    fx.sprites({
      name: 'jet', sprite: 'spark', from: { shape: 'disc', r: bore },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: bore }, tilt, flowZ: spread * 0.35 },
      rate: density * 0.65, life: [0.14, 0.32], dir: aim, spread: spread * 0.85,
      speed: [v * 0.75, v], gravity: g, drag: 1.9, size: [bore * 0.58, bore * 1.05],
      sizeOver: keys([0, 0.6], [0.23, 1], [0.67, 0.6], [1, 0]), velocityStretch: { amount: 0.52, max: 3.2 },
      aspect: [1.2, 1.8], rot: 'velocity', color: ['core', 'secondary', 'primary'], glow: 0.32,
      close: { size: keys([0, 1], [0.18, 0]) },
    });
    fx.sound('rain', { loop: true, pitch: 1.3, volume: 0.38 });
  },
});

import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { refractedShaft } from '../../shapes/refracted-shaft.ts';

export default defineEffect({
  id: 'weather.refracting-mist',
  title: 'Distant lights bending in mist',
  category: 'weather',
  use: 'Play between the viewer and a distant shore when a mist spell briefly bends the lights toward the water.',
  find: {
    en: ['thickening mist bending distant light', 'refracted shafts in fog', 'far lights distorted by sea mist', 'fog bank rolling in'],
    zh: ['渐浓的雾气折射远处灯光', '海雾中的弯曲光束', '雾气渐浓', '远岸灯光变形'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 3.6, extent: 3.1, extentMax: 4,
  kind: 'vapour', objects: [], elemental: true,
  params: {
    count: { default: 54, min: 28, max: 82, about: 'Number of wisps across the near and far banks.' },
    radius: { default: 0.53, min: 0.36, max: 0.7, about: 'Half thickness of a fully formed wisp.' },
    spread: { default: 1.6, min: 1.15, max: 2.08, about: 'Half the distance between the outer lights.' },
    gather: { default: 0.54, min: 0.32, max: 0.72, about: 'Fraction of the play before the mist reaches full density.' },
    bend: { default: 0.42, min: 0.12, max: 0.58, about: 'Sideways refraction of the shafts in dense mist.' },
    width: { default: 0.2, min: 0.1, max: 0.29, about: 'Width of the scattered light around each ray.' },
    beacon: { default: 0.071, min: 0.046, max: 0.096, about: 'Radius of each distant light source.' },
  },
  variants: {
    harbor: { about: 'Warm pier lights show through a thin blue evening mist.', colors: ['#84bdda', '#36497b', '#ffad54', '#fff1b8'], params: { count: 33, bend: 0.2, spread: 2, beacon: 0.09 } },
    whiteout: { about: 'Heavy ice fog quickly swallows broad shafts of cold light.', colors: ['#b6e4f5', '#628ac1', '#87ffed'], params: { gather: 0.33, radius: 0.66, count: 76, width: 0.28 } },
    mirage: { about: 'Long, narrow shafts kink sharply in a slow violet haze.', speed: 0.75, params: { bend: 0.58, width: 0.12, spread: 1.25, gather: 0.66 }, hue: 68 },
  },
  build(fx) {
    const { count, radius, spread, gather, bend, width, beacon } = fx.p as Record<'count' | 'radius' | 'spread' | 'gather' | 'bend' | 'width' | 'beacon', number>;
    const flat = fx.look.solid > 0;
    const drift = fx.reduced ? 0.18 : 1;
    const phase = fx.rand.angle();
    const thick = (u: number) => {
      const t = clamp01((u - 0.055) / gather);
      return t * t * (3 - 2 * t);
    };
    const clear = keys([0, 1], [0.68, 1], [0.86, 0.56], [0.97, 0]);
    const light = keys([0, 0], [0.13, 1], [0.71, 0.94], [0.92, 0]);
    const puff = radius * Math.pow(fx.intensity, 0.18) * (flat ? 0.57 : 1);

    // Far haze collects around the sources. Nearer, lower wisps cross the feet of the rays.
    for (let i = -2; i <= 2; i++) {
      const x = 0.48 * spread * i - 0.1;
      const y = 0.04 + 0.16 * Math.sin(phase + i * 1.7);
      fx.sprites({
        name: 'mistBank', sprite: 'puff', count: 0.13 * count * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.49 },
        flight: { from3d: { shape: 'sphere', at: [x, y, -0.46], r: 0.49 }, flowZ: 0.13 },
        life: [3.08, 3.5], speed: [0.24 * drift, 0.68 * drift], dir: 0, spread: 0.62, drag: 4.8,
        size: [0.6 * puff, puff], aspect: [1.25, 1.82], rot: [-0.17, 0.17],
        sizeOver: u => (0.32 + 0.68 * thick(u)) * clear(u),
        alphaOver: u => thick(u) * clear(u), alpha: flat ? 0.57 : 0.36,
        color: ['secondary', 'secondary', 'primary'], glow: 0,
      });
    }

    for (let i = -1; i <= 1; i++) {
      const reach = i === 0 ? 1.77 : fx.rand.range(1.03, 1.34);
      const x = spread * i + fx.rand.range(-0.09, 0.09) - 0.47;
      const y = (i === 0 ? 1.18 : 0.72) + fx.rand.range(-0.16, 0.16);
      const wobble = fx.rand.range(0.81, 1.03);
      const haze = (u: number) => thick(u) * clear(u);
      const scale = (u: number) => reach * (flat ? Math.sqrt(light(u)) : 1);
      fx.shape(refractedShaft, {
        name: i === 0 ? 'beacon' : 'farLights',
        pos: u => [x + 0.3 * scale(u), y - 0.64 * scale(u)], size: scale,
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.6,
        alpha: u => flat ? 1 : light(u) * (1 - 0.18 * haze(u)),
        p: {
          bend: u => bend * wobble * haze(u) * (1 + 0.09 * drift * Math.sin(phase + 6 * u + i)),
          slope: 0.18 - i * 0.12, haze, width: u => width * (0.37 + 0.63 * haze(u)),
          pin: u => beacon * (1 - 0.25 * haze(u)),
        },
      });
    }

    for (let i = -1; i <= 1; i++) {
      const x = 0.83 * spread * i + 0.21;
      const y = -0.66 + 0.13 * Math.cos(phase + 3 * i);
      fx.sprites({
        name: 'driftingVeil', sprite: 'puff', count: 0.12 * count * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.38 },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.59], r: 0.38 }, flowZ: 0.1 },
        at: 0.22, life: [2.94, 3.28], dir: Math.PI, spread: 0.34, speed: [0.45 * drift, 1.14 * drift], drag: 4.8,
        size: [0.41 * puff, 0.84 * puff], aspect: [1.6, 2.15], rot: [-0.09, 0.09],
        sizeOver: u => (0.18 + 0.82 * thick(u)) * clear(u),
        alphaOver: u => thick(u) * clear(u), alpha: flat ? 0.54 : 0.44,
        color: ['primary', 'primary', 'secondary'], glow: 0.08,
      });
    }
    fx.sound('sweep', { volume: 0.13, pitch: 0.58 });
  },
});

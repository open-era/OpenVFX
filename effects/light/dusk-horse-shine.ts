import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { duskHorse } from '../../shapes/light-dusk-horse-shine.ts';

const PERIOD = 2;
const RELEASE = 0.6;

/** Shrinks standing layers cleanly to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

export default defineEffect({
  id: 'light.dusk-horse-shine',
  title: 'Dusk horse shine',
  category: 'light',
  use: 'Place at a horse mount standing on the ground for a soft warm dusk shine: rim light on its back, drifting motes and a gentle ground halo.',
  find: {
    en: ['soft dusk shine on a horse', 'warm sunset rim light on a horse', 'golden hour horse glow', 'dusk light over a horse silhouette', 'evening shine on a mount'],
    zh: ['黄昏马匹柔光', '日落马身轮廓光', '暮色马匹微光', '黄昏马影光晕'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  extentMax: 4.4,
  kind: 'rim',
  objects: ['horse'],
  params: {
    rim: { default: 0.85, min: 0.2, max: 1.2, about: 'Brightness and width of the warm rim light on the horse.' },
    glow: { default: 0.85, min: 0.3, max: 1.4, about: 'Size and brightness of the dusk halo around the horse.' },
    motes: { default: 60, min: 16, max: 140, about: 'Number of drifting dusk dust motes in the air.' },
    glints: { default: 16, min: 4, max: 36, about: 'Number of tiny coat glints lifting off the horse.' },
    drift: { default: 0.9, min: 0.25, max: 2, about: 'Speed and wandering of the motes and glints.' },
    reach: { default: 1.35, min: 0.6, max: 2, about: 'Spread of the warm light pool on the ground.' },
    pulse: { default: 0.5, min: 0, max: 1, about: 'Depth of the slow breathing of the shine, 0 for a steady light.' },
    height: { default: 1, min: 0.75, max: 1.3, about: 'Half-height of the horse and the scale of its shine.' },
  },
  variants: {
    sunset: {
      about: 'A hotter orange sunset shine with a brighter rim and more drifting motes.',
      colors: ['#ff7a45', '#7a2c52', '#ffd27a'],
      params: { glow: 1.15, motes: 95, rim: 1.05 },
      speed: 0.82,
    },
    mist: {
      about: 'A cool pale blue dusk with wide haze, a faint rim and very few glints.',
      colors: ['#9bb4dc', '#3d4a6e', '#eaf2ff'],
      params: { glow: 0.65, rim: 0.5, glints: 6, motes: 110, reach: 1.7 },
    },
    bare: {
      about: 'A horse-free dusk shine to lay over your own mount.',
      objects: false,
      params: { glow: 1.2, motes: 46, glints: 10 },
    },
    emberNight: {
      about: 'A deep violet night shine with slow golden glints and a strong pulse.',
      colors: ['#8a6bff', '#2a1e5c', '#ffe9a8'],
      params: { glow: 1, motes: 82, drift: 0.55, pulse: 0.85 },
      speed: 0.68,
    },
  },
  build(fx) {
    const { rim, glow: halo, motes, glints, drift, reach, pulse, height } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const H = height * k;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const n = fx.intensity;

    // Slow breathing, seamless over the period.
    const wave = (u: number): number => 1 - pulse * 0.26 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
    const haloSize = (1.3 + 0.55 * halo) * k;

    // ---- 1. Warm light pool lying flat on the ground under the hooves.
    if (flat) {
      fx.shape(disc, {
        name: 'groundGlow',
        space: 'ground',
        dur: PERIOD,
        pos: [0, 0],
        size: [reach * 1.2 * k * wave(0.5), reach * 0.5 * k * wave(0.5)],
        color: 'secondary',
        color2: 'primary',
        alpha: 1,
        glow: 0,
        p: { radius: 0.92, hole: -0.1, bloom: 0.15 },
        close: { size: closeShut },
      });
    } else {
      fx.shape(glow, {
        name: 'groundGlow',
        space: 'ground',
        dur: PERIOD,
        pos: [0, 0],
        size: [reach * 1.2 * k, reach * 0.5 * k],
        color: 'secondary',
        color2: 'primary',
        alpha: (u) => 0.55 * wave(u),
        glow: soft ? 0.45 : 0.1,
        p: { radius: 0.95, power: 1.7 },
        close: { size: closeShut },
      });
    }

    // ---- 2. Dusk ground halo ring: a ground-local mesh with a ring fallback in flat hosts.
    const ringR = (0.72 + 0.34 * (reach / 1.35)) * k;
    fx.mesh({
      name: 'groundRing',
      geometry: 'ring3',
      count: 1,
      size: 0.5 * ringR,
      pos: [0, 0, 0.02],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.8,
      emissive: soft ? 0.42 : 0.25,
      alpha: (u) => 0.55 + 0.25 * wave(u),
      close: { size: closeShut },
      fallback: {
        shape: ring,
        spec: {
          dur: PERIOD,
          pos: [0, 0],
          space: 'ground',
          size: [ringR, ringR * 0.42],
          color: 'primary',
          color2: 'accent',
          alpha: flat ? 1 : (u) => 0.7 * wave(u),
          glow: flat ? 0 : 0.7,
          p: { radius: 0.86, width: flat ? 0.06 : 0.05, bloom: 0.8 },
          close: { size: closeShut },
        },
      },
    });

    // ---- 3. Soft dusk halo behind the horse: wide warm bloom, a small hot core, and one scene light.
    if (flat) {
      fx.shape(disc, {
        name: 'shine',
        dur: PERIOD,
        pos: [0, H * 1.22],
        size: haloSize * 0.58 * wave(0.5),
        color: 'accent',
        color2: 'primary',
        alpha: 1,
        glow: 0,
        p: { radius: 0.9, hole: -0.1, bloom: 0.15 },
        close: { size: closeShut },
      });
      fx.shape(disc, {
        name: 'shine',
        dur: PERIOD,
        pos: [0, H * 1.16],
        size: haloSize * 0.24 * wave(0.5),
        color: 'core',
        color2: 'accent',
        alpha: 1,
        glow: 0,
        p: { radius: 0.86, hole: -0.1, bloom: 0.1 },
        close: { size: closeShut },
      });
    } else {
      fx.shape(glow, {
        name: 'shine',
        dur: PERIOD,
        pos: [0, H * 1.2],
        size: haloSize,
        color: 'accent',
        color2: 'primary',
        alpha: (u) => 0.5 * wave(u),
        glow: soft ? 0.8 : 0.2,
        p: { radius: 0.92, power: 1.9 },
        close: { size: closeShut },
      });
      fx.shape(glow, {
        name: 'shine',
        dur: PERIOD,
        pos: [0, H * 1.16],
        size: haloSize * 0.38,
        color: 'core',
        color2: 'accent',
        alpha: (u) => 0.45 * wave(u),
        glow: soft ? 0.9 : 0.15,
        p: { radius: 0.84, power: 2.2 },
        close: { size: closeShut },
      });
    }
    fx.light({
      name: 'shine',
      pos: [0, H * 1.2],
      color: 'primary',
      radius: (3.2 + 0.8 * halo) * k,
      intensity: (u) => (0.5 + 0.45 * halo) * wave(u),
      close: { alpha: keys([0, 1], [0.8, 0]) },
    });

    // ---- 4. The horse itself, in front of the halo: a dusk-lit silhouette with a warm rim on its back and mane.
    fx.shape(duskHorse, {
      name: 'horse',
      dur: PERIOD,
      pos: [0, H],
      size: [H * 1.02, H],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.18 : 0,
      p: { rim: (u) => rim * (0.72 + 0.28 * wave(u)), sheen: 0.55 },
      close: { size: closeShut },
    });

    // ---- 5. Drifting dusk motes filling a volume around the horse (three.js depth from from3d).
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: (motes * n) / 1.6,
      life: [0.8, 1.0],
      from3d: { shape: 'box', at: [0, H * 0.95, 0], w: 2.6 * k, h: 1.5 * H, d: 1.6 * k },
      speed: [0.04, 0.22 * drift],
      gravity: -0.16 * drift,
      drag: 0.9,
      dragZ: 1.1,
      flow: { strength: 0.18 * drift, scale: 0.8, scroll: 0.7, z: 0.35 },
      size: [0.03, 0.062],
      sizeOver: (u) => Math.sin(Math.PI * u),
      alphaOver: (u) => Math.sin(Math.PI * u),
      color: ['core', 'accent', 'primary'],
      glow: 0.8,
    });

    // ---- 6. Coat glints lifting off the back, with a planar cursor and a 3D depth flight.
    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      aspect: 2,
      count: Math.round(glints * n),
      emit: 1.5,
      life: [0.45, 0.75],
      from: { shape: 'box', w: 0.95 * H, h: 0.5 * H, at: [0.02 * H, H * 0.95] },
      flight: { from3d: { shape: 'sphere', at: [0, H * 0.9, 0], r: 0.5 * H }, tilt: 0.35, dragZ: 0.6, flowZ: 0.2 },
      dir: Math.PI / 2,
      spread: 1.0,
      speed: [0.02, 0.18 * drift],
      gravity: -0.2 * drift,
      drag: 0.7,
      size: [0.055, 0.11],
      sizeOver: (u) => Math.sin(Math.PI * u),
      alphaOver: (u) => Math.pow(Math.sin(Math.PI * u), 1.5),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    fx.sound('shimmer', { loop: true, volume: 0.1 });
  },
});

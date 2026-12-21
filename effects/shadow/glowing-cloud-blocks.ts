import { defineEffect, keys } from '../../core/index.ts';
import { cloudSteps } from '../../shapes/glowing-cloud-blocks.ts';

const turn = Math.PI * 2;

export default defineEffect({
  id: 'shadow.glowing-cloud-blocks',
  title: 'Glowing cloud blocks casting shadows',
  category: 'shadow',
  use: 'Place on the ground under a floating cloud bank to cast moving pools of shade across a sky level.',
  find: {
    en: ['glowing cloud blocks casting shadows', 'luminous voxel clouds', 'floating cuboid clouds', 'moving cloud shadows', 'blocky backlit sky'],
    zh: ['发光方块云投影', '漂浮的体素云', '移动的云影', '像素云朵', '逆光云层'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 4, release: 0.56,
  center: [0, 0.83], extent: 2.12, extentMax: 2.95,
  kind: 'glow', objects: ['clouds'], elemental: true,
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of separate clouds and their matching footprints.' },
    radius: { default: 1.14, min: 0.83, max: 1.38, about: 'Half width of the central cloud including its light.' },
    height: { default: 1.19, min: 0.85, max: 1.54, about: 'Height of the nearest cloud above its shadow.' },
    crown: { default: 1, min: 0.58, max: 1.42, about: 'Height of the stacked blocks above each cloud shelf.' },
    drift: { default: 0.3, min: 0.08, max: 0.56, about: 'Sideways travel to either side of the resting position.' },
    slant: { default: 0.21, min: -0.38, max: 0.48, about: 'Horizontal shadow displacement per unit of cloud height.' },
    depth: { default: 0.46, min: 0.26, max: 0.73, about: 'Front to back depth of the flattened shadows.' },
    halo: { default: 0.15, min: 0.08, max: 0.22, about: 'Breadth of the luminous fringe around the blocks.' },
  },
  variants: {
    sunset: { about: 'A low peach bank throws long violet shadows to the left at dusk.',
      colors: ['#ff9e64', '#7c487d', '#ffe5a1'], params: { height: 0.92, slant: -0.37, crown: 0.72, depth: 0.67 } },
    skyIsland: { about: 'A lone tall cloud hovers almost still above a small landing spot.',
      params: { count: 1, height: 1.46, radius: 1.35, drift: 0.1, crown: 1.36, slant: 0.04 }, speed: 0.7 },
    tradeWinds: { about: 'Two small cyan clouds race over a narrow strip of shade.',
      colors: ['#4ccaff', '#4055be', '#aafff1'], params: { count: 2, radius: 0.91, drift: 0.55, depth: 0.29 }, speed: 1.45 },
  },
  build(fx) {
    const { count, radius, height, crown, drift, slant, depth, halo } = fx.p as Record<
      'count' | 'radius' | 'height' | 'crown' | 'drift' | 'slant' | 'depth' | 'halo', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.12 : 1;
    const phase = fx.rand.range(0, turn);
    const close = { size: keys([0, 1], [0.21, 0.91], [0.76, 0], [1, 0]) };
    const banks = [[0, 0, 1], [-1.03, 0.98, 0.55], [1.02, 0.78, 0.66]] as const;
    for (let i = Math.round(count) - 1; i >= 0; i--) {
      const [x, rise, scale] = banks[i]!;
      const t = phase + i * 1.84;
      const w = radius * scale * k;
      const base = -slant * height * 0.5 + x;
      const wave = (u: number) => t + turn * u;
      const shift = (u: number) => base + drift * motion * Math.sin(wave(u));
      const lift = (u: number) => height + rise + 0.085 * motion * Math.cos(wave(u));
      const pos = (u: number): [number, number] => [k * shift(u), k * lift(u)];
      const ground = (u: number): [number, number] => [k * (shift(u) + slant * lift(u)), k * (rise * 0.56 - 0.15)];
      const shape = { crown: crown * fx.rand.range(0.92, 1.07), lean: i === 1 ? 1 : 0, flare: halo,
        phase: (u: number) => t + motion * Math.sin(turn * u) * 1.6 };
      fx.shape(cloudSteps, {
        name: 'reflectedLight', space: 'ground', pos: ground, size: [w * 1.08, w * depth * 1.25],
        color: 'secondary', color2: 'primary', glow: 0.09, close, p: { ...shape, pass: 0.75 },
      });
      fx.shape(cloudSteps, {
        name: 'shadows', space: 'ground', pos: ground, size: [w, w * depth],
        color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'secondary', glow: 0, close,
        p: { ...shape, pass: 0 },
      });
      fx.shape(cloudSteps, {
        name: 'halo', pos, size: w, color: 'primary', color2: 'accent', glow: 0.86, close,
        p: { ...shape, pass: 1 },
      });
      fx.shape(cloudSteps, {
        name: 'clouds', pos, size: w, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04, close,
        p: { ...shape, pass: 2 },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.17 });
  },
});

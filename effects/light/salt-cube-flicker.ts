import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { halite, saltFire, saltGleam } from '../../shapes/salt-cube-flicker.ts';

type Params = 'size' | 'spread' | 'pitch' | 'grain' | 'flicker' | 'radius' | 'glint' | 'windows';

function illuminate(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const pane = p.windows >= 0.5;
  const lift = 1.0 * k * p.size;
  const kRecess = 2 - Math.sqrt(3);
  const halfDepth = pane ? 0.08 : 0.18;
  const outline: readonly [number, number][] = pane
    ? [[-0.63, -0.87], [0.63, -0.87], [0.63, 0.87], [-0.63, 0.87]]
    : [[-0.8, -0.49], [0, -0.49 - p.pitch], [0.8, -0.49], [0.8, 0.49], [0, 0.49 + p.pitch], [-0.8, 0.49]];
  const solidGeo = { kind: 'extrude' as const, outline, depth: halfDepth * 2, bevel: pane ? 0.02 : 0.03 };
  const close = { size: keys([0, 1], [0.21, 0.9], [0.68, 0], [1, 0]) };
  const surge = keys([0, 0.94], [0.14, 1], [0.19, 0.25], [0.22, 0.93],
    [0.29, 0.1], [0.36, 0.88], [0.55, 1], [0.6, 0.05], [0.71, 0.22],
    [0.75, 0.88], [0.81, 0.51], [0.86, 1], [1, 0.94]);
  const outage = keys([0, 1], [0.31, 1], [0.36, 0.08], [0.39, 1], [0.47, 0.03],
    [0.51, 0.77], [0.56, 0], [0.85, 0], [0.96, 1], [1, 1]);
  for (const i of [0, 1, 2] as const) {
    const shift = 0.08 * fx.rand.next() + i * (pane ? 0.055 : 0.17);
    const saltSeed = fx.rand.next();
    const s = k * p.size * (pane ? 0.79 : ([1.1, 0.64, 0.5] as const)[i]);
    const x = ([0, -1, 1] as const)[i] * k * p.spread * (pane ? 1.23 * p.size : 1);
    const y = pane ? 0 : ([0.28, -0.43, -0.52] as const)[i] * k;
    const z = ([ -0.14, 0.08, 0.14] as const)[i] * k;
    const worldY = y + lift;
    const recess = worldY * kRecess;
    const faceZ = z + (halfDepth * 0.96 + 0.008) * s - recess;
    const power = (u: number) => {
      const t = (1 + u - shift) % 1;
      if (calm) return 0.86 + 0.06 * Math.cos(TAU * t);
      return 1 - p.flicker * (1 - (pane ? outage(t) : surge(t)));
    };
    const faceParams = { light: power, pitch: p.pitch, grain: p.grain, pane: pane ? 1 : 0, salt: saltSeed };
    fx.mesh({
      name: 'faces', geometry: solidGeo,
      pos: [x, recess - z, worldY], size: s * 0.96,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.35, emissive: 0.14, close,
      fallback: { shape: halite, spec: { name: 'faces', size: s, color: 'primary', color2: 'secondary', color3: 'accent', p: faceParams, close, glow: 0 } },
    });
    fx.shape(halite, {
      name: 'faces', facing: 'upright', pos: [x, worldY, faceZ], size: s,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: faceParams,
      close, glow: 0,
    });
    fx.shape(saltFire, {
      name: 'ember', facing: 'upright',
      pos: [x + (pane ? 0.31 * s : 0), worldY - s * (pane ? 0.28 : 0.11), faceZ + 0.03 * s],
      size: u => s * p.radius * (pane ? 0.68 * power(u) : 0.15 + 0.85 * power(u)),
      color: 'accent', color2: 'core', glow: 0.48, close,
      p: { power: u => fx.look.solid ? 1 : power(u) },
    });
    const edgeX = (i === 2 ? 1 : -1) * (pane ? 0.58 : 0.76);
    fx.shape(saltGleam, {
      name: 'glint', facing: 'upright',
      pos: [x + edgeX * s, worldY + (pane ? 0.81 : 0.47) * s, faceZ + 0.05 * s],
      size: u => s * p.glint * power((u + 0.984) % 1) ** 2,
      color: 'accent', color2: 'core', glow: 0.5, p: { pinch: 0.88 },
      close: { size: keys([0, 1], [0.2, 0], [1, 0]) },
    });
  }
  fx.sound('charge', { loop: true, volume: 0.09, pitch: 0.74 });
}

export default defineEffect<Params>({
  id: 'light.salt-cube-flicker',
  title: 'Salt cube flicker',
  category: 'light',
  use: 'Place at the center of a salt deposit to show light flickering inside a cluster of translucent cubes.',
  find: {
    en: ['flickering light inside salt cubes', 'glowing halite crystals', 'salt lamp', 'mineral embers'],
    zh: ['盐晶内部闪光', '发光盐块', '盐灯', '岩盐结晶'],
  },
  events: [],
  timing: 'loop',
  duration: 4,
  release: 0.56,
  extent: 1.65,
  extentMax: 2.6,
  center: [0, 0.95],
  kind: 'glow',
  objects: ['faces'],
  params: {
    size: { default: 1, min: 0.75, max: 1.2, about: 'Size of each individual crystal.' },
    spread: { default: 0.91, min: 0.73, max: 1.14, about: 'Spacing of the two outer crystals.' },
    pitch: { default: 0.34, min: 0.15, max: 0.44, about: 'Height of the exposed upper facets.' },
    grain: { default: 7, min: 3, max: 14, about: 'Number of square salt grains across a face.' },
    flicker: { default: 0.92, min: 0.23, max: 1, about: 'Depth of each intermittent drop in light.' },
    radius: { default: 0.68, min: 0.38, max: 0.9, about: 'Reach of the light diffusing from inside each cube.' },
    glint: { default: 0.39, min: 0.18, max: 0.58, about: 'Length of the rays reflected by bright corners.' },
    windows: { default: 0, min: 0, max: 1, about: 'At halfway and above, use window panes that flicker out in sequence.' },
  },
  variants: {
    blackout: {
      about: 'Three lit windows sputter and go dark in a rolling power cut.',
      params: { windows: 1, flicker: 1, radius: 0.48, glint: 0.19 },
      colors: ['#ff9741', '#383252', '#ffde87', '#fff9da'],
    },
    roseSalt: {
      about: 'Chunky rose salt lamps hold a steady warm glow with gentle dips.',
      params: { grain: 4, flicker: 0.35, size: 1.16, radius: 0.88 }, speed: 0.65,
      colors: ['#ed7d73', '#bb4558', '#ffbe6d', '#fff3cf'],
    },
    frost: {
      about: 'Small blue crystals with sharp silver reflections for an icy cavern.',
      params: { size: 0.78, pitch: 0.43, glint: 0.57, spread: 0.8 },
      colors: ['#81f2ff', '#4863ce', '#c1fff9', '#ffffff'],
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});

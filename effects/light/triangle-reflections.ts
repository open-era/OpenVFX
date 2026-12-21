import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mirrorSkim, prismImage } from '../../shapes/triangle-reflections.ts';

type Parameter = 'radius' | 'spacing' | 'height' | 'depth' | 'ripple' | 'aperture' | 'turns' | 'sideSize';

function build(fx: Fx<Parameter>) {
  const { radius, spacing, height, depth, ripple, aperture, turns, sideSize } = fx.p as Record<Parameter, number>;
  const scale = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const calm = fx.reduced;
  const close = { size: keys([0, 1], [0.23, 0.88], [0.65, 0.13], [0.8, 0]) };
  const phaseAt = (u: number) => phase + (calm ? 0.16 * Math.sin(TAU * u) : TAU * u);
  const palettes = [ ['primary', 'secondary'], ['accent', 'primary'], ['secondary', 'accent'] ] as const;

  for (let i = 0; i < 3; i++) {
    const side = i === 0 ? 0 : i === 1 ? -1 : 1;
    const [color, color2] = palettes[i]!;
    const r = scale * (side ? sideSize : 1);
    const x = side * spacing * scale;
    const start = (fx.rand.next() - 0.5) * 0.94 + side * 0.55;
    const y = (u: number) => r * (height + 0.055 * Math.sin(phaseAt(u) + 2 * side));
    const turn = (u: number) => start + (side ? -1 : 1) * (calm ? 0.07 * Math.sin(TAU * u) : TAU * u * Math.round(turns));
    const sweep = (u: number) => 0.88 * Math.sin(phaseAt(u) + side * 1.8);
    const p = { turn, sweep, phase: phaseAt, aperture, ripple: calm ? 0.012 : ripple };
    fx.shape(prismImage, {
      name: 'reflections', pos: u => [x, -depth * y(u)], size: [r, r * depth],
      color, color2, color3: 'core', glow: 0.16, close, p: { ...p, reflection: 1 },
    });
    fx.shape(prismImage, {
      name: 'triangles', pos: u => [x, y(u)], size: r,
      color, color2, color3: 'core', glow: 0.32, close, p: { ...p, reflection: 0 },
    });
    fx.shape(mirrorSkim, {
      name: 'waterline', pos: [x, 0], size: [r * 0.95, r * 0.24], color, color2, color3: 'core',
      p: { glint: u => 0.6 * Math.cos(phaseAt(u) + 2 * side), breadth: 0.18 }, glow: 0.55, close,
    });
  }
  fx.sound('hit', { volume: 0.13, pitch: 1.7 });
}

export default defineEffect({
  id: 'light.triangle-reflections',
  title: 'Rotating triangle reflections',
  category: 'light',
  use: 'Place the origin on a reflective surface to show three spinning triangles of light and their rippling mirror images while a prismatic shield is active.',
  find: {
    en: ['rotating colored triangle reflections', 'spinning prismatic triangles', 'mirrored triangular lights', 'triangles reflected in water'],
    zh: ['旋转彩色三角形倒影', '水面三角光影', '旋转三角棱镜', '镜面反射'],
  },
  events: ['shield.on'],
  timing: 'loop', duration: 4, release: 0.48,
  extent: 2.15, extentMax: 3.15,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1, min: 0.7, max: 1.25, about: 'Half-size of the central prism in world units.' },
    spacing: { default: 1.36, min: 1.17, max: 1.64, about: 'Horizontal distance to each side light in prism radii.' },
    height: { default: 1.05, min: 0.92, max: 1.35, about: 'Height above the mirror in multiples of each light’s size.' },
    depth: { default: 0.73, min: 0.42, max: 1, about: 'Vertical scale of the inverted images below the surface.' },
    ripple: { default: 0.075, min: 0.01, max: 0.12, about: 'Sideways displacement of the reflected bands.' },
    aperture: { default: 0.4, min: 0.12, max: 0.56, about: 'Open fraction of the centre of each triangular light.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions per four-second cycle, rounded to the nearest turn.' },
    sideSize: { default: 0.61, min: 0.4, max: 0.8, about: 'Size of the counter-rotating pair relative to the centre.' },
  },
  variants: {
    stillLake: { about: 'Slow blue prisms cast nearly undisturbed, full-height images.', colors: ['#54dfff', '#3949ac', '#83ffd8'], speed: 0.66, params: { ripple: 0.01, depth: 1, height: 0.94, aperture: 0.2 } },
    disco: { about: 'Fast candy-colored outlines spin over a shallow, choppy dance floor.', colors: ['#ff408c', '#5833ff', '#fff065'], params: { turns: 3, depth: 0.46, ripple: 0.12, aperture: 0.55, sideSize: 0.76 } },
    ember: { about: 'A tall amber triangle floats between two small red satellites.', colors: ['#ffad32', '#df344d', '#ffe887'], params: { height: 1.31, sideSize: 0.42, spacing: 1.18, aperture: 0.16 } },
  },
  build,
  reduced: build,
});

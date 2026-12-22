import { defineEffect, keys } from '../../core/index.ts';
import { iceExposure } from '../../shapes/ice-exposure.ts';

export default defineEffect({
  id: 'ice.chromatic-fringe',
  title: 'Chromatic fringes on ice',
  category: 'ice',
  use: 'Centre this on a frozen surface when a passing reflection splits its cracks into red and cyan edges.',
  find: {
    en: ['red cyan fringes on ice', 'chromatic aberration', 'ice refraction', 'split colour edges', 'anaglyph frost'],
    zh: ['冰面红青色边', '色差', '冰层折射', '彩色重影'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.45,
  extent: 2.15,
  extentMax: 2.85,
  kind: 'rim',
  objects: ['ice'],
  params: {
    radius: { default: 2.05, min: 1.3, max: 2.75, about: 'Half size of the ice and its refracted images.' },
    split: { default: 0.079, min: 0.03, max: 0.115, about: 'Distance each colour travels away from the silver edge.' },
    tilt: { default: 0.52, min: -0.85, max: 1, about: 'Vertical slant of the colour separation.' },
    depth: { default: 0.13, min: 0.07, max: 0.23, about: 'Thickness of the cut edge of the ice.' },
    slope: { default: 0.72, min: 0.46, max: 1.05, about: 'Amount of the top surface facing the viewer.' },
    line: { default: 0.021, min: 0.013, max: 0.035, about: 'Width of the colour bands along the fractures.' },
    branches: { default: 4, min: 1, max: 6, about: 'Number of side cracks splitting off the central seam.' },
    sweep: { default: 0.64, min: 0.38, max: 0.85, about: 'Fraction of the play taken by the passing reflection.' },
  },
  variants: {
    colorFringe: {
      about: 'Leave only a broad pair of displaced colour outlines over existing art.',
      colors: ['#ff304a', '#04eaff', '#644dff', '#fff7e3'],
      parts: { ice: { off: true }, reflection: { off: true } },
      params: { split: 0.093, branches: 2, line: 0.029, tilt: -0.64 },
    },
    glacier: {
      about: 'A deep blue shelf of thick ice with narrow violet and mint seams.',
      colors: ['#886fff', '#40ffd8', '#193387', '#c6ffff'],
      params: { depth: 0.23, slope: 0.5, radius: 2.38, split: 0.045, branches: 6 }, speed: 0.72,
    },
    amberShard: {
      about: 'A small sunlit shard refracts amber and rose at a steep angle.',
      colors: ['#ff406c', '#ffcb54', '#943656', '#fff1c9'],
      params: { radius: 1.48, slope: 1, branches: 1, tilt: 1, sweep: 0.42 }, speed: 1.3,
    },
  },
  build(fx) {
    const { radius, split, tilt, depth, slope, line, branches, sweep } = fx.p;
    const scale = radius * Math.sqrt(fx.intensity);
    const angle = fx.rand.range(-0.15, 0.15);
    const size = keys([0, 0], [0.08, scale * 0.92], [0.17, scale], [0.73, scale], [0.86, scale * 0.84], [0.97, 0]);
    const travel = (u: number) => -1.16 + 2.4 * Math.min(1, Math.max(0, (u - 0.09) / sweep));
    const displacement = keys([0, 0], [0.12, 0.27], [0.32, 1], [0.56, 0.74], [0.72, 0.9], [0.94, 0]);
    const leanY = Math.max(0.14, Math.min(0.45, (1 - Math.min(1, slope)) * 0.72 + 0.12));
    const facing: [number, number, number] = [0, leanY, Math.sqrt(1 - leanY * leanY)];
    const common = { dur: 1.45, size, rot: angle, glow: 0, facing };
    const surface = { depth, slope, tilt, branches: Math.round(branches), travel };
    const flat = fx.look.solid > 0;
    const cool = flat ? 'accent' : 'primary';
    const iceColor = fx.recoloured('ice') ? 'accent' : cool;
    fx.shape(iceExposure, {
      ...common, name: 'ice', pos: u => [0, 0, -Math.max(0.05, depth * 0.6) * size(u)],
      color: 'secondary', color2: iceColor, color3: 'secondary',
      p: { ...surface, pass: 0 },
    });
    fx.shape(iceExposure, {
      ...common, name: 'ice', pos: u => [0, 0, -0.015 * size(u)],
      color: iceColor, color2: 'core', color3: 'secondary',
      p: { ...surface, pass: 0 },
    });
    for (const side of [-1, 1]) {
      const name = side < 0 ? 'leftFringe' : 'rightFringe';
      const channel = side < 0 ? 'primary' : 'secondary';
      fx.shape(iceExposure, {
        ...common, name,
        pos: u => [0, 0, (side < 0 ? 0.025 : 0.055) * (0.35 + 0.65 * displacement(u)) * size(u)],
        color: fx.recoloured(name) ? channel : side < 0 ? 'bad' : cool, color2: 'core',
        p: { ...surface, pass: 1, line, shift: u => side * split * displacement(u) },
      });
    }
    fx.shape(iceExposure, {
      ...common, name: 'seams', pos: u => [0, 0, 0.012 * size(u)],
      color: 'core', color2: 'primary',
      p: { ...surface, pass: 2, line: line * 0.51 },
    });
    fx.shape(iceExposure, {
      ...common, name: 'reflection', pos: u => [0, 0, 0.072 * size(u)],
      color: 'secondary', color2: 'core',
      p: { ...surface, pass: 3 },
    });
    fx.sound('hit', { pitch: 1.65 });
  },
});

import { defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { beaconLight, pass, searchFan } from '../../shapes/valley-searchlight.ts';

type Control = 'height' | 'sweep' | 'spread' | 'depth' | 'relief' | 'haze' | 'count' | 'turns' | 'lens';

function build(fx: Fx<Control>) {
  const { height, sweep, spread, depth, relief, haze, count, turns, lens } = fx.p as Record<Control, number>;
  const scale = 3 * Math.pow(fx.intensity, 0.16);
  const half = scale * 0.5;
  const phase = fx.rand.range(0.48, 1.14) * fx.rand.sign();
  const offset = fx.rand.range(-0.052, 0.052);
  const n = Math.round(count);
  const close = { size: keys([0, 1], [0.17, 0.94], [0.78, 0]) };
  const ribbonClose = { size: close.size, alpha: close.size };
  const worldFacing: Vec3 = [0, 0, 1];
  const spin = (u: number) => 2 * Math.PI * u * Math.round(turns);
  const turn = (u: number) => phase + (fx.reduced ? 0.06 * Math.sin(2 * Math.PI * u) : spin(u));
  // Project a horizontal orbit onto the rising banks. The near end of the orbit is wider.
  const x = (a: number) => sweep * (1 - 0.86 * Math.max(0, spread - 0.16)) * Math.sin(a);
  const y = (a: number) => -0.42 + 0.43 * Math.abs(x(a)) - depth * Math.cos(a);
  const zFoot = (a: number) => Math.max(0.08, depth * 3.4) * Math.cos(a) * half;
  const width = (a: number) => spread * (0.88 + 0.12 * Math.cos(a));
  fx.shape(pass, {
    name: 'valley', size: scale, facing: worldFacing, pos: [0, 0, -0.02],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { relief, offset, lightX: u => x(turn(u)), lightY: u => y(turn(u)), radius: spread }, close,
  });
  for (let i = 0; i < n; i++) {
    const angle = (u: number) => turn(u) + i * 2 * Math.PI / n;
    const beamColor = fx.recoloured('beam') ? 'primary' : 'core';
    fx.ribbon({
      name: 'beam', segments: 6, close: ribbonClose,
      color: [beamColor, 'accent'], glow: 0.25,
      alpha: 0.22,
      width: u => Math.max(0.02, width(angle(u)) * scale * 0.48),
      taper: s => 0.18 + 0.82 * s,
      path: (s, u): Vec3 => {
        const a = angle(u);
        return [
          s * x(a) * half,
          (height + (y(a) - height) * s) * half,
          0.08 + s * zFoot(a),
        ];
      },
    });
    // Every shape shares the same frame so the optics stay aligned during release.
    fx.shape(searchFan, {
      name: 'beam', size: scale, facing: worldFacing, pos: [0, 0, 0.03],
      color: beamColor, color2: 'secondary', color3: 'accent', glow: 0.42,
      p: { top: height, foot: u => y(angle(u)), pan: u => x(angle(u)), spread: u => width(angle(u)), haze }, close,
    });
    fx.shape(beaconLight, {
      name: 'footprint', size: scale, facing: worldFacing, pos: [0, 0, 0.06],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.6,
      p: { x: u => x(angle(u)), y: u => y(angle(u)), radius: u => width(angle(u)) }, close,
    });
  }
  fx.shape(beaconLight, {
    name: 'lens', size: scale, facing: worldFacing, pos: [0, 0, 0.08],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.78,
    p: { y: height, flare: 1, radius: u => lens * (1 + 0.22 * Math.cos(turn(u))) }, close,
  });
  fx.sound('sweep', { volume: 0.19, pitch: 0.68 });
}

export default defineEffect({
  id: 'light.valley-searchlight', title: 'Rotating valley searchlight', category: 'light',
  use: 'Centre on a mountain pass for a white patrol beam that sweeps both banks and the river between them.',
  find: {
    en: ['rotating white light beam valley', 'mountain searchlight', 'valley beacon sweep', 'patrol spotlight', 'gorge light shaft'],
    zh: ['山谷旋转白色光束', '峡谷探照灯', '山间巡逻灯光', '山谷扫光'],
  },
  events: ['objective'], kind: 'lightcast', objects: ['valley'],
  timing: 'loop', duration: 5, release: 0.52, extent: 3, extentMax: 3,
  params: {
    height: { default: 0.68, min: 0.49, max: 0.8, about: 'Height of the lens above the centre in valley half-widths.' },
    sweep: { default: 0.61, min: 0.28, max: 0.68, about: 'Horizontal reach of the search pattern.' },
    spread: { default: 0.16, min: 0.085, max: 0.29, about: 'Half-width of the light at its nearest approach.' },
    depth: { default: 0.14, min: 0.055, max: 0.2, about: 'Front to back travel of the spot across the river.' },
    relief: { default: 1, min: 0.68, max: 1.13, about: 'Height of the flanking mountain ridges.' },
    haze: { default: 0.6, min: 0.1, max: 1, about: 'Strength of the scattered light beyond the shaft.' },
    count: { default: 1, min: 1, max: 4, about: 'Number of equally spaced beams on the rotating head.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions per five second cycle.' },
    lens: { default: 0.115, min: 0.065, max: 0.18, about: 'Radius of the flare at the light source.' },
  },
  variants: {
    whiteSheets: { about: 'Three broad sheets of white light revolve together without the landscape.',
      colors: ['#ffffff', '#acccfc', '#e7f8ff', '#ffffff'], params: { count: 3, spread: 0.28, turns: 2, height: 0.58, depth: 0.2 },
      parts: { valley: { off: true }, footprint: { off: true } } },
    borderPatrol: { about: 'Opposed amber beams scan the high pass at double speed.',
      colors: ['#ffc865', '#643744', '#ff9638', '#fff6cd'], params: { count: 2, turns: 2, spread: 0.09, relief: 1.12 } },
    moonMist: { about: 'A broad blue shaft moves slowly through the low foothills.',
      colors: ['#c2e9ff', '#343679', '#85b5eb', '#f6fbff'], speed: 0.62, params: { relief: 0.7, haze: 1, spread: 0.27, sweep: 0.43 } },
    lighthouseRing: { about: 'Four narrow warm beams sweep around a high lantern ring with the valley hidden.',
      colors: ['#fff1c9', '#5c6b86', '#ffd27a', '#ffffff'],
      params: { count: 4, height: 0.8, spread: 0.1, turns: 1, lens: 0.16, haze: 0.45 },
      parts: { valley: { off: true }, footprint: { off: true } } },
    snowRidge: { about: 'A narrow cold-white beam tracks the snowy crest of the ridgeline instead of dropping to the river.',
      colors: ['#cfe8ff', '#20365c', '#ffffff', '#eaf8ff'],
      params: { count: 1, turns: 1, spread: 0.09, sweep: 0.68, depth: 0.055, relief: 1.13, height: 0.8, haze: 0.45, lens: 0.13 },
      parts: {
        beam: { offset: [0, 0.84], stretch: [1, 0.6] },
        footprint: { offset: [0, 0.84], stretch: [1, 0.6] },
        lens: { offset: [0, 0.84], stretch: [1, 0.6] },
      } },
  },
  build, reduced: build,
});

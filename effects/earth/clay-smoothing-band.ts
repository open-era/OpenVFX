import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clayPass } from '../../shapes/clay-smoothing-band.ts';

function wheel(motion: number) {
  return function build(fx: Fx) {
    const { radius, depth, turns, band, ridges, print, finish, pressure } = fx.p as Record<
      'radius' | 'depth' | 'turns' | 'band' | 'ridges' | 'print' | 'finish' | 'pressure', number>;
    const phase = fx.rand.range(0, TAU);
    const lean = fx.rand.range(-0.32, 0.32);
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.smooth(clamp01(u / 0.095)) * ease.smooth(clamp01((0.99 - u) / 0.18));
    const progress = (u: number) => clamp01((u - 0.09) / (finish - 0.09));
    const p = {
      depth, band, ridges, print, pressure, lean, phase,
      angle: (u: number) => phase + TAU * turns * motion * (1 - (1 - u) ** 1.35),
      front: (u: number) => -band + (0.86 + 2 * band) * progress(u),
    };
    const rise = 0.3 * (1.15 - depth);
    const surface = (offset: number) => ({ space: 'ground', pos: (u: number) => [0, 0, size(u) * (rise + offset)] as const } as const);
    // Match the footprint to the projected face, including the lower-angle wheel settings.
    const positions: number[] = [], indices: number[] = [];
    const steps = 40;
    for (const [r, h] of [[0.77, 0], [0.835, 0.21], [0.844, 0.78], [0.816, 1]] as const) {
      for (let i = 0; i < steps; i++) {
        const a = TAU * i / steps;
        positions.push(r * Math.cos(a), r * depth * Math.sin(a), h * rise);
      }
    }
    for (let i = 0; i < steps; i++) {
      const j = (i + 1) % steps;
      for (let row = 0; row < 3; row++) {
        const a = row * steps + i, b = row * steps + j;
        indices.push(a, b, b + steps, a, b + steps, a + steps);
      }
      const top = 3 * steps;
      if (i > 0 && j > 0) indices.push(0, j, i, top, top + i, top + j);
    }
    fx.mesh({ name: 'clay', size, color: 'secondary', color2: 'primary', color3: 'accent',
      geometry: { kind: 'custom', positions, indices },
      fallback: 'none', rim: 0.23, emissive: 0.06 });
    fx.shape(clayPass, { ...surface(0.001), name: 'clay', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 0 } });
    fx.shape(clayPass, { ...surface(0.006 * pressure), name: 'grooves', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, layer: 1 } });
    fx.shape(clayPass, { ...surface(0.012), name: 'slipBand', size, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0, p: { ...p, layer: 2 } });
    fx.shape(clayPass, { ...surface(0.014), name: 'wetEdge', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0, p: { ...p, layer: 3 } });
    fx.sound('sweep', { at: 0.1 * fx.duration, pitch: 0.64, volume: 0.19 });
  };
}

export default defineEffect({
  id: 'earth.clay-smoothing-band', category: 'earth', title: 'Rotating clay smoothing band',
  use: 'Centre on wet clay as a potter spins a band of slip outwards to smooth away the throwing marks.',
  find: {
    en: ['rotating clay smoothing band', 'pottery wheel smoothing', 'wet clay ridges flatten', 'spinning slip ring'],
    zh: ['旋转抹平陶泥', '拉坯泥纹消失', '陶轮刮平泥浆', '湿黏土抹平'],
  },
  kind: 'sweep', objects: ['clay'], events: ['level.complete'],
  timing: 'once', duration: 2.8, extent: 1.65, extentMax: 2.15,
  params: {
    radius: { default: 1.6, min: 1.12, max: 2.1, about: 'Size of the clay round and its working surface.' },
    depth: { default: 0.74, min: 0.5, max: 0.96, about: 'Foreshortening of the circular face, from low to overhead.' },
    turns: { default: 2.25, min: 0.06, max: 3.6, about: 'Revolutions of the wet crest before the wheel comes to rest.' },
    band: { default: 0.115, min: 0.06, max: 0.19, about: 'Half-width of the moving strip of wet slip.' },
    ridges: { default: 7, min: 4, max: 11, about: 'Density of the grooves left by the fingers.' },
    print: { default: 0, min: 0, max: 1, about: 'Bend wheel grooves into one fingertip whorl, with 0 for circular throwing marks.' },
    finish: { default: 0.78, min: 0.52, max: 0.86, about: 'Fraction of the play at which the last groove disappears.' },
    pressure: { default: 0.82, min: 0.35, max: 1, about: 'Depth and prominence of the pressed ridges before smoothing.' },
  },
  variants: {
    wornBand: {
      about: 'A pale ring of wear spreads across the face of a fired terracotta dish.',
      colors: ['#a85b3d', '#874833', '#f1ece6', '#ead3ae'], speed: 0.65,
      params: { turns: 0.08, depth: 0.73, band: 0.085, pressure: 0.35, finish: 0.86 },
      parts: { grooves: { off: true }, wetEdge: { off: true } },
    },
    fingerprint: {
      about: 'A single thumb impression with nested return loops softens into nearly still terracotta.',
      colors: ['#d37d53', '#793c2c', '#ffbd88', '#ffe6bf'],
      params: { print: 1, turns: 0.06, depth: 0.95, ridges: 8, pressure: 1, band: 0.06, finish: 0.84 },
      parts: { slipBand: { off: true }, wetEdge: { off: true } },
    },
    broadPolish: {
      about: 'A broad, fast wash of slip levels heavy coils of red earthenware seen from the side.',
      colors: ['#ce7549', '#723622', '#ffa966', '#fff0cd'],
      params: { ridges: 4, depth: 0.53, band: 0.19, turns: 3.2, finish: 0.62 },
    },
    porcelain: {
      about: 'A thin bright edge turns slowly across fine grooves in a pale porcelain blank.',
      colors: ['#ced9e4', '#637996', '#f5ebd7', '#ffffff'],
      params: { ridges: 10, band: 0.065, depth: 0.88, pressure: 0.48, turns: 1.3 }, speed: 0.8,
    },
    crackedRings: {
      about: 'Deep dry cracks in baked earth keep turning in rings on the wheel while a narrow band slowly wears them flat.',
      colors: ['#8a6848', '#38271a', '#d3b07f', '#f0dfbb'],
      params: { turns: 3.6, depth: 0.84, ridges: 11, band: 0.06, pressure: 1, finish: 0.86 },
      parts: { slipBand: { off: true }, wetEdge: { off: true } },
    },
  },
  build: wheel(1), reduced: wheel(0.075),
});

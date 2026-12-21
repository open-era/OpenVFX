import { defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { forgeLinks, magmaBed } from '../../shapes/lava-chain-dip.ts';

function step(a: number, b: number, u: number): number {
  return ease.smooth(Math.min(1, Math.max(0, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'fire.lava-chain-dip',
  title: 'Glowing chain dipping into lava',
  category: 'fire',
  use: 'Place at the surface of a lava pool as a forge lowers a chain into the melt and hauls it back out glowing.',
  find: {
    en: ['glowing links dipping into lava', 'chain dipped in magma', 'red hot iron chain', 'molten metal splash', 'forge heating chain links'],
    zh: ['发光链环浸入熔岩', '铁链沉入岩浆', '烧红的锁链', '熔炉淬火', '熔岩飞溅'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.06, extentMax: 2.48, center: [0, 1.16],
  kind: 'cord', objects: ['chain'], elemental: true,
  params: {
    radius: { default: 1.84, min: 1.25, max: 2.35, about: 'Half width of the lava bed in units.' },
    stock: { default: 0.075, min: 0.053, max: 0.098, about: 'Radius of the iron forming each link.' },
    lean: { default: 0.22, min: 0.04, max: 0.33, about: 'Sideways reach per unit of hanging chain.' },
    depth: { default: 1.05, min: 0.54, max: 1.39, about: 'How far the lowest link sinks into the lava.' },
    plunge: { default: 0.39, min: 0.29, max: 0.54, about: 'Fraction of the play spent lowering the chain.' },
    crust: { default: 1, min: 0.35, max: 1.65, about: 'Strength of the cooling plates between molten seams.' },
    sparks: { default: 21, min: 6, max: 40, about: 'Number of hot flecks kicked up by immersion.' },
    spray: { default: 3.65, min: 2.3, max: 4.65, about: 'Launch speed of the fastest flecks in units per second.' },
  },
  variants: {
    foundry: { about: 'A heavy industrial chain throwing a wide shower of furnace sparks.', colors: ['#ff670c', '#aa2415', '#ffcf37', '#fffbc5'], params: { stock: 0.098, sparks: 39, radius: 2.2, depth: 1.34 } },
    quickDip: { about: 'A light, nearly vertical chain brushing a small crucible.', speed: 1.4, params: { stock: 0.058, lean: 0.05, radius: 1.28, depth: 0.6, sparks: 9 } },
    ghostForge: { about: 'A slow plunge through green spectral fire without spatter.', speed: 0.78, colors: ['#14bc85', '#3c2278', '#95ffb2', '#e6fff8'], params: { plunge: 0.52, lean: 0.29, crust: 0.45 }, parts: { sparks: { off: true } } },
  },
  build(fx) {
    const { radius, stock, lean, depth, plunge, crust, sparks, spray } = fx.p as Record<'radius' | 'stock' | 'lean' | 'depth' | 'plunge' | 'crust' | 'sparks' | 'spray', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.32 : 1;
    const size = (u: number) => k * step(0, 0.105, u) * (1 - step(0.81, 0.98, u));
    const dip = (u: number) => step(0.10, plunge, u) * (1 - step(0.56, 0.83, u));
    const heat = (u: number) => step(0.16, plunge + 0.1, u) * (1 - 0.45*step(0.72, 1, u));
    const impact = (0.10 + (plunge - 0.10) * 0.23) * fx.duration;
    fx.shape(magmaBed, {
      name: 'lava', size: [u => radius*size(u), u => radius*0.35*size(u)],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.17,
      p: { phase: u => phase + u*5*calm, agitation: dip, crust },
    });
    fx.shape(forgeLinks, {
      name: 'chain', pos: u => [-0.32*size(u), 1.68*size(u)],
      size: [u => 1.12*size(u), u => 1.8*size(u)],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.24,
      p: {
        stock, phase: u => phase + u*4*calm, heat,
        foot: u => 0.4 + 0.18*calm - (depth + 0.18)*calm*dip(u),
        lean: u => lean + 0.031*calm*Math.sin(phase+u*7),
      },
    });
    // Two pressure ridges chase the moving metal, then one breaks as the chain rises.
    for (const at of [impact, impact + 0.26, 1.57]) {
      const span = radius * k * fx.rand.range(0.58, 0.88);
      const reach = (u: number) => span * (0.2 + 0.8*ease.outCubic(u)*calm);
      fx.shape(ring, {
        name: 'ripples', at, dur: 0.49,
        size: [reach, u => reach(u)*0.21], color: 'core', color2: 'accent', glow: 0.52,
        p: { radius: 0.65, width: u => 0.115*(1-u)**1.5, bloom: 0.28 }, alpha: u => 1-u*u,
      });
    }
    for (const at of [impact, 1.53]) {
      const speed = spray*k*calm;
      fx.sprites({
        name: 'sparks', sprite: 'spark', count: Math.round(sparks*fx.intensity*(at === impact ? 1 : 0.55)),
        at, emit: 0.22, from: { shape: 'disc', r: 0.26*k }, dir: Math.PI/2, spread: 2.08,
        life: [0.35, 0.54], speed: [speed*0.82, speed*1.18], gravity: 7.8*k*calm, drag: 0.65,
        size: [0.05*k, 0.084*k], sizeOver: u => (1-u*u)**1.25, aspect: [1.05, 1.75],
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.8,
      });
    }
    fx.feel({ at: impact, shake: 0.07 });
    fx.sound('hit', { at: impact, pitch: 0.72, volume: 0.45 });
  },
});

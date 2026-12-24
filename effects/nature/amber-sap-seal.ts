import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { amberSapSeal } from '../../shapes/amber-sap-seal.ts';

export default defineEffect({
  id: 'nature.amber-sap-seal',
  title: 'Amber sap seal',
  category: 'nature',
  use: 'Play over damaged wood as amber sap wells up and seals a split in the bark.',
  find: {
    en: ['amber sap sealing split', 'resin oozing down cracked bark', 'tree wound healing', 'mend split wood'],
    zh: ['琥珀色树液封住裂缝', '树脂渗出', '树皮伤口愈合', '修补木头'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 1.8,
  extent: 1.6,
  extentMax: 1.95,
  kind: 'creep',
  objects: ['bark', 'split'],
  params: {
    radius: { default: 1.55, min: 1.1, max: 1.9, about: 'Half the height of the patch before its edges fray.' },
    gap: { default: 0.105, min: 0.065, max: 0.15, about: 'Width of the open split and its resin filling.' },
    bend: { default: 1, min: 0.45, max: 1.3, about: 'How sharply the split changes direction.' },
    grain: { default: 9, min: 5, max: 15, about: 'Number of ridges per unit of bark.' },
    bead: { default: 0.17, min: 0.12, max: 0.22, about: 'Size of the advancing bead of sap.' },
    flow: { default: 0.86, min: 0.52, max: 1.07, about: 'Seconds for the bead to reach the foot of the split.' },
    bubbles: { default: 6, min: 3, max: 10, about: 'Number of air pockets trapped in the seal.' },
  },
  variants: {
    honey: {
      about: 'Thick golden syrup settles into a generous seam for a major repair.',
      colors: ['#ffac12', '#a5430b', '#ffe978'], params: { gap: 0.15, bead: 0.22, flow: 1.07, bubbles: 9 },
    },
    frost: {
      about: 'A fine blue seal races through the crack in frozen wood.',
      colors: ['#67d6ff', '#314c98', '#dfffff'], params: { gap: 0.065, flow: 0.52, bend: 1.3 }, speed: 1.3,
    },
    paleBead: {
      about: 'A pearly white bead slides down a narrow gap, leaving a smooth seal behind it.',
      colors: ['#eeeeee', '#302e37', '#838590'],
      parts: {
        sap: { colors: ['#ffffff', '#aaaaaa', '#ffffff'] },
        glints: { colors: ['#eeeeee', '#ffffff', '#ffffff'] },
      },
      params: { gap: 0.093, bend: 0.45, grain: 6, bead: 0.22, flow: 1.04, bubbles: 3 },
    },
    graft: {
      about: 'Green sap knits a young branch with a short straight split.',
      colors: ['#a2ec44', '#30673b', '#ffffa3'], params: { radius: 1.17, bend: 0.45, grain: 6, bubbles: 3 },
    },
    shellGlue: {
      about: 'Pale ivory glue oozes slowly from a smooth narrow seam between two shell edges.',
      colors: ['#fbf5e7', '#e9dcc4', '#d8c3a0'],
      parts: {
        sap: { colors: ['#fbf3e2', '#c9b48f', '#ffffff'] },
        glints: { colors: ['#fff6e0', '#ffffff', '#ffffff'] },
      },
      params: { radius: 1.38, gap: 0.075, bend: 0.55, grain: 5, bead: 0.22, flow: 1.07, bubbles: 4 },
    },
    sparkGather: {
      about: 'Bright flecks of gleam and the amber bead are drawn back up the split into one glowing drop.',
      colors: ['#ffc233', '#8c3d08', '#fff6c4'],
      parts: {
        glints: { colors: ['#fffbe0', '#ffe680', '#ffffff'] },
      },
      reverse: true,
      speed: 0.88,
      glow: 1.7,
      params: { gap: 0.14, bend: 1.1, bead: 0.22, flow: 1.02, bubbles: 10 },
    },
    amberGlue: {
      about: 'A thick glossy amber glue bead squeezes out along a straight joint seam and spreads into a wide band.',
      colors: ['#ffab24', '#6b2802', '#ffe384'],
      glow: 1.35,
      params: { radius: 1.36, gap: 0.15, bend: 0.45, grain: 6, bead: 0.22, flow: 1.07, bubbles: 3 },
    },
  },
  build(fx) {
    const { radius, gap, bend, grain, bead, flow, bubbles } = fx.p;
    const grow = keys([0, 0.24], [0.055, 0.86], [0.115, 1], [0.76, 1], [0.84, 0.84], [0.94, 0]);
    const size = (u: number) => radius * grow(u) * Math.sqrt(fx.intensity);
    const rot = fx.rand.angle() * 0.062 - 0.195;
    // Solid extruded bark slab centred on the play point so oblique views show real wood thickness behind the split.
    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const slabRx = 0.565, slabRy = 0.82;
    const outline: Vec2[] = [];
    const segs = 20;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const lx = Math.cos(a) * slabRx;
      const ly = Math.sin(a) * slabRy;
      outline.push([lx * cosR - ly * sinR, lx * sinR + ly * cosR]);
    }
    fx.mesh({
      name: 'bark',
      geometry: { kind: 'extrude', outline, depth: 0.34, bevel: 0.032 },
      pos: [0, 0, 0],
      size,
      variation: 0,
      rim: 0.38,
      emissive: 0.08,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      fallback: 'none',
    });
    const layerPos = (zOff: number) => (u: number): Vec3 => [0, 0, zOff * size(u)];
    const patch = { size, rot, dur: fx.duration, glow: 0, facing: 'upright' as const };
    const surface = { gap, bend, grain };
    fx.shape(amberSapSeal, {
      ...patch, pos: layerPos(0.178), name: 'bark', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...surface, coat: 0 },
    });
    fx.shape(amberSapSeal, {
      ...patch, pos: layerPos(0.195), name: 'split', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...surface, coat: 1 },
    });

    const progress = (u: number) => (u * fx.duration - 0.23) / flow;
    const travel = keys([0, 0.76], [0.12, 0.64], [0.48, 0.06], [0.57, 0.01], [0.86, -0.49], [1, -0.74]);
    const swell = keys([-0.14, 0], [0.04, 0.92], [0.52, 1.07], [0.86, 1], [1.14, 0.63]);
    const liquid = {
      ...surface, bubbles, front: (u: number) => travel(progress(u)),
      bead: (u: number) => bead * swell(progress(u)),
      polish: (u: number) => 1 + 0.85 * Math.exp(-100 * (progress(u) - 1) ** 2),
    };
    fx.shape(amberSapSeal, {
      ...patch, pos: layerPos(0.235), name: 'sap', color: fx.recoloured('sap') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      p: { ...liquid, coat: 2 },
    });
    fx.shape(amberSapSeal, {
      ...patch, pos: layerPos(0.265), name: 'glints', color: 'accent', color2: 'core', glow: 0.25,
      p: { ...liquid, coat: 3 },
    });
    fx.sound('pop', { at: 0.23, pitch: 0.72, volume: 0.35 });
    fx.sound('heal', { at: 0.23 + flow, volume: 0.45 });
  },
});

import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { paperCell, paperWasp } from '../../shapes/wasp-paper-comb.ts';

type Controls = 'radius' | 'wall' | 'depth' | 'worker' | 'span' | 'pace' | 'fibres';
const half = Math.sqrt(3) / 2;
const pi = Math.PI;

// One turn unit is one side of a point-up hexagon. Intersect the jaw ray
// with a flat face, not a circle, so it presses the pulp into each corner.
function rim(x: number, y: number, turn: number) {
  const theta = turn * pi / 3;
  const r = half / Math.cos((turn - Math.floor(turn) - 0.5) * pi / 3);
  return [x - r * Math.sin(theta), y - r * Math.cos(theta)] as const;
}

export default defineEffect({
  id: 'nature.wasp-paper-comb', title: 'Paper wasp building a comb', category: 'nature',
  use: 'Place at the growing edge of a wasp nest as a worker adds three hexagonal paper cells.',
  find: {
    en: ['wasp building hexagonal paper comb', 'paper wasp nest construction', 'insect laying pulp walls', 'hornet forming adjoining brood cells'],
    zh: ['胡蜂建造六角纸巢', '马蜂筑巢', '纸蜂沿巢房边缘铺纸浆', '六边形蜂房逐个成形'],
  },
  events: ['pickup.item'], timing: 'once', duration: 5.6, extent: 2.65, extentMax: 3.7, center: [0, 0.36],
  kind: 'growth', objects: ['nest', 'wasp', 'wings'],
  params: {
    radius: { default: 0.59, min: 0.45, max: 0.74, about: 'Distance from a cell centre to its corners.' },
    wall: { default: 0.2, min: 0.12, max: 0.3, about: 'Width of the rolled lip in cell radii.' },
    depth: { default: 0.38, min: 0.18, max: 0.59, about: 'Projected depth of the fibre walls behind each opening.' },
    worker: { default: 1.12, min: 0.87, max: 1.34, about: 'Half-length of the builder in cell radii.' },
    span: { default: 1, min: 0.73, max: 1.13, about: 'Length of the two veined forewings.' },
    pace: { default: 1, min: 0.93, max: 1.42, about: 'Speed of the three wall-building passes.' },
    fibres: { default: 6, min: 3, max: 12, about: 'Loose flecks brushed off at each fold in the rim.' },
  },
  variants: {
    hornet: { about: 'A large amber hornet works deep cups with broad rims.', colors: ['#ffb52c', '#70412d', '#fff3b6'],
      params: { worker: 1.32, depth: 0.56, wall: 0.23, pace: 0.94 } },
    ricePaper: { about: 'A fine pale nest with thin lips and a small, quick builder.', colors: ['#ead4b0', '#806052', '#fff7d5'],
      params: { worker: 0.9, wall: 0.125, depth: 0.23, pace: 1.32 }, scale: 0.82 },
    woodPulp: { about: 'A broad-winged worker sheds coarse fibres over a russet comb.', colors: ['#c88350', '#663441', '#ffda8e'],
      params: { fibres: 12, span: 1.13, radius: 0.7, wall: 0.19 } },
  },
  build(fx) {
    const { radius, wall, depth, worker, span, pace, fibres } = fx.p as Record<Controls, number>;
    const phase = fx.rand.range(0, 2 * pi);
    const slant = fx.rand.range(-0.09, 0.09);
    const scale = radius * Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const step = 1.34 / pace;
    const start = 0.32;
    const calm = fx.reduced;
    const open = keys([0, 0.18], [0.027, 0.86], [0.055, 1], [0.875, 1], [0.922, 0.68], [0.967, 0]);
    const unit = (u: number) => scale * open(u);
    const project = (x: number, y: number, z: number, u: number): [number, number] =>
      [unit(u) * (x - slant*y), unit(u) * (y + slant*x + z * 0.32)];
    // The two lower neighbours already supply two sides. The second new
    // cell also inherits its left wall from the first one.
    const cells = [[-half, 0, 1], [half, 0, 2], [0, 1.5, 1],
      [-2*half, -1.5, 0], [0, -1.5, 0], [2*half, -1.5, 0]] as const;
    const pass = (u: number) => (u*dur-start)/step;
    const laid = (v: number) => clamp01(v/0.79);
    for (const i of [2, 1, 0, 3, 4, 5]) {
      const [x, y, first] = cells[i]!;
      const existing = i >= 3;
      const seed = fx.rand.range(0, 20);
      fx.shape(paperCell, {
        name: existing ? 'nest' : 'paper', dur, size: u => 1.45*unit(u), pos: u => project(x,y-0.18,0,u),
        rot: slant, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        alpha: u => existing || pass(u) > i ? 1 : 0,
        p: { seed, wall, depth, start: first,
          sweep: u => existing ? 6 : (5-first)*laid(pass(u)-i) + (1+first)*ease.smooth(clamp01((pass(u)-i-0.79)/0.12)),
          closed: u => existing ? 1 : ease.smooth(clamp01((pass(u)-i-0.68)/0.19)) },
      });
    }
    for (const i of [2, 1, 0]) {
      const [x, y, first] = cells[i]!;
      for (let fold = first+1; fold <= 5; fold++) {
        const [px,py] = rim(x,y,fold);
        const at = start+step*(i+0.79*(fold-first)/(5-first));
        const [a,b] = project(px,py,0,at/dur);
        fx.field({ name: 'fibres', at, sprite: 'shard', count: Math.round(fibres*fx.intensity),
          from3d: { shape: 'sphere', at: [a,b,0.04*scale], r: 0.07*scale }, emit: 0.06,
          life: [0.16,0.32], speed: [0.48*scale,1.65*scale], gravity: 5*scale, drag: 1.9, dragZ: 1.4,
          size: [0.027*scale,0.057*scale], aspect: [1.2,2.3], spin: [-7,7], sizeOver: u => 1-u*u,
          color: ['core','accent','primary'], glow: 0 });
      }
      fx.sound('hit', { at: start+step*(i+0.79), pitch: 1.45+i*0.12, volume: 0.065 });
    }
    const angle = (u: number) => slant + (calm ? -0.15 : -0.24+0.28*Math.cos(pass(u)*pi*2+phase));
    const leave = (u: number) => ease.smooth(clamp01((pass(u)-2.83)/0.45));
    const size = (u: number) => unit(u)*worker*(1-leave(u));
    function perch(u: number): [number, number] {
      const p = Math.max(0,pass(u));
      const i = Math.min(2,Math.floor(p));
      const [x,y,first] = cells[i]!;
      const v = p-i;
      const [a,b] = rim(x,y,first+(5-first)*laid(v));
      const [nx,ny,nf] = cells[Math.min(i+1,2)]!;
      const [c,d] = rim(nx,ny,nf);
      const hop = i < 2 ? ease.smooth(clamp01((v-0.79)/0.21)) : 0;
      const z = calm ? 0 : 1.45*hop*(1-hop)+leave(u)*1.3+0.85*clamp01(-pass(u)*4);
      const [mx,my] = project(a+(c-a)*hop,b+(d-b)*hop,z,u);
      return [mx-0.88*size(u)*Math.sin(angle(u)),my+0.88*size(u)*Math.cos(angle(u))];
    }
    const wing = (u: number) => calm ? 0.45 : 0.52+0.43*Math.sin(39*pi*u+phase);
    const bite = (u: number) => calm ? 0 : Math.sin(60*pi*u+phase);
    for (const wings of [true,false]) {
      const name = wings ? 'wings' : 'wasp';
      fx.shape(paperWasp, { name, dur, pos: perch, size, rot: angle, glow: 0,
        color: wings ? 'primary' : fx.recoloured(name) ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
        p: { wing, bite, wingsOnly: wings ? 1 : 0, reach: span } });
    }
  },
});

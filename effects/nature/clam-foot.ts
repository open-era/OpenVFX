import { defineEffect } from '../../core/index.ts';
import { clamBed, clamMuscle, clamValve } from '../../shapes/clam-foot.ts';

function step(a: number, b: number, u: number) {
  const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.clam-foot',
  title: 'Clam foot swelling into sand',
  category: 'nature',
  use: 'Place at the sand line to show a clam extend its foot, inflate it below the surface and pull its shell down.',
  find: {
    en: ['clam foot swelling into sand', 'burrowing clam', 'bivalve digging foot', 'shellfish anchoring in wet sand', 'mollusk foot inflating underground'],
    zh: ['蛤蜊伸足钻沙', '双壳贝掘足膨胀', '贝类埋入沙中', '蛤蜊潜沙'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.4,
  extent: 1.9,
  extentMax: 2.1,
  kind: 'deform',
  objects: ['shell', 'sand'],
  params: {
    depth: { default: 0.79, min: 0.54, max: 0.87, about: 'Depth reached by the foot before it spreads.' },
    swell: { default: 0.94, min: 0.52, max: 1.24, about: 'Sideways spread of the buried tip.' },
    reachTime: { default: 0.39, min: 0.28, max: 0.5, about: 'Fraction of the stroke spent reaching into sand.' },
    sink: { default: 0.36, min: 0.17, max: 0.5, about: 'Distance the foot pulls the valves down.' },
    ribs: { default: 10, min: 6, max: 15, about: 'Number of flutes across the shell.' },
    shellSize: { default: 1, min: 0.81, max: 1.13, about: 'Scale of the valves above the foot.' },
    grit: { default: 16, min: 9, max: 23, about: 'Number of grain pockets per span of sand.' },
    grains: { default: 14, min: 6, max: 26, about: 'Loose grains lifted at the sides of the burrow.' },
  },
  variants: {
    probe: { about: 'A small clam tests the surface with a quick shallow dig.', scale: 0.8, speed: 1.3, params: { depth: 0.54, swell: 0.56, grains: 7, sink: 0.18 } },
    deepAnchor: { about: 'A slow deep stroke plants a broad foot in coarse sand.', speed: 0.81, params: { depth: 0.87, swell: 1.2, grit: 10, sink: 0.48, ribs: 7 } },
    tidePool: { about: 'A striped sea-green shell and coral foot dig into pale tidal sand.', colors: ['#55ccb0', '#304765', '#ff926f', '#fff0bc'], params: { ribs: 14, reachTime: 0.31, grains: 23 } },
  },
  build(fx) {
    const { depth, swell, reachTime, sink, ribs, shellSize, grit, grains } = fx.p as Record<
      'depth' | 'swell' | 'reachTime' | 'sink' | 'ribs' | 'shellSize' | 'grit' | 'grains', number>;
    const lean = fx.rand.range(0.09, 0.21) * fx.rand.sign();
    const calm = fx.reduced ? 0.58 : 1;
    const span = (u: number) => Math.sqrt(fx.intensity) * step(0, 0.13, u) * (1 - step(0.8, 0.98, u));
    const reach = (u: number) => depth * step(0.1, reachTime, u) * (1 - 0.63 * step(0.76, 0.93, u));
    const press = (u: number) => swell * step(reachTime - 0.035, reachTime + 0.19, u) * (1 - step(0.72, 0.89, u));
    const pull = (u: number) => sink * calm * step(reachTime + 0.15, 0.8, u);
    const up = { facing: 'upright' as const };
    // Back-to-front cutaway sand diorama block, fleshy digging foot on the cut face, and plump bivalve shell slices above.
    for (const zf of [-0.22, -0.14, -0.06, 0.02, 0.10]) {
      fx.shape(clamBed, {
        ...up, name: 'sand', size: [u => 1.72 * span(u), u => 1.19 * span(u)],
        pos: u => [0, -0.58 * 1.19 * span(u), zf * span(u)],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { press, depth: u => reach(u) * 1.24 / 1.19, grit, lean: lean * 1.24 / 1.72 },
      });
    }
    for (const zf of [0.125, 0.155, 0.185]) {
      fx.shape(clamMuscle, {
        ...up, name: 'foot', size: u => 1.24 * span(u), pos: u => [0, -0.3 * 1.24 * span(u), zf * span(u)],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { reach, swell: press, lean: u => lean * step(0.1, reachTime, u), root: u => 0.4 - 0.62 * pull(u) },
      });
    }
    for (const zf of [-0.12, -0.04, 0.04, 0.12, 0.21]) {
      fx.shape(clamValve, {
        ...up, name: 'shell', size: [u => 1.14 * shellSize * span(u), u => 0.96 * shellSize * span(u)],
        pos: u => [-0.05 * span(u), (0.67 * shellSize - pull(u)) * span(u), zf * span(u)],
        rot: u => calm * (0.09 - 0.14 * step(0.11, reachTime, u) + 0.3 * pull(u)),
        color: 'primary', color2: 'accent', color3: 'core', glow: 0,
        p: { ribs, gape: u => 0.05 + 0.13 * step(0.1, reachTime, u) - 0.09 * step(0.57, 0.77, u) },
      });
    }
    const k = Math.sqrt(fx.intensity);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'looseSand', sprite: 'mote', count: Math.round(grains * 0.5 * fx.intensity),
        at: (reachTime + 0.06) * fx.duration, emit: 0.19, life: [0.22, 0.45],
        from: { shape: 'point', at: [side * 0.45, 0.035] }, dir: side > 0 ? 0.85 : Math.PI - 0.85,
        spread: 0.92, speed: [0.8 * calm, 2.15 * calm], gravity: 6, drag: 1.8,
        depthOffset: p => (p.r[3] - 0.3) * 0.52 * k,
        size: [0.025, 0.055], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.sound('hit', { at: reachTime * fx.duration, pitch: 0.78, volume: 0.16 });
  },
});

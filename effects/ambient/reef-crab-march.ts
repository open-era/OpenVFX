import { defineEffect } from '../../core/index.ts';
import { reefCrabs } from '../../shapes/reef-crabs.ts';

const tau = 2 * Math.PI;

function ridge(x: number, bend: number) {
  return bend * (Math.sin(4.6 * x + 0.55) + 0.28 * Math.sin(9.2 * x - 0.3));
}

function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], quiet = false) {
  const { count, span, bend, shell, claw, steps, coral, shine } = fx.p as Record<'count' | 'span' | 'bend' | 'shell' | 'claw' | 'steps' | 'coral' | 'shine', number>;
  const columns = Math.round(count);
  const width = span * Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, 1);
  const close = { size: (u: number) => Math.max(0, 1 - u * 1.2) ** 2,
    alpha: (u: number) => Math.max(0, Math.min(1, 2 - 2.5 * u)) };
  const edge = (s: number) => Math.sin(Math.PI * s) ** 0.4;
  const line = (s: number) => 2 * s - 1;
  fx.ribbon({
    name: 'reef', color: ['secondary', 'primary', 'secondary'],
    width: width * coral, taper: s => edge(s) * (1 + 0.19 * Math.sin(s * 59) + 0.11 * Math.cos(s * 93)),
    path: s => [width * line(s), width * (ridge(line(s), bend) - 0.56 * coral * edge(s))],
    close,
  });
  fx.ribbon({
    name: 'reef', color: ['accent', 'core', 'accent'], glow: 0.45,
    width: u => width * coral * (0.26 + 0.07 * Math.sin(tau * u)), taper: edge,
    path: s => [width * line(s), width * (ridge(line(s), bend) - 0.11 * coral * edge(s))],
    close,
  });
  // Hanging fans below the lip keep the walking surface clear for the silhouettes.
  for (let i = 0; i < 4; i++) {
    const x = -0.78 + i * 0.49 + fx.rand.range(0, 1) * 0.07;
    const sway = (s: number, u: number) => s * coral * (quiet ? 0.035 : 0.2) * Math.sin(tau * u + 5 * x);
    const y = ridge(x, bend) - 0.52 * coral;
    const reach = coral * (1.1 + fx.rand.range(0, 1) * 1.15);
    for (const side of [-1, 1]) {
      const length = reach * fx.rand.range(0.64, 1.08);
      const spread = side * reach * fx.rand.range(0.32, 0.51);
      fx.ribbon({
        name: 'coral', color: ['secondary', 'secondary', 'accent'], width: width * coral * 0.53,
        taper: s => 1.1 - 0.65 * s + 0.21 * Math.sin(8 * s), close,
        path: (s, u) => [width * (x + sway(s, u) + spread * (0.5 * s + 0.5 * s * s)), width * (y - length * s)],
      });
      if (side > 0) fx.ribbon({
        name: 'coral', color: ['secondary', 'accent', 'primary'], width: width * coral * 0.32,
        taper: s => 1 - 0.5 * s + 0.27 * s ** 8, close,
        path: (s, u) => [width * (x + sway(0.5 + 0.22 * s * s, u) + spread * (0.375 + 0.63 * Math.sin(1.7 * s))),
          width * (y - length * (0.5 + 0.22 * s * s))],
      });
    }
  }
  const walk = {
    count: columns, bend, shell, claw, shine,
    shift: (u: number) => start * 0.38 + (quiet ? 0 : u),
    beat: (u: number) => quiet ? 0.16 * Math.sin(tau * u) : tau * 2 * Math.round(steps) * u,
  };
  fx.shape(reefCrabs, {
    name: 'crabs', size: width * 1.1, color: 'primary', color2: 'secondary', color3: 'accent',
    p: walk, glow: 0.12, close: { alpha: close.alpha, p: { shell: close.size } },
  });
  fx.shape(reefCrabs, {
    name: 'lanterns', size: width * 1.1, color: 'accent', color2: 'core', color3: 'primary', glow: 0.94,
    p: { ...walk, lamps: 1 }, close: { alpha: close.alpha, p: { shell: close.size } },
  });
  fx.sound('bubble' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'ambient.reef-crab-march',
  title: 'Glowing crabs marching along a reef',
  category: 'ambient',
  use: 'Place the centre of the coral ledge on an underwater route to guide players with a line of luminous side-stepping crabs.',
  find: {
    en: ['glowing crustaceans marching reef line', 'bioluminescent crab procession', 'sideways crab parade', 'coral reef critters', 'underwater glowing claws'],
    zh: ['发光甲壳动物沿珊瑚礁行进', '小螃蟹排队横行', '海底荧光蟹群', '发光蟹钳'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 3.3, extentMax: 4.4,
  kind: 'flock', objects: ['reef', 'coral', 'crabs'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of places in the marching line, including crabs entering at the ends.' },
    span: { default: 3, min: 2, max: 4, about: 'Half the length of the ledge in world units.' },
    bend: { default: 0.11, min: 0.025, max: 0.18, about: 'Height of the reef waves relative to the span.' },
    shell: { default: 0.96, min: 0.7, max: 1, about: 'Size of each crab within its stride of reef.' },
    claw: { default: 1, min: 0.65, max: 1.35, about: 'Width of the snapping pincers.' },
    steps: { default: 2, min: 1, max: 3, about: 'Pairs of scuttling steps made over one place in the line.' },
    coral: { default: 0.092, min: 0.055, max: 0.14, about: 'Thickness of the ledge and length of its hanging branches.' },
    shine: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the light washing out from the shells and pincers.' },
  },
  variants: {
    tidePool: { about: 'Three broad orange crabs pick their way over a low tide pool.', colors: ['#ff7830', '#933954', '#ffc946'], params: { count: 3, bend: 0.055, claw: 1.3 } },
    deepSea: { about: 'Small icy lanterns hurry across a steep blue ridge.', colors: ['#38f9db', '#3545af', '#76ecff'], params: { count: 6, bend: 0.16, steps: 3, shine: 1.5 } },
    nursery: { about: 'Tiny pink crabs stroll slowly past long branches of violet coral.', speed: 0.7, colors: ['#ff76ae', '#7742bd', '#fff2a1'], params: { shell: 0.72, coral: 0.14, steps: 1 } },
    rollingTide: { about: 'A dense crowd of six big crabs rolls forward in a fast, glowing tide across a steep reef.', speed: 2.4, scale: 1.15, intensity: 1.1, glow: 1, colors: ['#ff5f2e', '#0a86a8', '#ffc46b'], params: { count: 6, span: 3, shell: 1, claw: 1.2, steps: 2, coral: 0.08, bend: 0.14 } },
  },
  build,
  reduced(fx) { build(fx, true); },
});

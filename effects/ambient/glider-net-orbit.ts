import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { reefSpur, sailplane } from '../../shapes/glider-net-orbit.ts';

type Point = [number, number];

function build(fx: Fx, calm = false) {
  const { radius, span, depth, wake, netSize, mesh, cord, drift, surge } = fx.p as Record<'radius' | 'span' | 'depth' | 'wake' | 'netSize' | 'mesh' | 'cord' | 'drift' | 'surge', number>;
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.range(0.24, 1.16);
  const tide = fx.rand.angle();
  const close = { size: keys([0, 1], [0.29, 0.72], [0.52, 0], [1, 0]),
    alpha: keys([0, 1], [0.32, 1], [0.5, 0], [1, 0]) };
  const motion = calm ? 0.16 : 1;
  const planeAngle = (u: number) => start + (calm ? 0.08 * Math.sin(TAU * u) : TAU * u + surge * Math.sin(TAU * u));
  const bank = (a: number) => 0.87 + 0.12 * Math.sin(2 * a + tide);
  const heading = (a: number) => Math.atan2(depth * Math.cos(a), -Math.sin(a));
  function flight(a: number, side: number): Point {
    const turn = heading(a);
    const wing = side * span * bank(a) * 0.85;
    const back = Math.abs(side) * 0.1 * span;
    return [k * (radius * Math.cos(a) - wing * Math.sin(turn) - back * Math.cos(turn)),
      k * (depth * radius * Math.sin(a) + wing * Math.cos(turn) - back * Math.sin(turn))];
  }

  // The float line catches on the spur at its left end. The free edge bows with the current.
  function knot(t: number, h: number, u: number): Point {
    const pull = motion * drift * Math.sin(TAU * u + tide + 3 * t + h);
    const x = -0.89 + 1.84 * t - 0.27 * h + h * t * (0.2 + pull);
    const y = 0.59 - 0.23 * Math.sin(Math.PI * t) - 0.16 * t - h * (0.78 + 0.36 * Math.sin(Math.PI * t)) + t * pull;
    return [k * netSize * x, k * netSize * y];
  }
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'ripples', close, width: 0.058 * k * cord, segments: 20, color: ['secondary', 'primary', 'accent'],
      taper: s => Math.sin(Math.PI * s), path: (s, u) => {
        const a = side * 1.55 + (s - 0.5) * 1.9 + 0.16 * motion * Math.sin(TAU * u + side);
        const r = netSize * k * (1.32 + motion * drift * Math.cos(TAU * u + side));
        return [r * Math.cos(a), 0.78 * r * Math.sin(a)];
      } });
  }
  fx.shape(reefSpur, { name: 'rock', close, pos: [-0.86 * k * netSize, 0.29 * k * netSize],
    size: 0.59 * k * netSize, color: 'secondary', color2: 'primary', color3: 'core', glow: 0 });

  const cells = Math.round(mesh);
  const rows = 3;
  const width = cord * k * netSize * (fx.look.theme.pixel > 0 ? 2.2 : 1.85);
  for (const flip of [false, true]) {
    for (let i = 1; i < cells + rows; i++) {
      const lo = Math.max(0, i - rows);
      const hi = Math.min(i, cells);
      fx.ribbon({ name: 'net', close, segments: 9, width: 0.039 * width, taper: () => 1,
        color: flip ? 'primary' : 'accent', glow: 0.08, path: (s, u) => {
          const j = lo + (hi - lo) * s;
          return knot(j / cells, flip ? 1 - (i - j) / rows : (i - j) / rows, u);
        } });
    }
  }
  for (const edge of [0, 1]) {
    fx.ribbon({ name: 'net', close, segments: 20, width: (edge ? 0.062 : 0.083) * width,
      color: edge ? 'secondary' : 'primary', taper: () => 1, path: (s, u) => knot(s, edge, u) });
    fx.ribbon({ name: 'net', close, segments: 8, width: 0.056 * width,
      color: 'secondary', taper: () => 1, path: (s, u) => knot(edge, s, u) });
  }
  for (let i = 0; i <= cells; i++) {
    fx.shape(disc, { name: 'floats', close, pos: u => knot(i / cells, 0, u), size: cord * k * netSize * (i === 0 ? 0.183 : 0.143),
      color: 'accent', color2: 'core', glow: 0.15, p: { hole: -0.15, radius: 0.9, bloom: 0.1 } });
  }

  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'wingTrails', close, segments: 32, width: k * span * (side < 0 ? 0.15 : 0.098),
      taper: s => Math.sqrt(s) * (0.78 + 0.22 * s), color: ['secondary', 'primary', 'core'], glow: 0.36,
      path: (s, u) => flight(planeAngle(u) - (1 - s) * wake * (side < 0 ? 1 : 0.76), side) });
  }
  fx.shape(sailplane, { name: 'glider', close, pos: u => flight(planeAngle(u), 0), rot: u => heading(planeAngle(u)),
    size: span * k, color: 'primary', color2: 'accent', color3: 'core', glow: 0.08,
    p: { bank: u => bank(planeAngle(u)) } });
  fx.sound('whoosh', { volume: 0.14, pitch: 0.74, loop: true });
}

export default defineEffect({
  id: 'ambient.glider-net-orbit',
  title: 'Glider circling a snagged fishing net',
  category: 'ambient',
  use: 'Mark a coastal rescue objective by placing the orbit over a fishing net caught on a reef.',
  find: {
    en: ['glider circling snagged fishing net', 'sailplane orbiting a reef', 'fishing net caught on rocks', 'coastal search patrol', 'wingtip vapor trails'],
    zh: ['滑翔机盘旋在被挂住的渔网上空', '渔网挂礁', '海岸搜救巡航', '翼尖航迹'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop', duration: 5, release: 0.6,
  extent: 3.22, extentMax: 4.05,
  kind: 'orbit', objects: ['rock', 'net', 'glider'],
  params: {
    radius: { default: 2.16, min: 1.97, max: 2.85, about: 'Horizontal radius of the circling flight.' },
    span: { default: 0.92, min: 0.68, max: 1.12, about: 'Half span of the banking wings.' },
    depth: { default: 0.86, min: 0.75, max: 1, about: 'Depth of the flight ellipse relative to its width.' },
    wake: { default: 1.84, min: 0.65, max: 3.45, about: 'Angular length of the outer wingtip trail in radians.' },
    netSize: { default: 1, min: 0.74, max: 1.15, about: 'Size of the net and the rock holding its corner.' },
    mesh: { default: 5, min: 3, max: 7, about: 'Number of mesh bays between floats along the top line.' },
    cord: { default: 1, min: 0.76, max: 1.32, about: 'Weight of the net cords, floats and ripple lines.' },
    drift: { default: 0.13, min: 0.04, max: 0.25, about: 'How far the loose edge of the net sways in the water.' },
    surge: { default: 0.24, min: 0.05, max: 0.46, about: 'How much the glider speeds up on the downwind arc.' },
  },
  variants: {
    widePatrol: { about: 'A slow wide search with long ice-blue trails.', speed: 0.77, colors: ['#56dcff', '#2773dc', '#ffe486'], params: { radius: 2.75, wake: 3.2, depth: 0.96 } },
    rescue: { about: 'A large orange rescue glider banks hard above coarse mesh.', colors: ['#ff712e', '#21648b', '#ffe467'], params: { span: 1.11, mesh: 3, wake: 0.88, surge: 0.43 }, speed: 1.24 },
    roughWater: { about: 'A heavy teal net pulls against the reef in strong currents.', colors: ['#27ccaf', '#24539c', '#ff98bc'], params: { drift: 0.25, netSize: 1.14, cord: 1.29, span: 0.72, mesh: 6 } },
    adrift: { about: 'A ragged pale net flutters free on the swell with no glider or rock in sight.', speed: 1.5, colors: ['#a8e3dc', '#3f7184', '#ffe9c4'], parts: { glider: { off: true }, rock: { off: true }, wingTrails: { off: true }, floats: { colors: '#ffd98a' } }, params: { mesh: 3, drift: 0.25, netSize: 1.15, cord: 0.92 } },
  },
  build,
  reduced(fx) { build(fx, true); },
});

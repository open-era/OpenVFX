import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Param = 'radius' | 'count' | 'height' | 'turn' | 'width' | 'flicker' | 'glints';

function build(fx: Fx<Param>) {
  const { radius, count, height, turn, width, flicker, glints } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const n = Math.round(count);
  const r = radius * Math.sqrt(fx.intensity);
  const start = fx.rand.angle();
  const pitch = fx.rand.range(0.25, 0.44);
  const roll = fx.rand.range(-0.23, 0.23);
  const line = width * r * (1.38 + 0.35 * fx.look.solid);
  const close = (u: number) => Math.max(0, Math.min(1, (0.93 - u) / 0.23));
  const open = (u: number) => ease.outCubic(Math.min(1, u / 0.18)) * ease.outCubic(close(u));
  const weight = (u: number) => open(u) * Math.sqrt(close(u));
  const yaw = (u: number) => start + (calm ? 0 : turn * (u + 0.22 * ease.outCubic(u)));

  // A pair of pyramids sharing one equator. Keep their vertices in space until the ribbon projection.
  const vertex = (i: number, u: number): Vec3 => {
    const a = yaw(u) + TAU * i / n;
    const x = i < 0 ? 0 : Math.cos(a);
    const y = i < 0 ? (i === -1 ? height : -height) : 0;
    const z = i < 0 ? 0 : Math.sin(a);
    const h = y * Math.cos(pitch) - z * Math.sin(pitch);
    const d = y * Math.sin(pitch) + z * Math.cos(pitch);
    const k = r * open(u);
    return [k * (x * Math.cos(roll) - h * Math.sin(roll)), k * (h * Math.cos(roll) + x * Math.sin(roll)), k * d];
  };
  const edge = (i: number, j: number, s: number, u: number): Vec2 => {
    const a = vertex(i, u), b = vertex(j, u);
    return [a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])];
  };
  for (let i = 0; i < n; i++) {
    for (const j of [i + 1, -1, -2]) {
      fx.ribbon({ name: j < 0 ? 'struts' : 'equator', segments: 2, alpha: open, path: (s, u) => edge(i, j, s, u),
        width: u => line * weight(u) * (0.85 + 0.35 * Math.sin(yaw(u) + TAU * i / n)),
        taper: () => 1, color: j < 0 ? ['primary', 'secondary'] : 'secondary', glow: 0.34 });
    }
  }

  // Each medial triangle splits one face into four. The cut sweeps round the front, with seeded dropouts.
  for (let i = 0; i < n; i++) {
    for (const pole of [-1, -2]) {
      const phase = fx.rand.range(-0.7, 0.7) + (pole === -1 ? 0 : 1.1) + TAU * i / n;
      const detail = (u: number) => {
        const front = Math.sin(yaw(u) + TAU * (i + 0.5) / n);
        const pulse = calm ? 1 : Math.sin(TAU * flicker * u + phase);
        return Math.min(1, Math.max(0, (front + 0.22) * 4)) * Math.min(1, Math.max(0, (pulse + 0.25) * 6));
      };
      for (const [a, b, c] of [[i, i + 1, pole], [i + 1, pole, i], [pole, i, i + 1]] as const) {
        fx.ribbon({ name: 'subdivision', segments: 2, alpha: open, taper: () => 1,
          path: (s, u) => {
            const p = edge(a, b, 0.5, u), q = edge(b, c, 0.5, u);
            return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
          },
          width: u => line * 0.85 * weight(u) * detail(u), color: 'accent', glow: 0.52 });
      }
    }
  }
  const nodeSize = 3 * width * r * Math.min(1, Math.sqrt(5 / n));
  for (let i = -2; i < n; i++) {
    fx.shape(disc, { name: 'vertices', pos: u => edge(i, i, 0, u), size: u => nodeSize * weight(u),
      color: 'core', glow: 0.5, p: { radius: 0.55, hole: -0.1 } });
  }
  fx.sprites({ name: 'glints', sprite: 'mote', count: glints * fx.intensity, at: 0.14, emit: 0.83,
    from: { shape: 'disc', r: r * 0.88 }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: r * 0.88 } },
    speed: calm ? 0 : [0.3 * r, 1.3 * r], drag: 1,
    life: [0.18, 0.38], size: [0.03 * r, 0.064 * r], sizeOver: u => Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary'], glow: 0.68 });
  fx.sound('hit', { volume: 0.22, pitch: 1.6 });
}

export default defineEffect({
  id: 'light.triangle-mesh-count-flicker', title: 'Triangle mesh count flicker', category: 'light',
  use: 'Centre on a hologram as its level of detail glitches and triangular faces split and rejoin.',
  find: {
    en: ['triangle mesh count flicker', 'wireframe glitch', 'flickering polygon count', 'LOD popping', 'hologram triangle subdivision'],
    zh: ['三角网格闪烁', '多边形面数变化', '全息线框故障', '网格细分跳变'],
  },
  events: ['ui.error'], timing: 'once', duration: 1.5, extent: 1.65, extentMax: 2.4,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1.22, min: 0.8, max: 1.6, about: 'Radius of the shared equator in units.' },
    count: { default: 5, min: 4, max: 8, about: 'Number of coarse triangles meeting at each pole.' },
    height: { default: 1.14, min: 0.7, max: 1.38, about: 'Height of each pole above the equator in radii.' },
    turn: { default: 1.22, min: 0.25, max: 2.4, about: 'Amount of rotation in radians before the closing drift.' },
    width: { default: 0.04, min: 0.025, max: 0.065, about: 'Wire thickness as a share of the radius.' },
    flicker: { default: 3, min: 1, max: 4, about: 'Number of detail pulses on each facing triangle.' },
    glints: { default: 26, min: 8, max: 52, about: 'Number of loose points of light cast off by the mesh.' },
  },
  variants: {
    lowPoly: { about: 'A sparse, slow octahedron with chunky edges.', params: { count: 4, width: 0.06, turn: 0.4, flicker: 1 } },
    oversampled: { about: 'A dense, rapidly changing mesh with fine amber wires.', colors: ['#ffb52c', '#d64c16', '#fff194'], params: { count: 8, width: 0.027, flicker: 4, glints: 48 } },
    flatCrystal: { about: 'A wide, shallow violet crystal spinning on its short axis.', colors: ['#9f6cff', '#5843bd', '#4aeefa'], params: { height: 0.7, radius: 1.46, turn: 2.3 } },
  },
  build, reduced: build,
});

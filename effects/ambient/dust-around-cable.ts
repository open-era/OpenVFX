import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';

type Param = 'reach' | 'radius' | 'count' | 'grain' | 'pitch' | 'swirls' | 'bend' | 'thickness';

const period = 6;

function swirl(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const amount = Math.sqrt(fx.intensity);
  const span = 2 * p.reach;
  const theta = p.bend * TAU;
  const bent = theta > 0.02;
  const rad = bent ? span / theta : 0;
  const top = bent ? rad * (1 - Math.cos(theta / 2)) : 0;
  const spin = Math.max(1, Math.round(p.swirls));

  // The cable: a straight line, or an arc that closes into a ring as bend grows.
  // Returns the point on it and the unit normal there.
  function cable(s: number): { at: Vec2; nx: number; ny: number } {
    if (!bent) return { at: [p.reach * (2 * s - 1), 0], nx: 0, ny: 1 };
    const phi = theta * (s - 0.5);
    return {
      at: [rad * Math.sin(phi), rad * (Math.cos(phi) - Math.cos(theta / 2)) - top / 2],
      nx: Math.sin(phi), ny: Math.cos(phi),
    };
  }
  // The cable hums: a faint travelling wave along its length.
  const lilt = (s: number, u: number, k: number): Vec3 => {
    const c = cable(s);
    const w = 0.035 * Math.sin(Math.PI * s) * Math.sin(TAU * (2 * s - u)) * (calm ? 0.2 : 1) * k;
    return [c.at[0] + c.nx * w, c.at[1] + c.ny * w, 0];
  };
  const wrap = (s: number, u: number, a0: number, r0: number, wob: number): { x: number; y: number; z: number; depth: number } => {
    const c = cable(s);
    const ang = TAU * (p.pitch * s - spin * u) + a0;
    const r = p.radius * r0 * (1 + wob * Math.sin(TAU * u * 2 + a0 * 3));
    return { x: c.at[0] + c.nx * r * Math.sin(ang), y: c.at[1] + c.ny * r * Math.sin(ang), z: Math.cos(ang), depth: r * Math.cos(ang) };
  };

  fx.ribbon({
    name: 'haze', segments: 64, tail: 0, head: 1,
    path: (s, u) => lilt(s, u, 0.5),
    color: ['secondary', 'primary', 'secondary'], width: (u) => p.radius * (flat ? 0.9 : 1.5) * (1 + 0.1 * Math.sin(TAU * u)),
    taper: (s) => Math.sin(Math.PI * s) ** 0.5,
    alpha: flat ? 1 : 0.18, glow: 0.4,
    close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.3, 1], [0.5, 0]) },
  });
  fx.ribbon({
    name: 'cable', segments: 64, tail: 0, head: 1,
    path: (s, u) => lilt(s, u, 1),
    color: ['accent', 'core', 'accent'], width: (u) => p.thickness * (flat ? 1.3 : 1) * (1 + 0.12 * Math.sin(TAU * u * 2)),
    alpha: 1, glow: 0.12,
    close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.3, 1], [0.5, 0]) },
  });

  const n = Math.max(14, Math.round(p.count * amount));
  for (const loose of [false, true]) {
    const count = Math.round(n * (loose ? 0.3 : 0.7));
    const grains = Array.from({ length: count }, () => ({
      s: fx.rand.next(),
      a0: TAU * fx.rand.next(),
      r0: loose ? 1.2 + 0.9 * fx.rand.next() : 0.35 + 0.8 * fx.rand.next(),
      size: p.grain * (0.65 + 0.7 * fx.rand.next()) * (loose ? 0.85 : 1) * (flat ? 1.6 : 2.2),
      wob: 0.1 + 0.25 * fx.rand.next(),
    }));
    fx.sim({
      name: loose ? 'strays' : 'grains',
      facing: 'upright',
      init: () => ({ drift: 0, speed: 0 }),
      step(state, dt, _t, _rng, io) {
        state.speed += (io.wind - 10 * state.drift - 5 * state.speed) * dt;
        state.drift += state.speed * dt;
      },
      draw(state, pen, time, io) {
        const u = (time / period) % 1;
        const shrink = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.5) : 1;
        const visible = Math.round(count * io.density);
        const edge = fade(0.08, 0.08);
        for (const [i, g] of grains.entries()) {
          const q = wrap(g.s, calm ? 0 : u, g.a0, g.r0, calm ? 0 : g.wob);
          const size = g.size * shrink * (0.72 + 0.28 * q.z) * edge(g.s);
          if (i < visible && size > 0) pen.mark({
            x: q.x + state.drift * (loose ? 1 : 0.4), y: q.y, z: q.depth, size, sprite: 'mote',
            color: i % 4 === 0 ? 'secondary' : i % 4 === 1 ? 'accent' : i % 4 === 2 ? 'primary' : 'core',
            alpha: flat ? 1 : 0.55 + 0.45 * (q.z * 0.5 + 0.5), glow: loose ? 0.3 : 0.6,
          });
        }
      },
    });
  }
  fx.sound('rain', { loop: true, volume: 0.05, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.dust-around-cable',
  title: 'Dust swirling around a cable',
  category: 'ambient',
  use: 'Lay along a power line, rope or cable to show fine dust spiralling around it; bend it into a ring for a wheel rim.',
  find: {
    en: ['swirling dust around cables', 'dust spiralling around a wire', 'tiny dust swirling around wheel', 'particles orbiting a rope'],
    zh: ['电缆周围旋转的尘埃', '围绕电线盘旋的灰尘', '车轮周围的微尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, release: 0.6,
  extent: 2.5, extentMax: 3.7,
  kind: 'vortex', objects: [],
  params: {
    reach: { default: 1.8, min: 1, max: 2.6, about: 'Half the length of the cable in units.' },
    radius: { default: 0.42, min: 0.2, max: 0.7, about: 'How far the dust circles from the cable.' },
    count: { default: 90, min: 40, max: 150, about: 'Number of dust grains along the cable.' },
    grain: { default: 0.05, min: 0.03, max: 0.08, about: 'Radius of a typical grain of dust.' },
    pitch: { default: 3, min: 1, max: 6, about: 'Number of turns of the spiral along the cable.' },
    swirls: { default: 1, min: 1, max: 3, about: 'Whole turns of the dust per six-second cycle, rounded to the nearest turn.' },
    bend: { default: 0, min: 0, max: 1, about: '0 for a straight cable, up to 1 for a cable curled into a closed ring.' },
    thickness: { default: 0.06, min: 0.03, max: 0.14, about: 'Thickness of the cable itself.' },
  },
  variants: {
    wheel: {
      about: 'Tiny specks of dust circle the rim of a wheel.',
      params: { bend: 1, reach: 1.5, radius: 0.3, grain: 0.055, count: 120, pitch: 5, thickness: 0.1 },
      colors: ['#c98a2e', '#7a4a14', '#e8b24a', '#fff0c0'], glow: 1.2,
    },
    sparkingWire: {
      about: 'Bright electric motes whirl fast around a taut live wire.',
      params: { swirls: 3, pitch: 5, radius: 0.3, count: 120, grain: 0.04, thickness: 0.04 },
      colors: ['#4cd8ff', '#3e55e8', '#b8f4ff', '#ffffff'], speed: 1.2,
    },
    cobweb: {
      about: 'A slow, loose drift of grey dust hangs in a lazy curve of cable.',
      params: { bend: 0.3, radius: 0.65, count: 60, grain: 0.07, pitch: 2, thickness: 0.1 },
      colors: ['#a7a29b', '#605c57', '#d9d4cb'], speed: 0.55,
    },
  },
  build(fx) { swirl(fx, false); },
  reduced(fx) { swirl(fx, true); },
});

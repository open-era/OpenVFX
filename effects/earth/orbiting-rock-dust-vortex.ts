import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { scree } from '../../shapes/vortex-scree.ts';

const tau = Math.PI * 2;

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function vortex(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, spin, count, rockSize, dust, width, tilt, inwardPull } = fx.p as
      Record<'radius' | 'spin' | 'count' | 'rockSize' | 'dust' | 'width' | 'tilt' | 'inwardPull', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const start = fx.rand.angle();
    const turn = spin * (calm ? 0.065 : 1);
    const travel = (u: number) => turn * (0.76 * u + 0.24 * u * u);
    const drawIn = (u: number) => 1 - inwardPull * smooth((u - 0.36) / 0.59) * (calm ? 0.2 : 1);
    const appear = (u: number) => smooth(u / 0.15) * smooth((0.87 - u) / 0.23);

    // Two uneven arms curl from the outer scree into the eye. A split down each
    // arm leaves the background visible between the dust and its leading edge.
    for (let j = 0; j < 4; j++) {
      const fine = j % 2 === 1;
      const a = start + (j < 2 ? 0 : 3.31) + (fine ? 0.29 : 0);
      const span = j < 2 ? 4.6 : 3.9;
      fx.ribbon({
        name: 'spiral', segments: 36, color: fine ? ['secondary', 'accent'] : ['secondary', 'primary', 'accent'],
        width: u => k * width * (fine ? 0.28 : 1) * appear(u),
        tail: u => smooth((u - 0.7) / 0.17), alpha: u => smooth((0.87 - u) / 0.09),
        taper: s => Math.sin(s * Math.PI) * (0.9 + 0.18 * Math.sin(19 * s + a)),
        path(s, u) {
          const angle = a + travel(u) + span * s;
          const d = r * (1.04 - 0.9 * s + (fine ? 0.045 : 0)) * drawIn(u);
          return [Math.cos(angle) * d, Math.sin(angle) * d * tilt];
        },
      });
    }
    const powder = width * k * (fx.look.solid > 0 ? 0.89 : 1.68);
    fx.sprites({
      name: 'dust', sprite: 'puff', count: dust * fx.intensity, emit: 0.82, life: [0.58, 1.08],
      from: { shape: 'ring', r: (0.24 + 0.66 * tilt) * r }, orbit: [turn * 0.41, turn * 0.63],
      pull: { to: [0, 0], over: u => u * inwardPull }, speed: [-0.19 * r, 0.18 * r],
      size: [powder * 0.49, powder * 1.17], sizeOver: u => smooth(u / 0.26) * smooth((1 - u) / 0.55),
      color: ['secondary', 'primary', 'accent'], alpha: fx.look.solid > 0 ? 0.51 : 0.84, glow: 0.04,
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', count: dust * 1.6 * fx.intensity, emit: 0.89, life: [0.48, 1.03],
      from: { shape: 'disc', r: r * 1.09 }, orbit: [turn * 0.45, turn * 0.82],
      speed: [0.02, 0.21 * k], gravity: -0.22 * k, spin: [-turn, turn],
      size: [0.022 * k, 0.064 * k], sizeOver: u => smooth(u / 0.12) * smooth((1 - u) / 0.43),
      color: ['accent', 'primary', 'secondary'], glow: 0.08,
    });

    // Stagger the capture of the stones. Each wake follows the same orbit as its
    // stone, but the tail still sits out on the wider, earlier turn.
    const n = Math.max(3, Math.round(count * k));
    for (let i = 0; i < n; i++) {
      const a = start + tau * (i + fx.rand.range(-0.18, 0.18)) / n;
      const band = i % 3 === 1 ? 0.58 : 0.94;
      const orbit = r * band * fx.rand.range(0.88, 1.07);
      const roll = fx.rand.range(-0.9, 0.9);
      const drift = fx.rand.range(0.92, 1.06) + (1 - band) * 0.53;
      const size = k * rockSize * (i % 3 === 0 ? 1.12 : fx.rand.range(0.49, 0.83));
      const lag = fx.rand.range(0, 0.105);
      const mass = (u: number) => smooth((u - lag) / 0.14) * smooth((0.92 - lag * 0.7 - u) / 0.21);
      const point = (u: number, back: number): [number, number] => {
        const angle = a + travel(u) * drift - back;
        const d = orbit * drawIn(u) * (1 + 0.084 * back + 0.048 * Math.sin(2 * angle + roll));
        return [d * Math.cos(angle), d * tilt * Math.sin(angle)];
      };
      if (i % 3 === 0) {
        fx.ribbon({
          name: 'wakes', segments: 12, color: ['secondary', 'accent'],
          width: u => size * 0.55 * mass(u), taper: s => s ** 0.72,
          tail: u => smooth((u - 0.69 + lag * 0.7) / 0.2), alpha: u => smooth((0.9 - lag * 0.7 - u) / 0.1),
          path: (s, u) => point(u, (1 - s) * (0.75 + 0.24 * roll)),
        });
      }
      fx.shape(scree, {
        name: 'rocks', pos: u => point(u, 0), size: u => size * mass(u),
        rot: u => a + roll * travel(u) * 0.65, p: { cut: fx.rand.range(-0.12, 0.18) },
        color: 'primary', color2: 'secondary', color3: 'accent',
      });
    }
    fx.sound('hit', { at: 0.09, pitch: 0.63, volume: 0.45 });
    fx.feel({ shake: 0.06 });
  };
}

export default defineEffect({
  id: 'earth.orbiting-rock-dust-vortex', title: 'Orbiting rock dust vortex', category: 'earth',
  use: 'Place the eye over an earth spell or gravity trap to whip loose stones and powder into a tightening spiral.',
  find: {
    en: ['orbiting rock dust vortex', 'swirling rubble', 'stone whirlwind', 'spinning gravel', 'earth magic debris spiral'],
    zh: ['岩石尘土漩涡', '碎石环绕', '沙尘旋风', '砂砾盘旋', '土系魔法碎石涡流'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.1, extent: 2.25, extentMax: 3.1,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    radius: { default: 1.64, min: 1.15, max: 2.24, about: 'Outer radius of the circling stones.' },
    spin: { default: 10, min: 5, max: 15, about: 'Radians swept by the outer arm before the eye closes.' },
    count: { default: 8, min: 5, max: 10, about: 'Number of large rocks swept up by the vortex.' },
    rockSize: { default: 0.235, min: 0.15, max: 0.31, about: 'Half-width of the largest fragments.' },
    dust: { default: 65, min: 24, max: 112, about: 'Amount of dust and grit pulled off the rocks.' },
    width: { default: 0.17, min: 0.09, max: 0.26, about: 'Breadth of the dusty arms and powder puffs.' },
    tilt: { default: 0.78, min: 0.48, max: 1, about: 'Height relative to width of the stone orbits.' },
    inwardPull: { default: 0.66, min: 0.28, max: 0.86, about: 'Fraction of the orbit drawn into the eye as the spin ends.' },
  },
  variants: {
    sandstone: { about: 'A wide, powdery ochre whirl for a desert trap.', colors: ['#d69852', '#895233', '#ffe0a0'], params: { dust: 110, width: 0.24, rockSize: 0.16, tilt: 0.61 } },
    landslide: { about: 'A slow sweep of heavy slate boulders around a low ledge.', colors: ['#8392a0', '#39435a', '#d0dae1'], params: { count: 6, rockSize: 0.31, tilt: 0.49, spin: 5.8 }, speed: 0.82 },
    sinkhole: { about: 'A tight, fast overhead spiral that pulls gravel down a shaft.', params: { radius: 1.24, tilt: 1, spin: 14, inwardPull: 0.86, width: 0.11 }, speed: 1.23 },
    pastelPlanet: {
      about: 'Soft pastel pink, lilac and cream powder spirals inward into a round, planet-like core with no stones in the way.',
      colors: ['#ff9ec7', '#b39dff', '#ffe7a3'],
      params: { radius: 1.5, count: 5, rockSize: 0.15, dust: 112, width: 0.26, tilt: 1, inwardPull: 0.86, spin: 10.4 },
      parts: { rocks: { off: true }, wakes: { off: true }, grit: { density: 0.3, size: 0.65 }, spiral: { opacity: 0.4, size: 0.68 }, dust: { size: 1.65, density: 1.08 } },
      saturation: 0.95, brightness: 1.06, glow: 1.2, density: 1.15, speed: 0.9,
    },
  },
  build: vortex(false), reduced: vortex(true),
});

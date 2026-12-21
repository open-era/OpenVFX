import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { spiralMist } from '../../shapes/mist-fissure.ts';

type Param = 'length' | 'gap' | 'height' | 'radius' | 'turns' | 'speed' | 'breadth' | 'count';

function vent(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const size = Math.sqrt(fx.intensity);
  const ridge = [0, -0.09, 0.13, 0.02, 0.23, -0.05, 0.09, -0.17, 0, 0.14, -0.09, 0.04, -0.23, 0.01, -0.06, 0.08, 0];
  const seam = (s: number): Vec2 => {
    const n = s * 16;
    const i = Math.min(15, Math.floor(n));
    const base = ridge[i] ?? 0;
    return [(s * 2 - 1) * p.length, base + ((ridge[i + 1] ?? base) - base) * (n - i)];
  };
  const open = keys([0, 0], [0.1, 1], [0.24, 0.82], [0.66, 0.9], [0.91, 0], [1, 0]);
  const taper = (s: number) => Math.sqrt(Math.sin(s * Math.PI));
  for (const i of [2, 5, 7, 10, 12, 14]) {
    const [x, y] = seam(i / 16);
    const dir = i < 8 ? -1 : 1;
    const reach = fx.rand.range(0.16, 0.31) * p.length;
    const depth = fx.rand.range(0.25, 0.48) * Math.sign(y);
    fx.ribbon({
      name: 'crack', space: 'ground', segments: 6, dur: 2,
      path: s => [x + dir * reach * (s + 0.23 * Math.sin(3 * Math.PI * s)), y + depth * s],
      width: u => p.gap * open(u) * size * 0.62, taper: s => 1 - s,
      color: ['primary', 'secondary'], glow: 0.2,
    });
  }
  fx.ribbon({
    name: 'crack', space: 'ground', path: seam, segments: 32, taper, dur: 2,
    width: u => p.gap * size * open(u) * 1.25, color: 'secondary', glow: 0,
  });
  fx.ribbon({
    name: 'vein', space: 'ground', path: seam, segments: 32, taper, dur: 2,
    width: u => p.gap * size * open(u) * 0.48, color: ['accent', 'primary', 'accent'], glow: 0.36,
  });
  // Advance a short, bright crest along the same points as the fault.
  for (const at of [0.06, 0.84]) {
    fx.ribbon({
      name: 'wave', space: 'ground', path: seam, segments: 32, at, dur: 0.95,
      head: u => calm ? 0.75 : clamp01(1.36 * u),
      tail: u => calm ? 0.25 : clamp01(1.36 * u - 0.36),
      width: keys([0, 0], [0.3, p.gap * size * 0.84], [0.66, p.gap * size * 0.72], [1, 0]),
      color: ['primary', 'core', 'primary'], glow: 0.78,
    });
  }
  fx.shape(spiralMist, {
    name: 'mist', at: 0.12, dur: 2, size: [1.43, p.height * 0.6], pos: [0, p.height * 0.5],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.23,
    p: {
      turns: p.turns, radius: p.radius, breadth: p.breadth * size,
      phase: u => u * p.speed * (calm ? 0.05 : 1),
      head: u => ease.outCubic(clamp01(u * 1.86)),
      tail: u => clamp01((u - 0.56) / 0.42),
    },
  });
  fx.sprites({
    name: 'wisps', sprite: 'puff', at: 0.18, emit: 0.92, count: p.count * fx.intensity,
    life: [0.52, 0.95], from: { shape: 'disc', r: 0.22 }, speed: [0.2, 0.73],
    gravity: -p.height * (calm ? 0.31 : 1.2), size: [0.09, 0.23],
    sizeOver: keys([0, 0], [0.34, 1], [0.69, 0.85], [1, 0]),
    alpha: 0.7, color: ['accent', 'primary', 'secondary'], glow: 0.3,
  });
  fx.sound('rise', { at: 0.12, pitch: 0.82, volume: 0.38 });
  fx.sound('hit', { pitch: 0.57, volume: 0.29 });
}

export default defineEffect({
  id: 'ambient.mist-fissure',
  title: 'Mist spiral from a crack',
  category: 'ambient',
  use: 'Place at a ground fracture to send a ribbon of mist curling up as light travels along the split.',
  find: {
    en: ['blue mist spiral from crack', 'vapor curling from a fissure', 'glowing ground fracture'],
    zh: ['裂缝中升起的蓝色螺旋雾', '地裂冒烟', '发光裂隙'],
  },
  events: ['break.stone', 'spell.cast'],
  timing: 'once', duration: 2.2,
  extent: 2, extentMax: 2.8, center: [0, 1.1],
  kind: 'vapour', objects: [], elemental: true,
  params: {
    length: { default: 1.72, min: 1, max: 2.42, about: 'Distance from the vent to either tip of the crack.' },
    gap: { default: 0.22, min: 0.12, max: 0.42, about: 'Width of the open fault and its light wave.' },
    height: { default: 2.74, min: 1.58, max: 3.6, about: 'How high the mist climbs.' },
    radius: { default: 0.56, min: 0.34, max: 0.72, about: 'How far the coil bends to either side.' },
    turns: { default: 1.85, min: 1, max: 2.65, about: 'Number of turns from the ground to the tip.' },
    speed: { default: 1.3, min: 0.54, max: 2.24, about: 'Rotations over the life of the plume.' },
    breadth: { default: 0.21, min: 0.12, max: 0.29, about: 'Thickness of the curling vapour.' },
    count: { default: 21, min: 7, max: 43, about: 'Number of loose puffs around the vent.' },
  },
  variants: {
    blueMist: {
      about: 'Cold blue fog curls in broad loops above a luminous icy rift.',
      colors: ['#198bff', '#143eab', '#75eaff', '#dffaff'],
      params: { radius: 0.67, turns: 2.1, breadth: 0.24 },
    },
    lightWave: {
      about: 'Blue light races along a wide crack with the vapour cleared away.',
      colors: ['#168cff', '#142979', '#57d8ff', '#dbfbff'],
      parts: { mist: { off: true }, wisps: { off: true } }, params: { length: 1.74, gap: 0.4 },
    },
    sulphur: {
      about: 'A squat cloud of sulphurous steam seeps out of a hot spring.',
      colors: ['#e8cc58', '#967839', '#fff4bd'], params: { turns: 1, height: 1.6, count: 42, breadth: 0.29 },
    },
    spirit: {
      about: 'A thin violet wisp spins quickly above a narrow fault.',
      colors: ['#ab69ff', '#572db2', '#facfff'], params: { length: 1.08, speed: 2.1, turns: 2.6, breadth: 0.14 },
    },
    faintPurpleMist: {
      about: 'Faint purple mist curls gently upward in soft lingering wisps.',
      colors: ['#9656d9', '#5a2b8f', '#c294f2'],
      glow: 0.06,
      intensity: 0.8,
      parts: {
        crack: { off: true },
        vein: { size: 0.65 },
        wave: { off: true },
        mist: {},
        wisps: { size: 1.6 },
      },
      params: { length: 1, gap: 0.12, height: 2.55, radius: 0.5, turns: 1.85, speed: 0.68, breadth: 0.22, count: 34 },
    },
    rollingMist: {
      about: 'Pale mist rolls sideways across a bed of glowing, branching fissures.',
      colors: ['#83d5e4', '#2686ab', '#c3f6ff', '#dcfaff'],
      speed: 0.72,
      glow: 1.45,
      wind: 2.3,
      gravity: 0.07,
      parts: {
        crack: { hue: 200, brightness: 1.85 },
        vein: { hue: 198, offset: [0.08, 0.43], rotation: -0.24, size: 1.5 },
        wave: { hue: 195, offset: [-0.05, -0.32], rotation: 0.16, saturation: 0.55 },
        mist: { rotation: -1.57, offset: [-1.65, 0.29], brightness: 0.88, saturation: 0.63 },
        wisps: { size: 2.7, offset: [-0.92, 0.18], saturation: 0.55 },
      },
      params: { length: 1.86, gap: 0.24, height: 3.3, radius: 0.34, turns: 1.35, speed: 1.05, breadth: 0.29, count: 42 },
    },
    coldVapor: {
      about: 'Cold pale sea vapor curls slowly in broad drifting wisps above a faint frosty seam, suited to icy quays and harbours.',
      colors: ['#bfd9ea', '#62839c', '#eaf6fc', '#ffffff'],
      glow: 0.06,
      speed: 0.8,
      gravity: 0.2,
      wind: 1.1,
      parts: {
        crack: { off: true },
        vein: { size: 0.6 },
        wave: { off: true },
        mist: { rotation: 0.12 },
        wisps: { size: 1.75, offset: [0, 0.28] },
      },
      params: { length: 1.05, gap: 0.13, height: 2.65, radius: 0.55, turns: 1.85, speed: 0.78, breadth: 0.29, count: 40 },
    },
    vineVapor: {
      about: 'Green vapour winds tightly upward in a tall climbing coil like mist curling up a vine.',
      colors: ['#22c55e', '#0b5d2a', '#86ff7a', '#e8ffd8'],
      glow: 0.48,
      speed: 0.88,
      wind: 0.08,
      parts: {
        crack: { off: true },
        vein: { size: 0.7 },
        wave: { off: true },
        mist: { size: 1.08 },
        wisps: { size: 1 },
      },
      params: { length: 1.05, gap: 0.14, height: 3.35, radius: 0.42, turns: 2.65, speed: 1.05, breadth: 0.23, count: 32 },
    },
    wallSeep: {
      about: 'Moisture wicks upward inside a lit vertical wall fissure, with pale droplets climbing along the glowing crack.',
      colors: ['#2cc7ff', '#083a72', '#9ff5ff', '#d9fbff'],
      glow: 1.25,
      parts: {
        crack: { rotation: 1.5708, offset: [0, 1.42], brightness: 0.92 },
        vein: { rotation: 1.5708, offset: [0, 1.42], size: 0.95, brightness: 1.2 },
        wave: { rotation: 1.5708, offset: [0, 1.42], speed: 0.7, size: 0.95, brightness: 1.15 },
        mist: { off: true },
        wisps: { colors: '#c9f7ff', density: 1, size: 0.8, brightness: 1.2, offset: [0, 0.25] },
      },
      params: { length: 1.32, gap: 0.36, height: 2.2, count: 14 },
    },
  },
  build: fx => vent(fx, false),
  reduced: fx => vent(fx, true),
});

import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Knob = 'radius' | 'height' | 'turns' | 'gauge' | 'bands' | 'bandLength' | 'heat' | 'fade' | 'embers';

const D = 2.8;
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// Ceramic socket profile: [radius, height] from the floor up to the top boss.
const BASE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [1, 0], [1.04, 0.06], [0.98, 0.12], [0.86, 0.16], [0.55, 0.2], [0.5, 0.3], [0.62, 0.36], [0.42, 0.44], [0, 0.46],
];

function buildCoil(fx: Fx<Knob>): void {
  const { radius, height, turns, gauge, bands, bandLength, heat, fade, embers } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius;
  const flat = fx.look.solid > 0;
  const baseSize = R;
  const y0 = 0.16 * R;
  const midY = y0 + height * 0.5;
  const phase = fx.rand.range(0, TAU);
  // Depth lean toward the viewer: the 2D projection stays an upright spring while the 0 deg and 45 deg
  // floor views show the windings turning in space.
  const lean = 0.44 + fx.rand.range(-0.06, 0.06);
  const exit = (u: number): number => 1 - smooth((u - 0.9) / 0.065);
  const heatEnv = keys([0, 0], [0.07, 1], [0.55, 1], [0.78, 0.35], [0.9, 0]);

  // A standing helical heating wire.
  const helix = (s: number): Vec3 => {
    const a = phase + TAU * turns * s;
    return [R * Math.cos(a), y0 + height * s, R * Math.sin(a) + lean * height * (s - 0.5)];
  };

  // 1. Ceramic socket standing on the floor.
  fx.mesh({
    name: 'base', pos: [0, 0, 0], geometry: { kind: 'lathe', profile: BASE_PROFILE, segments: 12 },
    size: (u) => baseSize * exit(u), variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.45, emissive: 0.03,
    fallback: 'none',
  });

  // 2. Metal wire body: it stays visible the whole play, even after the last hot band fades.
  fx.ribbon({
    name: 'coil', dur: D, segments: Math.max(36, Math.round(turns * 18)), path: helix, taper: () => 1,
    width: (u) => gauge * exit(u), alpha: (u) => exit(u), color: 'secondary', glow: 0.12,
  });
  fx.ribbon({
    name: 'coil', dur: D, segments: Math.max(24, Math.round(turns * 12)), path: helix, taper: () => 1,
    width: (u) => gauge * 0.4 * exit(u), alpha: (u) => exit(u), color: 'accent', glow: 0.34,
  });

  // 3. Hot bands: glowing stretches of the wire that light up from the bottom of the coil to the top,
  // drift a little up the winding, then cool and fade away one by one.
  const N = Math.max(1, Math.min(8, Math.round(bands * (0.65 + 0.35 * Math.min(2, fx.intensity)))));
  const len = bandLength;
  const half = len * 0.5;
  const life = Math.max(0.3, Math.min(fade, D * 0.9 - 0.6));
  const bandSegs = Math.max(8, Math.min(22, Math.round(len * turns * 22)));
  const drift = len * 0.6;
  for (let i = 0; i < N; i += 1) {
    const jitter = fx.rand.range(-0.5, 0.5);
    const baseS = half + (1 - 2 * half) * clamp01((i + 0.5 + jitter * 0.5) / N);
    const t0 = clamp(0.1 + 0.6 * (i / Math.max(1, N - 1)) + fx.rand.range(-0.02, 0.02), 0.04, 0.76);
    const posAt = (u: number): number => clamp(baseS + drift * ease.outCubic(clamp01(u)), half, 1 - half);
    const env = (u: number): number => smooth(clamp01(u / 0.12)) * (1 - smooth(clamp01((u - 0.34) / 0.66)));
    fx.ribbon({
      name: 'heatBands', at: t0, dur: life, segments: bandSegs,
      path: (s, u) => helix(posAt(u) - half + s * len),
      width: (u) => gauge * 2.3 * heat * (flat ? clamp01(env(u) * 1.15) : (0.3 + 0.7 * env(u))),
      taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s) ** 0.6,
      alpha: flat ? 1 : env,
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
      glow: 1.05 * Math.min(1.6, heat),
    });
  }

  // 4. Warm halo hugging the coil in soft themes, and the light it sheds (all themes).
  const haloSize = height * 0.55 + R * 0.45;
  if (!flat) {
    fx.shape(glow, {
      name: 'heatGlow', pos: [0, midY, 0], facing: 'camera',
      size: (u) => haloSize * (0.72 + 0.28 * heatEnv(u)),
      color: 'primary', color2: 'accent',
      alpha: (u) => heatEnv(u) * 0.52,
      glow: 0.7,
      p: { radius: 0.95, power: 2.1 },
    });
  }
  fx.light({
    name: 'heatGlow', color: 'primary', intensity: (u) => 0.85 * heatEnv(u), radius: 2.2, pos: [0, midY + 0.15, 0.15],
  });

  // 5. Contact mark on the floor beneath the socket: a soft spill in soft themes, a crisp ring in flat ones.
  if (flat) {
    fx.shape(ring, {
      name: 'floorGlow', space: 'ground', pos: [0, 0, 0.012],
      size: (u) => R * 1.2 * (0.85 + 0.25 * heatEnv(u)),
      color: 'primary', color2: 'secondary',
      alpha: (u) => heatEnv(u) * 0.9,
      glow: 0.2,
      p: { radius: 0.72, width: 0.11, bloom: 0.3 },
    });
  } else {
    fx.shape(glow, {
      name: 'floorGlow', space: 'ground', pos: [0, 0, 0.012],
      size: (u) => R * 1.55 * (0.72 + 0.28 * heatEnv(u)),
      color: 'primary', color2: 'accent',
      alpha: (u) => heatEnv(u) * 0.52,
      glow: 0.65,
      p: { radius: 0.98, power: 2.4 },
    });
  }

  // 6. Hot motes lifting off the wire in a volume around the coil.
  fx.field({
    name: 'embers', at: 0.12, emit: 0.85, sprite: 'mote',
    count: Math.max(3, Math.round(embers * fx.intensity)),
    life: [0.5, 0.95],
    from3d: { shape: 'box', w: R * 2.2, h: height * 0.7, d: R * 2.2, at: [0, y0 + height * 0.42, 0] },
    dir: Math.PI / 2, spread: 1, speed: [0.06, 0.34], gravity: -0.32, drag: 0.8,
    size: [0.045 * k, 0.09 * k],
    sizeOver: (u) => 1 - 0.9 * smooth(u),
    alphaOver: (u) => Math.min(1, u / 0.12) * (1 - smooth((u - 0.15) / 0.85)),
    color: ['core', 'primary', 'secondary'], glow: 0.85,
    flow: { strength: 0.15, scale: 0.55, scroll: 0.7, z: 0.1 },
  });

  fx.sound('charge', { at: 0.03, volume: 0.42, pitch: 0.82 });
  fx.sound('hiss', { at: 0.42, volume: 0.3, pitch: 1.02 });
  fx.sound('hiss', { at: 1.2, volume: 0.18, pitch: 0.72 });
}

export default defineEffect({
  id: 'tech.coil-heat-bands',
  title: 'Heating coil bands',
  category: 'tech',
  use: 'Place on a heating-element coil as its power switches on: hot bands light up the windings and fade while the metal coil stays visible.',
  find: {
    en: ['fading heat bands on coil', 'heating coil cooling', 'hot bands fading on coil', 'electric coil heat fade', 'coil glowing then cooling'],
    zh: ['线圈热节渐隐', '加热线圈冷却', '线圈热斑消退', '电热丝余热渐消', '线圈上渐隐的散热带'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: D,
  extent: 1.6,
  extentMax: 1.9,
  center: [0, 1],
  kind: 'sweep',
  objects: ['coil', 'base'],
  params: {
    radius: { default: 0.52, min: 0.36, max: 0.72, about: 'Radius of the coil windings.' },
    height: { default: 1.55, min: 1.1, max: 1.95, about: 'Height of the coil from its socket to its top.' },
    turns: { default: 4.2, min: 2.6, max: 5.4, about: 'Number of windings around the coil.' },
    gauge: { default: 0.085, min: 0.06, max: 0.13, about: 'Thickness of the heating wire.' },
    bands: { default: 5, min: 2, max: 8, about: 'Number of hot bands that glow along the wire.' },
    bandLength: { default: 0.13, min: 0.07, max: 0.2, about: 'Share of the wire each hot band covers.' },
    heat: { default: 1, min: 0.55, max: 1.6, about: 'Brightness and width of the hot bands.' },
    fade: { default: 1.5, min: 0.8, max: 1.7, about: 'Seconds each hot band takes to cool and fade away.' },
    embers: { default: 32, min: 10, max: 60, about: 'Number of hot motes lifting off the coil.' },
  },
  variants: {
    whiteHot: {
      about: 'A fierce blue-white coil throws eight tight bands and a heavy shower of motes.',
      colors: ['#8fd8ff', '#1f4d94', '#d7f3ff', '#ffffff'],
      params: { heat: 1.5, bands: 8, bandLength: 0.15, embers: 55, turns: 5.2 },
    },
    emberCool: {
      about: 'A slow deep-red coil lets broad orange bands linger and fade away.',
      colors: ['#ff7a2a', '#8f2a10', '#ffc266', '#fff2c8'],
      speed: 0.78,
      params: { fade: 1.65, bandLength: 0.18, bands: 4, radius: 0.62, height: 1.75 },
    },
    compactBench: {
      about: 'A small tight coil on the bench glows briefly with two short bands and few motes.',
      colors: ['#ffd166', '#8a5a1c', '#fff0b8', '#fffce8'],
      params: { radius: 0.36, height: 1.1, turns: 5.4, gauge: 0.065, bands: 2, embers: 10, fade: 0.9 },
    },
    sparkShower: {
      about: 'A short hot burst sends a crowd of motes up from a quickly pulsing coil.',
      colors: ['#ff9d3b', '#a03a12', '#ffe08a', '#fff6d6'],
      speed: 1.2,
      params: { bands: 7, bandLength: 0.08, heat: 1.3, embers: 60, fade: 0.85, turns: 3.4 },
    },
  },
  build: buildCoil,
});

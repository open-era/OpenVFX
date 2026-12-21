import { clamp01, defineEffect, ease, fade, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { luminousMask } from '../../shapes/luminous-mask.ts';

type Control = 'maskSize' | 'veil' | 'drift' | 'density' | 'rise' | 'curl' | 'radiance' | 'motes' | 'reveal';

const DURATION = 2.4;
const TAU = Math.PI * 2;

/** Shared builder for the normal and reduced-motion versions. */
function paint(fx: Fx<Control>, calm: boolean): void {
  const { maskSize, veil, drift, density, rise, curl, radiance, motes, reveal } = fx.p as Record<Control, number>;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const tilt = fx.rand.range(-0.05, 0.05);
  const motion = calm ? 0.35 : 1;

  // ---- Drifting smoke banks: ray-marched volumes in 3D hosts, the billow shape everywhere else.
  const banks = Math.max(1, Math.round(veil));
  const backCount = Math.ceil(banks / 2);
  const bank = (i: number, front: boolean): void => {
    const lane = (i + 0.5) / banks;
    const yBase = -0.50 + 1.20 * lane + fx.rand.range(-0.10, 0.10);
    const off = fx.rand.range(0.84, 1.12);
    const x0 = -drift * off;
    const x1 = drift * off;
    const base = 0.92 + 0.08 * (i % 2);
    const at = 0.05 * i;
    fx.volume({
      name: 'smoke', at, dur: DURATION - at, material: 'smoke', fallback: billow,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: (u): [number, number] => [
        x0 + (x1 - x0) * u,
        yBase + rise * motion * (u * 1.05 - 0.28) + 0.06 * motion * Math.sin(TAU * (u * 0.9 + phase + i * 0.27)),
      ],
      size: [(u) => base * (0.95 + 0.50 * u), (u) => base * (0.55 + 0.35 * u)],
      thickness: 0.72 + 0.12 * (i % 3),
      alpha: fade(0.16, 0.30),
      density: (u) => flat ? 1 : density * (0.55 + 0.55 * Math.sin(Math.PI * u)) * (front ? 0.5 : 1.0),
      turbulence: (u) => (0.55 + 0.95 * curl) * (0.82 + 0.42 * u) * (0.55 + 0.45 * motion),
      flow: (u) => (0.32 + 0.16 * curl) * (0.55 + 0.45 * motion) + 0.25 * u,
      p: {
        age: (u) => clamp01((front && flat ? 0.40 : 0.08) + 0.74 * u * (0.75 + 0.25 * Math.min(1, density))),
        light: 0.55 + 0.85 * i + 0.5 * phase,
        relief: (0.55 + 0.45 * density) * (0.65 + 0.35 * curl),
      },
    });
  };
  for (let i = 0; i < backCount; i++) bank(i, false);

  // ---- The luminous mask, swaying faintly in place.
  const maskAt = 0.22;
  const maskDur = 1.9;
  const maskScale = (u: number): number => 0.82 + 0.18 * ease.outCubic(clamp01(u / 0.30));
  const maskAlpha = fade(0.20, 0.32);
  const tOf = (u: number): number => u * maskDur;
  const openAt = (u: number): number => {
    const t = tOf(u);
    const w = ease.outCubic(clamp01((t - 0.02) / Math.max(0.2, reveal)));
    return 0.14 + 0.95 * w + 0.05 * w * Math.sin(t * 5.5 + phase * TAU);
  };
  const auraAt = (u: number): number => radiance * (0.55 + 0.5 * clamp01(openAt(u) / 1.05));
  const sheenAt = (u: number): number => calm ? 0.62 : -0.1 + 1.12 * ease.inOut(clamp01((tOf(u) - 0.12) / 0.9));
  const sway = (u: number, speed: number): number => motion * Math.sin(TAU * (u * speed + phase));

  if (soft) {
    fx.shape(glow, {
      name: 'mask', at: maskAt, dur: maskDur,
      pos: (u): [number, number] => [0, 0.05 + 0.03 * sway(u, 0.8)],
      size: (u) => 1.4 * maskSize * (0.72 + 0.28 * radiance) * (0.80 + 0.20 * maskScale(u)),
      color: 'accent', color2: 'secondary',
      alpha: (u) => 0.24 * maskAlpha(u) * (0.6 + 0.4 * clamp01(openAt(u))),
      glow: 0.32,
      p: { radius: 1, power: 2.6 },
    });
  }
  fx.shape(luminousMask, {
    name: 'mask', at: maskAt, dur: maskDur,
    pos: (u): [number, number] => [0, 0.05 + 0.03 * sway(u, 0.8)],
    rot: (u) => tilt + 0.025 * sway(u, 0.7),
    size: (u) => 2.0 * maskSize * maskScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: maskAlpha,
    glow: 0.18,
    p: { open: openAt, aura: auraAt, sheen: sheenAt, phase },
  });
  if (soft) {
    fx.light({
      name: 'mask', at: maskAt, dur: maskDur,
      color: 'accent', radius: 2.4 * maskSize,
      intensity: (u) => 0.28 * clamp01(openAt(u)) * maskAlpha(u),
    });
  }

  // ---- Light spilled on the floor beneath the apparition.
  const spillAt = 0.28;
  const spillDur = 1.62;
  if (soft) {
    fx.shape(glow, {
      name: 'spill', space: 'ground', at: spillAt, dur: spillDur,
      size: (u) => 1.35 * maskSize * (0.7 + 0.3 * radiance) * (0.62 + 0.38 * ease.outCubic(clamp01(u * 1.6))),
      color: 'primary', color2: 'secondary',
      alpha: (u) => 0.26 * fade(0.24, 0.36)(u),
      glow: 0.3,
      p: { radius: 1, power: 2.2 },
    });
  }
  fx.shape(ring, {
    name: 'spill', space: 'ground', at: spillAt, dur: spillDur,
    size: (u) => 1.2 * maskSize * (0.78 + 0.30 * radiance),
    color: 'primary', color2: 'secondary',
    alpha: fade(0.16, 0.4),
    glow: 0.3,
    p: { radius: ramp(0.2, 0.86, ease.outCubic), width: ramp(0.14, 0.025, ease.outCubic), bloom: 1 },
  });

  // ---- Front smoke banks that drift over the mask.
  for (let i = backCount; i < banks; i++) bank(i, true);

  // ---- Loose puffs and glowing motes drifting through the islands of light.
  fx.field({
    name: 'smoke', sprite: 'puff', material: 'smoke',
    at: 0.05,
    count: Math.max(4, Math.round(22 * density * n)),
    life: [0.85, 1.45],
    emit: 0.85,
    from3d: { shape: 'box', w: 1.6 + 0.15 * drift, h: 1.7, d: 1.9, at: [0, 0.12, 0] },
    dir: 0, spread: 0.55,
    speed: [0.28 + 0.08 * drift, 0.52 + 0.16 * drift],
    drag: 0.25,
    gravity: -(0.16 + 0.18 * rise) * (calm ? 0.55 : 1),
    size: [0.14, 0.29],
    sizeOver: (u) => 0.75 + 0.85 * u,
    aspect: [1.15, 1.5],
    rot: [0, TAU],
    spin: [-0.45, 0.45],
    color: ['secondary', 'primary', 'accent'],
    alphaOver: (u) => Math.min(1, u * 5) * (1 - u) * (1 - u) * 0.88,
    glow: 0.12,
    flow: { strength: (0.22 + 0.34 * curl) * (0.55 + 0.45 * motion), scale: 0.65, scroll: 0.75, z: 0.22 },
  });
  fx.field({
    name: 'motes', sprite: 'mote',
    at: 0.08,
    count: Math.max(2, Math.round(motes * n)),
    life: [0.75, 1.15],
    emit: 1.1,
    from3d: { shape: 'box', w: 2.4, h: 2.1, d: 1.8, at: [0, 0.15, 0] },
    dir: 0, spread: 1.15,
    speed: [0.16, 0.52],
    drag: 0.35,
    gravity: -0.30 * (calm ? 0.5 : 1),
    size: [0.045, 0.09],
    sizeOver: (u) => 0.72 + 0.4 * u,
    color: ['core', 'primary', 'accent'],
    alphaOver: (u) => Math.min(1, u * 6) * (1 - u),
    glow: 0.9,
    spin: [-1.2, 1.2],
    flow: { strength: (0.26 + 0.2 * curl) * (0.5 + 0.5 * motion), scale: 0.55, scroll: 0.9, z: 0.2 },
  });

  fx.sound('whoosh', { volume: 0.6 });
  fx.sound('shimmer', { at: 0.4, volume: 0.45 });
  fx.sound('hum', { at: 0.35, volume: 0.3, pitch: 0.72 });
}

export default defineEffect({
  id: 'arcane.luminous-mask',
  title: 'Luminous mask in drifting smoke',
  category: 'arcane',
  use: 'Play where a spirit or ward reveals itself: a glowing mask shines through banks of drifting smoke, placed at a character or shrine.',
  find: {
    en: ['luminous mask behind drifting smoke', 'glowing mask through moving smoke', 'spirit mask in smoke', 'luminous face apparition', 'glowing ritual mask in drifting smoke'],
    zh: ['烟雾后发光的鬼面', '漂移烟雾中的发光面具', '烟雾里浮现的发光面具', '发光面罩与流动烟雾'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 2.9,
  kind: 'fog',
  objects: ['mask'],
  elemental: true,
  params: {
    maskSize: { default: 1, min: 0.7, max: 1.35, about: 'Half-height of the mask in units.' },
    veil: { default: 3, min: 1, max: 5, about: 'Number of drifting smoke banks.' },
    drift: { default: 0.8, min: 0.45, max: 1.2, about: 'How far each smoke bank travels sideways across the mask, in units.' },
    density: { default: 1, min: 0.4, max: 1.6, about: 'Thickness and opacity of the smoke veil.' },
    rise: { default: 0.35, min: 0, max: 0.85, about: 'How far the smoke lifts as it drifts, in units; 0 for a level drift.' },
    curl: { default: 1, min: 0.3, max: 1.8, about: 'How strongly the smoke curls and churns.' },
    radiance: { default: 1, min: 0.4, max: 1.8, about: 'Reach of the mask glow around it and on the floor.' },
    motes: { default: 28, min: 8, max: 60, about: 'Number of glowing motes floating in the smoke.' },
    reveal: { default: 0.85, min: 0.35, max: 1.6, about: 'Seconds for the mask features to light up.' },
  },
  variants: {
    swift: { about: 'A quick, thin reveal: the mask lights in under half a second as two fast banks sweep past.',
      speed: 1.35, params: { reveal: 0.4, veil: 2, drift: 1.2, density: 0.75 } },
    gilded: { about: 'Warm gold light with heavy curling smoke rolling over a radiant mask.',
      colors: ['#ffcf66', '#a4561c', '#fff1b8', '#fffbe8'], params: { veil: 4, density: 1.35, radiance: 1.35, curl: 1.25, drift: 1.15 } },
    deepVeil: { about: 'Thick cold teal smoke hangs over a dim mask for a slow, secretive apparition.',
      speed: 0.85, colors: ['#63d6c5', '#1c5560', '#c9fff4'], params: { veil: 5, density: 1.55, drift: 0.8, curl: 1.45, radiance: 0.85 } },
    clearAir: { about: 'Almost clear air with one light bank and a bright, fast-lit mask.',
      params: { veil: 1, density: 0.45, drift: 0.75, radiance: 1.45, motes: 18, reveal: 0.5 } },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});

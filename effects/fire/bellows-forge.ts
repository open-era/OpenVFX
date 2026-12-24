import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bellowsNozzle, forgeCoals, forgeFlames } from '../../shapes/bellows-forge.ts';

type Controls = 'pumps' | 'height' | 'width' | 'tongues' | 'breath' | 'embers' | 'draft' | 'smoke';

/** One full bellows rhythm in seconds: a whole number of drawings in the stepped themes. */
const PERIOD = 2;

/** One stroke: a quick push that lifts the flame, then a slow settle while the bellows draws breath. */
function strokePulse(s: number): number {
  if (s < 0.28) return ease.outCubic(s / 0.28);
  return 1 - ease.smooth((s - 0.28) / 0.72);
}

function forge(fx: Fx<Controls>, calm: boolean): void {
  const { pumps, height, width, tongues, breath, embers, draft, smoke } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(pumps));
  const stroke = PERIOD / n;
  const amp = calm ? 0.62 : 1;
  const sway = calm ? 0.35 : 1;
  const pump = (u: number): number => amp * breath * strokePulse((u * n) % 1);
  const heat = (u: number): number => (calm ? 0.55 : 1) * (0.22 + 0.78 * strokePulse((u * n) % 1));
  const closeSize = keys([0, 1], [0.45, 1], [0.94, 0], [1, 0]);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Warm light around the hearth (soft styles only: a flat theme has no see-through light): swells on each push.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: [0, 0.85 * height], dur: PERIOD,
      size: [u => width * (1.25 + 0.35 * pump(u)) * k, u => height * (0.95 + 0.40 * pump(u)) * k],
      color: 'secondary', color2: 'primary', glow: 0.72,
      alpha: u => 0.18 + 0.55 * pump(u),
      p: { radius: 1, power: 1.9 },
      close: { size: keys([0, 1], [0.45, 0.8], [1, 0]), alpha: keys([0, 1], [0.65, 0]) },
    });
  }

  // The coal bed the fire sits in: seams and crown glow harder on each blast.
  fx.shape(forgeCoals, {
    name: 'coals', pos: [0, 0.20], size: [1.12 * width * k, 0.42 * k], dur: PERIOD,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.3,
    p: { heat },
    close: { size: closeSize, p: { heat: keys([0, 1], [1, 0]) } },
  });

  // Iron tuyere on the left, its mouth heating up with each breath it pushes into the hearth.
  fx.shape(bellowsNozzle, {
    name: 'bellows', pos: [-0.82 - 0.60 * width, 0.72], rot: -0.24 + fx.rand.range(-0.03, 0.03),
    size: [0.68 * k, 0.40 * k], dur: PERIOD,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.18,
    p: { heat: u => 0.18 + 0.82 * pump(u) },
    close: { size: closeSize, p: { heat: keys([0, 1], [1, 0]) } },
  });

  // Flame tongues: the main body, lifting into a tall bright tongue on the push and sinking back between beats.
  const flameH = 1.4 * height * k;
  fx.shape(forgeFlames, {
    name: 'flames', pos: [0, 0.30 + 0.84 * flameH], size: [1.32 * width * k, flameH], dur: PERIOD,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.78,
    p: { pump, tongues: Math.round(tongues), sway, stroke: u => TAU * n * u },
    close: { size: keys([0, 1], [0.55, 1], [0.94, 0], [1, 0]), p: { pump: keys([0, 1], [0.35, 0.25], [0.75, 0], [1, 0]) } },
  });

  // Embers lifted off the coals in the first burst of each push.
  const emberCount = Math.max(1, Math.round(embers * stroke * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'embers', sprite: 'spark', dur: stroke, count: emberCount, emit: 0.3 * stroke,
    life: [0.5, 1], from: { shape: 'line', from: [-0.82 * width, 0.44], to: [0.82 * width, 0.44] },
    dir: Math.PI / 2, spread: 0.92, speed: [0.55 * height, 1.55 * height], gravity: -draft, drag: 0.85,
    size: [0.035 * k, 0.072 * k], aspect: [1.25, 2.4], color: ['core', 'primary', 'secondary'],
    sizeOver: keys([0, 0.15], [0.2, 1], [0.7, 0.8], [0.9, 0.35], [1, 0]),
    alphaOver: keys([0, 0.08], [0.6, 1], [1, 0]), glow: 0.85,
    close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
  });

  // Thin smoke puffed up above the tips on each push.
  if (smoke > 0) {
    const puff = Math.max(1, Math.round(smoke * 8 * fx.intensity * (calm ? 0.5 : 1)));
    fx.sprites({
      name: 'smoke', sprite: 'puff', dur: stroke, count: puff, emit: 0.32 * stroke,
      life: [0.6, 1], from: { shape: 'box', w: 0.30 * width, h: 0.18 * height, at: [0, 1.45 * height] },
      dir: Math.PI / 2, spread: 0.5, speed: [0.45 * height, 0.85 * height], gravity: -0.5, drag: 0.9,
      size: [0.065 * Math.sqrt(k), 0.115 * Math.sqrt(k)],
      sizeOver: keys([0, 0.45], [0.4, 1], [0.82, 1.35], [0.94, 0.7], [1, 0]),
      rot: [0, TAU], spin: [-0.5, 0.5], wobble: { amp: 0.07 * width, freq: 1.1 },
      color: ['secondary', 'primary'],
      alpha: flat ? 1 : 0.3, alphaOver: flat ? 1 : keys([0, 0.12], [0.6, 1], [1, 0.15]), glow: 0.08,
      close: { size: keys([0, 1], [0.4, 0], [1, 0]) },
    });
  }

  fx.sound('fire', { loop: true, volume: calm ? 0.3 : 0.4, pitch: 0.9 });
  fx.sound('wind', { loop: true, volume: calm ? 0.12 : 0.24, pitch: 0.62 });
}

export default defineEffect({
  id: 'fire.bellows-forge',
  title: 'Bellows forge flames',
  category: 'fire',
  use: 'Place over a forge hearth to show flame tongues rising and sinking with each pump of the bellows.',
  find: {
    en: ['forge flames pulsing with bellows', 'bellows blown forge fire', 'pulsing hearth flame', 'bellows pumping flames', 'smithy fire breathing', 'flame tongues rising with each pump'],
    zh: ['风箱吹火', '锻炉火焰随节奏升腾', '风箱鼓风炉火', '炉火一明一暗', '铁匠炉火'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  kind: 'flame',
  objects: ['coals', 'bellows'],
  elemental: true,
  extent: 2.5,
  extentMax: 2.8,
  center: [0, 1.0],
  params: {
    pumps: { default: 2, min: 1, max: 3, about: 'Bellows strokes pushed into the hearth in each two-second period.' },
    height: { default: 1, min: 0.7, max: 1.35, about: 'Height the flame tongues reach at the peak of each blast.' },
    width: { default: 1, min: 0.78, max: 1.3, about: 'Half-width of the coal bed and the spread of the flame tongues.' },
    tongues: { default: 4, min: 2, max: 6, about: 'Number of flame tongues across the hearth.' },
    breath: { default: 1, min: 0.55, max: 1.25, about: 'Strength of each blast: how tall and bright the flare is.' },
    embers: { default: 16, min: 4, max: 34, about: 'Glowing embers lifted from the bed per second.' },
    draft: { default: 1, min: 0.5, max: 1.35, about: 'Upward pull of the hot draft on the embers.' },
    smoke: { default: 0.55, min: 0, max: 1, about: 'Amount of smoke puffed above the flames on each blast; 0 for none.' },
  },
  variants: {
    furnace: {
      about: 'A wide roaring furnace fire lifted by deep, slow blasts.',
      colors: ['#ffb43a', '#b93a0b', '#fff0c4'],
      params: { pumps: 1, width: 1.24, height: 1.24, tongues: 6, breath: 1.15, embers: 32, smoke: 0.85, draft: 1.2 },
    },
    pocket: {
      about: 'A small hand bellows puffs short quick flame tongues over a little hearth.',
      scale: 0.62,
      params: { pumps: 3, width: 0.86, height: 0.78, tongues: 3, breath: 0.78, embers: 9, smoke: 0.3, draft: 0.8 },
    },
    blueFlame: {
      about: 'A clean cold blue forge fire with pale tongues and only a few sparks.',
      colors: ['#57b8ff', '#274bb8', '#e4fbff'],
      params: { pumps: 2, height: 1.12, tongues: 4, breath: 0.85, embers: 7, smoke: 0.2, draft: 1.1 },
      parts: { smoke: { off: true } },
    },
    banked: {
      about: 'A low banked ember bed where the flames barely lift with each slow breath.',
      colors: ['#e8791c', '#7d2411', '#ffd28a'],
      params: { pumps: 1, height: 0.76, width: 1.05, tongues: 3, breath: 0.6, embers: 6, smoke: 0.45, draft: 0.7 },
    },
    stoveBurner: {
      about: 'Tall narrow warm flames surging straight up from a stove burner, with no forge nozzle.',
      colors: ['#ff9a2e', '#c4450d', '#ffecb0'],
      params: { pumps: 2, height: 1.35, width: 0.80, tongues: 5, breath: 1.25, embers: 5, draft: 1.35, smoke: 0.12 },
      parts: { bellows: { off: true } },
    },
  },
  build: fx => forge(fx, false),
  reduced: fx => forge(fx, true),
});

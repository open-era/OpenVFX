import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { groundPool, pulseRing, spotShaft, statueFigure, warmHalo } from '../../shapes/statue-spotlight.ts';

type Params =
  | 'statueScale'
  | 'beamWidth'
  | 'lampHeight'
  | 'lampShift'
  | 'pulseDepth'
  | 'beats'
  | 'haloSize'
  | 'ringReach'
  | 'folds'
  | 'motes';

// One pulse cycle of the sustained effect; a whole number of drawings at 15 fps (toon) and 12 fps (pixel).
const PERIOD = 2;
// Seconds for the beam to iris shut and the last glow to fade after stop().
const RELEASE = 0.55;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder. `calm` is reduced motion: a gentler pulse, a resting ring instead of a rolling one and still dust. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const s = p.statueScale * k;
  const W = p.beamWidth * k;
  const H = p.lampHeight * k;
  const shift = p.lampShift * k;
  const haloR = p.haloSize * k;
  const ringR = p.ringReach * k;
  const whole = Math.max(1, Math.round(p.beats));
  // Period of one pulse: a divisor of PERIOD, so every pulse boundary is a whole drawing in stepped themes.
  const period = PERIOD / whole;
  const depth = calm ? p.pulseDepth * 0.45 : p.pulseDepth;
  // 0 at the start of a pulse, 1 at its peak.
  const swell = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * u);
  // Light level of one pulse, from 1 - depth to 1.
  const level = (u: number): number => 1 - depth * (1 - swell(u));
  const foldPhase = fx.rand.range(0, TAU);
  // On a light backdrop a theme may darken `core` below its gold; keep the highlights warm there.
  const hot: Role = !fx.recoloured() && lum(fx.look.rgb.core) < lum(fx.look.rgb.gold) * 0.9 ? 'gold' : 'core';

  // ---- 1. Warm halo behind the statue, swelling with each pulse.
  fx.shape(warmHalo, {
    name: 'halo', dur: period, loop: true,
    pos: [0, 1.0 * s],
    size: (u: number) => haloR * (0.84 + 0.16 * swell(u)),
    color: 'secondary', color2: 'gold', color3: hot, glow: 0.7,
    p: { pulse: level },
    close: { alpha: keys([0, 1], [0.15, 0.60], [0.60, 0], [1, 0]) },
  });
  fx.light({
    name: 'halo', pos: [0, 0.95 * s], color: 'gold', radius: haloR * 1.15,
    intensity: (u: number) => (calm ? 0.6 : 1) * fx.intensity * (0.45 + 0.9 * level(u)),
    close: { alpha: keys([0, 1], [0.15, 0.60], [0.60, 0]) },
  });

  // ---- 2. Tilted spotlight beam from the lamp head to the floor, irising shut on stop().
  const baseW = W;
  const topW = 0.16 + 0.2 * W;
  const lampR = 0.04 + 0.36 * topW;
  const lampX = shift;
  const lampY = H;
  const xMin = -baseW;
  const xMax = Math.max(baseW, lampX + topW, lampX + lampR);
  const yMax = lampY + lampR;
  const pad = 0.2;
  const cx = (xMin + xMax) * 0.5;
  const cy = yMax * 0.5;
  const hw = (xMax - xMin) * 0.5 + pad;
  const hh = yMax * 0.5 + pad;
  fx.shape(spotShaft, {
    name: 'beam', dur: period, loop: true,
    pos: [cx, cy], size: [hw, hh],
    color: 'secondary', color2: hot, glow: fx.look.solid > 0 ? 0 : 0.55,
    p: { lampX, lampY, baseW, topW, cx, cy, hw, hh, open: 1, pulse: level },
    close: {
      alpha: keys([0, 1], [0.12, 1], [0.58, 0], [1, 0]),
      p: { open: keys([0, 1], [0.12, 1], [0.58, 0], [1, 0]) },
    },
  });

  // ---- 3. Warm pool of light on the floor under the beam.
  const poolQ = (W * 1.08) / 0.86;
  const poolSize = (u: number): number => poolQ * (0.90 + 0.10 * swell(u));
  fx.shape(groundPool, {
    name: 'pool', dur: period, loop: true, space: 'ground', pos: [0, 0],
    size: [(u: number) => poolSize(u), (u: number) => poolSize(u) * 0.40],
    color: 'accent', color2: 'gold', color3: hot, glow: fx.look.solid > 0 ? 0 : 0.6,
    p: { pulse: level, radius: 0.86 },
    close: { alpha: keys([0, 1], [0.15, 0.58], [0.60, 0], [1, 0]) },
  });

  // ---- 4. Expanding ring of warm light rolling out across the floor on every pulse.
  const ringQ = ringR / 0.90;
  fx.shape(pulseRing, {
    name: 'ring', dur: period, loop: true, space: 'ground', pos: [0, 0],
    size: [ringQ, ringQ * 0.42],
    color: 'gold', color2: hot, glow: fx.look.solid > 0 ? 0 : 0.55,
    p: calm
      ? {
          radius: 0.62,
          width: (u: number) => 0.075 * (0.62 + 0.38 * swell(u)),
          alpha: (u: number) => 0.55 + 0.45 * swell(u),
        }
      : {
          radius: (u: number) => 0.20 + 0.70 * ease.outCubic(u),
          width: (u: number) => 0.10 * (1 - Math.pow(clamp01((u - 0.25) / 0.62), 1.4)),
          alpha: keys([0, 1], [0.30, 1], [0.55, 0.82], [0.87, 0]),
        },
    close: { alpha: keys([0, 1], [0.15, 0.5], [0.60, 0], [1, 0]) },
  });

  // ---- 5. The stone statue on its plinth: the object the light falls on.
  fx.shape(statueFigure, {
    name: 'statue', dur: period, loop: true,
    pos: [0, 0.45 * s], size: [1.05 * s, 1.90 * s],
    color: 'accent', color2: 'gold', color3: hot, glow: 0,
    p: { pulse: level, folds: Math.round(p.folds), shift, dim: 1 },
    close: {
      size: keys([0, 1], [0.18, 1], [0.60, 0], [1, 0]),
      p: { dim: keys([0, 1], [0.15, 1], [0.45, 0.2], [1, 0]) },
    },
  });

  // ---- 6. Dust motes drifting up through the beam. Their longest life divides the pulse period.
  const rate = p.motes * fx.intensity;
  if (rate > 0.05) {
    const life = period * 0.5;
    fx.sprites({
      name: 'motes', sprite: 'mote', rate, life: [life * 0.76, life],
      from: { shape: 'box', w: Math.max(baseW * 0.95, 0.5), h: H * 0.60, at: [shift * 0.33, H * 0.42] },
      dir: Math.PI * 0.5, spread: 0.85, speed: [0.04 * k, 0.22 * k],
      gravity: -0.85 * k, drag: 1.0,
      wobble: { amp: (calm ? 0.03 : 0.085) * k, freq: 1.7 },
      size: [0.042 * k, 0.085 * k], aspect: [1, 1.6],
      sizeOver: bump(0.40), alphaOver: fade(0.16, 0.3),
      color: [hot, 'gold'], glow: 0.85,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // Switch-on click and the steady hum of the lamp.
  fx.sound('click', { at: 0, pitch: 0.8, volume: 0.22 });
  fx.sound('hum', { loop: true, volume: 0.14, pitch: 0.62 });
}

export default defineEffect({
  id: 'light.statue-spotlight-pulse',
  title: 'Pulsing warm spotlight on statue',
  category: 'light',
  use: 'Centre on a shrine or monument statue when a warm overhead spotlight finds it and pulses over the stone.',
  find: {
    en: [
      'pulsing warm spotlight on statue',
      'warm pulsing statue spotlight',
      'shrine statue spotlight',
      'golden spotlight on statue',
      'glowing monument spotlight',
      'idol in a warm beam',
      'statue halo pulse',
    ],
    zh: ['雕像上的暖色脉动聚光灯', '雕像聚光灯', '温暖脉动的雕像灯光', '金色灯光照雕像', '发光雕像', '雕像暖光'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.4,
  extentMax: 3.15,
  center: [0, 1.48],
  kind: 'lightcast',
  objects: ['statue'],
  elemental: true,
  needs: ['light'],
  params: {
    statueScale: { default: 1.0, min: 0.8, max: 1.25, about: 'Size of the stone statue and its plinth in units.' },
    beamWidth: { default: 1.05, min: 0.55, max: 1.6, about: 'Half-width of the spotlight cone and its floor pool where it lands.' },
    lampHeight: { default: 3.5, min: 2.9, max: 4.2, about: 'Height of the spotlight lamp above the statue base.' },
    lampShift: { default: 1.05, min: 0.0, max: 1.85, about: 'Sideways offset of the lamp; 0 drops the beam straight down.' },
    pulseDepth: { default: 0.42, min: 0.15, max: 0.68, about: 'How far the light dims between pulses.' },
    beats: { default: 1, min: 1, max: 3, about: 'Whole pulses of light in one two-second cycle.' },
    haloSize: { default: 1.55, min: 0.9, max: 2.3, about: 'Reach of the warm halo glowing behind the statue.' },
    ringReach: { default: 1.85, min: 1.1, max: 2.7, about: 'How far the pulse ring rolls outward across the floor.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of carved robe folds shaded down the statue.' },
    motes: { default: 16, min: 0, max: 36, about: 'Dust motes drifting up through the beam per second, 0 for none.' },
  },
  variants: {
    vigil: {
      about: 'A cool moonlit vigil: a tall narrow blue beam over a small statue with slow deep pulses and a few motes.',
      colors: ['#8fd0ff', '#3b56b8', '#e8f6ff'],
      params: { lampHeight: 3.9, beamWidth: 0.78, lampShift: 0.72, beats: 1, pulseDepth: 0.56, haloSize: 1.35, ringReach: 1.5, motes: 7, statueScale: 0.9 },
    },
    finale: {
      about: 'A triumphant golden finale with a wide hot beam, three strong pulses per cycle and a big halo and ring.',
      colors: ['#ffb02e', '#ff5c1f', '#fff3c4'],
      params: { beamWidth: 1.38, pulseDepth: 0.64, beats: 3, haloSize: 2.0, ringReach: 2.35, motes: 28, lampShift: 0.85, folds: 6 },
    },
    eclipse: {
      about: 'A lamp-less eclipse: the statue glows crimson by itself between pulsing floor rings, with no beam or dust.',
      colors: ['#ff4d5e', '#7a1436', '#ffd8c4'],
      params: { haloSize: 2.05, ringReach: 2.3, pulseDepth: 0.58, beats: 1, folds: 7 },
      parts: { beam: { off: true }, motes: { off: true } },
    },
    overhead: {
      about: 'A stark pale overhead survey light dropping straight down with a tight halo and only a few motes.',
      colors: ['#e6f2ff', '#8ea6c8', '#ffffff'],
      params: {
        lampShift: 0, lampHeight: 3.9, beamWidth: 0.66, haloSize: 1.05, ringReach: 1.3,
        beats: 1, pulseDepth: 0.34, motes: 6, statueScale: 1.12, folds: 4,
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

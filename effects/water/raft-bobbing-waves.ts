import { defineEffect, fade, TAU, type Fx } from '../../core/index.ts';
import {
  BAR_SOLID, CREST_SOLID, RAFT_FLAG, RAFT_HULL, RAFT_MAST, rollingSea,
} from '../../shapes/raft-bobbing-waves.ts';

type Params = 'height' | 'wavelength' | 'crests' | 'pitch' | 'foam' | 'spray' | 'raftSize' | 'bend' | 'drift';

const frac = (x: number): number => x - Math.floor(x);

/**
 * One loop of the sea and the raft. `calm` builds the reduced-motion version: the same swells with a lower roll.
 * The sea is a ground-plane shader patch; one or two swell ridges are real solids that ride the same crest lines;
 * the raft is solid geometry whose lift and pitch sample the very same wave function the shader paints.
 */
function swell(fx: Fx<Params>, calm: boolean): void {
  const { height, wavelength, crests, pitch, foam, spray, raftSize, bend, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(crests));
  const kx = TAU / wavelength;
  const u0 = 0.125;
  const amp = height * k * (calm ? 0.45 : 1);
  const gain = pitch * (calm ? 0.45 : 1);
  const ph1 = fx.rand.angle();
  const ph2 = fx.rand.angle();
  const ph3 = fx.rand.angle();
  const skx = kx * 1.7;
  const soff = fx.rand.angle();
  const warpH = bend * 2.2;
  const raftScale = raftSize * k;
  const span = 0.66 * raftScale;
  const lagU = 0.04;
  const prof = (p: number): number => Math.pow(Math.max(0, 0.5 + 0.5 * Math.cos(p)), 1.55);
  const soconst = 0.35 * Math.sin(ph1);
  const waveH = (x: number, u: number): number => {
    const ph1w = kx * x - n * TAU * (u - lagU - u0);
    const ph2w = skx * x - TAU * (u - lagU - u0) + soff + soconst;
    return amp * (0.8 * prof(ph1w) + 0.2 * prof(ph2w));
  };
  const heave = (u: number): number => waveH(0, u);
  const pitchAt = (u: number): number => -Math.atan2(waveH(span, u) - waveH(-span, u), 2 * span) * gain;
  const driftAmp = drift * (calm ? 0.4 : 1);
  const yaw = (u: number): number => 0.09 * driftAmp * Math.sin(TAU * u + ph1);
  const sway = (u: number): number => 0.1 * driftAmp * k * Math.sin(TAU * u + ph2);
  const raftPos = (u: number): [number, number, number] => [0, sway(u), heave(u)];
  // A rigid part point at raft-local offset (lx, away ly, height lz) under the raft's pitch and yaw.
  const partPos = (u: number, lx: number, ly: number, lz: number): [number, number, number] => {
    const t = pitchAt(u);
    const r = yaw(u);
    const ct = Math.cos(t), st = Math.sin(t), cr = Math.cos(r), sr = Math.sin(r);
    const rad = lx * ct + lz * st;
    const up = lz * ct - lx * st;
    const [px, py, pz] = raftPos(u);
    return [px + raftScale * (rad * cr - ly * sr), py + raftScale * (rad * sr + ly * cr), pz + raftScale * up];
  };
  const shrink = (u: number): number => Math.max(0, 1 - u);

  // 1. The rolling sea on the water plane: swells tied to the crests passing below the raft.
  const spanX = 2.75;
  const spanY = 2.45;
  fx.shape(rollingSea, {
    name: 'waves', space: 'ground', dur: fx.duration, close: { size: shrink },
    size: [spanX, spanY],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.16,
    p: { kx, spanX, spanY, crests: n, u0, warp: warpH, skx, soff, ph1, ph2, foam },
  });

  // 2. Three-dimensional swell ridges that rise from the water plane and roll along the same crest lines.
  const X0 = (n * wavelength) / 2;
  const ridgeGain = (height / 0.36) * 0.98 * (calm ? 0.5 : 1);
  for (let j = 0; j < n; j += 1) {
    const ph = frac(0.5 - u0 + j / n);
    fx.mesh({
      name: 'crests', geometry: CREST_SOLID,
      close: { size: shrink },
      pos: (u): [number, number, number] => [-X0 + 2 * X0 * frac(u + ph), 0, 0],
      size: (u): number => Math.pow(Math.max(0, Math.sin(Math.PI * frac(u + ph))), 0.7) * k * ridgeGain,
      rot: 0, tilt: 0, variation: 0,
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.35, emissive: 0.1,
      fallback: 'none',
    });
  }

  // 3. The raft: deck of five logs, two cross lashings, mast and pennant, all on the same wave transform.
  fx.mesh({
    name: 'raft', geometry: RAFT_HULL,
    close: { size: shrink },
    size: raftScale,
    pos: raftPos, rot: yaw, tilt: pitchAt,
    variation: 0,
    color: 'core', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.1,
    fallback: 'none',
  });
  for (const bx of [-0.6, 0.6]) {
    fx.mesh({
      name: 'raft', geometry: BAR_SOLID,
      close: { size: shrink },
      size: raftScale,
      pos: (u) => partPos(u, bx, 0, 0.25), rot: yaw, tilt: pitchAt,
      variation: 0,
      color: 'secondary', color2: 'primary', color3: 'core',
      rim: 0.5, emissive: 0.14,
      fallback: 'none',
    });
  }
  fx.mesh({
    name: 'raft', geometry: RAFT_MAST,
    close: { size: shrink },
    size: raftScale,
    pos: (u) => partPos(u, -0.18, 0, 0.19), rot: yaw, tilt: pitchAt,
    variation: 0,
    color: 'secondary', color2: 'accent', color3: 'core',
    rim: 0.45, emissive: 0.12,
    fallback: 'none',
  });
  const wag = (u: number): number => 0.16 * Math.sin(TAU * 2 * u + ph3) * (calm ? 0.4 : 1);
  fx.mesh({
    name: 'raft', geometry: RAFT_FLAG,
    close: { size: shrink },
    size: raftScale,
    pos: (u) => partPos(u, -0.18, 0, 1.55),
    rot: (u) => yaw(u) + wag(u),
    tilt: (u) => pitchAt(u) + 0.05 * Math.sin(TAU * 2 * u + ph3 + 0.8),
    variation: 0,
    color: 'accent', color2: 'core', color3: 'primary',
    rim: 0.55, emissive: 0.3,
    fallback: 'none',
  });

  // 4. White foam flecks torn off the crests, spread in a shallow volume over the water plane.
  fx.field({
    name: 'foam', sprite: 'mote', space: 'ground',
    close: { size: (u) => Math.max(0, 1 - 2.2 * u) },
    rate: spray * fx.intensity,
    life: [0.3, 0.5],
    from3d: { shape: 'box', at: [0, 0, 0.16], w: 2.6, h: 1.8, d: 0.16 },
    dir: 0, spread: TAU, tilt: 1.12,
    speed: [0.22 * k, 0.9 * k],
    gravityZ: -1.7, drag: 0.8, dragZ: 0.9,
    flow: { strength: 0.16, scale: 0.85, scroll: 0.5, z: 0.1 },
    size: [0.032 * k, 0.07 * k],
    sizeOver: (v: number) => 1 - 0.45 * v,
    alphaOver: fade(0.1, 0.45),
    color: ['core', 'accent', 'primary'],
    glow: 0.5,
  });

  fx.sound('water', { loop: true, volume: 0.28, pitch: 0.66 });
}

export default defineEffect({
  id: 'water.raft-bobbing-waves',
  title: 'Raft bobbing over rolling waves',
  category: 'water',
  use: 'Play at the waterline as an ambient sea state, with a log raft lifting, pitching and settling as rolling swells pass beneath it.',
  find: {
    en: ['raft bobbing over rolling waves', 'log raft on rolling swell', 'raft riding waves', 'bobbing raft on choppy sea', 'small raft afloat'],
    zh: ['木筏随浪起伏', '竹筏在波浪上颠簸', '海浪托起木筏', '木筏在海浪中漂浮'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  attack: 0,
  extent: 2.4,
  extentMax: 3.2,
  kind: 'reflect',
  objects: ['raft'],
  elemental: true,
  params: {
    height: { default: 0.4, min: 0.24, max: 0.58, about: 'Height of each passing swell in effect units.' },
    wavelength: { default: 2.35, min: 1.7, max: 2.8, about: 'Spacing between successive wave crests.' },
    crests: { default: 1, min: 1, max: 2, about: 'Wave crests that pass beneath the raft in each cycle.' },
    pitch: { default: 1.15, min: 0.6, max: 1.8, about: 'How steeply the raft pitches as a crest passes under its ends.' },
    foam: { default: 0.6, min: 0.25, max: 1, about: 'Width and brightness of the foam cap along each crest.' },
    spray: { default: 70, min: 20, max: 120, about: 'Foam flecks lifted off the water per second.' },
    raftSize: { default: 1, min: 0.78, max: 1.25, about: 'Size of the raft relative to the waves.' },
    bend: { default: 0.6, min: 0.15, max: 1.5, about: 'How much the crest lines bow across the water.' },
    drift: { default: 0.5, min: 0.1, max: 1, about: 'Amplitude of the raft’s sideways sway and yaw.' },
  },
  variants: {
    calm: {
      about: 'A slow, gentle long swell lifts the raft with barely a pitch.',
      speed: 0.8,
      params: { height: 0.26, wavelength: 2.8, crests: 1, pitch: 0.7, foam: 0.4, spray: 28, bend: 0.3, drift: 0.3 },
    },
    rough: {
      about: 'Fast choppy swells pitch the raft steeply and throw up thick spray.',
      speed: 1.25,
      params: { height: 0.56, wavelength: 1.9, crests: 2, pitch: 1.65, foam: 0.95, spray: 120, bend: 1.3, drift: 0.85 },
    },
    mini: {
      about: 'A small distant raft rides broad, slow swells far out on the water.',
      scale: 0.78,
      params: { raftSize: 0.82, height: 0.32, wavelength: 2.75, crests: 1, pitch: 0.85, foam: 0.45, spray: 34, drift: 0.25 },
    },
    nightTide: {
      about: 'A hushed indigo swell rocks the raft under a pale pennant.',
      speed: 0.9,
      colors: ['#1b4f8a', '#0b2550', '#7fd4ff', '#fff3c4'],
      params: { height: 0.32, wavelength: 2.6, crests: 1, pitch: 0.9, foam: 0.5, spray: 46, bend: 0.5, drift: 0.35 },
    },
  },
  build(fx) { swell(fx, false); },
  reduced(fx) { swell(fx, true); },
});

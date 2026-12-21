import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { solarSurface, sunspotRim, sunspotUmbra } from '../../shapes/paired-sunspots.ts';

type Controls = 'separation' | 'spotSize' | 'rimWidth' | 'rimGlow' | 'surfaceSize' | 'granules' | 'loopHeight' | 'plasma' | 'pulse';

/** Six seconds: a whole number of drawings in the 15 fps and 12 fps stepped themes. */
const DURATION = 6;

/** One strand of the arching plasma bridge: height factor, lateral bow, phase, thickness and flow side. */
const STRANDS = [
  { h: 1, bow: 1, phase: 0, width: 1, side: 1 },
  { h: 0.84, bow: 1.12, phase: 0.33, width: 0.82, side: -1 },
  { h: 0.68, bow: 0.88, phase: 0.66, width: 0.68, side: 1 },
] as const;

function make(fx: Fx<Controls>, calm: boolean): void {
  const { separation, spotSize, rimWidth, rimGlow, surfaceSize, granules, loopHeight, plasma, pulse } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const sep = separation * 0.5 * k;
  const R = spotSize * k;
  const w = rimWidth * k;
  const Rs = surfaceSize * k;
  const lh = loopHeight * k;
  const rng = fx.rand;
  const roll0 = rng.range(-0.2, 0.2);
  const phase = rng.range(0, TAU);
  const seeds = [rng.range(0, 9), rng.range(2, 11)] as const;
  const scales = [rng.range(0.9, 1.04), rng.range(0.96, 1.1)] as const;
  const sway = calm ? 0 : 1;
  const drift = calm ? 0.3 : 1;

  // Shared periodic motion of the pair over one loop period (u in 0..1), so every layer moves together.
  const rollAt = (u: number): number => roll0 + 0.085 * sway * Math.sin(TAU * u + phase);
  const sepAt = (u: number): number => sep * (1 + 0.03 * sway * Math.sin(TAU * u + phase * 0.7 + 1.1));
  const spotAt = (i: 0 | 1, u: number): [number, number] => {
    const a = rollAt(u);
    const d = (i === 0 ? -1 : 1) * sepAt(u);
    return [d * Math.cos(a), d * Math.sin(a)];
  };

  // ---- 1. The glowing solar surface the spots sit on, lying on the ground (`surface`, the object).
  const Qs = Rs / 0.86;
  fx.shape(solarSurface, {
    name: 'surface',
    space: 'ground',
    size: Qs,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.45,
    p: { radius: 0.86, granule: 4.5 + 6 * granules, drift, glow: 0.8 },
  });

  // ---- 2. Each dark umbra (`spots`) and the luminous rim that rings it (`rims`), on the ground.
  for (const i of [0, 1] as const) {
    const Ri = R * scales[i]!;
    const seedI = seeds[i]!;
    const pos = (u: number): [number, number] => spotAt(i, u);
    const Q_u = Ri * 1.55;
    fx.shape(sunspotUmbra, {
      name: 'spots',
      space: 'ground',
      pos,
      size: Q_u,
      color: 'secondary',
      color2: 'primary',
      glow: 0,
      p: { radius: Ri / Q_u, seed: seedI },
    });

    const Qr = (Ri * 1.42 + 4.4 * w) / 0.95;
    const pPhase = rng.range(0, TAU);
    fx.shape(sunspotRim, {
      name: 'rims',
      space: 'ground',
      pos,
      size: Qr,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.52,
      p: {
        umbra: (Ri * 0.96) / Qr,
        radius: (Ri * 1.42 + w) / Qr,
        width: w / Qr,
        glow: rimGlow,
        heat: (u: number) => 0.5 + 0.5 * pulse * Math.sin(TAU * u + pPhase),
        seed: seedI,
        streaks: 20,
      },
    });
  }

  // Warm light at the rims, sharing their part name so a host with lighting sees the same glow.
  fx.light({
    name: 'rims',
    color: 'accent',
    radius: Rs * 1.45,
    intensity: (u: number) => (0.5 + 0.4 * pulse * Math.cos(TAU * u + phase)) * (0.75 + 0.25 * rimGlow),
  });

  // ---- 3. The arching plasma bridge between the rims (`bridge`): beads in space, a real 3D loop above the
  // surface that streams from one spot to the other. In the flat view z drops to depth and it reads as a
  // glowing curved filament lying between the two spots.
  const bowAmp = 1.35 * lh + 0.35 * k;
  const archH = 1.6 * lh;
  const laps = calm ? 0 : 2;
  fx.sim<Record<string, never>>({
    name: 'bridge',
    space: 'ground',
    init: () => ({}),
    step: () => {},
    draw: (_state, pen, t, io) => {
      const u = (((t / DURATION) % 1) + 1) % 1;
      const a = rollAt(u);
      const sp = sepAt(u);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // The loop bridges the two dark hearts, bowing up between them and rising above the surface.
      const lx = -sp * ca;
      const ly = -sp * sa;
      const rx = sp * ca;
      const ry = sp * sa;
      const px = -sa;
      const py = ca;
      const beads = Math.max(2, Math.round(18 * io.density));
      for (const st of STRANDS) {
        for (let j = 0; j < beads; j += 1) {
          const s = ((((j / beads + st.side * laps * u + st.phase) % 1) + 1) % 1);
          const env = Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.85);
          const bowS = env * st.bow;
          const x = lx + (rx - lx) * s + px * bowAmp * bowS;
          const y = ly + (ry - ly) * s + py * bowAmp * bowS;
          const z = 0.03 + archH * st.h * Math.pow(env, 0.9);
          const slope = Math.cos(Math.PI * s) * st.bow * 0.85;
          const rot = Math.atan2((ry - ly) + py * bowAmp * slope, (rx - lx) + px * bowAmp * slope);
          const size = (0.026 + 0.032 * env) * k * st.width;
          const alpha = (0.4 + 0.6 * env) * (0.82 + 0.18 * Math.sin(TAU * (s * 3 - u * 2) + st.phase * 4));
          const color = env > 0.62 ? 'core' : env > 0.28 ? 'accent' : 'primary';
          pen.mark({
            x,
            y,
            z,
            size,
            sprite: 'mote',
            color,
            alpha,
            glow: 0.85,
            aspect: 1 + 0.35 * env,
            rot,
          });
        }
      }
    },
  });

  // ---- 4. Plasma motes lifting off both rims (`plasma`), scattered through space above the surface.
  for (const i of [0, 1] as const) {
    const Ri = R * scales[i]!;
    const emitR = Ri * 1.42 + w;
    const [mx, my] = spotAt(i, 0);
    fx.sprites({
      name: 'plasma',
      sprite: 'spark',
      rate: (plasma * fx.intensity) / 2,
      life: [0.75, 1.5],
      from: { shape: 'ring', r: emitR + 0.04, at: [mx, my] },
      flight: {
        from3d: { shape: 'sphere', at: [mx, my, emitR * 0.4 + 0.1], r: emitR * 0.4 },
        tilt: calm ? 0.75 : 1.05,
        dragZ: 1.4,
        flowZ: 0.05,
      },
      spread: 0.9,
      speed: [0.55 * k, (calm ? 0.82 : 1.05) * k],
      drag: 1.7,
      gravity: calm ? -0.25 : -0.4,
      size: [0.055 * k, 0.095 * k],
      sizeOver: keys([0, 0.5], [0.18, 1], [1, 0.12]),
      alphaOver: fade(0.1, 0.42),
      aspect: [1.4, 2.8],
      rot: 'velocity',
      velocityStretch: 0.35,
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  fx.sound('fire', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'cosmic.paired-sunspots',
  title: 'Paired sunspots',
  category: 'cosmic',
  use: 'Place on a star or solar surface to show a close pair of dark sunspots ringed by luminous rims and linked by a glowing plasma loop.',
  find: {
    en: [
      'paired sunspots with glowing rims',
      'two dark sunspots side by side',
      'bipolar sunspot pair on a star',
      'sunspot pair with bright rings',
      'solar active region pair',
    ],
    zh: ['成对太阳黑子', '带发光边缘的黑子对', '双黑子活动区', '太阳黑子与亮环', '成对暗斑亮边'],
  },
  events: [],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 2.45,
  extentMax: 3.35,
  kind: 'rim',
  objects: ['surface'],
  params: {
    separation: { default: 1.84, min: 1.2, max: 2.4, about: 'Distance between the two sunspot centres, in units.' },
    spotSize: { default: 0.42, min: 0.28, max: 0.55, about: 'Radius of each dark umbra disc, in units.' },
    rimWidth: { default: 0.11, min: 0.06, max: 0.17, about: 'Half-thickness of each glowing rim band, in units.' },
    rimGlow: { default: 0.75, min: 0, max: 1, about: 'Soft bloom around the rims; 0 leaves a crisp glowing rim with no outer bloom.' },
    surfaceSize: { default: 2.05, min: 1.8, max: 2.8, about: 'Visible radius of the glowing solar disc the pair sits on, in units.' },
    granules: { default: 1, min: 0.4, max: 1.8, about: 'Scale of the convection granulation mottling the solar surface.' },
    loopHeight: { default: 0.85, min: 0.35, max: 1.35, about: 'How high the plasma bridge arches above the surface and bows between the spots.' },
    plasma: { default: 26, min: 8, max: 54, about: 'Plasma motes lifting off both rims per second.' },
    pulse: { default: 0.55, min: 0, max: 1, about: 'Strength of the slow breathing of the rim glow; 0 holds the rims steady.' },
  },
  variants: {
    closePair: {
      about: 'Two large sunspots almost touching, with thick hot rims crowding the middle of a small sun.',
      colors: ['#ffd27a', '#5a1a08', '#ff9a3c', '#fff6d8'],
      params: { separation: 1.32, spotSize: 0.45, rimWidth: 0.08, rimGlow: 0.6, surfaceSize: 1.85, loopHeight: 0.55, plasma: 18 },
      speed: 0.85,
    },
    giantSunspot: {
      about: 'Huge dark umbrae with thick blazing rims on an enlarged amber sun.',
      colors: ['#ffb347', '#4a1206', '#ff6a1f', '#fff1b8'],
      params: { separation: 2.2, spotSize: 0.54, rimWidth: 0.17, rimGlow: 1, surfaceSize: 2.6, loopHeight: 1.2, pulse: 0.85, plasma: 38 },
      speed: 0.8,
    },
    solarFlare: {
      about: 'A quick bright active region with fast streaming plasma, a tall blazing loop and rapid rim pulses.',
      colors: ['#ffe98a', '#7a2408', '#ffd23f', '#ffffff'],
      params: { loopHeight: 1.3, plasma: 54, pulse: 0.95, granules: 1.6, rimGlow: 0.95 },
      speed: 1.45,
    },
    coldBinary: {
      about: 'A cool blue-white pair of small spots under a tall, slow magnetic loop.',
      colors: ['#a9e8ff', '#152a6b', '#7a8cff', '#f2fbff'],
      params: { separation: 2.24, spotSize: 0.36, rimWidth: 0.08, rimGlow: 0.9, loopHeight: 1.15, pulse: 0.35, plasma: 20 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

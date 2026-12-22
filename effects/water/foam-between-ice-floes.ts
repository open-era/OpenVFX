import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floePlate, floeWater } from '../../shapes/foam-between-ice-floes.ts';

type Params = 'reach' | 'winding' | 'floes' | 'floeSize' | 'foamWidth' | 'flow' | 'spume' | 'bob';

// Four seconds: a whole number of drawings in every stepped theme (60 at 15 fps, 48 at 12 fps).
const PERIOD = 4;
const RELEASE = 0.65;
// Share of the fallback plate quad its visible edge reaches (see floePlate).
const PLATE_UV = 0.74;

// Faceted lathe plates (radius, height): a flat bottom seated on the water, a bevelled
// edge and a low domed top. Low segment counts give angular broken-ice floor outlines.
const FLOE_SOLIDS = [
  { kind: 'lathe' as const, segments: 7, profile: [[0.52, 0], [0.97, 0.015], [1.0, 0.085], [0.84, 0.135], [0.46, 0.165], [0, 0.175]] as const },
  { kind: 'lathe' as const, segments: 6, profile: [[0.6, 0], [0.96, 0.02], [0.98, 0.07], [0.7, 0.12], [0, 0.14]] as const },
  { kind: 'lathe' as const, segments: 8, profile: [[0.46, 0], [0.95, 0.012], [1.0, 0.075], [0.86, 0.14], [0.52, 0.2], [0, 0.22]] as const },
  { kind: 'lathe' as const, segments: 5, profile: [[0.58, 0], [0.95, 0.02], [0.92, 0.08], [0, 0.11]] as const },
];

/** Shared builder for the full-motion and the calm reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, winding, floes, floeSize, foamWidth, flow, spume, bob } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const L = reach * k;
  const amp = winding * 0.62 * k;
  const waves = 0.62;
  const phase = fx.rand.range(0, TAU);
  const seed = fx.rand.next();
  const W = foamWidth * k;
  const halfW = W * 0.5;
  const Rf = floeSize * k;
  // Whole surges per period keep the loop seamless in every layer.
  const cycles = calm ? 0 : Math.max(1, Math.round(2 * flow));
  const calmK = calm ? 0.16 : 1;
  const N = Math.max(4, Math.min(8, Math.round(floes)));

  // Winding channel centreline in ground coordinates: x runs -L..L, y sweeps across.
  const yC = (xn: number): number => amp * Math.sin(TAU * waves * xn + phase);
  const dyC = (xn: number): number => TAU * waves * amp * Math.cos(TAU * waves * xn + phase);

  // The winding water lead is wide enough to carry the foam and the inner part of each floe.
  const floeOff = Rf * 1.12 * 0.86 + halfW * 1.15 + 0.1 * k;
  const waterHalf = floeOff + Rf * 1.12 * 0.35;
  const span = Math.max(L + 0.25 * k, amp + waterHalf + 0.35 * k);

  // ---- 1. Polar water patch on the floor: a dark sheet with a brighter current winding across it,
  // eddies at the bends and drifting foam flecks. The channel matches the foam ribbons' path.
  fx.shape(floeWater, {
    name: 'water', space: 'ground', size: [span, span],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06, alpha: 1,
    close: { alpha: keys([0, 1], [1, 0]) },
    p: {
      amp: amp / span, chan: L / span, half: waterHalf / span, waves, phase,
      drift: (u: number) => cycles * u,
      foam: Math.max(0.55, Math.min(1.5, W / 0.56)),
      ripple: 0.45, seed, tone: 1,
    },
  });

  // ---- 2. Floating ice plates: solid faceted slabs standing on the water, one per bank along the
  // channel, alternating sides so the foam winds between them. Each bobs and turns on the swell.
  for (let i = 0; i < N; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const s = (i + 0.5 + fx.rand.range(-0.09, 0.09)) / N;
    const xn = Math.max(-0.94, Math.min(0.94, 2 * s - 1));
    const cx0 = xn * L;
    const cy0 = yC(xn);
    const slope = dyC(xn);
    const len = Math.hypot(L, slope);
    const nx = -slope / len;
    const ny = L / len;
    const Ri = Rf * (0.76 + 0.36 * fx.rand.next());
    const off = Ri * 0.86 + halfW * 1.15 + 0.05 * k + 0.05 * k * fx.rand.next();
    const lx = cx0 + nx * side * off + fx.rand.range(-0.04, 0.04) * k;
    const px = Math.max(-(L - 0.05 * k), Math.min(L - 0.05 * k, lx));
    const py = cy0 + ny * side * off + fx.rand.range(-0.04, 0.04) * k;
    const ph = fx.rand.range(0, TAU);
    const ph2 = fx.rand.range(0, TAU);
    const a0 = fx.rand.angle();
    const solid = FLOE_SOLIDS[fx.rand.int(FLOE_SOLIDS.length)]!;
    const seedI = fx.rand.next();
    const facet = fx.rand.range(0, TAU);
    const rise = (u: number): number => 0.018 * k + bob * k * calmK * (0.5 + 0.5 * Math.sin(TAU * 2 * u + ph));
    const floePos = (u: number): [number, number, number] => [
      px + 0.035 * k * calmK * Math.sin(TAU * u + ph),
      py + 0.035 * k * calmK * Math.cos(TAU * u + ph),
      rise(u),
    ];
    const floeRot = (u: number): number => a0 + 0.06 * calmK * Math.sin(TAU * u + ph2);
    const floeClose = { alpha: keys([0, 1], [1, 0]) };
    fx.mesh({
      name: 'floes', geometry: solid, count: 1, size: Ri, variation: 0,
      pos: floePos, rot: floeRot,
      color: 'core', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.16, alpha: 1, close: floeClose,
      fallback: {
        shape: floePlate,
        spec: {
          name: 'floes', space: 'ground', dur: PERIOD, loop: true, close: floeClose,
          pos: floePos, rot: floeRot, size: Ri / PLATE_UV,
          color: 'core', color2: 'primary', color3: 'accent',
          glow: soft ? 0.14 : 0.02,
          p: { seed: seedI, glint: (u: number) => 0.5 + 0.35 * Math.sin(TAU * 2 * u + ph2), facet },
        },
      },
    });
  }

  // ---- 3. Foam ribbons in space: three lifted bands following the winding channel between the
  // plates, broadening and pinching as the current surges. Widths go to zero at their ends.
  const foamClose = { size: keys([0, 1], [0.45, 1], [1, 0]), alpha: keys([0, 1], [0.55, 1], [0.88, 0]) };
  const mainPath = (s: number, u: number): [number, number, number] => {
    const xn = 2 * s - 1;
    const lat = 0.11 * k * calmK * Math.sin(TAU * (1.7 * s - cycles * u));
    const z = (0.034 + 0.024 * Math.sin(TAU * (2.2 * s + cycles * u))) * k;
    return [xn * L, yC(xn) + lat, z];
  };
  fx.ribbon({
    name: 'foam', space: 'ground', segments: 36, dur: PERIOD, loop: true,
    path: mainPath,
    width: (u: number) => W * (0.8 + 0.22 * Math.sin(TAU * (cycles * u + phase))),
    taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45) * (0.8 + 0.2 * Math.sin(TAU * (3.1 * s + phase))),
    color: ['primary', 'core', 'accent'],
    alpha: 1, glow: 0.22, close: foamClose,
  });
  fx.ribbon({
    name: 'foam', space: 'ground', segments: 34, dur: PERIOD, loop: true,
    path: (s: number, u: number): [number, number, number] => {
      const xn = 2 * s - 1;
      const lat = 0.08 * k * Math.sin(TAU * (2.3 * s + cycles * u + 0.35))
        + 0.035 * k * calmK * Math.sin(TAU * (1.2 * s - cycles * u));
      const z = (0.056 + 0.03 * Math.sin(TAU * (2.6 * s - cycles * u + 0.2))) * k;
      return [xn * L, yC(xn) + lat, z];
    },
    width: (u: number) => W * (0.42 + 0.2 * Math.sin(TAU * (cycles * u + phase + 0.5))),
    taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55) * (0.85 + 0.15 * Math.sin(TAU * (4.2 * s + 1.0))),
    color: ['accent', 'core', 'accent'],
    alpha: 1, glow: 0.42, close: foamClose,
  });
  fx.ribbon({
    name: 'foam', space: 'ground', segments: 30, dur: PERIOD, loop: true,
    path: (s: number, u: number): [number, number, number] => {
      const xn = 2 * s - 1;
      const lat = -0.07 * k * Math.sin(TAU * (1.9 * s - cycles * u + 0.5)) - 0.02 * k;
      const z = (0.026 + 0.014 * Math.sin(TAU * (2.0 * s + cycles * u + 0.6))) * k;
      return [xn * L, yC(xn) + lat, z];
    },
    width: (u: number) => W * (0.28 + 0.1 * Math.sin(TAU * (cycles * u + phase + 0.8))),
    taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.7),
    color: ['secondary', 'accent', 'core'],
    alpha: 1, glow: 0.18, close: foamClose,
  });

  // ---- 4. Foam flecks and spume: small bubbles riding the current downstream from three points
  // along the channel, drifting above the surface in space.
  const emitterS = [0.18, 0.5, 0.82];
  const rateEach = spume * fx.intensity * (calm ? 0.3 : 1) / emitterS.length;
  for (const sE of emitterS) {
    const xnE = 2 * sE - 1;
    const ex = xnE * L;
    const ey = yC(xnE);
    const heading = Math.atan2(dyC(xnE), L) + fx.rand.range(-0.08, 0.08);
    const lift = 0.09 * k + fx.rand.range(-0.01, 0.01) * k;
    fx.sprites({
      name: 'froth', space: 'ground', sprite: 'mote',
      rate: rateEach, life: [0.6, 1.05],
      from: { shape: 'disc', r: halfW * 1.25, at: [ex, ey] },
      flight: { from3d: { shape: 'sphere', at: [ex, ey, lift], r: halfW * 0.55 }, dragZ: 1.5 },
      dir: heading, spread: 0.24,
      speed: [(0.3 + 0.16 * flow) * k, (0.7 + 0.34 * flow) * k],
      drag: 0.9,
      size: [0.024 * k, 0.062 * k],
      sizeOver: keys([0, 0.18], [0.3, 1], [0.7, 0.85], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.68, 0.8], [1, 0]),
      color: ['core', 'accent'],
      glow: 0.55,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Sound: cold water running between the plates.
  fx.sound('water', { loop: true, volume: 0.3, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.foam-between-ice-floes',
  title: 'Foam winding between ice floes',
  category: 'water',
  use: 'Place on polar open water to show a winding ribbon of white foam threading between bobbing floating ice plates.',
  find: {
    en: [
      'foam winding between ice floes',
      'white foam thread between floating ice plates',
      'polar lead with foam between ice floes',
      'foam stream weaving between pack ice',
      'arctic channel foam and drifting plates',
      'foam snaking between ice slabs',
    ],
    zh: ['泡沫在浮冰间蜿蜒', '浮冰间绕行的白沫', '冰缝里的泡沫流', '极地浮冰间的白浪', '浮冰之间蜿蜒的泡沫'],
  },
  events: ['weather.snow', 'ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.15,
  extent: 2.7, extentMax: 3.6,
  kind: 'liquid', objects: ['floes'], elemental: true,
  params: {
    reach: { default: 2, min: 1.45, max: 2.6, about: 'Half the length of the winding channel in units.' },
    winding: { default: 1, min: 0.45, max: 1.6, about: 'How far the channel sweeps across between the floes; 0.45 is nearly straight.' },
    floes: { default: 6, min: 4, max: 8, about: 'Number of floating ice plates flanking the channel; rounded to a whole number.' },
    floeSize: { default: 0.62, min: 0.44, max: 0.82, about: 'Half-size of each floating ice plate in units.' },
    foamWidth: { default: 0.56, min: 0.36, max: 0.8, about: 'Width of the main white foam band in units.' },
    flow: { default: 1, min: 0.35, max: 2, about: 'Pace of the current: how many surges and ripples run past per loop.' },
    spume: { default: 12, min: 0, max: 28, about: 'Foam flecks and bubbles cast off along the channel per second; 0 for none.' },
    bob: { default: 0.05, min: 0.012, max: 0.11, about: 'How far each ice plate bobs up and down on the swell, in units.' },
  },
  variants: {
    packIce: {
      about: 'Dense small floes crowd the frame and foam threads through narrow gaps between them.',
      colors: ['#e6f7ff', '#7fb6e0', '#c8ecff'],
      speed: 0.9,
      params: { floes: 8, floeSize: 0.52, foamWidth: 0.44, winding: 1.15, flow: 0.75, spume: 14, reach: 2, bob: 0.035 },
    },
    meltStream: {
      about: 'A broad fast surge of white foam rushes between a few large plates with plenty of spume.',
      colors: ['#f4fbff', '#4c9fd9', '#9be4ff'],
      speed: 1.2,
      params: { floes: 4, floeSize: 0.78, foamWidth: 0.76, winding: 0.85, flow: 1.8, spume: 26, reach: 2.15, bob: 0.07 },
    },
    stillFloe: {
      about: 'Slow gentle foam winds lazily between broad flat floes under a quiet current.',
      colors: ['#dff6ff', '#5f8fc7', '#bfe9ff'],
      speed: 0.6,
      params: { floes: 5, floeSize: 0.78, foamWidth: 0.6, winding: 1.4, flow: 0.45, spume: 5, reach: 2.05, bob: 0.02 },
    },
    snowFroth: {
      about: 'Thick churning froth with many bubbles piles up between six medium floes in a tight zigzag.',
      colors: ['#ffffff', '#8cc9f0', '#c6f0ff'],
      speed: 1.05,
      params: { floes: 6, floeSize: 0.6, foamWidth: 0.78, winding: 1.5, flow: 1.2, spume: 28, bob: 0.05 },
      parts: { froth: { size: 1.25, density: 1.4 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

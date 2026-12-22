import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Params = 'laps' | 'pulses' | 'pulseLength' | 'width' | 'surface' | 'swell' | 'size' | 'height' | 'bubbles';

/** One loop. 3 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
const RELEASE = 0.6;
/** How square the circuit is: 1 is an ellipse, lower is a rounder-cornered box. */
const SQUARE = 0.72;
/** The cold track runs inside the warm one, so the cold water slides beneath the warm band. */
const INNER = 0.8;
/** How the loop leans into space: the upwelling right side comes forward toward the viewer, the sinking left side recedes behind it, and the warm top band tips back above the near seafloor. */
const TURN_X = 0.3;
const TURN_Y = 0.35;

const sgnPow = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;

/** Both versions share one builder; `calm` is the reduced-motion one: the pulses ride slowly and nothing bubbles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const A = fx.p.size;
  const B = fx.p.height;
  const laps = calm ? 1 : Math.max(1, Math.round(fx.p.laps));
  const pulses = Math.max(1, Math.round(fx.p.pulses));
  const w = fx.p.width;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  /** A point of the circuit at t turns, round the loop counter-clockwise: warm across the top toward the left, sinking at the left, cold along the bottom, rising at the right. The loop leans in space: the rising right side and the cold bottom come forward toward the viewer, the sinking left side and the warm top tip back. */
  const circuit = (t: number, k = 1): Vec3 => {
    const x = k * A * sgnPow(Math.cos(TAU * t), SQUARE);
    const y = k * B * sgnPow(Math.sin(TAU * t), SQUARE);
    return [x, y, TURN_X * x - TURN_Y * y];
  };
  const end = fall(0.25, ease.out);
  const close = { size: keys([0, 1], [0.5, 0.8], [1, 0]), alpha: end };

  // ---- The warm surface band across the top, its swell running along it toward the sinking end.
  fx.ribbon({
    name: 'surface', width: (u) => 0.34 * fx.p.surface * (flat ? 1 : 0.9 + 0.1 * Math.sin(TAU * u * 2)) * (chunk > 1 ? 1.2 : 1),
    color: ['accent', 'primary'], glow: 0.7, segments: 40, taper: (s) => 0.25 + 0.75 * Math.sin(Math.PI * s) ** 0.6, close,
    path: (s, u) => {
      const t = 0.02 + 0.46 * s;
      const [x, y, z] = circuit(t);
      const wave = calm ? 0 : fx.p.swell * 0.08 * Math.sin(TAU * (s * 3 - u * 2));
      return [x, y + 0.12 * B + wave, z + wave * 1.4];
    },
  });
  // ---- The seafloor the cold water crawls along: a thin band with a low ridge in it.
  fx.ribbon({
    name: 'floor', width: 0.12 * w * (chunk > 1 ? 1.3 : 1), color: ['secondary', 'accent'], glow: 0.4, segments: 30,
    taper: (s) => 0.4 + 0.6 * Math.sin(Math.PI * s) ** 0.5, close,
    path: (s, u) => {
      const t = 0.5 + 0.5 * s;
      const [x] = circuit(t, INNER);
      const [, , z] = circuit(t, 1.15);
      const ripple = Math.sin(TAU * (s * 3 - (calm ? 0 : u * 2)));
      return [x, -B * 1.1 + (calm ? 0.08 : 0.1) * ripple + 0.1 * Math.exp(-(((s - 0.6) / 0.15) ** 2)),
        z + (calm ? 0.05 : 0.07) * ripple];
    },
  });

  // ---- The cold current: thin ribbons that sink at the left, crawl south under the warm band and rise at the right,
  // bright and blue at the head and deepening to indigo behind it. A whole number of laps per loop, so it closes.
  const len = (0.8 * fx.p.pulseLength) / pulses;
  for (let i = 0; i < pulses; i += 1) {
    const offset = i / pulses;
    fx.ribbon({
      name: 'current', width: 0.18 * w * (chunk > 1 ? 1.3 : 1), color: ['core', 'primary', 'secondary'], glow: 0.9, segments: 36,
      taper: (s) => Math.sin(Math.PI * clamp01(s * 0.92 + 0.04)) ** 0.7, close,
      // s = 1 is the head; the band trails behind it round the loop.
      path: (s, u) => circuit(offset + u * laps - (1 - s) * len, INNER),
    });
  }

  // ---- Where the cold water sinks at the left and rises at the right.
  const [sx, sy, sz] = circuit(0.5, INNER);
  const [ux, uy, uz] = circuit(0, INNER);
  const k = Math.sqrt(A / 2.4);
  fx.sprites({
    name: 'sinking', sprite: 'mote', rate: calm ? 0 : fx.p.bubbles * fx.intensity, life: [0.5, 1], from: { shape: 'disc', r: 0.3 * k, at: [sx, sy] },
    flight: { from3d: { shape: 'sphere', at: [sx, sy, sz], r: 0.3 * k }, dragZ: 1.2, flowZ: -0.4 },
    depthOffset: p => (p.r[3] - 0.5) * 1.1 * p.u - 0.45 * p.u,
    speed: [0.1, 0.4], gravity: 1.6, drag: 1.2, size: [0.07, 0.14], sizeOver: fall(0.3), alphaOver: keys([0, 0], [0.2, 1], [1, 0]),
    color: ['core', 'primary'], glow: 0.9, close: { size: keys([0, 1], [0.4, 0]) },
  });
  fx.sprites({
    name: 'upwelling', sprite: 'mote', rate: calm ? 0 : fx.p.bubbles * 0.8 * fx.intensity, life: [0.5, 1], from: { shape: 'disc', r: 0.3 * k, at: [ux, uy] },
    flight: { from3d: { shape: 'sphere', at: [ux, uy, uz], r: 0.3 * k }, dragZ: 1.2, flowZ: 0.4 },
    depthOffset: p => (p.r[3] - 0.5) * 1.1 * p.u + 0.45 * p.u,
    speed: [0.1, 0.4], gravity: -1.6, drag: 1.2, size: [0.07, 0.14], sizeOver: fall(0.3), alphaOver: keys([0, 0], [0.2, 1], [1, 0]),
    color: ['accent', 'core'], glow: 0.9, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('rain', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'water.ocean-science',
  title: 'Ocean conveyor',
  category: 'water',
  kind: 'trail',
  objects: ['surface', 'floor'],
  use: 'The slow loop of the ocean: a cold ribbon sinks, crawls under a warm surface band and rises again. Play it as a map or diagram overlay and stop it when the scene changes.',
  find: {
    en: ['ocean conveyor', 'ocean current', 'thermohaline circulation', 'deep water', 'current loop', 'sea current', 'tides', 'ocean science'],
    zh: ['洋流', '海洋环流', '温盐环流', '深海', '海流', '潮汐'],
  },
  events: ['weather.fog', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.7,
  extentMax: 3.9,
  source: 'ocean-science/great-loop-ribbon',
  params: {
    laps: { default: 1, min: 1, max: 3, about: 'Times the cold ribbons go round the loop in every 3 s; 3 is a fast current. Rounded to a whole number.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Cold ribbons riding the loop together. Rounded to a whole number.' },
    pulseLength: { default: 0.6, min: 0.3, max: 1.2, about: 'How much of the loop the cold ribbons cover: 0.3 short streaks, 1.2 long streams.' },
    width: { default: 1, min: 0.5, max: 2, about: 'Thickness of the cold ribbons and the seafloor line.' },
    surface: { default: 1, min: 0.5, max: 2, about: 'Thickness of the warm band across the top.' },
    swell: { default: 1, min: 0, max: 2.5, about: 'Height of the swell running along the warm band; 0 keeps it smooth.' },
    size: { default: 2.4, min: 1.6, max: 3.4, about: 'Half the width of the loop, in units.' },
    height: { default: 1.1, min: 0.7, max: 1.6, about: 'Half the height of the loop: how deep the cold water sinks, in units.' },
    bubbles: { default: 10, min: 0, max: 30, about: 'Bubbles per second sinking at the left and rising at the right; 0 for none.' },
  },
  variants: {
    oceanSwell: {
      about: 'A broad blue ocean swell rolls beneath a pale turquoise crest.',
      colors: ['#0586bc', '#063571', '#66e6ec'], speed: 0.72, scale: 1.18, glow: 0.2,
      params: { size: 3.4, height: 0.7, surface: 2, swell: 2.5, bubbles: 5, width: 2 },
      parts: { current: { off: true }, surface: { size: 3.6 }, floor: { size: 10, colors: ['#0875b4', '#063571', '#08589c'] } },
    },
    arctic: {
      about: 'A glacial loop of pale ice-blue ribbons, long and thin and slow.',
      colors: ['#7fd8ff', '#2a6fd6', '#e8fbff'], params: { pulseLength: 1.1, width: 0.6, laps: 1, pulses: 3 }, speed: 0.8,
    },
    tropic: {
      about: 'A warm turquoise and coral loop with a big lively swell, for a tropical current.',
      colors: ['#18d6b4', '#ff7a50', '#ffe08a'], params: { swell: 2.2, surface: 1.6, laps: 2 },
    },
    deep: {
      about: 'A heavy indigo loop with thick, slow ribbons and few bubbles, for the abyss.',
      colors: ['#4b3cff', '#1a1470', '#9a8cff'], params: { width: 1.8, pulses: 1, pulseLength: 1, bubbles: 3, swell: 0.3 }, speed: 0.7,
    },
    mini: {
      about: 'A compact loop for a corner of a map, with fast thin streaks and no bubbles.',
      params: { size: 1.6, height: 0.7, pulses: 3, pulseLength: 0.4, laps: 2, bubbles: 0 },
    },
    swift: {
      about: 'A racing current: three laps a loop, many short bright streaks.',
      params: { laps: 3, pulses: 4, pulseLength: 0.3, bubbles: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

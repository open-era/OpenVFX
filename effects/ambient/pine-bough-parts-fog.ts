import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { fogBank, pineSprig } from '../../shapes/pine-fog.ts';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const span = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));

function build(fx: Fx) {
  const { reach, opening, density, boughSize, needleCount, needleFall, drift, billow } = fx.p as Record<
    'reach' | 'opening' | 'density' | 'boughSize' | 'needleCount' | 'needleFall' | 'drift' | 'billow', number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const R = reach * k;
  const B = boughSize * k;
  const bw = R * 0.52;
  const bh = R * 0.35;
  const cy = R * 0.235;

  const phaseL = fx.rand.range(0, 1);
  const phaseB = fx.rand.range(0, 1);
  const solid = fx.look.solid > 0;

  // The bough swings through while the gap opens and the two banks roll apart.
  const sweep = (u: number) => ease.inOut(span(0.10, 0.58, u));
  const openAt = (u: number) => ease.outCubic(span(0.06, 0.44, u));
  const veilAt = (u: number) => {
    if (u < 0.16) return ease.outCubic(span(0, 0.16, u));
    if (u < 0.74) return 1;
    return 1 - ease.inOut(span(0.74, 0.97, u));
  };
  const growAt = (u: number) => 1 - ease.inOut(span(0.86, 1.0, u));
  const flowAt = (u: number) => drift * 2.4 * u;
  const showBough = (u: number) => ease.outCubic(span(0.06, 0.13, u)) * (1 - ease.inOut(span(0.56, 0.68, u)));
  const spinAt = (u: number) => 0.35 + (phaseB - 0.5) * 0.5 + 2.35 * sweep(u);

  for (const side of [-1, 1] as const) {
    const mirror = side < 0 ? 1 : -1;
    const phase = phaseL;
    fx.volume({
      name: 'fog', fallback: fogBank, material: 'smoke',
      color: 'secondary', color2: 'accent', color3: 'core',
      dur: D,
      pos: (u: number): [number, number] => [side * (R * 0.46 + openAt(u) * opening * 0.19 * R), cy],
      size: [(u: number) => bw * growAt(u), (u: number) => bh * growAt(u)],
      thickness: 0.9,
      density: (u: number) => (solid ? 1 : density * veilAt(u)),
      turbulence: billow,
      flow: (u: number) => drift * 0.5 * u,
      glow: 0.04,
      p: { mirror, phase, open: openAt, flow: flowAt, billow, veil: veilAt, density },
    });
  }

  // Mist torn loose and pushed aside in the air.
  const push = 0.45 + 0.7 * opening;
  const wispDir = Math.PI / 2 + (drift - 1) * 0.55;
  fx.field({
    name: 'wisps', sprite: 'puff', at: 0.08, emit: 0.84,
    count: Math.max(1, Math.round(80 * fx.intensity)),
    life: [0.6, 1.1],
    from3d: { shape: 'box', at: [0, 0.28 * R, 0], w: 1.0 * R, h: 0.34 * R, d: 0.5 * R },
    dir: wispDir, spread: 2.7, tilt: 0,
    speed: [0.6 * k * push, 1.75 * k * push], drag: 1.4,
    gravity: -0.38 * k, dragZ: 1.4,
    size: [0.13 * k, 0.26 * k], aspect: [0.85, 1.25],
    rot: [-0.6, 0.6], spin: [-0.9, 0.9],
    sizeOver: keys([0, 0.45], [0.25, 1], [0.68, 1.1], [1, 0.85]),
    alphaOver: keys([0, 0], [0.12, 1], [0.58, 0.85], [1, 0]),
    flow: { strength: 0.42 * billow, scale: 0.7, scroll: 0.8, z: 0.12 },
    color: ['primary', 'accent', 'core'],
    glow: 0.14,
  });

  // Needles shed by the bough, tumbling down through the cleared gap.
  fx.field({
    name: 'needles', sprite: 'shard', at: 0.14, emit: 0.7,
    count: Math.max(1, Math.round(needleCount * fx.intensity)),
    life: [0.65, 1.05],
    from3d: { shape: 'box', at: [0, 0.30 * R, 0], w: 1.0 * R, h: 0.4 * R, d: 0.5 * R },
    dir: Math.PI / 2, spread: 2.6, tilt: 0.2,
    speed: [0.35 * k, 1.5 * k], drag: 1.35,
    gravity: needleFall * k, dragZ: 1.35,
    size: [0.036 * k, 0.062 * k], aspect: [3.2, 5.0],
    rot: [-3.1, 3.1], spin: [-4.5, 4.5],
    sizeOver: keys([0, 1], [0.72, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 1], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: 0.25,
  });

  // The pine bough: a fan of needle cones on a short twig, turning as it pushes the mist apart.
  const boughPos: [number, number, number] = [0, 0.20, 0.46];
  const boughY = 0.5 * boughPos[1] + 0.866 * boughPos[2];
  fx.mesh({
    name: 'bough', geometry: 'spikes', dur: D, pos: boughPos,
    count: 14, radius: (u: number) => 0.05 * B * showBough(u),
    size: (u: number) => 1.0 * B * showBough(u),
    tilt: 1.2, rot: u => spinAt(u), variation: 0.5,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.2, emissive: 0.04,
    fallback: {
      shape: pineSprig,
      spec: {
        name: 'bough', dur: D, pos: [0, boughY], rot: u => spinAt(u),
        size: (u: number) => 1.05 * B * showBough(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { spread: 1.08, phase: phaseB },
      },
    },
  });
  fx.mesh({
    name: 'bough', geometry: 'spikes', dur: D, pos: boughPos,
    count: 8, radius: (u: number) => 0.12 * B * showBough(u),
    size: (u: number) => 0.72 * B * showBough(u),
    tilt: 1.34, rot: u => spinAt(u) + 0.14, variation: 0.5,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.2, emissive: 0.04,
    fallback: 'none',
  });
  fx.mesh({
    name: 'bough', geometry: 'column', dur: D, pos: boughPos,
    count: 1, size: (u: number) => 1.15 * B * showBough(u),
    tilt: 1.5, rot: u => spinAt(u), variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.25, emissive: 0.03,
    fallback: 'none',
  });

  // Bright motes drifting up through the newly cleared air.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.42, emit: 0.62,
    count: Math.max(1, Math.round(20 * fx.intensity)),
    life: [0.7, 1.3],
    from3d: { shape: 'box', at: [0, 0.32 * R, 0.05 * R], w: 0.5 * R, h: 0.36 * R, d: 0.3 * R },
    dir: Math.PI / 2, spread: 2.6, tilt: 0.25,
    speed: [0.12 * k, 0.55 * k], drag: 0.8,
    gravity: -0.34 * k, dragZ: 0.8,
    size: [0.03 * k, 0.06 * k], aspect: [0.85, 1.15],
    rot: [-0.5, 0.5], spin: [-0.6, 0.6],
    sizeOver: keys([0, 0.35], [0.28, 1], [1, 0.75]),
    alphaOver: keys([0, 0], [0.18, 1], [0.6, 0.9], [1, 0]),
    flow: { strength: 0.3 * billow, scale: 0.5, scroll: 1.1, z: 0.2 },
    color: ['core', 'primary', 'accent'],
    glow: 0.75,
  });

  fx.sound('wind', { at: 0.2, volume: 0.45, pitch: 0.9 });
  fx.sound('sweep', { at: 0.45, volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.pine-bough-parts-fog',
  category: 'ambient',
  title: 'Pine bough parting fog',
  use: 'Play on a pine bough in a low mist bank when it swings through, pushes the fog apart and sheds needles into the cleared gap.',
  find: {
    en: ['pine needles part the fog', 'pine bough sweeps mist aside', 'pine branch clears low fog', 'needles push mist apart', 'pine bough parts the mist'],
    zh: ['松针拨开雾气', '松枝扫开低雾', '松针分开雾霭', '树枝拨开薄雾', '松枝穿过雾'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 2.8,
  extent: 2.95,
  extentMax: 3.85,
  center: [0, 0.55],
  kind: 'fog',
  objects: ['bough'],
  elemental: true,
  params: {
    reach: { default: 2.4, min: 1.8, max: 3.1, about: 'Half-span of the fog bank in units.' },
    opening: { default: 0.9, min: 0.5, max: 1.25, about: 'How wide the parted gap opens through the mist.' },
    density: { default: 0.95, min: 0.55, max: 1.3, about: 'Thickness and coverage of the mist.' },
    boughSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the pine bough and its needle fan.' },
    needleCount: { default: 95, min: 40, max: 200, about: 'Number of pine needles shed into the gap.' },
    needleFall: { default: 2.4, min: 1, max: 3, about: 'How fast the shed needles fall.' },
    drift: { default: 1, min: 0.4, max: 1.9, about: 'How fast the mist rolls and drifts.' },
    billow: { default: 0.8, min: 0.35, max: 1.35, about: 'How much the mist billows and curls.' },
  },
  variants: {
    deepMist: {
      about: 'A slow, heavy cold mist closes reluctantly around a pale branch.',
      colors: ['#9cc6dc', '#37567c', '#cff0ef', '#ffffff'],
      speed: 0.82,
      params: { density: 1.24, billow: 0.55, drift: 0.55, opening: 0.8, needleCount: 70, needleFall: 1.8 },
    },
    gust: {
      about: 'A brisk gust whips a wide clearing through thin mist as needles fly.',
      speed: 1.22,
      params: { opening: 1.22, billow: 1.25, drift: 1.7, needleCount: 190, needleFall: 2.9, boughSize: 1.12 },
    },
    sunlit: {
      about: 'Thin golden morning mist parts gently to a warm glow.',
      colors: ['#ffd27a', '#a5613a', '#fff1c2', '#ffffff'],
      params: { density: 0.68, billow: 0.5, drift: 0.75, opening: 1.08, needleCount: 55 },
    },
    sprig: {
      about: 'A close, compact sprig with dense needles opens a narrow path.',
      scale: 0.72,
      params: { reach: 1.9, boughSize: 1.28, opening: 0.66, needleCount: 46, billow: 0.95, drift: 0.9 },
    },
  },
  build,
});

import { defineEffect, ease, ramp, TAU } from '../../core/index.ts';
import { ciliaMembrane } from '../../shapes/cilia-membrane.ts';

type FxB = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Params = Record<
  'count' | 'length' | 'thickness' | 'bend' | 'curl' | 'wavelength' | 'swells' | 'heading' | 'patch' | 'motes',
  number
>;

// One builder for the full-motion and the reduced-motion play: a patch of hair-like cilia standing on a cell
// membrane, each strand bending in a metachronal wave that ripples across the patch.
function bed(fx: FxB, calm: boolean) {
  const { count, length, thickness, bend, curl, wavelength, swells, heading, patch, motes } = fx.p as Params;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(count));
  const wx = Math.cos(heading);
  const wz = Math.sin(heading);
  const ax = -wz;
  const az = wx;
  const lam = Math.max(0.6, wavelength);
  const kw = TAU / lam;
  const sw = calm ? 1 : Math.max(1, Math.round(swells));
  const amp = bend * (calm ? 0.4 : 1);
  const rest = curl * (calm ? 0.85 : 1);
  const R = patch * k;
  const spin = fx.rand.angle();
  const close = { size: ramp(1, 0, ease.in), alpha: ramp(1, 0, ease.in) };

  // Contact pad on the floor: the membrane the cilia stand on, with the wave crests sweeping across it.
  const padSize = (R / 0.86) * 1.04;
  fx.shape(ciliaMembrane, {
    name: 'membrane',
    space: 'ground',
    rot: -heading,
    size: padSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.1,
    p: {
      radius: 0.86,
      lam: lam * 0.86 / Math.max(0.05, R),
      width: 0.105,
      travel: u => u * sw,
      bow: 0.3 * (R / 1),
      ripple: calm ? 0.5 : 1,
    },
    close,
  });

  // Cilia roots spread over the patch in a sunflower spiral, each strand standing up in space and bending in the
  // wave direction, with a small sideways beat so every tip traces a tilted arc in three dimensions.
  for (let i = 0; i < n; i++) {
    const frac = (i + 0.5) / n;
    const rr = R * Math.sqrt(frac) * fx.rand.range(0.84, 1.06);
    const a = i * 2.399963229728653 + spin + fx.rand.range(-0.2, 0.2);
    const rx = rr * Math.cos(a);
    const rz = rr * Math.sin(a);
    const L = length * k * fx.rand.range(0.82, 1.16);
    const th = thickness * k * fx.rand.range(0.82, 1.14);
    const lag = fx.rand.range(-0.34, 0.34);
    const restI = rest * fx.rand.range(0.7, 1.25);
    const drift = fx.rand.range(0.16, 0.28) * (calm ? 0.5 : 1);
    const ph0 = kw * (rx * wx + rz * wz) + lag;
    fx.ribbon({
      name: 'cilia',
      segments: 12,
      width: th,
      taper: s => 1.04 - 0.76 * s,
      path: (s, u) => {
        const ph = ph0 - TAU * sw * u - 1.75 * s;
        const c = Math.cos(ph);
        const w = c >= 0 ? c : c * 0.55;
        const lean = restI + amp * w;
        const bump = Math.sin(ph - 0.6) * drift * s;
        const off = L * s ** 1.55;
        const x = rx + off * (lean * wx + bump * ax);
        const z = rz + off * (lean * wz + bump * az);
        const y = L * (s - (0.34 * Math.abs(lean) + 0.18 * Math.abs(bump)) * s ** 2.1);
        return [x, y, z] as [number, number, number];
      },
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: 0.5,
      close,
    });
  }

  // Fluid motes lifted off the membrane between the strands, drifting slowly upward through the patch in depth.
  const nm = Math.max(0, Math.round(motes));
  if (nm > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count: nm * fx.intensity,
      life: [0.5, 1.0],
      emit: 1.0,
      from3d: { shape: 'box', w: 1.7 * R, h: 0.5 * k, d: 1.7 * R, at: [0, 0.34 * k, 0] },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.12 * k, 0.34 * k],
      gravity: -0.18 * k,
      drag: 0.8,
      size: [0.034 * k, 0.072 * k],
      sizeOver: u => Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.03)) * (1 - 0.12 * u),
      color: ['core', 'primary', 'accent'],
      glow: 0.62,
      flow: { strength: 0.16 * k, scale: 0.5 * k, scroll: 0.9, z: 0.15 },
      close,
    });
  }

  fx.sound('water', { loop: true, volume: 0.14, pitch: 0.85 });
  fx.sound('whoosh', { loop: true, volume: 0.07, pitch: 0.68 });
}

export default defineEffect({
  id: 'nature.cilia-wave',
  title: 'Cilia swaying in waves',
  category: 'nature',
  use: 'Place on a microscopic cell surface, slime patch or fluid bed when the tiny hairs sway in a passing wave.',
  find: {
    en: ['cilia swaying in waves', 'cilia beat wave', 'microscopic cilia waving', 'cell surface hairs in a wave', 'mucociliary wave', 'tiny hairs swaying'],
    zh: ['纤毛随波摆动', '纤毛波浪', '细胞表面纤毛', '纤毛摆动', '微小毛状物波动'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2,
  extentMax: 2.9,
  center: [0, 0.55],
  kind: 'wave',
  objects: [],
  params: {
    count: { default: 12, min: 5, max: 14, about: 'Number of cilia strands standing on the membrane.' },
    length: { default: 1, min: 0.6, max: 1.35, about: 'Length of each cilium from its root, in effect units.' },
    thickness: { default: 0.15, min: 0.08, max: 0.22, about: 'Width of a cilium at its root before it tapers.' },
    bend: { default: 0.38, min: 0.12, max: 0.6, about: 'How far a cilium tip leans with the passing wave, as a share of its length.' },
    curl: { default: 0.16, min: 0.04, max: 0.34, about: 'Resting curve of the tips between waves.' },
    wavelength: { default: 1.9, min: 0.9, max: 3.8, about: 'Distance between crests across the patch, in effect units; shorter values put neighbouring cilia out of step.' },
    swells: { default: 1, min: 1, max: 3, about: 'Wave crests that sweep across the patch in each period.' },
    heading: { default: 0.32, min: -0.7, max: 0.9, about: 'Direction the wave travels across the floor, in radians from rightward toward the viewer.' },
    patch: { default: 1, min: 0.65, max: 1.3, about: 'Radius of the membrane patch the cilia stand on.' },
    motes: { default: 22, min: 0, max: 40, about: 'Fluid motes lifted off the membrane; 0 for none.' },
  },
  variants: {
    gentle: {
      about: 'A slow, shallow ripple that barely leans the cilia; use for a quiet fluid bed.',
      speed: 0.7,
      colors: ['#5fd0ff', '#163a6b', '#b8f0ff', '#f4ffff'],
      params: { bend: 0.2, wavelength: 2.9, swells: 1, motes: 12, curl: 0.12 },
    },
    surf: {
      about: 'A strong fast swell that lays the whole patch over and lifts a cloud of motes.',
      speed: 1.4,
      colors: ['#39e0d0', '#103b66', '#ffe37a', '#f4fffd'],
      params: { bend: 0.56, swells: 2, wavelength: 1.3, motes: 38, length: 1.22, thickness: 0.15 },
    },
    thicket: {
      about: 'A dense carpet of short thick cilia packed tight in a close, brisk ripple.',
      colors: ['#d9a44b', '#4a2b62', '#ffe2a8', '#fff7e0'],
      params: { count: 14, length: 0.72, thickness: 0.17, patch: 1.26, curl: 0.28, wavelength: 1.1, swells: 2, motes: 14 },
    },
    bare: {
      about: 'A still, calm bed with no motes in the fluid, showing just the membrane and swaying cilia.',
      colors: ['#8b6bff', '#231a5c', '#d7c6ff', '#ffffff'],
      params: { motes: 0, swells: 1, bend: 0.28, curl: 0.2 },
    },
  },
  build(fx) { bed(fx, false); },
  reduced(fx) { bed(fx, true); },
});

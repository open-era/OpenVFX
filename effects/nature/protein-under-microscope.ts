import { defineEffect, fade, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { microscopeField, microscopeReticle, proteinFold, proteinHaze, slidePool } from '../../shapes/protein-under-microscope.ts';

type Knob = 'radius' | 'amplitude' | 'sway' | 'tilt' | 'motes' | 'moteSize' | 'haze' | 'drift';

/** One slow breath of the molecule: compact fold to open strand and back. */
const PERIOD = 8;
const RELEASE = 0.9;
/** Half-size of the microscope's illuminated field in effect units. */
const FIELD = 2.02;

/**
 * Shared builder: the full slow-motion observation and its calm reduced-motion version.
 * The chain is designed in 3D (eight residues folded in space, slowly turned and
 * projected with perspective) and the field is also populated in depth: suspended
 * motes fill a 3D sphere, tagged flares drift beside the eyepiece plane, a lit pool
 * lies on the slide in ground space and a volumetric cytoplasm haze surrounds it.
 */
function specimen(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { radius, amplitude, sway, tilt, motes, moteSize, haze, drift } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const phase = fx.rand.angle();
    const ph2 = fx.rand.range(0, TAU);
    const amp = amplitude * (calm ? 0.4 : 1);
    const sw = sway * (calm ? 0.28 : 1);
    const dr = drift * (calm ? 0.3 : 1);
    const r0 = radius * k;
    const shut = { size: (u: number) => Math.pow(Math.max(0, 1 - u / 0.82), 1.7) };

    // 1. The round lit field of view down the eyepiece.
    fx.shape(microscopeField, {
      name: 'fieldLight', size: FIELD,
      color: 'accent', color2: 'secondary', color3: 'primary',
      alpha: 0.92, glow: flat ? 0.1 : 0.2,
      p: { rings: 2.4, phase: (u) => ph2 + 1.3 * Math.sin(TAU * u), bloom: 0.7 },
      close: shut,
    });

    // 2. Condenser light focused on the glass slide beneath the specimen (ground contact).
    fx.shape(slidePool, {
      name: 'slidePool', space: 'ground', pos: [0, -0.1],
      size: [1.46, 0.88],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.28,
      alpha: 0.9,
      p: { ring: (u) => 0.63 + 0.04 * Math.sin(TAU * u), width: 0.065, bloom: calm ? 0.4 : 0.7 },
      close: shut,
    });

    // 3. Translucent cytoplasm haze around the molecule: a volume with its ordinary cloud fallback.
    fx.volume({
      name: 'cytoplasm', ...materialShape('water'), fallback: proteinHaze,
      pos: [0, 0.04],
      size: [
        (u: number) => FIELD * (0.86 + 0.03 * Math.sin(TAU * u)),
        (u: number) => FIELD * (0.72 + 0.03 * Math.cos(TAU * u)),
      ],
      thickness: 0.85, density: (u) => 0.3 + 1.1 * haze * (0.9 + 0.1 * Math.sin(TAU * u)),
      turbulence: calm ? 0.26 : 0.6, flow: calm ? 0.1 : 0.26,
      alpha: (u) => (0.14 + 0.24 * haze) * (0.92 + 0.08 * Math.sin(TAU * u + 0.7)),
      glow: 0.16,
      p: {
        swell: (u) => 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(TAU * u)),
        light: (u) => 2.35 + 0.5 * Math.sin(TAU * u + 0.9),
        relief: 1,
      },
      close: shut,
    });

    // 4. The protein itself: a folded chain of residues turning in depth and unfolding slowly.
    fx.shape(proteinFold, {
      name: 'protein', size: (u) => r0 * 1.66 * (1 + 0.025 * Math.sin(TAU * u)),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.22,
      p: {
        unfold: (u) => amp * (0.5 - 0.5 * Math.cos(TAU * u)),
        yaw: (u) => phase + sw * Math.sin(TAU * u),
        tilt,
        bead: 0.16,
        blend: 0.125,
        phase: ph2 / TAU,
        swell: (u) => 0.22 + 0.42 * amp * Math.sin(TAU * u + 1.2),
      },
      close: shut,
    });

    // 5. Buffer motes suspended through a volume around the specimen (3D spray, projected in 2D).
    fx.field({
      name: 'buffer', sprite: 'mote',
      rate: motes * fx.intensity * (pixel ? 0.6 : 1),
      life: [2, 4],
      from: { shape: 'disc', r: 0.9 * k },
      from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.9 * k },
      speed: [0.25 * dr, 0.85 * dr], drag: 0.16,
      flow: { strength: calm ? 0.02 : 0.07, scale: 0.62, scroll: calm ? 0.08 : 0.3, z: calm ? 0.01 : 0.03 },
      size: [moteSize * 0.6, moteSize * 1.25],
      sizeOver: fade(0.1, 0.3),
      color: ['accent', 'core', 'primary'],
      alphaOver: fade(0.12, 0.34),
      glow: 0.62,
      close: shut,
    });

    // 6. A few bright tagged flares in front of and behind the molecule, drifting in depth.
    const tagCount = Math.max(3, Math.round(7 * Math.min(2, fx.intensity) * (pixel ? 0.6 : 1)));
    fx.sprites({
      name: 'tags', sprite: 'flare', count: tagCount, life: PERIOD,
      from: { shape: 'disc', r: 0.95 * k },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.95 * k }, dragZ: 0.2, flowZ: calm ? 0.008 : 0.05 },
      speed: [0.04 * dr, 0.35 * dr], drag: 0.25,
      size: [0.08 * k, 0.135 * k], aspect: 1,
      sizeOver: fade(0.12, 0.34),
      color: ['accent', 'core', 'primary'],
      alphaOver: fade(0.16, 0.42),
      glow: 0.8,
      close: shut,
    });

    // 7. The eyepiece graticule: measuring ring, gapped crosshair and ticks. (Object part.)
    fx.shape(microscopeReticle, {
      name: 'reticle', size: FIELD * 0.985,
      color: 'primary', color2: 'accent', glow: 0.2,
      p: { gap: 0.2 + radius * 0.34 },
      close: shut,
    });

    fx.sound('hum', { loop: true, pitch: calm ? 0.72 : 0.8, volume: calm ? 0.16 : 0.2 });
  };
}

export default defineEffect({
  id: 'nature.protein-under-microscope',
  title: 'Protein under microscope',
  category: 'nature',
  use: 'Play over a slide or specimen viewer as a magnified protein slowly unfolds and refolds in the round microscope field.',
  find: {
    en: ['slow motion protein under microscope', 'protein folding under microscope', 'magnified protein changing shape', 'protein conformation slow motion', 'microscope slide protein loop'],
    zh: ['显微镜下慢动作蛋白质', '蛋白质折叠显微', '显微镜下蛋白质变形', '慢动作蛋白质分子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.12,
  kind: 'deform',
  objects: ['reticle'],
  params: {
    radius: { default: 0.94, min: 0.7, max: 1.14, about: 'Half-size of the folded protein molecule in effect units.' },
    amplitude: { default: 0.72, min: 0.25, max: 1, about: 'How far the chain unfolds into an open strand during each slow breath.' },
    sway: { default: 0.6, min: 0.15, max: 0.95, about: 'How far the molecule turns in depth over one breath, in radians.' },
    tilt: { default: 0.42, min: 0.18, max: 0.68, about: 'Viewing angle of the molecule out of the eyepiece plane, in radians.' },
    motes: { default: 26, min: 10, max: 48, about: 'Buffer motes drifting through the field per second.' },
    moteSize: { default: 0.05, min: 0.028, max: 0.08, about: 'Half-size of a suspended buffer mote in effect units.' },
    haze: { default: 0.55, min: 0.2, max: 0.9, about: 'Thickness and brightness of the glowing cytoplasm haze.' },
    drift: { default: 0.1, min: 0.02, max: 0.18, about: 'Outward drift speed of the suspended motes in units per second.' },
  },
  variants: {
    unfolded: {
      about: 'The chain stretches into a long open strand that barely folds back, turning slowly.',
      speed: 0.85,
      params: { amplitude: 1, tilt: 0.28, sway: 0.4, haze: 0.4 },
    },
    fluorescent: {
      about: 'Bright fluorescent labels and a dense green cytoplasm glow around a compact folding molecule.',
      colors: ['#4dffb8', '#0c5a48', '#fff6a8', '#eafff2'],
      speed: 0.8,
      params: { radius: 0.84, amplitude: 0.45, haze: 0.9, motes: 44, moteSize: 0.062 },
    },
    slowFocus: {
      about: 'A calm, high-contrast eyepiece view with fewer, smaller motes and a slow turn in depth.',
      speed: 0.55,
      params: { motes: 12, moteSize: 0.038, haze: 0.3, sway: 0.9, amplitude: 0.9, drift: 0.05 },
    },
    stained: {
      about: 'A violet stained slide shows a smaller, tighter molecule in deep purple light with no graticule.',
      colors: ['#b48cff', '#3d1f7a', '#ff9ee8', '#fff0ff'],
      params: { radius: 0.76, amplitude: 0.5, tilt: 0.54, motes: 34 },
      parts: { reticle: { off: true } },
    },
  },
  build: specimen(false),
  reduced: specimen(true),
});

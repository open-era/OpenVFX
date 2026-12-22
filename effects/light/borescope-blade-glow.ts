import { bump, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  borescopeCasing,
  borescopeProbeArm,
  borescopeProbeHalo,
  borescopeSweepArc,
} from '../../shapes/light-borescope-blade-glow.ts';

type Params =
  | 'haloRadius'
  | 'sweepPeriod'
  | 'rimTint'
  | 'casingRadius'
  | 'bladeCount'
  | 'arcLength'
  | 'dustRate'
  | 'glintRate';

// 3D-first: the turbine casing and its sweeping light stand upright in space as a fixed assembly (not a
// camera-facing card). The casing plate is yawed slightly in the scene, and the sweep arc, optical halo and fibre
// probe ride on parallel depth planes just proud of its face; dust and glints launch through a 3D sphere around the
// bore and fan through depth. Flat 2D hosts ignore the facing and depth and keep the original drawing exactly.
/** Facing normal of the turbine plane in effect axes (right, up, toward the viewer): yawed left and leaning back. */
const FACE: [number, number, number] = [-0.18, -0.10, 1];
const CARD_Z = 0;
const ARC_Z = 0.06;
const HALO_Z = 0.13;
const PROBE_Z = 0.21;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * A thin fibre-optic borescope probe glows white at its tip inside a dark curved turbine casing.
 * As the tip turns smoothly around the bore, its halo sweeps across the curved metal and blades,
 * leaving a bright curved arc that fades behind it.
 */
function buildBorescope(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const casingR = fx.p.casingRadius * k;
  const quad = casingR / 0.72;
  const blades = Math.round(fx.p.bladeCount);
  const turns = calm ? 0 : Math.max(1, Math.round(fx.p.sweepPeriod));
  const phase = fx.rand.next();
  const rimTint = fx.p.rimTint;
  const arcLen = fx.p.arcLength;
  const haloR = Math.min(0.40, 0.24 * fx.p.haloRadius);

  // Sequenced release curves: first the sweeping light, halo and probe shut off cleanly inside the full casing
  // (e = 0..0.38), then the turbine casing itself closes shut (e = 0.24..0.58) so nothing ever floats detached.
  const closeBody = {
    size: keys([0, 1], [0.24, 1], [0.58, 0]),
    alpha: flat ? keys([0, 1], [0.58, 1], [0.62, 0]) : keys([0, 1], [0.58, 0]),
  };
  const closeBand = {
    size: keys([0, 1], [0.24, 1], [0.44, 0.62], [0.50, 0]),
    alpha: flat ? keys([0, 1], [0.38, 1], [0.42, 0]) : keys([0, 1], [0.42, 0]),
    p: { width: keys([0, 1], [0.36, 0]) },
  };
  const closeParticles = {
    size: keys([0, 1], [0.38, 0]),
    ...(flat ? {} : { alpha: keys([0, 1], [0.40, 0]) }),
  };

  // ---- 1. Dark curved turbine casing shroud, rotor hub, and radial compressor blades catching live rim sheen.
  fx.shape(borescopeCasing, {
    name: 'turbineCasing',
    pos: [0, 0, CARD_Z],
    facing: FACE,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.34,
    close: closeBody,
    p: {
      radius: 0.72,
      blades,
      turns,
      phase,
      rimTint,
      arcLen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Bright curved arc sweeping along the inner turbine metal and fading behind the turning probe tip.
  const arcW = (flat ? 0.115 : 0.125) * Math.sqrt(chunk);
  fx.shape(borescopeSweepArc, {
    name: 'sweepArc',
    pos: [0, 0, ARC_Z],
    facing: FACE,
    size: quad,
    color: 'accent',
    color2: 'primary',
    color3: fx.recoloured('sweepArc', true) ? 'primary' : 'core',
    glow: 0.72,
    close: closeBand,
    p: {
      radius: 0.61,
      width: arcW,
      turns,
      phase,
      arcLen,
      rimTint,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Sweeping circular optical halo cast by the probe tip across the curved casing and blades.
  const haloRingW = (flat ? 0.088 : 0.095) * Math.sqrt(chunk);
  fx.shape(borescopeProbeHalo, {
    name: 'probeHalo',
    pos: [0, 0, HALO_Z],
    facing: FACE,
    size: quad,
    color: 'accent',
    color2: 'primary',
    color3: fx.recoloured('probeHalo', true) ? 'primary' : 'core',
    glow: 0.78,
    close: closeBand,
    p: {
      orbitR: 0.56,
      haloR,
      turns,
      phase,
      rimTint,
      width: haloRingW,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Thin flexible fibre-optic probe arm entering from the casing port and glowing white at its tip.
  const probeW = (flat ? 0.056 : 0.044) * Math.sqrt(chunk);
  fx.shape(borescopeProbeArm, {
    name: 'fibreProbe',
    pos: [0, 0, PROBE_Z],
    facing: FACE,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: fx.recoloured('fibreProbe', true) ? 'primary' : 'core',
    glow: 0.45,
    close: closeBand,
    p: {
      orbitR: 0.56,
      portR: 0.67,
      width: probeW,
      turns,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Fine drifting turbine bore dust catching the sweeping probe light (max life 0.5 s divides 2 s period).
  if (fx.p.dustRate > 0) {
    fx.sprites({
      name: 'dustGlitter',
      sprite: 'mote',
      rate: fx.p.dustRate * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'disc', r: casingR * 0.74 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: casingR * 0.74 }, tilt: 0.5, dragZ: 1.8, flowZ: 0.08 },
      dir: -Math.PI * 0.5,
      spread: 2.2,
      speed: calm ? [0.06, 0.16] : [0.14, 0.36],
      gravity: 1.5,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.1, freq: 2.4 },
      size: flat ? (pixel ? [0.052, 0.072] : [0.044, 0.064]) : [0.05, 0.088],
      sizeOver: bump(0.35),
      ...(flat ? {} : { alphaOver: bump(0.35) }),
      color: fx.recoloured('dustGlitter', true) ? ['primary', 'accent'] : ['core', 'primary', 'accent'],
      glow: 0.85,
      close: closeParticles,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.45 + 0.55 * p.u),
    });
  }

  // ---- 6. Specular blade-edge star glints winking along the swept inner casing wall (max life 0.5 s divides 2 s).
  if (fx.p.glintRate > 0) {
    fx.sprites({
      name: 'edgeGlints',
      sprite: 'flare',
      rate: fx.p.glintRate * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'ring', r: casingR * 0.84 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: casingR * 0.84 }, tilt: 0.4, dragZ: 3.0, flowZ: 0.06 },
      speed: calm ? [0.04, 0.10] : [0.10, 0.28],
      orbit: calm ? 0 : [0.35, 0.75],
      drag: 3.0,
      gravity: 0.55,
      size: flat ? [0.066, 0.105] : [0.072, 0.13],
      sizeOver: bump(0.32),
      ...(flat ? {} : { alphaOver: bump(0.32) }),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.4, 2.4],
      color: fx.recoloured('edgeGlints', true) ? ['primary', 'secondary'] : ['core', 'accent', 'secondary'],
      glow: 0.95,
      close: closeParticles,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.40 + 0.50 * p.u),
    });
  }

  // ---- 7. Dynamic inspection light, quiet looping hum, and soft shutoff click.
  fx.light({
    name: 'probeHalo',
    color: 'primary',
    radius: casingR * (1.5 + 0.65 * fx.p.haloRadius),
    intensity: (0.95 + 0.55 * rimTint) * fx.intensity,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  fx.sound('charge', { loop: true, pitch: 0.78, volume: 0.2 });
  fx.sound('pop', { when: 'stop', pitch: 1.25, volume: 0.35 });
}

export default defineEffect({
  id: 'light.borescope-blade-glow',
  title: 'Borescope Blade Glow',
  category: 'light',
  kind: 'sweep',
  objects: ['turbineCasing', 'fibreProbe'],
  use: 'Play for an engine inspection, optical scanner or mechanical probe loop: a glowing white fibre probe turns inside a dark turbine casing, sweeping a bright halo and fading arc across the blades.',
  find: {
    en: ['borescope', 'fibre probe', 'turbine casing', 'blade glow', 'halo sweep', 'bright arc', 'inspection light', 'compressor'],
    zh: ['内窥镜', '光纤探头', '涡轮机匣', '叶片光晕', '扫描弧光'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  attack: 0.16,
  extent: 1.68,
  // At max casingRadius (1.68) and haloRadius (1.65), quad reaches 2.33 units cleanly inside 2.45.
  extentMax: 2.45,
  source: 'borescope-blade-glow/fibre-probe-halo-sweep',
  params: {
    haloRadius: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Radius of the glowing inspection halo cast by the fibre-probe tip across the curved turbine metal.',
    },
    sweepPeriod: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Complete revolutions the turning probe tip sweeps per 2 s loop (1 slow, 3 brisk); rounded to a whole number.',
    },
    rimTint: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Strength of the tinted rim sheen caught along the curved turbine casing and blade edges as the halo passes.',
    },
    casingRadius: {
      default: 1.18,
      min: 0.78,
      max: 1.68,
      about: 'Radius of the circular dark turbine casing cutaway in units.',
    },
    bladeCount: {
      default: 9,
      min: 5,
      max: 14,
      about: 'Number of radial compressor blades spaced around the turbine rotor; rounded to a whole number.',
    },
    arcLength: {
      default: 1.0,
      min: 0.4,
      max: 1.65,
      about: 'Angular span of the bright curved arc trailing and fading behind the turning probe tip.',
    },
    dustRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine turbine dust specks per second catching the sweeping probe light; 0 for none.',
    },
    glintRate: {
      default: 8,
      min: 0,
      max: 20,
      about: 'Specular star glints per second winking along the curved blades and casing rim; 0 for none.',
    },
  },
  variants: {
    coldXenon: {
      about: 'A crisp ice-white xenon inspection light inside gunmetal blades with a broad halo and abundant glints.',
      colors: ['#cfefff', '#2e4a66', '#67d4ff', '#ffffff'],
      params: { haloRadius: 1.45, rimTint: 1.5, arcLength: 1.45, glintRate: 16 },
    },
    hotStageAmber: {
      about: 'A warm amber high-pressure turbine inspection with dense blades, rich rim tint and drifting grit.',
      colors: ['#ffd68a', '#5c3b2e', '#ff8b38', '#fff8e6'],
      params: { bladeCount: 13, rimTint: 1.7, dustRate: 24, sweepPeriod: 2 },
    },
    rapidScan: {
      about: 'A fast three-turn borescope sweep with a tight emerald spotlight, long fading arc and no dust.',
      colors: ['#9effd6', '#1e4d45', '#34f5a8', '#f2fff9'],
      params: { sweepPeriod: 3, haloRadius: 0.7, arcLength: 1.6, dustRate: 0, glintRate: 14 },
      parts: { dustGlitter: { off: true } },
    },
    tightPort: {
      about: 'A compact narrow-bore inspection scaled down for small turbines with fewer blades and quiet audio.',
      scale: 0.74,
      params: { casingRadius: 0.85, bladeCount: 6, haloRadius: 0.75, dustRate: 6, glintRate: 4 },
      volume: 0.6,
      pitch: 1.2,
    },
    seismicArc: {
      about: 'A bright golden seismic arc sweeps through flecks of grit and fades to an amber tail.',
      colors: ['#ffdc64', '#a54a24', '#fa5a12', '#ffffff'],
      glow: 1.5,
      intensity: 1.25,
      params: { casingRadius: 1.22, arcLength: 1.65, rimTint: 1.75, dustRate: 12, glintRate: 0 },
      parts: {
        turbineCasing: { off: true },
        fibreProbe: { off: true },
        probeHalo: { off: true },
        dustGlitter: { size: 1.45 },
      },
    },
  },
  build(fx) {
    buildBorescope(fx, false);
  },
  reduced(fx) {
    buildBorescope(fx, true);
  },
});

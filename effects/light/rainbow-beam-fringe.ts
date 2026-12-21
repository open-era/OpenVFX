import { bump, defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { fringeBeam, fringePool, rainbowBeam, rainbowPool } from '../../shapes/rainbow-beam-fringe.ts';

type Control = 'beamWidth' | 'beamHeight' | 'beamOpacity' | 'fringeWidth' | 'fringeTurns' | 'fringeStrength' | 'poolDepth' | 'shimmer' | 'dust';

// Two seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so stepped loops never stutter.
const PERIOD = 2;
// Seconds the cone, fringe and pool take to close away on stop().
const RELEASE = 0.45;
// Outer radius of the floor fringe ring in its quad's uv units (keeps the quad edge clear).
const OUTER_UVR = 0.88;
// Share of the base radius at the top rig of the cone.
const TOP_RATIO = 0.22;

/** Shared builder; `calm` is reduced motion: softer shimmer wave, calmer dust flow. */
function make(fx: Fx<Control>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.beamWidth * (1 + 0.12 * (k - 1));
  const H = fx.p.beamHeight;
  const spread = fx.p.fringeWidth;
  const turns = fx.p.fringeTurns;
  const strength = fx.p.fringeStrength;
  const shimmer = calm ? fx.p.shimmer * 0.35 : fx.p.shimmer;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // The fringe extends `spread` times the local beam half-width beyond each cone wall; at the base that is
  // W * (1 + spread), which also sizes the floor ring around the pool.
  const outerBase = W * (1 + spread);
  const hx = outerBase + 0.12;
  const cy = H * 0.5;
  const narrowClose = keys([0, 1], [0.82, 0]);
  const closeAlpha = flat ? keys([0, 1], [0.82, 1], [0.84, 0]) : keys([0, 1], [0.7, 0.85], [0.9, 0]);

  // ---- 1. The light shaft of the cone: soft glow gather at the floor in soft themes, crisp shaft and rails flat.
  fx.shape(rainbowBeam, {
    name: 'beam', pos: [0, cy], size: [hx, H * 0.5],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.30 : 0, alpha: 1,
    p: { baseW: W, topRatio: TOP_RATIO, height: H, fill: fx.p.beamOpacity, rim: 1, topFade: 0.64, shimmer },
    close: { p: { narrow: narrowClose }, alpha: closeAlpha },
  });

  // ---- 2. Rainbow dispersion fringe tracing both cone walls: wraps down the beam and meets the floor ring.
  fx.shape(fringeBeam, {
    name: 'fringe', pos: [0, cy], size: [hx, H * 0.5],
    color: 'accent', color2: 'secondary', color3: 'primary',
    glow: soft ? 0.46 : 0, alpha: 1,
    p: { baseW: W, topRatio: TOP_RATIO, height: H, spread, turns, strength, shimmer },
    close: { p: { narrow: narrowClose }, alpha: closeAlpha },
  });

  // ---- 3. Floor pool and the rainbow ring wrapping its rim (ground space, so both lie flat in 3D).
  const poolQuad = outerBase / OUTER_UVR;
  const poolY = poolQuad * fx.p.poolDepth;
  const R_IN = OUTER_UVR / (1 + spread);
  fx.shape(rainbowPool, {
    name: 'pool', space: 'ground', pos: [0, 0], size: [poolQuad, poolY],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.34 : 0, alpha: 1,
    p: { radius: R_IN, fill: Math.min(0.8, fx.p.beamOpacity + 0.12), shimmer },
    close: { size: keys([0, 1], [0.8, 0]) },
  });
  fx.shape(fringePool, {
    name: 'fringe', space: 'ground', pos: [0, 0], size: [poolQuad, poolY],
    color: 'accent', color2: 'secondary', color3: 'primary',
    glow: soft ? 0.42 : 0, alpha: 1,
    p: { inner: R_IN, outer: OUTER_UVR, turns, strength, shimmer },
    close: { size: keys([0, 1], [0.8, 0]) },
  });

  // ---- 4. Dust motes drifting in the beam volume (3D box source deeper along the view axis), slow buoyant lift.
  const dustRate = fx.p.dust * fx.intensity;
  if (dustRate > 0.05) {
    // Motes fill the beam volume: a planar box for the flat view and a 3D sphere inside the cone for a floor view.
    const flowZ = calm ? 0.015 : 0.04;
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dustRate, life: [1.4, 1.85],
      from: { shape: 'box', w: W * 1.15, h: H * 0.55, at: [0, H * 0.30] },
      flight: { from3d: { shape: 'sphere', at: [0, H * 0.30, 0], r: W * 0.55 }, tilt: 0.12, dragZ: 1.2, flowZ },
      speed: [0.02, 0.10], drag: 1.2, gravity: -0.10,
      wobble: { amp: calm ? 0.015 : 0.05, freq: 0.8 },
      size: [0.06, 0.12], sizeOver: bump(0.42), alphaOver: fade(0.15, 0.28),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.42, 0]) },
    });
  }

  // ---- 5. Light cast by the pool on the stage, lifting cleanly on stop().
  fx.light({
    name: 'pool', pos: [0, 0.4], color: 'primary', radius: W * 3.0 + 1.0,
    intensity: (u) => 1.25 + 0.07 * Math.sin(u * Math.PI * 2),
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });

  // Soft lamp hum while the beam plays, a prism shimmer on arrival, and a closing shimmer on stop().
  fx.sound('hum', { loop: true, pitch: 0.82, volume: 0.16 });
  fx.sound('shimmer', { at: 0.02, pitch: 1.04, volume: 0.26 });
  fx.sound('shimmer', { when: 'stop', pitch: 0.86, volume: 0.18 });
}

export default defineEffect({
  id: 'light.rainbow-beam-fringe',
  title: 'Rainbow beam fringe',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Place on a floor spot under a ceiling rig when a prism or lens splits the spotlight: a rainbow dispersion fringe traces both edges of the beam and wraps around the floor pool.',
  find: {
    en: ['rainbow fringe', 'chromatic aberration beam', 'prism spotlight', 'dispersion fringe', 'rainbow edge spotlight', 'spectral beam', 'prism light cone', 'rainbow spotlight'],
    zh: ['彩虹边缘光束', '棱镜聚光灯', '色散光晕', '光谱聚光锥', '彩虹聚光', '炫彩光柱', '彩色边缘聚光'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.55,
  center: [0, 1.9],
  // At beamWidth 2.1, beamHeight 5.4 and fringeWidth 0.7 the fringe base reaches 3.57 units to each side and
  // the top of the cone reaches 5.4 above the floor, 3.5 above the fixed centre [0, 1.9].
  extentMax: 4.1,
  params: {
    beamWidth: { default: 1.25, min: 0.55, max: 2.1, about: 'Radius of the spotlight cone and floor pool at the base, in units.' },
    beamHeight: { default: 3.8, min: 2.4, max: 5.4, about: 'Height of the falling light cone above the origin, in units.' },
    beamOpacity: { default: 0.45, min: 0.2, max: 0.8, about: 'Strength of the interior light shaft, or the width of the solid shaft in flat styles.' },
    fringeWidth: { default: 0.5, min: 0.2, max: 0.75, about: 'Radial width of the rainbow fringe outside each cone wall, as a share of the local beam half-width.' },
    fringeTurns: { default: 1.0, min: 0.5, max: 2.5, about: 'Number of full spectral sweeps across the fringe width and pool ring.' },
    fringeStrength: { default: 1.0, min: 0.25, max: 1.8, about: 'Brightness and opacity of the rainbow fringe.' },
    poolDepth: { default: 0.42, min: 0.26, max: 0.75, about: 'Depth of the floor pool ellipse relative to its width.' },
    shimmer: { default: 0.5, min: 0.0, max: 1.0, about: 'Amplitude of the slow brightness wave travelling down the beam and around the ring (0 holds still).' },
    dust: { default: 28, min: 0, max: 56, about: 'Dust motes drifting in the beam volume per second, 0 for none.' },
  },
  variants: {
    prism: {
      about: 'A bold wide spectrum fans out from a broad beam, like a strong prism splitting the spotlight.',
      colors: ['#ff4f7b', '#7a5cff', '#4fe3ff'],
      params: { beamWidth: 1.5, beamOpacity: 0.36, fringeWidth: 0.62, fringeTurns: 1.0, fringeStrength: 1.25, shimmer: 0.7 },
    },
    subtle: {
      about: 'A clean stage beam with a thin, gentle rainbow edge and only a few drifting motes.',
      params: { beamOpacity: 0.34, fringeWidth: 0.22, fringeStrength: 0.7, shimmer: 0.25, dust: 8 },
    },
    stainedGlass: {
      about: 'A tall narrow shaft with a doubled spectrum and a shallow bright floor pool.',
      params: { beamWidth: 0.95, beamHeight: 4.9, beamOpacity: 0.52, fringeWidth: 0.5, fringeTurns: 1.5, fringeStrength: 1.15, poolDepth: 0.32, dust: 30 },
    },
    laser: {
      about: 'A tight bright beam with dense spectral turns and no dust at all.',
      params: { beamWidth: 0.62, beamHeight: 4.4, beamOpacity: 0.66, fringeWidth: 0.28, fringeTurns: 2.0, fringeStrength: 1.35, poolDepth: 0.28, dust: 0 },
    },
    moonlit: {
      about: 'A cool pale beam with a soft pastel fringe and slow shimmer over sparse motes.',
      colors: ['#cfe4ff', '#7fa8ff', '#e6c8ff'],
      params: { beamOpacity: 0.32, fringeWidth: 0.42, fringeStrength: 0.85, shimmer: 0.85, dust: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

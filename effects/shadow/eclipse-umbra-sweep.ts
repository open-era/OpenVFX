import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { eclipseSunRim, eclipseUmbra } from '../../shapes/eclipse-umbra-sweep.ts';

type Params = 'breadth' | 'length' | 'soft' | 'scallop' | 'depth' | 'angle' | 'speed' | 'rim' | 'wake' | 'dust';

const DURATION = 1.9;
const START = 0.04;

/** Shared builder for the racing and calm (reduced-motion) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const breadth = fx.p.breadth;
  const length = fx.p.length;
  const soft = fx.p.soft;
  const scallop = fx.p.scallop;
  const depth = fx.p.depth;
  const angle = fx.p.angle;
  const speed = fx.p.speed;
  const rimSize = fx.p.rim;
  const wake = fx.p.wake;
  const dust = fx.p.dust;

  const softTheme = fx.look.edge > 0.2;
  const seed = fx.rand.next();
  const phase = fx.rand.range(-0.16, 0.16);

  const sweepDur = calm ? DURATION - 0.08 : Math.min(DURATION - 0.2, 1.15 / speed);
  const glide = (u: number): number => (calm ? 0.5 : clamp01(u) * 0.78 + 0.22 * ease.inOut(clamp01(u)));
  // Quick swell-in, hold, quick collapse, so the shadow enters and leaves with nothing left behind.
  const env = (u: number): number => {
    if (calm) {
      if (u < 0.16) return ease.outCubic(u / 0.16);
      if (u < 0.82) return 1;
      return Math.max(0, 1 - ease.in((u - 0.82) / 0.18));
    }
    if (u < 0.09) return ease.outCubic(u / 0.09);
    if (u < 0.86) return 1;
    return Math.max(0, 1 - ease.in((u - 0.86) / 0.14));
  };
  const grow = (u: number): number => {
    const e = env(u);
    return e * (0.5 + 0.5 * e);
  };

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const travel = 0.4 + 0.9 * length;
  const sx = (length / 0.74) * k;
  const sy = (breadth / 0.7696) * k;
  const trackX = (u: number): number => travel * (2 * glide(u) - 1) * cosA;
  const trackY = (u: number): number => travel * (2 * glide(u) - 1) * sinA;

  // ---- 1. The broad lunar umbra racing across the ground, feathered behind.
  // It reads dark in every theme; a recoloured play (or part) hands the body over to its own colour instead.
  const umbraRole: Role = fx.recoloured('umbra') ? 'secondary' : 'dark';
  fx.shape(eclipseUmbra, {
    name: 'umbra',
    at: START,
    dur: sweepDur,
    space: 'ground',
    pos: (u) => [trackX(u), trackY(u)],
    size: [(u) => sx * grow(u), (u) => sy * grow(u)],
    rot: angle,
    color: umbraRole,
    color2: 'accent',
    color3: 'primary',
    glow: softTheme ? 0.35 : 0,
    p: { depth, soft, scallop, seed },
  });

  // ---- 2. The sunlit diamond ring hugging the shadow's leading edge.
  fx.shape(eclipseSunRim, {
    name: 'sunRim',
    at: START,
    dur: sweepDur,
    space: 'ground',
    pos: (u) => [trackX(u), trackY(u)],
    size: [(u) => sx * grow(u), (u) => sy * grow(u)],
    rot: angle,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: softTheme ? 0.85 : 0,
    p: { open: (u) => env(u), width: rimSize, bead: rimSize },
  });

  // ---- 3. Warm sunset band wrapping the shadow's trailing rim, brightest at the rear centre.
  const arcHalf = 0.95 + 0.35 * wake;
  const arcR = 0.78 + 0.05 * wake;
  const arcPath = (s: number, u: number): [number, number] => {
    const t = clamp01(s);
    const th = Math.PI + phase + (2 * t - 1) * arcHalf;
    const lx = Math.cos(th) * sx * arcR;
    const ly = Math.sin(th) * sy * 1.04 * arcR;
    const cx = trackX(u);
    const cy = trackY(u);
    return [cx + lx * cosA - ly * sinA, cy + lx * sinA + ly * cosA];
  };
  const wakeW = breadth * (0.18 + 0.11 * wake) * k;
  fx.ribbon({
    name: 'twilight',
    at: START,
    dur: sweepDur,
    space: 'ground',
    path: arcPath,
    width: (u) => wakeW * env(u),
    taper: (s) => Math.pow(Math.sin(clamp01(s) * Math.PI), 0.7),
    color: ['secondary', 'accent', 'primary', 'core', 'primary', 'accent', 'secondary'],
    alpha: 1,
    glow: softTheme ? 0.8 : 0,
    segments: 24,
  });

  // ---- 4. Dust and cloud wisps lifted off the ground in 3D and streaming in the shadow's wake.
  const dustCount = Math.round(520 * dust * fx.intensity);
  if (dustCount > 0) {
    fx.field({
      name: 'dust',
      sprite: 'puff',
      space: 'ground',
      at: START + (calm ? 0 : sweepDur * 0.02),
      emit: calm ? sweepDur * 0.4 : sweepDur * 0.45,
      count: dustCount,
      life: calm ? [0.45, 0.75] : [0.32, 0.68],
      from3d: { shape: 'box', w: 1.8, h: 5.0, d: 0.55, at: [calm ? 0 : -2.2, 0, 0.35] },
      dir: 0,
      spread: 0.26,
      tilt: 0.1,
      speed: calm ? [0.1, 0.3] : [5.0, 9.0],
      gravityZ: calm ? -0.15 : -0.5,
      drag: calm ? 1.4 : 0.85,
      dragZ: 0.9,
      size: [0.18, 0.42],
      sizeOver: keys([0, 0.55], [0.2, 1], [1, 0.85]),
      aspect: [0.8, 1.3],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 0.95], [0.6, 0.62], [1, 0]),
      glow: softTheme ? 0.5 : 0,
      flow: { strength: calm ? 0.04 : 0.22, z: 0.08, scale: 0.9, scroll: 0.8 },
    });
  }

  fx.feel({ shake: calm ? 0.03 : 0.08 });
  fx.sound('whoosh', { at: START + sweepDur * 0.12, pitch: calm ? 0.62 : 0.85, volume: 0.5 });
  fx.sound('wind', { at: START, volume: calm ? 0.2 : 0.3 });
}

export default defineEffect({
  id: 'shadow.eclipse-umbra-sweep',
  title: 'Racing eclipse shadow',
  category: 'shadow',
  use: 'Place across the ground where a fast lunar eclipse shadow sweeps over the earth as a wide dark omen.',
  find: {
    en: ['eclipse shadow racing across earth', 'lunar shadow sweeping the ground', 'total eclipse umbra sweep', 'moon shadow racing over earth', 'solar eclipse shadow band'],
    zh: ['日食阴影掠过大地', '月影横扫地面', '日全食本影', '月球阴影疾驰'],
  },
  events: ['spawn', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 5.0,
  extentMax: 6.2,
  kind: 'shadow',
  objects: [],
  params: {
    breadth: { default: 2.2, min: 1.6, max: 3.0, about: 'Half-width of the shadow across the ground.' },
    length: { default: 2.4, min: 1.5, max: 2.8, about: 'Half-length of the shadow along its track.' },
    soft: { default: 0.5, min: 0.12, max: 1, about: 'Feathering of the trailing penumbra.' },
    scallop: { default: 0.5, min: 0, max: 1, about: 'Waviness of the shadow edge; 0 for a smooth oval.' },
    depth: { default: 1, min: 0.55, max: 1.5, about: 'Depth of the umbra and its inner cloud mottling.' },
    angle: { default: -0.14, min: -0.42, max: 0.42, about: 'Tilt of the shadow track in radians.' },
    speed: { default: 1, min: 0.72, max: 1.7, about: 'How fast the shadow races across the ground.' },
    rim: { default: 1, min: 0.5, max: 1.7, about: 'Size of the sunlit diamond-ring flare ahead of the umbra.' },
    wake: { default: 1, min: 0.3, max: 1.7, about: 'Length and strength of the warm twilight band behind the shadow.' },
    dust: { default: 0.85, min: 0, max: 1.4, about: 'How thick the lifted dust is; 0 for none.' },
  },
  variants: {
    totality: {
      about: 'A slow, huge total eclipse: a deep wide umbra with a blazing diamond ring and a long glowing rim.',
      colors: ['#ffc46b', '#241d52', '#ff7a4a'],
      params: { breadth: 2.6, length: 2.7, soft: 0.85, depth: 1.35, speed: 0.78, rim: 1.45, wake: 1.35, scallop: 0.65, dust: 1.05 },
    },
    glancing: {
      about: 'A narrow, fast penumbra grazes past with a slim flare and almost no dust.',
      colors: ['#9fe8ff', '#123044', '#4ab8d8'],
      params: { breadth: 1.65, length: 1.6, soft: 0.22, speed: 1.55, angle: 0.26, rim: 0.62, wake: 0.4, dust: 0, scallop: 0.25 },
    },
    bloodMoon: {
      about: 'A heavy blood-amber shadow drags a broad copper rim across the ground.',
      colors: ['#ff5a3c', '#3a0d1c', '#ffb05e'],
      params: { breadth: 2.5, length: 2.6, soft: 0.65, depth: 1.3, scallop: 0.95, speed: 0.85, rim: 1.15, wake: 1.5, dust: 1.2, angle: -0.3 },
    },
    dustVeil: {
      about: 'A hazy pale oval shadow raises a thick cloud of dust under a muted rim.',
      colors: ['#d8e6f2', '#2c3344', '#8fa8bf'],
      params: { breadth: 2.4, length: 2.3, soft: 1, scallop: 0.15, depth: 0.75, speed: 0.95, rim: 0.7, wake: 0.7, dust: 1.4, angle: 0.16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

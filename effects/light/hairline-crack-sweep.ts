import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crackSweep } from '../../shapes/hairline-crack-sweep.ts';

type Params = 'radius' | 'band' | 'trail' | 'tilt' | 'cracks' | 'fork' | 'glints' | 'crossing';

const DURATION = 2.0;
const ASPECT = 0.72; // depth of the floor patch over its half-span

// Five crack clusters across the floor in patch coordinates: x, depth and the number of arms.
const CLUSTERS: readonly (readonly [number, number, number])[] = [
  [-0.58, -0.30, 3],
  [-0.32, 0.34, 2],
  [0.0, -0.12, 3],
  [0.33, 0.28, 2],
  [0.62, -0.26, 3],
];

const smooth = (x: number): number => ease.smooth(clamp01(x));

/** Shared builder for the full sweep and its calm reduced-motion version, so parts and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, band, trail, tilt, cracks, fork, glints, crossing } = fx.p;
  const R = radius * Math.sqrt(fx.intensity);
  const floor = [R, R * ASPECT] as const;
  const cross = calm ? 0.94 : crossing;
  const bandEff = band * (calm ? 1.35 : 1);
  const trailEff = trail * (calm ? 1.15 : 1);
  const seed = fx.rand.next();
  const env = calm
    ? keys([0, 0], [0.07, 1], [0.9, 1], [0.985, 0], [1, 0])
    : keys([0, 0], [0.04, 1], [0.86, 1], [0.985, 0], [1, 0]);
  // The front travels across the floor in patch units (one patch radius is 1).
  const front = calm
    ? (u: number): number => -1.12 + 2.24 * clamp01(u / 0.94)
    : (u: number): number => -1.16 + 2.32 * smooth(u / cross);
  // When the bar reaches a patch point, so the 3D ridges and flecks wake with the light.
  const arrivalU = (xUv: number, yUv: number): number => {
    const target = xUv - tilt * yUv;
    if (calm) return clamp01(((target + 1.12) / 2.24) * 0.94);
    const s = clamp01((target + 1.16) / 2.32);
    const t = 0.5 - Math.sin(Math.asin(Math.min(1, Math.max(-1, 1 - 2 * s))) / 3);
    return clamp01(t * cross);
  };
  const optics = { front, band: bandEff, trail: trailEff, tilt, scale: cracks, fork, seed, env };
  const fadeOut = keys([0, 1], [0.95, 1], [0.985, 0], [1, 0]);

  // 1. The bar of light raking across the floor.
  fx.shape(crackSweep, {
    name: 'sweep', space: 'ground', dur: DURATION, size: floor, alpha: fadeOut,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: calm ? 0.36 : 0.46,
    p: { ...optics, pass: 0 },
  });

  // 2. The hairline crack web the bar uncovers.
  fx.shape(crackSweep, {
    name: 'cracks', space: 'ground', dur: DURATION, size: floor, alpha: fadeOut,
    color: 'core', color2: 'accent', color3: 'primary', glow: calm ? 0.72 : 0.86,
    p: { ...optics, pass: 1 },
  });

  // 3. Raised 3D crack ridges, one batch per cluster, growing as the light arrives.
  // 4. Flecks of light thrown off each cluster where the bar passes.
  const ridgeLen = R * 0.28;
  const growAt = calm ? 0.17 : 0.1;
  const shrinkAt = calm ? 0.74 : 0.78;
  for (let i = 0; i < CLUSTERS.length; i++) {
    const [xu, yu, arms] = CLUSTERS[i] as readonly [number, number, number];
    const cx = xu + fx.rand.range(-0.055, 0.055);
    const cy = yu + fx.rand.range(-0.065, 0.065);
    const px = cx * R;
    const py = cy * R * ASPECT;
    const at = arrivalU(cx, cy) * DURATION;
    const dur = Math.max(0.28, DURATION - at);
    const armN = Math.max(1, Math.round(arms * fx.intensity));
    const turn = fx.rand.range(0, Math.PI * 2);
    fx.mesh({
      name: 'ridges', geometry: 'cracks', at, dur,
      pos: [px, py, 0.002], radius: R * 0.035, count: armN, rot: turn, variation: 0.46,
      size: (u) => ridgeLen * ease.outCubic(clamp01(u / growAt)) * (1 - smooth((u - shrinkAt) / 0.19)),
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.68, emissive: 0.5, fallback: 'none',
    });
    const sparkN = Math.max(1, Math.round(5 * glints * (calm ? 0.7 : 1) * fx.intensity));
    fx.sprites({
      name: 'glints', sprite: 'spark', at: Math.min(at + 0.03, DURATION - 0.5), dur: 0.5, emit: 0.06,
      count: sparkN, life: [0.2, 0.42], from: { shape: 'disc', r: R * 0.1, at: [px, py] },
      flight: { from3d: { shape: 'sphere', at: [px, 0.05, -py], r: R * 0.07 }, tilt: 0.34, dragZ: 0.7, flowZ: 0.06 },
      speed: [0.3, 1.1 * (calm ? 0.75 : 1)], drag: 1.6,
      size: [0.028, 0.062], aspect: [1.3, 2.4], spin: [-6, 6],
      sizeOver: (u) => 0.55 + 0.45 * (1 - u),
      alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  // 5. Fine dust hanging in the beam over the floor.
  const dustN = Math.max(8, Math.round(70 * glints * fx.intensity));
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.05, emit: 1.05, count: dustN,
    from3d: { shape: 'box', at: [0, 0.2, 0], w: R * 1.6, h: 0.42, d: R * ASPECT * 0.9 },
    from: { shape: 'box', w: R * 1.6, h: R * ASPECT * 0.5, at: [0, 0] },
    life: [0.5, 0.85], speed: [0.04, 0.22], drag: 1.1, tilt: 0.3,
    size: [0.022, 0.048], sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: keys([0, 0], [0.22, 0.9], [0.65, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.7,
  });

  // 6. A soft light on the ground that follows the bar's passage.
  const centerT = arrivalU(0, 0);
  fx.light({
    name: 'sweep', at: 0, dur: DURATION, color: 'primary', radius: R * 1.15, pos: [0, 0],
    intensity: keys(
      [0, 0], [Math.max(0.02, centerT * 0.5), 0.12], [Math.max(0.08, centerT), 1],
      [Math.min(0.97, centerT + 0.35), 0.28], [0.998, 0],
    ),
  });

  fx.sound('sweep', { at: 0.03, volume: 0.5, pitch: calm ? 0.86 : 0.96 });
  fx.sound('shimmer', { at: Math.max(0.2, centerT * DURATION), volume: 0.28, pitch: 1.08 });
  fx.sound('sparkle', { at: Math.max(0.4, 0.82 * cross * DURATION), volume: 0.22, pitch: 1.22 });
}

export default defineEffect({
  id: 'light.hairline-crack-sweep',
  title: 'Sweeping light over hairline cracks',
  category: 'light',
  use: 'Place at the centre of a dark floor or panel to sweep a bar of light across it and uncover glowing hairline cracks.',
  find: {
    en: ['sweeping light revealing hairline cracks', 'light sweep over cracks', 'searchlight on cracked floor', 'hidden cracks revealed by light', 'scan bar reveals fracture lines'],
    zh: ['扫光显出细微裂缝', '光束扫过裂纹', '光照显出隐藏裂纹', '扫描光扫过裂缝'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.6,
  elemental: true,
  kind: 'sweep',
  objects: [],
  params: {
    radius: { default: 2.8, min: 1.9, max: 3.4, about: 'Half the span of floor the light crosses.' },
    band: { default: 0.3, min: 0.14, max: 0.55, about: 'Width of the bright leading bar of light in floor radii.' },
    trail: { default: 0.32, min: 0.14, max: 0.8, about: 'How far the wake and the crack glow linger behind the bar, in floor radii.' },
    tilt: { default: 0.16, min: -0.42, max: 0.42, about: 'Slant of the light bar across the floor.' },
    cracks: { default: 2.1, min: 1.3, max: 3.2, about: 'Density of the hairline crack web across the floor.' },
    fork: { default: 0.65, min: 0.12, max: 1, about: 'Strength of the finer branching crack web; 0.12 leaves only a few short forks.' },
    glints: { default: 0.9, min: 0.35, max: 1.6, about: 'Amount of dust and flecks of light lifted off the cracks.' },
    crossing: { default: 0.66, min: 0.5, max: 0.78, about: 'Share of the play the bar takes to cross the floor.' },
  },
  variants: {
    amberDawn: {
      about: 'A broad golden bar sweeps slowly over warm dust and soft glowing fissures.',
      colors: ['#ffc46b', '#5a3a1e', '#ffe6ae', '#fff8e4'],
      params: { band: 0.46, trail: 0.58, crossing: 0.76, tilt: 0.26, glints: 1.25 },
      speed: 0.85,
    },
    moonScan: {
      about: 'A thin cold white-blue scan bar leaves a long faint afterglow on thin cracks.',
      colors: ['#9fd8ff', '#20324f', '#cfeeff', '#f4fbff'],
      params: { band: 0.16, trail: 0.72, crossing: 0.58, tilt: -0.18, cracks: 2.6, glints: 0.5 },
      speed: 1.1,
    },
    faultLine: {
      about: 'A fast near-vertical bar ignites a dense web of heavy branching fractures.',
      colors: ['#ff6b8a', '#3a1626', '#ffd0dc', '#fff2f6'],
      params: { band: 0.2, trail: 0.24, tilt: 0.04, cracks: 2.9, fork: 1, crossing: 0.52, glints: 0.65 },
      speed: 1.25,
    },
    lantern: {
      about: 'A dim warm handheld light crosses slowly, picking out a few wide cracks and many motes.',
      colors: ['#ffb057', '#3c2a1a', '#ffd995', '#fff4dc'],
      params: { radius: 2.3, band: 0.38, trail: 0.5, crossing: 0.76, cracks: 1.5, glints: 1.4 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

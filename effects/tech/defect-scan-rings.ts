import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { defectFlare, scanWarpRings } from '../../shapes/defect-scan-rings.ts';

type Param = 'reach' | 'rings' | 'thickness' | 'bend' | 'flawSize' | 'flawDist' | 'motes' | 'pace';

const DURATION = 1.9;
/** Azimuth of the flaw from the scanner on the ground, before the seed's small turn. */
const FLAW_AZ = 0.42;

function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, rings, thickness, bend, flawSize, flawDist, motes, pace } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const ringCount = Math.max(1, Math.round(rings));
  const R = reach * k;
  const seed = fx.rand;

  // Place the flaw on the floor ahead of the scanner and give its fault direction a seeded side.
  const az = FLAW_AZ + seed.range(-0.1, 0.1);
  const side = seed.sign();
  const ux = Math.cos(az);
  const uy = Math.sin(az);
  const fdir = az + seed.range(-0.14, 0.14);
  const tx = Math.cos(fdir);
  const ty = Math.sin(fdir);
  const wx = ux * flawDist * k;
  const wy = uy * flawDist * k;
  const flawR = flawSize * k;
  const bendX = bend * k * (0.92 * ux - 0.32 * side * uy);
  const bendY = bend * k * (0.92 * uy + 0.32 * side * ux);
  const crackDir = fdir;

  // The leading ring follows ease.out from r0; find the moment it reaches the flaw, and the time it sweeps out.
  // The calm build starts part-way out and glides slower, so reduced motion sees the same rings with less travel.
  const r0 = calm ? 0.35 : 0;
  const rspan = 1 - r0;
  const ringDur = calm ? Math.min(DURATION, 1.85 / pace) : Math.min(DURATION, 1.55 / pace);
  const ratio = clamp01((flawDist / reach - r0) / rspan);
  const hitAt = (1 - Math.sqrt(Math.max(0, 1 - ratio))) * ringDur;
  const flareDur = Math.max(0.35, Math.min(0.98, DURATION - hitAt - 0.08));

  // ---- 1. Expanding scan rings on the ground, jogging sideways along the fault as they cross the flaw.
  fx.shape(scanWarpRings, {
    name: 'rings', space: 'ground', dur: ringDur, size: R + (thickness * 1.8 + 0.03) * k,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.85,
    p: {
      radius: (u) => R * (r0 + rspan * ease.out(u)),
      width: thickness * k,
      gap: (R * 0.55) / Math.max(2, ringCount),
      rings: ringCount,
      bendX, bendY, tx, ty,
      wk: flawR * 2.0,
      wr: flawR * 0.85,
      wx, wy,
      gain: keys([0, 0], [0.04, 1], [0.84, 1], [1, 0]),
      trail: 0.17 * R,
    },
  });

  // ---- 2. The flaw itself: a jagged glowing fissure on the ground that flares and throws a small rebound ripple.
  fx.shape(defectFlare, {
    name: 'flare', space: 'ground', at: hitAt, dur: flareDur, pos: [wx, wy], rot: crackDir,
    size: flawR * 3,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.7,
    p: {
      gain: keys([0, 0], [0.06, 1], [0.22, 0.9], [0.6, 0.52], [1, 0]),
      ripple: (u) => ease.outCubic(clamp01(u)),
      rgain: calm ? 0 : keys([0, 0], [0.04, 0.95], [0.4, 0.55], [0.85, 0], [1, 0]),
      thick: flawR * 0.22,
      rwidth: flawR * 0.16,
      len: flawR * 1.7,
      pool: flawR * 1.15,
    },
  });

  // ---- 3. Solid crack ridges on the floor under the glowing fissure, growing in as the pulse hits.
  fx.mesh({
    name: 'flaw', at: hitAt, dur: Math.min(1.05, DURATION - hitAt - 0.06), geometry: 'cracks',
    count: 1, pos: [wx, wy, 0.02 * k], radius: 0, rot: crackDir + seed.range(-0.12, 0.12),
    size: (u) => flawR * 1.7 * keys([0, 0.45], [0.16, 1], [0.72, 0.95], [1, 0.5])(u),
    erode: (u) => keys([0, 0], [0.52, 0], [1, 1])(u),
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.3, emissive: 0.06,
    variation: 0.3, fallback: 'none',
  });

  // ---- 4. Sparks and grit lifted out of the flaw in space as the leading ring hits it.
  fx.sprites({
    name: 'motes', at: hitAt, emit: 0.06, sprite: 'spark',
    count: Math.max(3, Math.round(motes * fx.intensity)),
    from: { shape: 'disc', r: flawR * 0.35, at: [wx, wy] },
    flight: { from3d: { shape: 'sphere', at: [wx, wy, flawR * 0.25], r: flawR * 0.35 }, tilt: 0.55, dragZ: 1.4 },
    dir: Math.PI / 2, spread: 2.4,
    speed: [0.9 * k, 2.6 * k], gravity: 4.2, drag: 1.5,
    life: [0.35, 0.68], size: [0.05 * k, 0.1 * k], aspect: [1.6, 3],
    rot: 'velocity', spin: [-2, 2],
    sizeOver: keys([0, 0.6], [0.14, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  fx.sound('sweep', { volume: 0.42, pitch: 1.15 });
  fx.sound('tick', { at: hitAt, volume: 0.55, pitch: 0.75 });
}

export default defineEffect({
  id: 'tech.defect-scan-rings',
  title: 'Defect scan rings',
  category: 'tech',
  use: 'Play at a floor scanner as its pulse sweeps outward and its rings bend locally where they cross a flaw in the surface.',
  find: {
    en: [
      'scan rings warp at defect',
      'expanding scan rings bending at a flaw',
      'ground scan pulse over a crack',
      'scanner rings kinking on a fault',
      'defect-finding scan rings',
    ],
    zh: ['扫描环在缺陷处弯折', '地面扫描环遇到裂缝弯曲', '探测缺陷的扩散扫描环', '扫描脉冲遇到断层'],
  },
  events: ['enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 3.15,
  extentMax: 4.32,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    reach: { default: 2.8, min: 2.4, max: 3.8, about: 'Radius the leading scan ring reaches at the end, in units.' },
    rings: { default: 3, min: 1, max: 5, about: 'Number of expanding scan rings; 1 for a single leading ring.' },
    thickness: { default: 0.15, min: 0.11, max: 0.24, about: 'Full thickness of the leading scan ring line in units.' },
    bend: { default: 0.45, min: 0.12, max: 0.85, about: 'How far a ring bends aside as it crosses the flaw, in units.' },
    flawSize: { default: 0.34, min: 0.2, max: 0.56, about: 'Radius of the flaw mark and of the patch where rings bend, in units.' },
    flawDist: { default: 1.45, min: 0.9, max: 1.9, about: 'Distance of the flaw from the scanner on the ground, in units.' },
    motes: { default: 16, min: 4, max: 30, about: 'Number of sparks thrown up when the leading ring reaches the flaw.' },
    pace: { default: 1, min: 0.65, max: 1.4, about: 'Scan speed: higher reaches the flaw sooner and finishes the sweep earlier.' },
  },
  variants: {
    deepProbe: {
      about: 'A slow, wide deep probe whose thick rings bend hard around a large flaw.',
      colors: ['#7cf7ff', '#1e5a8a', '#ffd166'],
      params: { reach: 3.7, rings: 4, thickness: 0.2, bend: 0.8, flawSize: 0.5, flawDist: 1.8, pace: 0.72, motes: 22 },
    },
    microCheck: {
      about: 'A quick tight check with thin rings over a small hairline flaw close to the scanner.',
      colors: ['#9dff5c', '#1a5a2a', '#eaffd0'],
      params: { reach: 2.45, rings: 2, thickness: 0.115, bend: 0.22, flawSize: 0.22, flawDist: 0.95, pace: 1.35, motes: 6 },
    },
    faultBurst: {
      about: 'A heavy pulse jars a long fault open and throws a fountain of sparks.',
      colors: ['#ffb347', '#7a3b10', '#fff3c4'],
      params: { reach: 3.3, rings: 2, thickness: 0.22, bend: 0.85, flawSize: 0.55, flawDist: 1.25, motes: 30, pace: 1.1 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});

import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { pyramidStone, pyramidWater } from '../../shapes/pyramid-reflection.ts';

type Params = 'span' | 'depth' | 'waveAmp' | 'waveFreq' | 'direction' | 'reflectStrength'
  | 'rippleSource' | 'ringReach' | 'glitter' | 'foamFringe' | 'courses';

/** How a closed layer folds back toward the waterline and fades over the release. */
const SHUT = keys([0, 1], [0.50, 0.55], [0.86, 0], [1, 0]);

function reflectingPool(fx: Fx<Params>, calm: boolean) {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const cycles = calm ? 1 : 2;
  const span = p.span * k;
  const depth = p.depth * k;
  const waveAmp = p.waveAmp * k * (calm ? 0.55 : 1);
  const waveFreq = p.waveFreq;
  const direction = p.direction;
  const reflectStrength = p.reflectStrength;
  const rippleSource = p.rippleSource;
  const ringReach = p.ringReach * (calm ? 0.85 : 1);
  const glitter = p.glitter * (calm ? 0.65 : 1);
  const foamFringe = p.foamFringe;
  const courses = Math.round(p.courses);
  const baseY = 0.11 * k;
  const apex = Math.min(2.16, 2 * p.depth - 0.30) * k;
  const baseW = 1.12 * k;

  const waves = {
    waveAmp, waveFreq, direction, reflectStrength, rippleSource, ringReach, glitter, foamFringe, courses, cycles,
    baseY, apex, baseW, keep: 1,
  };
  const pool = {
    space: 'ground' as const, pos: [0, -depth] as const, size: [span, depth] as const, close: { alpha: SHUT, p: { keep: SHUT } },
  };

  fx.shape(pyramidWater, {
    ...pool, name: 'water', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...waves, pass: 0 },
  });
  fx.shape(pyramidWater, {
    ...pool, name: 'reflection', color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08,
    p: { ...waves, pass: 1 },
  });
  fx.shape(pyramidWater, {
    ...pool, name: 'ripples', color: 'core', color2: 'accent', color3: 'primary', glow: 0.45,
    p: { ...waves, pass: 2 },
  });
  // The stone pyramid stands on the far bank at the waterline, its base grounded by the quay below.
  fx.shape(pyramidStone, {
    name: 'pyramid', pos: [0, 1.11 * k], size: [1.31 * k, 1.17 * k],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.06,
    close: { alpha: SHUT, p: { keep: SHUT } }, p: { courses, keep: 1 },
  });
  fx.shape(pyramidWater, {
    name: 'pyramid', space: 'ground', pos: [0, 0.06 * k], size: [span * 0.86, 0.20 * k],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    close: { alpha: SHUT, p: { keep: SHUT } }, p: { ...waves, pass: 3 },
  });

  // 3D glints: motes popped up over the mirrored silhouette in a volume of water depth, falling back under gravity.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'mote',
    rate: (9 + 20 * glitter) * fx.intensity * (calm ? 0.5 : 1),
    life: [0.5, 1],
    from3d: {
      shape: 'box', w: baseW * 2.0, h: Math.max(0.7, (apex - baseY) * 0.95), d: 0.06,
      at: [0, -(baseY + (apex - baseY) * 0.52), 0.04 * k],
    },
    tilt: Math.PI / 2, spread: 0.5, speed: [0.15 * k, 0.60 * k],
    gravityZ: -1.9, dragZ: 0.6,
    size: [0.045 * k, 0.085 * k],
    sizeOver: (u: number) => 1 - u * u * 0.55,
    alphaOver: keys([0, 0], [0.10, 1], [0.55, 0.80], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: keys([0, 1], [0.2, 0.80], [0.45, 0], [1, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.26 });
  fx.sound('drip', { at: 0.35, volume: 0.22, pitch: 1.15 });
  fx.sound('drip', { at: 1.85, volume: 0.16, pitch: 0.95 });
}

export default defineEffect({
  id: 'ambient.pyramid-reflection-ripples',
  title: 'Ripples across a pyramid reflection',
  category: 'ambient',
  use: 'Place on a still reflecting pool in front of a pyramid when wind or a dropped pebble sends ripples across its mirrored silhouette.',
  find: {
    en: ['ripples across pyramid reflection', 'pyramid reflected in water', 'rippling pyramid reflection', 'broken mirrored pyramid silhouette on water', 'water ripples over a pyramid reflection'],
    zh: ['金字塔倒影涟漪', '水波打散金字塔倒影', '湖面金字塔倒影', '金字塔水面倒影', '金字塔倒影波纹'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2.35,
  extentMax: 2.85,
  center: [0, -0.14],
  kind: 'reflect',
  objects: ['pyramid'],
  params: {
    span: { default: 1.78, min: 1.5, max: 2.35, about: 'Half the width of the reflecting pool in world units.' },
    depth: { default: 1.22, min: 0.95, max: 1.45, about: 'How far the pool reaches toward the viewer from the waterline.' },
    waveAmp: { default: 0.13, min: 0.05, max: 0.24, about: 'How far the ripples bend and slice the mirrored pyramid.' },
    waveFreq: { default: 4, min: 2, max: 7, about: 'Number of wind ripple rows across the pool.' },
    direction: { default: 0.12, min: -0.55, max: 0.55, about: 'Tilt of the wind ripple crests in radians.' },
    reflectStrength: { default: 0.85, min: 0.4, max: 1, about: 'How intact the mirrored silhouette stays between the ripples.' },
    rippleSource: { default: 0.32, min: -0.65, max: 0.75, about: 'Horizontal place of the ring-ripple source across the pool, from left to right.' },
    ringReach: { default: 0.82, min: 0.45, max: 1.15, about: 'How far the concentric ring ripples spread across the pool.' },
    glitter: { default: 0.65, min: 0.25, max: 1, about: 'Brightness and number of crest sparkles and popping glints.' },
    foamFringe: { default: 0.55, min: 0.15, max: 1, about: 'Width and brightness of the foam line along the shore.' },
    courses: { default: 5, min: 3, max: 8, about: 'Number of stone courses in the pyramid and in its reflection.' },
  },
  variants: {
    stillMirror: {
      about: 'A glassy pond where the mirrored pyramid is barely disturbed by broad faint ripples.',
      params: { waveAmp: 0.055, waveFreq: 4, reflectStrength: 1, glitter: 0.35, ringReach: 0.55, rippleSource: -0.35 },
      speed: 0.8,
    },
    stormLash: {
      about: 'Choppy wind sends many steep ripples and bright foam across a badly shattered reflection.',
      params: { waveAmp: 0.235, waveFreq: 7, direction: 0.42, reflectStrength: 0.42, glitter: 1, foamFringe: 1, ringReach: 1.1 },
      speed: 1.3,
    },
    moonlit: {
      about: 'A cool moonlit pool with silver crests over a dark blue pyramid reflection.',
      colors: ['#7fb6ff', '#21376f', '#d6e4ff', '#fffbe9'],
      params: { waveAmp: 0.115, waveFreq: 6, glitter: 0.85, foamFringe: 0.35, direction: -0.25, rippleSource: 0.55 },
      speed: 0.75,
    },
    ringBurst: {
      about: 'Concentric rings from a pebble near the centre carry the broken reflection outward in warm gold.',
      colors: ['#ffcf6b', '#8a4a24', '#fff1c7', '#ff9a3d'],
      params: { rippleSource: 0.05, ringReach: 1.15, waveAmp: 0.21, waveFreq: 3, reflectStrength: 0.65, glitter: 0.8 },
    },
  },
  build(fx) { reflectingPool(fx, false); },
  reduced(fx) { reflectingPool(fx, true); },
});

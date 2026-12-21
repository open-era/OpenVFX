import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { buriedHalo, soilDive } from '../../shapes/buried-bulb-dive.ts';

type Param = 'layers' | 'speed' | 'hollow' | 'bulbSize' | 'glow' | 'clods' | 'grains' | 'dust' | 'motes' | 'rays' | 'grain' | 'stones';

// Seconds for the whole dive: the plunge through the soil, the hollow breaking open, and the bulb's glow. The reveal
// and the ending are kept more than a second apart so the calm play never flashes in one spot.
const D = 2.8;
// Half-size of the ground patch of soil, which fills the frame in the 2D view.
const SOIL = 4.5;
// 3D meshes stand on the ground plane, which the 2D flat view looks down on at 30 degrees: a height h shows at
// 0.866 * h on screen, so the camera-facing halo and rays are placed at that height to sit on the bulb.
const GROUND_Y = Math.sqrt(0.75);

/**
 * One shared builder for the full play and the calm reduced-motion one. The camera dives down through the soil
 * toward a glowing bulb buried under the hollow at the centre; the dive is carried by the strata and pebbles rushing
 * outward and by the clods and dirt flung up as the hollow opens. `calm` slows the rush, settles the clods and
 * keeps the light still, with the same bulb, halo and sounds.
 */
function dive(fx: Fx<Param>, calm: boolean): void {
  const { layers, speed, hollow, bulbSize, glow: glowP, clods, grains, dust, motes, rays, grain, stones } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // The bulb: a glass globe of two domes round a centre at hc, standing on a screw base of height baseH.
  const bulbK = bulbSize * k;
  const R = 0.86 * bulbK;
  const hc = 1.34 * bulbK;
  const baseH = 1.22 * bulbK;
  const bulbY = hc * GROUND_Y;

  // The hollow's radius in uv of the soil patch, and in units.
  const holeMax = 0.21 * hollow;
  const holeR = holeMax * SOIL;
  const clodR = holeR * 0.72 + 0.15;

  // Phase of the dive, in seconds.
  const tBreak = 0.80;
  const tReveal0 = 0.96;
  const tReveal1 = 1.46;
  const tEnd0 = 2.30;
  const tOf = (u: number): number => u * D;
  const seg = (u: number, a: number, b: number): number => clamp01((tOf(u) - a) / Math.max(1e-4, b - a));

  // Strata rush: accelerating as the camera falls, then a slow drift once the hollow opens.
  const speedK = calm ? 0.22 : speed;
  const phase0 = fx.rand.range(-0.3, 0.3);
  const phaseAt = (u: number): number => {
    const t = tOf(u);
    const x = clamp01(t / tBreak);
    return phase0 + (3.4 * Math.pow(x, 1.55) + 0.55 * clamp01((t - tBreak) / (D - tBreak))) * speedK;
  };
  const holeAt = (u: number): number => holeMax * ease.outCubic(seg(u, tBreak - 0.06, tReveal1 - 0.08));
  // Calm play: the soil opens slowly from the centre instead of bursting onto the whole screen at once.
  const irisAt = (u: number): number => (calm ? 0.12 + 1.42 * clamp01(tOf(u) / 1.5) : 2);
  const rimAt = (u: number): number => {
    const rise = ease.outCubic(seg(u, tReveal0 - 0.12, tReveal1));
    const fall = 1 - ease.in(seg(u, tEnd0 - 0.08, D - 0.04));
    // Calm play: the wide wash of warm light over the soil stays low, so the screen never flashes as it appears.
    const gain = calm ? 0.16 : 1;
    return gain * glowP * rise * fall * (0.92 + 0.08 * Math.sin(tOf(u) * 4.2));
  };

  // 1. The soil the camera falls through: radial strata and pebbles rushing outward around the hollow.
  fx.shape(soilDive, {
    name: 'soil', space: 'ground', dur: D, size: SOIL,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.04, 1], [0.87, 1], [0.99, 0], [1, 0]),
    p: { bands: Math.round(layers), phase: phaseAt, hole: holeAt, rim: rimAt, grain, stones, iris: irisAt },
  });

  // 2. The soft light of the bulb, behind it and growing as the hollow opens.
  const haloGrow = (u: number): number => ease.outCubic(seg(u, tReveal0 - 0.1, tReveal1 + 0.12));
  const haloEnd = (u: number): number => 1 - ease.in(seg(u, tEnd0 - 0.02, D - 0.05));
  fx.shape(buriedHalo, {
    name: 'glow', pos: [0, bulbY], dur: D,
    size: (u) => 1.7 * glowP * bulbK * (0.35 + 0.65 * haloGrow(u)) * (0.35 + 0.65 * haloEnd(u)),
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 0], [0.34, 0], [0.45, 0.88], [0.82, 0.76], [0.93, 0], [1, 0]),
    glow: soft ? 0.75 : 0.22,
    p: { radius: 0.68, bloom: 1 },
  });

  // 3. Rays of light bursting out of the bulb as it is uncovered.
  fx.shape(burst, {
    name: 'glow', pos: [0, bulbY], dur: D,
    size: (u) => 1.3 * glowP * bulbK * (0.32 + 0.85 * ease.outCubic(seg(u, tReveal0 - 0.04, tReveal1 + 0.1))),
    rot: (u) => 0.32 * (u - 0.5) + phase0 * 0.6,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 0], [0.35, 0], [0.45, 0.85], [0.68, 0.55], [0.9, 0], [1, 0]),
    glow: soft ? 0.7 : 0.2,
    p: { radius: 0.9, spikes: Math.round(rays), sharp: 1.7, inner: 0.22, jitter: 0.42 },
  });

  // 4. Clods of earth thrown up and out around the hollow, tumbling under gravity.
  const clodCount = Math.max(1, Math.round(clods * k * (calm ? 0.45 : 1)));
  const clodDur = D - tBreak;
  const clodSize = (u: number): number =>
    0.23 * k * (0.65 + 0.35 * ease.outCubic(clamp01(u / 0.25))) * (1 - 0.75 * ease.in(clamp01((u - 0.74) / 0.18)));
  fx.mesh({
    name: 'clods', geometry: 'chunks', at: tBreak, dur: clodDur, count: clodCount,
    pos: [0, 0, 0.06], radius: clodR,
    size: clodSize, variation: 0.5,
    speed: 2.6 * (0.45 + 0.35 * speed) * (calm ? 0.45 : 1), lift: 4.2 * (calm ? 0.5 : 1),
    gravity: 3.2, drag: 1.6, spin: 5.5 * (calm ? 0.4 : 1),
    color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.16, rim: 0.5,
    erode: keys([0, 0], [0.72, 0], [0.93, 1], [1, 1]),
    fallback: {
      shape: disc,
      spec: {
        at: tBreak, dur: clodDur, pos: [0, 0.25], size: (u) => 0.55 * (0.5 + 0.8 * ease.outCubic(clamp01(u / 0.3))),
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: keys([0, 0.85], [0.12, 0.85], [0.82, 0.45], [1, 0]), glow: 0.15, p: { radius: 0.85, hole: -0.2, bloom: 0.5 },
      },
    },
  });

  // 5. The buried bulb: a glass globe (an upright dome and an inverted dome) on a metal screw base.
  const erodeBulb = keys([0, 1], [tReveal0 / D, 1], [tReveal1 / D, 0], [tEnd0 / D, 0], [0.992, 1], [1, 1]);
  fx.mesh({
    name: 'bulb', geometry: 'dome', pos: [0, 0, hc], size: R, count: 1,
    color: 'core', color2: 'accent', color3: 'primary', emissive: 0.6, rim: 0.75,
    erode: erodeBulb,
    fallback: {
      shape: disc,
      spec: {
        dur: D, pos: [0, bulbY], size: R,
        color: 'core', color2: 'accent', color3: 'primary',
        alpha: keys([0, 0], [tReveal0 / D, 0], [tReveal1 / D + 0.02, 1], [tEnd0 / D, 1], [0.96, 0], [1, 0]),
        glow: 0.7, p: { radius: 0.84, hole: -0.2, bloom: 1 },
      },
    },
  });
  fx.mesh({
    name: 'bulb', geometry: 'dome', pos: [0, 0, hc], size: R, count: 1, tilt: Math.PI,
    color: 'core', color2: 'accent', color3: 'primary', emissive: 0.6, rim: 0.75,
    erode: erodeBulb,
    fallback: {
      shape: disc,
      spec: {
        dur: D, pos: [0, bulbY], size: R,
        color: 'core', color2: 'accent', color3: 'primary',
        alpha: keys([0, 0], [tReveal0 / D, 0], [tReveal1 / D + 0.02, 1], [tEnd0 / D, 1], [0.96, 0], [1, 0]),
        glow: 0.7, p: { radius: 0.84, hole: -0.2, bloom: 1 },
      },
    },
  });
  fx.mesh({
    name: 'bulb', geometry: 'column', pos: [0, 0, 0], size: baseH, count: 1,
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.1, rim: 0.35,
    erode: erodeBulb,
    fallback: {
      shape: disc,
      spec: {
        dur: D, pos: [0, baseH * 0.5 * GROUND_Y], size: [0.24 * baseH, baseH * 0.5 * GROUND_Y],
        color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: keys([0, 0], [tReveal0 / D, 0], [tReveal1 / D + 0.02, 1], [tEnd0 / D, 1], [0.96, 0], [1, 0]),
        glow: 0.1, p: { radius: 0.84, hole: -0.2, bloom: 0.4 },
      },
    },
  });

  // 5b. The hot filament glowing inside the glass.
  fx.shape(buriedHalo, {
    name: 'glow', pos: [0, bulbY], dur: D,
    size: (u) => 0.52 * R * (0.5 + 0.5 * ease.outCubic(seg(u, tReveal0 - 0.04, tReveal1 + 0.08))) * (0.4 + 0.6 * haloEnd(u)),
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 0], [0.36, 0], [0.46, 1], [0.82, 0.95], [0.93, 0], [1, 0]),
    glow: soft ? 0.9 : 0.3,
    p: { radius: 0.68, bloom: 1 },
  });

  // 6. Dirt grains sprayed up and out from the breaking hollow, falling back under gravity.
  fx.field({
    name: 'grains', sprite: 'mote', at: tBreak, emit: 0.34, count: Math.max(4, Math.round(grains * k)),
    life: [0.45, 0.85],
    from3d: { shape: 'box', w: 1.5 * holeR, h: 0.14, d: 1.5 * holeR, at: [0, 0.16, 0] },
    dir: Math.PI / 2, spread: 2.5, tilt: 0.5, speed: [1.2, 4.0], gravity: 3.0, drag: 1.3,
    size: [0.05 * k, 0.095 * k], sizeOver: ramp(1, 0.25), aspect: [1, 1.5], rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'], alphaOver: keys([0, 0], [0.05, 1], [0.55, 0.8], [1, 0]), glow: 0.35,
  });

  // 7. Dust billowing out of the hollow behind the clods.
  fx.field({
    name: 'dust', sprite: 'puff', at: tBreak - 0.02, emit: 0.5, count: Math.max(3, Math.round(dust * k)),
    life: [0.55, 0.95],
    from3d: { shape: 'box', w: 1.3 * holeR, h: 0.2, d: 1.3 * holeR, at: [0, 0.18, 0] },
    dir: Math.PI / 2, spread: 2.7, tilt: 0.42, speed: [0.3, 1.2], gravity: -0.35, drag: 1.2,
    size: [0.17 * k, 0.34 * k], sizeOver: ramp(0.7, 1.5), alpha: 0.6,
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.8], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: 0.06,
  });

  // 8. Bright motes drifting up around the glowing bulb.
  fx.field({
    name: 'motes', sprite: 'mote', at: tReveal0 + 0.03, emit: 0.35, count: Math.max(3, Math.round(motes * k)),
    life: [0.4, 0.85],
    from3d: { shape: 'sphere', r: 0.55 * bulbK, at: [0, hc, 0] },
    speed: [0.15, 0.75], gravity: -0.5, drag: 0.7,
    size: [0.04 * k, 0.08 * k], sizeOver: ramp(1, 0.4),
    color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.15, 1], [0.5, 0.8], [1, 0]), glow: 0.85,
  });

  // 9. Warm light thrown on the soil around the bulb.
  fx.light({
    name: 'glow', at: 0.9, dur: 1.5, pos: [0, bulbY], color: 'primary', radius: 3.0 * glowP,
    intensity: keys([0, 0], [0.18, 0.9], [0.55, 0.55], [1, 0]),
  });

  if (!calm) fx.feel({ at: tBreak + 0.04, shake: 0.2, zoom: 0.04 });
  fx.sound('whoosh', { at: 0, pitch: 0.85, volume: 0.55 });
  fx.sound('boom', { at: tBreak, pitch: 0.78, volume: 0.5 });
  fx.sound('sparkle', { at: tReveal1 - 0.1, pitch: 1.05, volume: 0.42 });
}

export default defineEffect({
  id: 'screen.buried-bulb-dive',
  title: 'Dive to buried bulb',
  category: 'screen',
  kind: 'jolt',
  objects: ['bulb'],
  use: 'Play across the view when the camera should plunge down through soil and settle on a glowing bulb buried underground.',
  find: {
    en: ['camera dives toward buried bulb', 'camera dive through soil', 'dive to buried bulb', 'downward dive underground', 'buried glowing bulb reveal'],
    zh: ['镜头向下潜入土里', '镜头俯冲埋藏灯泡', '潜入地下发现发光灯泡', '土中埋着的灯泡发光'],
  },
  events: ['scene.change', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: D,
  extent: SOIL,
  params: {
    layers: { default: 5, min: 3, max: 8, about: 'How many bands of soil each ring of strata is cut into, rounded to a whole number.' },
    speed: { default: 1, min: 0.5, max: 1.8, about: 'How fast the soil layers, pebbles and clods rush past in the dive; low is a slow sink, high a hard plunge.' },
    hollow: { default: 1, min: 0.6, max: 1.4, about: 'How wide the hollow of dug soil opens around the bulb.' },
    bulbSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the buried bulb and its screw base.' },
    glow: { default: 1, min: 0.6, max: 1.5, about: 'How far the halo, light rays and warm light on the soil reach.' },
    clods: { default: 14, min: 2, max: 24, about: 'How many clods of earth are thrown up around the hollow, rounded to a whole number.' },
    grains: { default: 60, min: 10, max: 120, about: 'How many grains of dirt spray up and out with the clods.' },
    dust: { default: 14, min: 4, max: 32, about: 'How many clouds of dust billow up around the opening.' },
    motes: { default: 12, min: 3, max: 40, about: 'How many bright motes drift up around the glowing bulb.' },
    rays: { default: 8, min: 4, max: 16, about: 'How many rays of light burst out from the bulb, rounded to a whole number.' },
    grain: { default: 0.5, min: 0, max: 1, about: 'How speckled the soil is; 0 gives smooth bands.' },
    stones: { default: 1, min: 0, max: 1, about: 'How many pebbles are set in the soil; 0 for none.' },
  },
  variants: {
    clayBed: {
      about: 'A slow sink into packed ochre clay with seven thin strata and only a few clods.',
      colors: ['#c98a4b', '#7a4a24', '#f2c98a', '#ffe9b8'],
      params: { layers: 7, hollow: 0.85, clods: 8, dust: 20, speed: 0.8 },
    },
    crystalVault: {
      about: 'A cold violet-blue vault where the bulb sits in crystal: a wide hollow, big glow and many bright rays.',
      colors: ['#7fe6ff', '#2a4cd0', '#ff9ef0', '#eafcff'],
      params: { glow: 1.3, rays: 14, grains: 30, motes: 20, hollow: 1.2, layers: 4 },
    },
    quickPlunge: {
      about: 'A fast hard plunge with many clods and grains and a small, tight halo.',
      colors: ['#ffd24a', '#a0522d', '#ff5e3a', '#fff6d8'],
      params: { speed: 1.7, clods: 18, grains: 95, dust: 24, hollow: 1.05, rays: 6, glow: 0.8 },
    },
    small: {
      about: 'A small, gentle version that fills only half the frame, for tight spaces.',
      scale: 0.6,
      params: { bulbSize: 0.82, clods: 6, grains: 26, dust: 6, motes: 6, rays: 6 },
    },
  },
  build(fx) { dive(fx, false); },
  reduced(fx) { dive(fx, true); },
});

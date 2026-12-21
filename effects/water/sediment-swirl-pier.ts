import { defineEffect, fade, keys, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { siltVeil, wakeCurls, siltApron, pierPost } from '../../shapes/sediment-pier.ts';

type Controls = 'pierHeight' | 'wake' | 'plume' | 'swirl' | 'turbulence' | 'sediment' | 'grainSize' | 'settle' | 'deposit';

function swirlBehindPier(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const H = p.pierHeight;
  const R = 0.22 * H;
  const W = p.wake;
  const Pl = p.plume;
  const motion = calm ? 0.4 : 1;
  const phase = (u: number) => (calm ? 0.35 * Math.sin(TAU * u) : TAU * 2 * u);

  // Riverbed silt collar and scoured bar around the foot of the pier.
  fx.shape(siltApron, {
    name: 'bed', space: 'ground', pos: [0.45 * W, 0],
    size: [1.55 * W * (0.85 + 0.15 * p.deposit), 0.78 * p.deposit],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05, alpha: 0.95,
    p: { fray: 0.55 + 0.45 * p.turbulence, flat },
  });

  // The suspended silt cloud: a volume in space, an eddy shader everywhere else.
  const cloudPos: [number, number] = [1.55 * W, 0.78 + 0.10 * (Pl - 1)];
  const cloudSize: [number, number] = [1.75 * W, 1.05 * Pl];
  fx.volume({
    ...materialShape('earth'),
    name: 'silt', fallback: siltVeil,
    pos: cloudPos, size: cloudSize, thickness: 0.9,
    density: 1.05 + 0.2 * Pl, turbulence: 0.45 + 0.65 * p.turbulence,
    flow: 0.62 * motion, alpha: 0.94, glow: 0.04,
    p: { phase, curl: p.swirl * motion, fray: p.turbulence, flat },
  });

  // Lit streamers showing how each eddy winds.
  fx.shape(wakeCurls, {
    name: 'swirl', pos: cloudPos, size: cloudSize,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.32, alpha: 0.92,
    p: { phase, curl: p.swirl * (0.6 + 0.4 * motion), thick: 1, flat },
  });

  // Loose grains lifted into the wake and stirred in three dimensions.
  const gs = p.grainSize * k;
  fx.field({
    name: 'grains', sprite: 'mote',
    rate: p.sediment * fx.intensity * (calm ? 0.55 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 0.44, h: 0.78 * Pl, d: 0.72, at: [0.55, 0.50, 0] },
    dir: 0, spread: 0.9, tilt: 0.36,
    speed: [0.28 * W * k * motion, 0.95 * W * k * motion],
    drag: 0.85, gravity: 0.24 * p.settle * k, gravityZ: 0.04 * p.settle,
    flow: { strength: 0.5 * p.swirl * motion, scale: 0.55, scroll: 0.9 * (calm ? 0.35 : 1), z: 0.22 * p.swirl },
    size: [0.020 * gs, 0.048 * gs],
    sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.86], [1, 0]),
    alphaOver: fade(0.08, 0.7),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.24,
  });

  // The bridge pier itself: a meshed stone column on a rounded cutwater footing.
  fx.mesh({
    name: 'pier', geometry: 'column', count: 1, size: H, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.08, variation: 0,
    close: { size: u => (1 - u) ** 2 },
    fallback: {
      shape: pierPost,
      spec: {
        pos: [0, H * 0.433], size: [R * 1.16, H * 0.433],
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { bands: Math.max(3, Math.round(H * 2.4)), flat },
      },
    },
  });
  fx.mesh({
    name: 'pier', geometry: 'dome', count: 1, size: R * 1.28, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, variation: 0,
    close: { size: u => (1 - u) ** 2 },
    fallback: 'none',
  });

  fx.sound('water', { volume: 0.34, pitch: 0.7, loop: true });
}

export default defineEffect({
  id: 'water.sediment-swirl-pier',
  title: 'Sediment swirling behind bridge pier',
  category: 'water',
  use: 'Place at a bridge pier standing in a river or channel to show the current piling suspended silt into rolling eddies downstream of the support.',
  find: {
    en: ['sediment swirling behind bridge pier', 'silt swirling behind a pier', 'bridge pier wake eddy', 'river current swirling mud behind support', 'bridge pier scour swirl'],
    zh: ['桥墩后泥沙打旋', '桥墩周围的沉积物涡流', '桥墩下游卷沙', '河道桥墩底部泥沙漩涡', '桥墩后水流绕沙'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.85, attack: 0,
  extent: 2.35, extentMax: 3.6, center: [1.1, 0.8],
  kind: 'vortex', objects: ['pier'], elemental: true,
  params: {
    pierHeight: { default: 2.4, min: 1.8, max: 3.4, about: 'Height of the pier above the riverbed in units.' },
    wake: { default: 1, min: 0.65, max: 1.4, about: 'Reach of the muddy wake streaming downstream behind the pier.' },
    plume: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the suspended silt cloud.' },
    swirl: { default: 1, min: 0.45, max: 1.8, about: 'How tightly the two wake eddies wind their silt.' },
    turbulence: { default: 1, min: 0.35, max: 1.8, about: 'Raggedness of the frayed silt edges.' },
    sediment: { default: 130, min: 40, max: 280, about: 'Loose sand grains carried in the wake each second.' },
    grainSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of the loose grains relative to the default.' },
    settle: { default: 1, min: 0.3, max: 1.8, about: 'How heavily the grains sink back toward the bed.' },
    deposit: { default: 1, min: 0.6, max: 1.5, about: 'Size of the settled silt bar on the riverbed.' },
  },
  variants: {
    muddy: {
      about: 'Thick brown silt churns in slow, heavy rolls behind a weathered pier.',
      colors: ['#b3844f', '#5e4128', '#e3bd7d', '#f7e6c4'], speed: 0.85,
      params: { wake: 1.22, plume: 1.32, swirl: 1.25, turbulence: 1.55, sediment: 210, settle: 0.72, deposit: 1.25 },
      parts: {
        pier: { colors: ['#746a5c', '#3e3730', '#b3a58d', '#e8dfc9'] },
        swirl: { colors: ['#f0cd8f', '#b3844f', '#fff0cf', '#fff6e2'] },
      },
    },
    rapids: {
      about: 'A fast clear current strings pale silt in long tight eddies with a flurry of bright grains.',
      colors: ['#4fc3c9', '#17617d', '#b8f2e4', '#f4fffb'], speed: 1.35,
      params: { wake: 1.32, plume: 0.82, swirl: 1.6, turbulence: 0.72, sediment: 265, grainSize: 0.8, settle: 0.55, deposit: 0.75 },
    },
    lowWater: {
      about: 'Shallow low water leaves a broad silt bar and only a thin slow swirl behind the pier.',
      colors: ['#8a94a6', '#3c4354', '#cdd6e3', '#f2f7ff'], speed: 0.78, scale: 0.94,
      params: { pierHeight: 2.9, wake: 0.72, plume: 0.68, swirl: 0.6, turbulence: 1.15, sediment: 52, settle: 1.35, deposit: 1.42 },
    },
    flood: {
      about: 'A swollen flood piles a huge, wild silt cloud against a tall pier, driving grains hard downstream.',
      colors: ['#9aa369', '#45533a', '#dfe2a8', '#f8fbd8'], speed: 1.12,
      params: { pierHeight: 3.25, wake: 1.38, plume: 1.45, swirl: 1.7, turbulence: 1.65, sediment: 190, settle: 1.2, deposit: 1.4 },
    },
  },
  build(fx) { swirlBehindPier(fx, false); },
  reduced(fx) { swirlBehindPier(fx, true); },
});

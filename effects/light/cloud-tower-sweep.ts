import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudBank, cloudTower, deckGlow } from '../../shapes/cloud-tower-sweep.ts';

type Params = 'towers' | 'height' | 'girth' | 'spread' | 'band' | 'slant' | 'crossing' | 'billow' | 'motes';

const DUR = 3;
const BASE_Y = 0.22;
const VOL_Y = 1.55; // ray-marched boxes fill about 65% of their half height, so the tower boxes are taller

interface Tower {
  x: number;
  y: number;
  z: number;
  halfW: number;
  volHalfH: number;
  seed: number;
}

/** Full and reduced-motion plays share one builder; the calm one keeps the band near the middle and stills the air. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { towers, height, girth, spread, band, slant, crossing, billow, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.32 : 1;
  const seed = fx.rand.next();

  // Scene opens quickly and shrinks to nothing before the end, so no layer leaves a ghost.
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.10));
  const leave = (u: number): number => ease.smooth(clamp01((0.95 - u) / 0.16));
  const scene = (u: number): number => enter(u) * leave(u);

  // The band of light travels from the left edge of the skyline to the right edge.
  const heightScale = height * k;
  const spanX = 1.85 * girth * spread * k;
  const range = (spanX + 0.35 * girth * k) * (calm ? 0.42 : 1);
  const cross = Math.max(0.2, crossing * (calm ? 1.12 : 1));
  const swStart = 0.10;
  const progress = (u: number): number => {
    const raw = clamp01((u - swStart) / cross);
    return 0.86 * raw + 0.14 * ease.inOut(raw);
  };
  const bandX = (u: number): number => range * (2 * progress(u) - 1);
  const yTop = BASE_Y + heightScale * 1.10;
  const yBottom = 0.06;
  const yMid = 0.5 * (yTop + yBottom);
  const bandW = band * k;

  // 1. Cloud towers: ray-marched cloud volumes placed at distinct depths in the skyline, each
  //    carrying the light band in its fallback shader and a peak light for 3D lit hosts.
  const n = Math.max(1, Math.round(towers));
  const list: Tower[] = [];
  const halfW = 1.5 * girth * k;
  for (let i = 0; i < n; i++) {
    const along = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const prof = 0.70 + 0.26 * Math.cos(along * Math.PI * 0.5) + fx.rand.range(-0.04, 0.10);
    const designH = 0.5 * heightScale * prof;
    list.push({
      x: along * spanX + fx.rand.range(-0.10, 0.10) * girth * k,
      y: BASE_Y + designH,
      z: along * 0.62 * spread + fx.rand.range(-0.16, 0.16),
      halfW,
      volHalfH: designH * VOL_Y,
      seed: fx.rand.next(),
    });
  }
  list.sort((a, b) => a.z - b.z);
  list.forEach((tw, index) => {
    const bandAt = (u: number): number => (bandX(u) - tw.x + slant * (tw.y - yMid)) / tw.halfW;
    const halfAt = bandW / tw.halfW;
    const slantAt = (slant * tw.volHalfH) / tw.halfW;
    const sideAt = (u: number): number => Math.max(-1, Math.min(1, bandAt(u) * 1.25));
    const litAt = (u: number): number => {
      const off = bandAt(u) / Math.max(halfAt, 0.05);
      return Math.exp(-off * off * 1.5);
    };
    fx.volume({
      name: 'cloudTowers', material: 'water', fallback: cloudTower, dur: DUR,
      pos: [tw.x, tw.y, tw.z],
      size: [(u: number): number => tw.halfW * scene(u), (u: number): number => tw.volHalfH * scene(u)],
      thickness: 1.15, density: 1.10, turbulence: 0.55 + 0.35 * billow, flow: 0.18 + 0.14 * motion,
      color: 'core', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.18 : 0,
      p: {
        band: bandAt, half: halfAt, slant: slantAt, side: sideAt,
        relief: billow, seed: tw.seed, lit: (u: number): number => scene(u), power: 2.2,
      },
    });
    if (index < 4) {
      fx.light({
        name: 'lightSweep', pos: [tw.x, tw.y, tw.z], color: 'core', radius: (2.1 + girth * 1.4) * k,
        intensity: (u: number): number => scene(u) * (0.25 + litAt(u) * 2.0),
      });
    }
  });

  // 2. Cloud bank: the low rolling deck the towers stand on, also a volume with its fallback shader.
  const deckHalfW = spanX + 0.8 * girth * k + 0.3;
  const deckDesignH = 0.85;
  const deckY = 0.745;
  const deckBand = (u: number): number => (bandX(u) + slant * (deckY - yMid)) / deckHalfW;
  const deckSide = (u: number): number => Math.max(-1, Math.min(1, deckBand(u) * 1.25));
  fx.volume({
    name: 'cloudBank', material: 'water', fallback: cloudBank, dur: DUR,
    pos: [0, deckY, -0.08],
    size: [(u: number): number => deckHalfW * scene(u), (u: number): number => deckDesignH * VOL_Y * scene(u)],
    thickness: 0.55, density: 1.25, turbulence: 0.75 + 0.50 * billow, flow: 0.16 + 0.12 * motion,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.12 : 0,
    p: {
      band: deckBand, half: bandW / deckHalfW, slant: (slant * deckDesignH * VOL_Y) / deckHalfW,
      side: deckSide, relief: billow, seed: seed * 0.37 + 0.11, lit: (u: number): number => scene(u), power: 1.8,
    },
  });

  // 3. Light sweep: broad shafts of light widening toward the ground at three depths, plus two hot core rays.
  //    The band's z layers give the curtain thickness as the camera turns.
  const shaftTaper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.2) * (0.34 + 0.66 * (1 - s));
  const alphaBroad = flat ? 1 : 0.5;
  const alphaCore = flat ? 1 : 0.68;
  const flatW = flat ? 0.7 : 1;
  const bandFade = (u: number): number => ease.smooth(clamp01((0.94 - u) / 0.12));
  const curtainZ = 0.62 * spread;
  const rayOffs = [-1.05, 0, 1.05];
  rayOffs.forEach((frac, i) => {
    const off = frac * bandW;
    const z = (i - 1) * curtainZ;
    fx.ribbon({
      name: 'lightSweep', dur: DUR, segments: 6,
      width: (u: number): number => 0.85 * bandW * flatW * scene(u),
      taper: shaftTaper, alpha: (u: number): number => alphaBroad * bandFade(u), glow: soft ? 0.7 : 0, color: ['primary', 'accent', 'core'],
      path: (s: number, u: number): [number, number, number] => {
        const y = yBottom + s * (yTop - yBottom);
        return [bandX(u) + off + slant * (y - yMid), y, z];
      },
    });
  });
  for (const frac of [-0.52, 0.52]) {
    const off = frac * bandW;
    fx.ribbon({
      name: 'lightSweep', dur: DUR, segments: 6,
      width: (u: number): number => 0.42 * bandW * flatW * scene(u),
      taper: shaftTaper, alpha: (u: number): number => alphaCore * bandFade(u), glow: soft ? 0.85 : 0, color: ['core', 'accent', 'primary'],
      path: (s: number, u: number): [number, number, number] => {
        const y = yBottom + s * (yTop - yBottom);
        return [bandX(u) + off + slant * (y - yMid), y, 0.12];
      },
    });
  }

  // 4. Floor pool: the patch of light the band throws on the floor beneath it, laid flat on the ground.
  const poolX = (u: number): number => bandX(u) + slant * (0.10 - yMid);
  fx.shape(deckGlow, {
    name: 'lightSweep', dur: DUR, space: 'ground',
    pos: (u: number): [number, number] => [poolX(u), 0.04],
    size: [(u: number): number => (band * 0.95 + 0.18) * k * scene(u), (u: number): number => (band * 0.45 + 0.11) * k * scene(u)],
    rot: -Math.atan(slant) * 0.8,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.3 : 0,
    p: { rays: 0.72, motion },
  });

  // 5. Motes: specks of lit vapour born in a 3D box across the skyline, rising through the light.
  const spanW = 2 * (spanX + 1.15 * girth * k) + 0.3;
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity),
    at: 0.14, emit: Math.min(1.55, DUR - 1.15), life: [0.45, 0.78],
    from3d: { shape: 'box', w: spanW, h: heightScale * 0.92 + 0.45, d: 1.5 + 0.5 * spread, at: [0, BASE_Y + heightScale * 0.48, 0] },
    dir: Math.PI * 0.5, spread: 1.7, tilt: 0.22,
    speed: [0.05, 0.24 * (calm ? 0.35 : 1)], gravity: -0.16 * (calm ? 0.4 : 1), drag: 0.5, gravityZ: 0, dragZ: 0.5,
    flow: { strength: 0.10 * motion, scale: 0.5, scroll: 0.55, z: 0.08 * motion },
    size: [0.045, 0.09], sizeOver: keys([0, 0.2], [0.22, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0,
  });

  fx.sound('sweep', { volume: 0.30, pitch: 0.72, at: 0.08 });
  fx.sound('shimmer', { volume: 0.14, pitch: 0.90, at: 0.90 });
}

export default defineEffect({
  id: 'light.cloud-tower-sweep',
  title: 'Light sweeping across cloud towers',
  category: 'light',
  kind: 'lightcast',
  objects: ['cloudTowers', 'cloudBank'],
  use: 'Place above a skyline of towering cumulus clouds when a broad band of sunlight should sweep across them from one side to the other.',
  find: {
    en: ['light sweeping across cloud towers', 'sunbeam sweeping over towering clouds', 'band of sunlight crossing cloud towers', 'light shaft across cumulus skyline'],
    zh: ['光束扫过云塔', '阳光掠过高耸的云团', '光带扫过云层', '云塔间的光柱'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DUR,
  center: [0, 1.65],
  extent: 3.15,
  extentMax: 5.15,
  params: {
    towers: { default: 3, min: 2, max: 5, about: 'Number of cloud towers in the skyline.' },
    height: { default: 2.9, min: 2.2, max: 3.6, about: 'Height of the tallest cloud tower in units.' },
    girth: { default: 0.78, min: 0.55, max: 1.0, about: 'Half-width of the broadest cloud towers in units.' },
    spread: { default: 1, min: 0.6, max: 1.3, about: 'Spread of the towers across the skyline and in depth.' },
    band: { default: 0.62, min: 0.35, max: 0.95, about: 'Half-width of the sweeping band of light in units.' },
    slant: { default: 0.34, min: -0.5, max: 0.55, about: 'Sideways lean of the light shafts per unit of height.' },
    crossing: { default: 0.72, min: 0.46, max: 0.9, about: 'Share of the play the light takes to cross the skyline.' },
    billow: { default: 0.75, min: 0.3, max: 1, about: 'Depth of the lumpy billows on the cloud towers and bank.' },
    motes: { default: 42, min: 14, max: 90, about: 'Specks of lit vapour drifting through the air.' },
  },
  variants: {
    goldenDawn: {
      about: 'A slow warm band of morning light crosses a row of tall golden cloud towers.',
      colors: ['#ffcf78', '#8a5a3b', '#ffe6ad', '#ffb04a'], speed: 0.85,
      params: { towers: 4, height: 3.3, girth: 0.85, band: 0.8, crossing: 0.82, slant: 0.42, motes: 62 },
    },
    greySquall: {
      about: 'A narrow cold beam slices quickly across dense storm towers under a grey sky.',
      colors: ['#8fb7e0', '#25304f', '#cfe4ff', '#eef7ff'], speed: 1.15,
      params: { towers: 5, height: 3.45, girth: 0.95, band: 0.42, crossing: 0.55, slant: 0.18, billow: 0.95, motes: 36 },
    },
    lowBeam: {
      about: 'A thin reversed beam sweeps low across just two short cloud towers.',
      params: { towers: 2, height: 2.35, girth: 0.66, band: 0.36, slant: -0.36, crossing: 0.9, motes: 20 },
      speed: 0.9,
    },
    amberSkyline: {
      about: 'A wide amber sunset band rakes a long row of short cloud towers with many drifting motes.',
      colors: ['#ffb347', '#6e3d22', '#ffd98a', '#fff2cf'], glow: 1.1,
      params: { towers: 5, height: 2.5, girth: 0.72, band: 0.88, crossing: 0.7, slant: 0.5, motes: 88 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

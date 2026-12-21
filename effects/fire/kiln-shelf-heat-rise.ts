import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { heatBlur } from '../../shapes/lens.ts';
import { kilnHeatRipples, kilnHeatVeil, kilnPost, kilnShelf } from '../../shapes/kiln-shelf-heat-rise.ts';

type Param = 'shelves' | 'shelfWidth' | 'gap' | 'heatWidth' | 'rise' | 'curl' | 'haze' | 'motes';

// Two seconds: a whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
const UP = Math.PI / 2;
// Half thickness and bottom-centre height of one shelf slab, at intensity 1.
const SLAB = 0.105;
const BASE = 0.22;
// Fraction of the release at which the whole stack has closed to nothing.
const GONE = 0.5;

/** Shared builder for the full and the reduced-motion versions; `calm` softens the weave, wobble and rise. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { shelves, shelfWidth, gap, heatWidth, rise, curl, haze, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(shelves));
  const gaps = n - 1;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const calmK = calm ? 0.45 : 1;
  const width = shelfWidth * k;
  const slab = SLAB * k;
  const pitch = (gap + 2 * SLAB) * k;
  const baseY = BASE * k;
  const heatW = heatWidth * k;
  const turb = curl * (calm ? 0.45 : 1);
  const cycles = 2;
  // Per-play seed: the shelves' speckle, the heat weave phase and the breathing all start differently each play.
  const grain = fx.rand.range(0, 1);
  const phase = fx.rand.angle();
  const yOf = (i: number): number => baseY + i * pitch;
  const topFace = yOf(n - 1) + slab;
  // Rising speed scale: the taller the gap and the stronger the draft, the faster the heat climbs.
  const beam = (gap + 0.45) * k * (0.72 + 0.28 * rise);
  const closeSize = keys([0, 1], [GONE, 0], [1, 0]);
  const closeAlpha = keys([0, 1], [0.4, 0], [1, 0]);
  const closeOut = { size: closeSize };
  const airy = flat ? 1 / fx.look.chunk : 1;
  const hotOf = (i: number, u: number): number =>
    (0.58 + 0.3 * haze) * (0.86 + 0.14 * Math.sin(TAU * (u * cycles + i * 0.37) + phase));

  // ---- 1. Warm floor pool under the rack (lies flat on the kiln floor in 3D) and warm glow in each gap behind shelves.
  const poolP: Record<string, number> = flat ? { radius: 0.85, hole: -0.1, bloom: 0.6 } : { radius: 1, power: 1.7 };
  fx.shape(flat ? disc : glow, {
    name: 'warmth', space: 'ground', size: [width * 1.02, (0.29 + 0.1 * Math.min(gap, 1)) * k],
    color: 'accent', color2: 'primary', glow: soft ? 0.85 : 0,
    alpha: soft ? (u: number) => 0.62 + 0.12 * Math.sin(TAU * u * cycles + phase) : 1,
    p: poolP, close: closeOut,
  });
  // One tall warm backlight breathing behind the shelf gaps.
  fx.shape(flat ? disc : glow, {
    name: 'warmth', pos: [0, (baseY + topFace) * 0.5], size: [heatW * 1.16, Math.max(0.2, (topFace - baseY) * 0.52)],
    color: 'accent', color2: 'primary', glow: soft ? 0.85 : 0,
    alpha: soft ? (u: number) => 0.56 + 0.12 * Math.sin(TAU * u * cycles + phase) : 1,
    p: poolP, close: closeOut,
  });

  // ---- 2. One tall 3D column of hot air streaming up through the whole shelf stack and out of the top.
  const volBase = {
    material: 'fire' as const, fallback: kilnHeatVeil,
    color: 'core' as const, color2: 'primary' as const, color3: 'secondary' as const,
    thickness: width / Math.max(0.25, heatW), turbulence: turb, flow: 0.32 * calmK,
    glow: soft ? 0.62 : 0.12,
  };
  const stackTop = topFace + (gap + 0.5) * k;
  const stackSpan = stackTop - baseY;
  fx.volume({
    ...volBase, name: 'heat', pos: [0, baseY + stackSpan * 0.5], size: [heatW, stackSpan * 0.5],
    density: 1.0 + 0.18 * haze,
    p: { cycles, phase, turb, density: haze * 0.9, solid: flat ? 1 : 0 },
    close: closeOut,
  });

  // ---- 3. Warm billows of rising air, launched in 3D from a box through the shelf stack (from3d) and its planar box in 2D.
  {
    const midY = (baseY + topFace) * 0.5;
    const span = Math.max(0.25, topFace - baseY);
    fx.field({
      name: 'puffs', sprite: 'puff',
      rate: 11 * haze * k * calmK * gaps,
      life: [0.5, 1],
      from: { shape: 'box', w: heatW * 1.9, h: span * 0.92, at: [0, midY] },
      from3d: { shape: 'box', w: heatW * 1.9, h: span * 0.92, d: heatW * 1.3, at: [0, midY, 0] },
      dir: UP, spread: 0.3,
      speed: [0.55 * beam, 0.95 * beam],
      gravity: -1.05 * beam, drag: 1.15, gravityZ: 0, dragZ: 1.15,
      size: [(0.16 + 0.14 * heatW) * airy, (0.28 + 0.24 * heatW) * airy],
      sizeOver: keys([0, 0.25], [0.2, 0.85], [0.55, 1], [0.85, 0.62], [1, 0]),
      alpha: soft ? 0.55 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.8], [0.92, 0], [1, 0]),
      flow: { strength: 0.36 * turb * calmK, scale: 0.62, scroll: 0.85, z: 0.16 * turb * calmK },
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.22 : 0,
      close: closeOut,
    });
  }

  // ---- 4. The kiln shelves themselves: horizontal refractory slabs stacked at even gaps.
  for (let i = 0; i < n; i++) {
    fx.shape(kilnShelf, {
      name: 'shelves', pos: [0, yOf(i)], size: [width, slab],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.18 : 0,
      p: { hot: (u: number) => hotOf(i, u), grain: grain + i * 0.137, solid: flat ? 1 : 0, bevel: 0.42 + 0.25 * heatWidth },
      close: closeOut,
    });
  }

  // ---- 5. Corner kiln posts standing in 3D between each pair of shelves.
  for (let i = 0; i < gaps; i++) {
    const size = gap * k;
    const base = yOf(i) + slab;
    fx.mesh({
      name: 'posts', geometry: 'column', count: 2, radius: width * 0.82, rot: 0,
      pos: [0, 0, base], size, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.1,
      close: closeOut,
      fallback: { shape: kilnPost, spec: {
        pos: [0, 0.866 * (base + size * 0.5)], size: [size * 0.24, size * 0.45],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
        p: { hot: 0.62 + 0.3 * haze, grain: grain + i * 0.31, solid: flat ? 1 : 0 },
        close: closeOut,
      } },
    });
  }

  // ---- 6. Glowing embers and motes carried up through the gaps (3D sphere flight with a planar box for 2D).
  for (let i = 0; i < gaps; i++) {
    const y = yOf(i) + slab;
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity / gaps,
      life: [0.5, 1],
      from: { shape: 'box', w: heatW * 1.5, h: 0.1 * k, at: [0, y] },
      flight: { from3d: { shape: 'sphere', at: [0, y, 0], r: heatW * 0.45 }, flowZ: 0.12 * turb * calmK },
      dir: UP, spread: 0.34,
      speed: [0.6 * beam, 1.05 * beam],
      gravity: -1.15 * beam, drag: 0.95,
      ...(calm ? {} : { wobble: { amp: 0.09 * heatW, freq: 0.7 + 0.5 * curl } }),
      size: [0.038 * k, 0.072 * k], aspect: [1.5, 2.5],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.6, 0.75], [1, 0]),
      alphaOver: soft ? keys([0, 0], [0.12, 1], [0.65, 0.7], [1, 0]) : undefined,
      spin: calm ? 0 : [-3, 3],
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.78 : 0.25,
      close: closeOut,
    });
  }

  // ---- 7. Warm light cast by the rack into the scene.
  fx.light({
    name: 'warmth', color: 'primary', radius: width * 2.4,
    pos: [0, (baseY + topFace) * 0.5],
    intensity: (u: number) => (0.6 + 0.2 * Math.sin(TAU * u * cycles + phase)) * haze,
    close: { alpha: closeAlpha },
  });

  // ---- 8. Refracting heat haze above the stack, with wavy rising ripples as its ordinary fallback.
  const rippleSpec: ShapeSpec = {
    pos: [0, topFace + 0.46 * k], size: [heatW * 1.4, 0.52 * k],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.45 : 0, alpha: soft ? 0.5 : 1,
    p: { cycles, phase, turb, density: haze, solid: flat ? 1 : 0 },
    close: closeOut,
  };
  fx.post(heatBlur, {
    name: 'shimmer', anchored: true,
    color: 'primary', color2: 'accent', color3: 'core',
    p: {
      width: heatW * 2.2,
      height: (topFace + 0.55) * 0.72,
      grain: 0.36 + 0.08 * curl,
      rise: 1.45 * rise * (calm ? 0.3 : 1),
      strength: 0.115 * haze * calmK * (soft ? 1 : 0.5),
    },
    close: { alpha: closeAlpha },
    fallback: { shape: kilnHeatRipples, spec: rippleSpec },
  });

  // ---- Sound.
  fx.sound('fire', { loop: true, volume: 0.2, pitch: 0.66 });
  fx.sound('shimmer', { loop: true, volume: 0.08, pitch: 0.75 });
}

export default defineEffect({
  id: 'fire.kiln-shelf-heat-rise',
  title: 'Heat rising through kiln shelves',
  category: 'fire',
  use: 'Place on a stacked kiln shelf rack while it fires: hot air rises from shelf to shelf, carrying embers and shimmering out above the top shelf.',
  find: {
    en: ['heat rising through kiln shelves', 'kiln shelf heat shimmer', 'hot air rising through shelf stack', 'firing kiln shelves convection', 'pottery kiln shelves heat'],
    zh: ['热量穿过窑板上升', '窑板间的热浪', '棚板热气上升', '烧窑隔板热流'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2,
  extentMax: 3.7,
  center: [0, 1.5],
  elemental: true,
  kind: 'vapour',
  objects: ['shelves', 'posts'],
  needs: ['scene-image'],
  params: {
    shelves: { default: 3, min: 2, max: 4, about: 'Number of kiln shelves stacked in the rack.' },
    shelfWidth: { default: 1.7, min: 1.2, max: 2.25, about: 'Half-width of each refractory shelf slab in units.' },
    gap: { default: 0.62, min: 0.42, max: 0.8, about: 'Clear height of the gap between two shelves that the heat climbs through.' },
    heatWidth: { default: 0.85, min: 0.5, max: 1.2, about: 'Half-width of the rising heat columns, puffs and embers.' },
    rise: { default: 1, min: 0.65, max: 1.45, about: 'Upward speed and reach of the rising heat and embers.' },
    curl: { default: 1, min: 0.35, max: 1.75, about: 'How much the rising heat weaves, curls and wobbles.' },
    haze: { default: 1, min: 0.45, max: 1.5, about: 'Density and brightness of the hot haze, puffs and shimmer.' },
    motes: { default: 22, min: 8, max: 42, about: 'Glowing embers drifting up through the gaps per second.' },
  },
  variants: {
    bisque: {
      about: 'An early low bisque fire: a short wide-gapped stack with slow soft haze and only a few embers.',
      colors: ['#e25a24', '#6b1f12', '#ff9b47'],
      params: { shelves: 2, gap: 0.74, heatWidth: 0.66, rise: 0.72, curl: 0.6, haze: 0.62, motes: 10 },
    },
    whiteHeat: {
      about: 'Peak porcelain firing: a packed four-shelf rack with fast bright heat and a swarm of embers.',
      colors: ['#ffc247', '#b83a10', '#fff4c8'],
      params: { shelves: 4, gap: 0.56, heatWidth: 1.08, rise: 1.38, curl: 1.45, haze: 1.38, motes: 40 },
      intensity: 1.1,
    },
    sootSmoke: {
      about: 'A smoky reduction fire: dense curling vapour and few embers drifting over three shelves.',
      colors: ['#c9a273', '#4a3a35', '#f2e2c4'],
      params: { shelves: 3, gap: 0.7, heatWidth: 0.98, rise: 0.9, curl: 1.7, haze: 1.45, motes: 12 },
      speed: 0.85,
    },
    tallStack: {
      about: 'A tall slow soak: four wide shelves with a broad lazy column of heat pouring out of the top.',
      params: { shelves: 4, gap: 0.78, shelfWidth: 2.05, heatWidth: 1.12, rise: 0.8, curl: 0.7, motes: 18 },
      speed: 0.8,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

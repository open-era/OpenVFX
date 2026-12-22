import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { skylightFrame, skylightWeb } from '../../shapes/skylight-caustics.ts';

type Params = 'radius' | 'panes' | 'cells' | 'width' | 'warp' | 'drift' | 'rain' | 'streak' | 'ripple';

/** Seconds per loop: a whole number of 15 fps toon and 12 fps pixel drawings. */
const PERIOD = 3;
const RELEASE = 0.6;
/** Seconds a raindrop takes to fall from the top of the rain shaft onto the glass; divides PERIOD. */
const DROP_LIFE = 0.5;
/** Seconds a splash ring lives on the glass; divides PERIOD. */
const RING_LIFE = 0.5;

type Geometry = { kind: 'custom'; positions: number[]; indices: number[] };

/** Append an axis-aligned box in skylight-frame axes (right, away, up) with outward-facing triangles. */
function addBox(r0: number, r1: number, a0: number, a1: number, u0: number, u1: number, pos: number[], idx: number[]): void {
  const base = pos.length / 3;
  pos.push(
    r0, a0, u0, r1, a0, u0, r1, a1, u0, r0, a1, u0,
    r0, a0, u1, r1, a0, u1, r1, a1, u1, r0, a1, u1,
  );
  const faces = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 1, 2, 6, 1, 6, 5];
  for (const f of faces) idx.push(base + f);
}

/** The overhead skylight frame: square mullions splitting the glass into panes, thicker on the outer border. */
function frameGeometry(panes: number, bar: number): Geometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const h = 0.03;
  for (let i = 0; i <= panes; i += 1) {
    const at = -1 + (2 * i) / panes;
    const half = i === 0 || i === panes ? bar * 1.5 : bar;
    addBox(at - half, at + half, -1, 1, -h, h, positions, indices);
    addBox(-1, 1, at - half, at + half, -h, h, positions, indices);
  }
  return { kind: 'custom', positions, indices };
}

function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { radius, cells, width, warp, drift, rain, streak, ripple } = fx.p;
    const panes = Math.round(fx.p.panes);
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const S = radius * (0.86 + 0.14 * k);
    const glassH = S * 0.5;
    const topY = glassH + 0.95;
    const cycles = calm ? 1 : Math.max(1, Math.round(drift * 2));
    const threads = width * (pixel ? 1.28 : 1.12);
    const bar = 0.022;
    const ringReach = ripple * 1.5 * k;
    const settle = keys([0, 1], [0.46, 0]);
    const dropClose = { size: keys([0, 1], [0.35, 0]) };

    // 1. The continuous caustic web across the floor, shaded into panes by the skylight above.
    fx.shape(skylightWeb, {
      name: 'caustics', space: 'ground', size: S,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.86,
      p: {
        cells, cycles, width: threads, warp: calm ? warp * 0.72 : warp, strength: 1,
        panes, bar, radius: 0.92,
      },
      close: { size: settle },
    });

    // 2. The overhead skylight frame, turning with the scene while the pool lies on the floor.
    fx.mesh({
      name: 'skylight', geometry: frameGeometry(panes, bar), size: S, pos: [0, 0, glassH],
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.14, alpha: 0.86,
      close: { size: settle },
      fallback: {
        shape: skylightFrame,
        spec: {
          space: 'ground', pos: [0, 0], size: S, color: 'accent', color2: 'secondary', color3: 'primary',
          glow: 0.16, p: { panes, bar }, close: { size: settle },
        },
      },
    });

    // 3. Raindrops falling through the air in three dimensions onto the overhead glass.
    fx.field({
      name: 'rain', sprite: 'spark', rate: (rain * fx.intensity) / DROP_LIFE, life: DROP_LIFE,
      from: { shape: 'box', w: S * 1.72, h: S * 1.72, at: [0, 0] },
      from3d: { shape: 'box', at: [0, topY, 0], w: S * 1.72, h: 0.04, d: S * 1.72 },
      dir: -Math.PI / 2, spread: 0.012, speed: [0.2, 0.48],
      gravity: 9, drag: 2, gravityZ: 0, dragZ: 2,
      size: [0.028 * k, 0.046 * k], aspect: [3.8 * streak, 6.2 * streak], rot: 'velocity',
      sizeOver: fade(0.08, 0.14), alpha: 0.95,
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.55 : 0.12,
      close: dropClose,
    });

    // 4. Splash rings on the glass where each drop lands, lifted to the skylight height.
    fx.sprites({
      name: 'glass', space: 'ground', sprite: 'ring',
      rate: (rain * 0.52 * fx.intensity) / RING_LIFE, life: RING_LIFE,
      from: { shape: 'box', w: S * 1.66, h: S * 1.66 },
      depthOffset: glassH, speed: 0, drag: 0,
      size: [ringReach * 0.54, ringReach * 0.92],
      sizeOver: (u) => 0.42 + 1.35 * u,
      alphaOver: fade(0.1, 0.72), alpha: 0.86,
      color: ['accent', 'core', 'primary'], glow: soft ? 0.62 : 0.12,
      close: dropClose,
    });

    // 5. Beads of water catching light on the glass panes.
    fx.sprites({
      name: 'beads', space: 'ground', sprite: 'flare',
      rate: (rain * 0.6 * fx.intensity) / RING_LIFE, life: RING_LIFE,
      from: { shape: 'box', w: S * 1.64, h: S * 1.64 },
      depthOffset: glassH, speed: 0, drag: 0,
      size: [0.028 * k, 0.05 * k],
      sizeOver: keys([0, 1], [0.15, 1], [0.42, 0.8], [1, 0]),
      alphaOver: fade(0.12, 0.6), alpha: 0.95,
      spin: [-1.2, 1.2],
      color: ['core', 'accent', 'primary'], glow: 1,
      close: dropClose,
    });

    // 6. A soft blue pool of light for hosts that light the scene.
    fx.light({
      name: 'caustics', color: 'primary', pos: [0, 0.3, 0], radius: S * 1.8 + 0.9,
      intensity: 0.55 * k * (calm ? 0.8 : 1), close: { alpha: keys([0, 1], [0.5, 0]) },
    });

    fx.sound('rain', { loop: true, volume: 0.32 * Math.min(1.2, 0.5 + rain / 110), pitch: 0.9 });
    fx.sound('drip', { at: 0.75, volume: 0.22, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'light.skylight-raindrops-caustics',
  title: 'Skylight raindrops cast blue caustics',
  category: 'light',
  use: 'Place on the floor beneath a glass skylight while it rains, to show raindrops on the overhead panes casting a continuous web of blue caustics below.',
  find: {
    en: ['skylight raindrops cast blue caustics', 'raindrops on overhead glass', 'blue caustic web on floor', 'rain on skylight', 'glass roof rain caustics', 'paned skylight light pool'],
    zh: ['天窗雨滴投下蓝色焦散', '玻璃顶雨滴光网', '天窗雨打玻璃', '雨滴焦散蓝色光网', '头顶天窗雨滴', '地面蓝色焦散网'],
  },
  events: ['weather.rain', 'ambient.fireflies'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  center: [0, 0.35], extent: 2.7, extentMax: 3.4,
  kind: 'lightcast', objects: ['skylight'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.6, max: 2.95, about: 'Half-width of the caustic pool and skylight on the floor, in units.' },
    panes: { default: 3, min: 2, max: 5, about: 'Number of glass panes across each side of the skylight; rounded to a whole number.' },
    cells: { default: 3, min: 2, max: 4.4, about: 'Density of the caustic web cells across the pool.' },
    width: { default: 0.12, min: 0.075, max: 0.17, about: 'Breadth of each focused caustic thread.' },
    warp: { default: 1, min: 0.35, max: 1.6, about: 'How strongly drop ripples bend the light web.' },
    drift: { default: 1, min: 0.3, max: 1.75, about: 'Travel of the light web in flow cycles per loop.' },
    rain: { default: 80, min: 20, max: 150, about: 'Number of raindrops falling onto the glass.' },
    streak: { default: 1, min: 0.55, max: 1.6, about: 'Length of each falling raindrop streak relative to its width.' },
    ripple: { default: 0.1, min: 0.055, max: 0.16, about: 'Reach of the splash rings spreading from each drop on the glass.' },
  },
  variants: {
    blueSkylight: {
      about: 'Deep blue light floods a dense, fine web of caustics through a wide paned skylight in steady rain.',
      colors: ['#3f8cff', '#123a9c', '#8fd4ff', '#e8f6ff'], speed: 1.1,
      params: { cells: 3.8, width: 0.1, panes: 4, rain: 115, drift: 1.3, warp: 1.15 },
    },
    moonCalm: {
      about: 'A slow, pale moonlight web with few drops and broad panes drifts across the pool.',
      colors: ['#7fd8ff', '#1d4f7a', '#bdefff', '#f4fdff'], speed: 0.72,
      params: { cells: 2.2, width: 0.15, warp: 0.45, rain: 24, streak: 0.7, drift: 0.35, panes: 2, ripple: 0.14 },
    },
    stormBurst: {
      about: 'A fast, heavy downpour shakes a tight, bright web beneath narrow panes.',
      colors: ['#59b6ff', '#26227f', '#ffd9ff', '#ffffff'], speed: 1.35,
      params: { rain: 150, streak: 1.45, ripple: 0.155, panes: 5, cells: 4.2, warp: 1.45, drift: 1.7 },
    },
  },
  build: make(false),
  reduced: make(true),
});

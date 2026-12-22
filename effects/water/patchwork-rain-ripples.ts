import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { patchworkRipples, rippleCrests } from '../../shapes/rain-patchwork.ts';

type Params = 'tiles' | 'warp' | 'reach' | 'width' | 'sites' | 'rain' | 'splashes' | 'shimmer' | 'depth';

/** Half-width of the wet patch on the floor in effect units. */
const HALF = 2.2;
/** Height the rain enters from, in effect units. */
const TOP = 1.5;

function rainReflections(fx: Fx<Params>, calm: boolean): void {
  const { tiles, warp, reach, width, sites, rain, splashes, shimmer, depth } = fx.p;
  const seed = fx.rand.next();
  const rate = rain * (calm ? 0.45 : 1) * fx.intensity;
  const splashRate = splashes * (calm ? 0.45 : 1) * fx.intensity;
  const w = warp * (calm ? 0.72 : 1);
  const sh = shimmer * (calm ? 0.6 : 1);
  const siteCover = calm ? sites * 0.62 : sites;
  const W = HALF * 0.88;
  const floor = [HALF, HALF * depth] as const;
  const closePatch = { size: keys([0, 1], [0.38, 0], [1, 0]) };
  const closeSpray = { size: keys([0, 1], [0.36, 0], [1, 0]) };

  // The wet patchwork of reflected colours lying flat on the floor, bent by the ripples across it.
  fx.shape(patchworkRipples, {
    name: 'patchwork', space: 'ground', size: floor,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
    close: closePatch,
    p: { seed, cover: siteCover, reach, warp: w, cell: tiles, shimmer: sh },
  });
  // Expanding ripple crests (with an inner echo ring) from the same impact sites, clipped to the wet patch.
  fx.shape(rippleCrests, {
    name: 'ripples', space: 'ground', size: floor,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.8,
    close: closePatch,
    p: { seed, cover: siteCover, reach, width },
  });
  // Falling raindrops: a vertical stream across the patch, spread through depth toward the viewer.
  fx.sprites({
    name: 'drops', sprite: 'spark', rate: rate * 0.82,
    life: [0.36, 0.5],
    from: { shape: 'line', from: [-W, TOP], to: [W, TOP] },
    dir: -Math.PI / 2, spread: 0.03, speed: [0.1, 0.5], gravity: 13,
    size: [0.02, 0.042], aspect: [3.2, 6.2],
    sizeOver: keys([0, 0.78], [0.5, 1], [1, 0.86]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [0.92, 0]),
    depthOffset: (p) => (p.r[3] - 0.5) * 2.6,
    color: ['core', 'primary', 'accent'], glow: 0.65,
    close: closeSpray,
  });
  // Splash droplets kicked upward from the wet floor when the drops land.
  fx.sprites({
    name: 'splashes', sprite: 'drop', rate: splashRate,
    life: [0.34, 0.5],
    from: { shape: 'line', from: [-W * 0.7, 0.02], to: [W * 0.7, 0.02] },
    dir: Math.PI / 2, spread: 0.65, speed: [1.4, 3.0], gravity: 14,
    size: [0.035, 0.075], aspect: [1.1, 1.6],
    sizeOver: keys([0, 0.85], [0.55, 0.65], [1, 0.15]),
    alphaOver: keys([0, 0.1], [0.16, 1], [0.72, 0.85], [1, 0]),
    depthOffset: (p) => (p.r[3] - 0.5) * 2.4,
    color: ['core', 'primary', 'accent'], glow: 0.8,
    close: closeSpray,
  });

  fx.sound('rain', { loop: true, volume: 0.32 });
  fx.sound('drip', { at: 0.42, volume: 0.22, pitch: 1.3 });
  fx.sound('drip', { at: 1.28, volume: 0.18, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.patchwork-rain-ripples',
  title: 'Rain ripples in patchwork reflections',
  category: 'water',
  use: 'Place on a wet patch of floor in rain when drops should bend a patchwork of reflected colour patches with spreading ripples.',
  find: {
    en: [
      'rain ripples through patchwork reflections',
      'raindrops warping patchwork reflections',
      'ripples across a patchwork puddle',
      'rain on mosaic reflected colours',
    ],
    zh: ['雨滴涟漪扭曲拼贴倒影', '雨水波纹穿过拼块反光', '雨落拼贴水面', '雨滴搅动彩色倒影'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.65,
  attack: 0.2,
  extent: 2.3,
  kind: 'reflect',
  objects: [],
  elemental: true,
  params: {
    tiles: { default: 4.5, min: 3, max: 7, about: 'Patch columns across the puddle; higher breaks the reflection into smaller patches.' },
    warp: { default: 0.15, min: 0.04, max: 0.2, about: 'How far passing ripples bend the patch borders.' },
    reach: { default: 0.34, min: 0.2, max: 0.5, about: 'How far each ripple travels across the wet patch.' },
    width: { default: 0.032, min: 0.015, max: 0.06, about: 'Thickness of each ripple ring.' },
    sites: { default: 0.85, min: 0.5, max: 1, about: 'Share of the eight drop sites that strike each loop.' },
    rain: { default: 90, min: 35, max: 170, about: 'Falling raindrops per second.' },
    splashes: { default: 30, min: 10, max: 60, about: 'Splash droplets thrown up per second.' },
    shimmer: { default: 0.05, min: 0.015, max: 0.11, about: 'Slow surface wobble of the reflected patches.' },
    depth: { default: 0.62, min: 0.4, max: 0.95, about: 'Depth of the floor plane, with 1 for an overhead view.' },
  },
  variants: {
    drizzle: {
      about: 'Fine drizzle with many small reflected patches and thin quick rings.',
      params: { tiles: 6.2, warp: 0.05, reach: 0.24, width: 0.018, sites: 0.6, rain: 38, splashes: 12, shimmer: 0.03, depth: 0.62 },
      speed: 0.85,
    },
    downpour: {
      about: 'A heavy storm of fat rings that strongly bends the reflected patchwork.',
      colors: ['#5fd4ff', '#145a8c', '#a9f0ff', '#f4ffff'],
      params: { tiles: 3.4, warp: 0.19, reach: 0.48, width: 0.055, sites: 1, rain: 170, splashes: 60, shimmer: 0.085, depth: 0.6 },
      speed: 1.2,
    },
    stainedGlass: {
      about: 'Bold stained-glass patches with thick slow rings in warm jewel colours.',
      colors: ['#ff5fa2', '#7a1fa8', '#ffd166', '#fff6d8'],
      params: { tiles: 3, warp: 0.13, reach: 0.44, width: 0.05, sites: 0.9, rain: 70, splashes: 26, shimmer: 0.03, depth: 0.56 },
      speed: 0.78, glow: 0.32,
    },
    shallowTray: {
      about: 'A wide overhead tray of reflections with tiny quick ripples and light rain.',
      params: { depth: 0.95, tiles: 5.2, warp: 0.07, reach: 0.3, width: 0.024, sites: 0.75, rain: 60, splashes: 18, shimmer: 0.07 },
      speed: 1.1,
    },
  },
  build(fx) { rainReflections(fx, false); },
  reduced(fx) { rainReflections(fx, true); },
});

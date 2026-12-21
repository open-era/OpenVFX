import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ashDrift, freshConcrete } from '../../shapes/ash-coat.ts';

type Params = 'ash' | 'grain' | 'wind' | 'bands' | 'cover' | 'saltation' | 'drift';

// Seconds the play takes: a gust drives ash across the fresh slab, deposits it in windblown streaks, then scours it away.
const DUR = 2.8;
// Half width along the wind and half depth across it of the concrete slab, in effect units.
const W = 2.35;
const D = 1.2;

/** Both full and reduced-motion builds share this body; `calm` only settles the hops and flutter. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { ash, grain, wind, bands, cover, saltation, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // ---- 1. The fresh concrete slab: the flat surface the ash settles onto.
  fx.shape(freshConcrete, {
    name: 'concrete', space: 'ground', dur: DUR, size: [W, D],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 1], [0.9, 1], [0.945, 0.4], [0.97, 0], [1, 0]),
    p: {
      wet: soft ? 0.72 : 0.5, grit: soft ? 0.62 : 0.5, joint: 0.55,
      dissolve: keys([0, 0], [0.72, 0], [0.93, 0.68], [0.97, 1], [1, 1]),
    },
  });

  // ---- 2. The windblown ash layer growing across the slab from the upwind edge.
  fx.shape(ashDrift, {
    name: 'coating', space: 'ground', dur: DUR, size: [W, D],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.08 : 0.02,
    alpha: keys([0, 1], [0.9, 1], [0.945, 0.4], [0.97, 0], [1, 0]),
    p: {
      front: keys([0, 0], [0.05, 0], [0.6, 1], [1, 1]),
      cover, bands, thick: 0.35 + 0.65 * cover,
      scour: keys([0, 0], [0.7, 0], [0.92, 0.7], [0.965, 1], [1, 1]),
    },
  });

  // ---- 3. A curling sheet of fine ash streaming across the air above the slab in 3D (from3d volume + flow).
  const gustSpan = 4.4 / (wind * 1.15);
  const gustLife: readonly [number, number] = [0.55 * gustSpan, gustSpan];
  const gustEmit = Math.max(0.2, Math.min(1.35, DUR - 0.15 - gustLife[1]));
  const cloudY = 0.78 * drift;
  fx.field({
    name: 'gust', sprite: 'mote',
    at: 0.05, emit: gustEmit,
    count: Math.round(ash * 2.2 * fx.intensity),
    life: gustLife,
    from3d: { shape: 'box', w: 1.2, h: 1.05 * drift, d: 1.9, at: [-2.0, cloudY, 0] },
    dir: 0.04, spread: 0.14,
    speed: [wind * 0.8, wind * 1.15],
    gravity: 0.7 * drift,
    drag: 0.35,
    flow: { strength: calm ? 0.25 : 0.7, scale: 0.7, scroll: calm ? 0.5 : 1.6, z: 0.2 },
    size: [grain * 0.26 * k, grain * 0.72 * k],
    sizeOver: keys([0, 0.08], [0.18, 1], [0.76, 1], [1, 0]),
    alpha: flat ? 0.85 : 0.55,
    alphaOver: fade(0.12, 0.3),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.28 : 0.04,
  });

  // ---- 4. Larger ash flakes riding the gust in a 3D cloud above the slab, dropping onto it and settling.
  // Life scales inversely with wind speed so a flake always crosses the same stretch of slab; gravity scales with
  // wind squared and cloud height so it also reaches the slab whatever wind and drift do.
  const airLife: readonly [number, number] = [0.64 * (4 / wind), 1.12 * (4 / wind)];
  const airEmit = Math.max(0.2, Math.min(1.32, DUR - 0.2 - airLife[1]));
  fx.sprites({
    name: 'airborne', sprite: 'mote',
    at: 0.08, emit: airEmit,
    count: Math.round(ash * 0.75 * fx.intensity),
    life: airLife,
    from: { shape: 'box', at: [-1.86, cloudY], w: 1.1, h: 1.3 * drift },
    flight: { from3d: { shape: 'sphere', at: [-1.86, cloudY, 0], r: 0.62 * drift }, dragZ: 0.55, flowZ: 0.18 },
    dir: 0, spread: 0.16,
    speed: [wind * 1.02, wind * 1.5],
    gravity: 5.6 * (wind / 4) ** 2 * drift,
    drag: 0.55,
    wobble: { amp: calm ? 0.025 : 0.1, freq: 2.6 },
    size: [grain * 0.6 * k, grain * 1.5 * k],
    aspect: [1.25, 2.4],
    rot: [-0.6, 0.6],
    spin: calm ? 0 : [-2.2, 2.2],
    sizeOver: keys([0, 0.1], [0.16, 1], [0.8, 1], [1, 0]),
    alpha: flat ? 0.92 : 0.82,
    alphaOver: fade(0.12, 0.22),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.4 : 0.06,
    each(p) {
      if (p.y < 0.03 || p.x > 2.14) {
        p.alpha = 0;
        p.size = 0;
        return;
      }
      const touch = ease.smooth(clamp01((p.y - 0.02) / 0.16));
      const leave = ease.smooth(clamp01((2.16 - p.x) / 0.3));
      const env = touch * leave;
      p.alpha *= env;
      p.size *= 0.45 + 0.55 * env;
    },
  });

  // ---- 5. Coarse grains skipping and bouncing low over the slab, streaked along their arcs.
  const dirAngle = (0.12 + 0.26 * saltation) * (calm ? 0.78 : 1);
  const saltMid = wind * 0.96;
  const flight = calm ? 0.98 : 0.86;
  const saltGravity = (2 * saltMid * Math.sin(dirAngle)) / flight;
  const saltLife: readonly [number, number] = [0.55, 1.28];
  const saltAt = 0.12;
  const saltEmit = Math.max(0.2, Math.min(1.25, DUR - saltAt - 0.08 - saltLife[1]));
  fx.sprites({
    name: 'saltation', sprite: 'spark',
    at: saltAt, emit: saltEmit,
    count: Math.round(ash * 0.85 * fx.intensity),
    life: saltLife,
    from: { shape: 'box', at: [-1.9, 0.1], w: 0.95, h: 0.08 },
    flight: { from3d: { shape: 'sphere', at: [-1.9, 0.16, 0], r: 0.12 }, tilt: 0.1, dragZ: 0.4, flowZ: 0.08 },
    dir: dirAngle, spread: 0.22,
    speed: [wind * 0.8, wind * 1.12],
    gravity: saltGravity,
    drag: 0.18,
    wobble: { amp: calm ? 0 : 0.05, freq: 3.2 },
    size: [grain * 0.85 * k, grain * 1.45 * k],
    aspect: [2.0, 3.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.06], [0.15, 1], [0.84, 1], [1, 0]),
    alpha: flat ? 0.95 : 0.88,
    alphaOver: fade(0.06, 0.16),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0.08,
    each(p) {
      if (p.y < 0.03 || p.x > 2.14) {
        p.alpha = 0;
        p.size = 0;
        return;
      }
      const touch = ease.smooth(clamp01((p.y - 0.02) / 0.1));
      const leave = ease.smooth(clamp01((2.16 - p.x) / 0.26));
      const env = touch * leave;
      p.alpha *= env;
      p.size *= 0.4 + 0.6 * env;
    },
  });

  fx.sound('wind', { at: 0.05, pitch: 0.7, volume: 0.55 });
  fx.sound('whoosh', { at: 0.16, pitch: 0.6, volume: 0.42 });
}

export default defineEffect({
  id: 'weather.windblown-ash',
  title: 'Windblown ash on fresh concrete',
  category: 'weather',
  use: 'Place on a fresh concrete slab for a gust that drives ash across it and settles it in windblown streaks.',
  find: {
    en: [
      'windblown ash coating fresh concrete', 'ash settling on a concrete slab', 'gust depositing ash streaks',
      'volcanic ash drifting over wet concrete', 'wind carrying ash across fresh concrete',
    ],
    zh: ['风吹火山灰覆盖新浇混凝土', '灰烬随风落在混凝土上', '风把灰吹成条带铺在湿混凝土上', '火山灰沉积在新混凝土地面'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once', duration: DUR, extent: 2.92, center: [0, 0.32],
  kind: 'grains', objects: ['concrete'], elemental: true,
  params: {
    ash: { default: 320, min: 120, max: 480, about: 'Number of airborne ash flakes carried in the gust.' },
    grain: { default: 0.09, min: 0.055, max: 0.13, about: 'Size of the ash flakes and skipping grains.' },
    wind: { default: 4, min: 2.4, max: 6, about: 'Speed of the gust carrying ash across the slab.' },
    bands: { default: 9, min: 4, max: 16, about: 'Number of windblown streaks in the ash coating.' },
    cover: { default: 0.85, min: 0.35, max: 1, about: 'How solidly the ash layer coats the slab; 0.35 leaves sparse streaks.' },
    saltation: { default: 1, min: 0.35, max: 1.8, about: 'How high loose grains skip and bounce along the slab.' },
    drift: { default: 1, min: 0.65, max: 1.45, about: 'How high the loose ash cloud drifts above the slab.' },
  },
  variants: {
    heavyGale: {
      about: 'A fierce grey gale packs thick dark ash almost solid across the slab.',
      colors: ['#8a8f9c', '#3c3f4d', '#e3e7f0', '#ffffff'],
      speed: 1.12, params: { ash: 460, wind: 5.6, bands: 14, cover: 1, saltation: 1.5, drift: 1.2 },
    },
    lightDusting: {
      about: 'A gentle breeze leaves a pale, patchy dusting of fine ash on the slab.',
      colors: ['#d8d3c6', '#8d8474', '#fff6e1', '#ffffff'],
      speed: 0.86, params: { ash: 150, grain: 0.06, wind: 2.8, bands: 5, cover: 0.4, saltation: 0.45, drift: 0.75 },
    },
    cinderGust: {
      about: 'A hot gust drives glowing cinder-coloured ash in fast skipping streaks.',
      colors: ['#ff7a2c', '#5a2a22', '#ffe07a', '#fff4d6'],
      glow: 0.22, params: { ash: 360, wind: 5.2, saltation: 1.55, cover: 0.72, drift: 1.1 },
      parts: { saltation: { colors: ['#fff2b0', '#ffcf4a', '#ff7a2c', '#8c2f1e'] } },
    },
  },
  build(fx) { compose(fx, fx.reduced === true); },
});

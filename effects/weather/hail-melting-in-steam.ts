import { clamp01, defineEffect, ease, hash01, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { steamPlume } from '../../shapes/hail-melting-in-steam.ts';

type Param = 'hail' | 'hailSize' | 'fall' | 'plume' | 'width' | 'density' | 'curl' | 'puddles';

// 3 s: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), and a multiple of every
// particle layer's longest life (1.5 s, 0.75 s), so the loop closes without a jump.
const PERIOD = 3;
const RELEASE = 0.8;
// Height where the hailstones enter above the vent, the base launch speed and downward pull, in effect units.
const TOP = 3.15;
const V0 = 0.9;
const G = 4.2;
const BASE_PLUME = 2.15;
// Height of the vent mouth above the floor.
const RISE = 0.18;
// Distance a hailstone falls through the steam while it shrinks to nothing.
const MELT_BAND = 0.85;
// The blue of water, in degrees: the role of a theme whose hue sits nearest it paints the meltwater and floor pools.
const WATER_HUE = 205;

/** How far a colour is from reading as water: its hue's distance from WATER_HUE in degrees, 180 for a grey. */
function dry(c: readonly [number, number, number]): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.12) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const deg = ((((h * 60) % 360) + 360) % 360);
  const d = Math.abs(deg - WATER_HUE);
  return Math.min(d, 360 - d);
}

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the fall and smooths the plume. */
function hailInSteam(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { hail, hailSize, fall, plume, width, density, curl, puddles } = fx.p as Record<Param, number>;
    const soft = fx.look.edge > 0.2;
    const k = fx.intensity;
    // The game's gravity multiplier and direction. With gravity 0 nothing falls; reversed, hail falls upward.
    const pull = Math.abs(fx.look.gravity);
    const gdir = fx.look.gravity < 0 ? -1 : 1;
    const down = -gdir * Math.PI / 2;
    const pace = fall * (calm ? 0.7 : 1);
    const v0 = V0 * pace * pull;
    const acc = G * pace * pull;
    const curlNow = curl * (calm ? 0.35 : 1);
    const rise = plume / BASE_PLUME;
    const riseNow = rise * (calm ? 0.72 : 1);
    // The steam top is where the plume meets cold air; hailstones begin to melt just inside it and are gone
    // before they leave the lower half of the plume.
    const meltTop = plume * 0.88;
    const bandBot = Math.max(0.3, meltTop - MELT_BAND);
    const bandMid = (meltTop + bandBot) / 2;
    // The speed a hailstone has when it enters the melt band, so the water drops it becomes carry on from there.
    const vBand = Math.sqrt(v0 * v0 + 2 * acc * Math.max(0.05, TOP - bandMid));
    const snap = { size: keys([0, 1], [0.4, 0], [1, 0]) };
    const open = { size: keys([0, 1], [0.42, 0], [1, 0]) };
    // A per-play phase so two plays of the plume never billow in step.
    const phase = fx.rand.next() * Math.PI * 2;
    // The theme's most watery role: its blue, or its main colour when the palette has no blue near water.
    const wet = (['primary', 'secondary', 'accent'] as const)
      .map((r) => ({ r, d: dry(fx.look.rgb[r]) })).sort((a, b) => a.d - b.d)[0];
    const water: Role = wet && wet.d <= 100 ? wet.r : 'primary';

    // 1. The steam plume: an upright ray-marched volume of warm vapour standing on the vent, with the procedural
    //    steam column as its fallback wherever ray marching is not available.
    fx.volume({
      name: 'plume', fallback: steamPlume, material: 'steam',
      color: 'secondary', color2: 'accent', color3: 'core',
      pos: [0, plume * 0.58],
      size: [width * 1.02, plume * 0.62],
      thickness: 0.86,
      density: (0.85 + 0.55 * density) * (calm ? 0.95 : 1),
      turbulence: (0.85 + 0.3 * curl) * (calm ? 0.7 : 1),
      flow: 0.42 * (calm ? 0.6 : 1),
      glow: soft ? 0.14 : 0,
      p: { phase, lean: fx.rand.range(-0.22, 0.22) * curl, thin: 1 },
      close: { size: keys([0, 1], [0.5, 0.86], [1, 0]) },
    });

    // 2. Rising steam puffs: spatial puffs climb from the vent mouth through the plume's depth, swelling and
    //    curling as they go.
    fx.field({
      name: 'wisps', sprite: 'puff', material: 'steam',
      rate: (18 + 12 * density) * k,
      life: [1, 1.5],
      from3d: { shape: 'box', at: [0, RISE, 0], w: width * 1.5, h: 0.22, d: width * 1.05 },
      dir: Math.PI / 2, spread: 0.42,
      speed: [0.35 * riseNow, 0.85 * riseNow],
      gravity: -1.7 * riseNow,
      drag: 1.05,
      flow: { strength: 0.16 * curlNow * rise, scale: 0.72, scroll: 0.55, z: 0.14 * curlNow },
      size: [0.12 * width, 0.24 * width],
      sizeOver: keys([0, 0.32], [0.14, 0.86], [0.68, 1.06], [1, 1.14]),
      alpha: soft ? 0.4 + 0.14 * density : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.82], [1, 0]),
      color: ['secondary', 'secondary', 'secondary', 'primary', 'accent', 'core'],
      glow: soft ? 0.14 : 0,
      close: open,
    });

    // 3. Falling hailstones: ice pellets drop from above the plume in a deep 3D shower and shrink to nothing
    //    exactly where they cross the steam's melt band.
    fx.sprites({
      name: 'hail', sprite: 'shard', material: 'ice',
      rate: hail * k,
      life: 1.5,
      from: { shape: 'box', at: [0, TOP], w: width * 1.15, h: 0.22 },
      flight: { from3d: { shape: 'sphere', at: [0, TOP, 0], r: width * 0.52 }, tilt: 0.06, dragZ: 1.15, flowZ: 0.05 * curlNow },
      dir: down, spread: 0.07,
      speed: [v0 * 0.86, v0 * 1.14],
      gravity: G * pace,
      drag: 0.14,
      spin: [-5, 5],
      aspect: [1.05, 1.5],
      size: [hailSize * 0.78, hailSize * 1.22],
      alphaOver: keys([0, 0], [0.06, 1], [0.86, 1], [1, 0]),
      color: ['core', water, 'secondary'],
      alpha: soft ? 0.95 : 1,
      glow: soft ? 0.55 : 0,
      close: snap,
      each: (p) => {
        // How far the stone has fallen from the top along the fall direction.
        const d = (TOP - p.y) * gdir;
        const start = TOP - meltTop;
        const end = TOP - bandBot;
        if (d >= end) { p.size = 0; return; }
        if (d > start) {
          const q = 1 - (d - start) / (end - start);
          p.size *= q * q;
        }
      },
    });

    // 4. Meltwater: the shrinking pellets become small water drops that finish falling through the lower steam
    //    and wink out where they meet the floor.
    fx.sprites({
      name: 'melt', sprite: 'mote', material: 'water',
      rate: hail * k * 0.92,
      life: 0.75,
      from: { shape: 'box', at: [0, bandMid], w: width * 1.05, h: (meltTop - bandBot) * 0.62 },
      flight: { from3d: { shape: 'sphere', at: [0, bandMid, 0], r: width * 0.46 }, tilt: 0.06, dragZ: 1.15, flowZ: 0.05 * curlNow },
      dir: down, spread: 0.12,
      speed: [vBand * 0.88, vBand * 1.12],
      gravity: G * pace,
      drag: 0.14,
      rot: 'velocity',
      aspect: [1.05, 1.45],
      size: [hailSize * 0.56, hailSize * 0.85],
      alphaOver: keys([0, 0], [0.08, 1], [0.78, 0.92], [1, 0]),
      color: water,
      alpha: soft ? 0.95 : 1,
      glow: soft ? 0.5 : 0,
      close: snap,
      each: (p) => {
        if (gdir < 0) return;
        const floorY = fx.look.floor?.y ?? 0;
        const h = p.y - floorY;
        if (h <= 0.02) { p.size = 0; return; }
        if (h < 0.2) p.size *= h / 0.2;
      },
    });

    // 5. Melt glints: tiny cold sparks of ice and water flash off inside the warm steam around the melt band.
    fx.field({
      name: 'sparkle', sprite: 'spark', material: 'ice',
      rate: (14 + 6 * curl) * k,
      life: [0.5, 0.75],
      from3d: { shape: 'box', at: [0, bandMid + 0.1, 0], w: width * 1.35, h: (meltTop - bandBot) * 0.9, d: width * 0.95 },
      dir: Math.PI / 2, spread: 0.95,
      speed: [0.12 * riseNow, 0.55 * riseNow],
      gravity: -0.55 * riseNow,
      drag: 1.5,
      flow: { strength: 0.22 * curlNow, scale: 0.62, scroll: 0.85, z: 0.15 * curlNow },
      size: [0.026, 0.058],
      sizeOver: keys([0, 0.25], [0.3, 1], [0.76, 0.7], [1, 0]),
      alpha: soft ? 0.92 : 1,
      alphaOver: keys([0, 0], [0.15, 1], [0.66, 0.82], [1, 0]),
      color: ['core', water],
      glow: soft ? 0.9 : 0,
      close: snap,
    });

    // 6. Floor contact: thin wet rings open on the ground in and around the vent where the melted drops land.
    //    They belong to the floor, so they stay put under any lift or wind the game applies.
    const seed = fx.rand.int(0x7fffffff);
    const rippleLife = 0.72;
    fx.sim<null>({
      name: 'puddles', space: 'ground',
      init: () => null,
      step() {},
      draw(_s, pen, t, io) {
        const count = io.density > 0 ? Math.max(1, Math.round(puddles * k * io.density)) : 0;
        const last = io.stopped ? t - io.sinceStop : t;
        const flat = fx.look.solid > 0;
        for (let i = 0; i < count; i += 1) {
          const phase = (i + hash01(seed, i, 0)) / count;
          const birth = Math.floor(t - phase) + phase;
          const u = (t - birth) / rippleLife;
          if (birth <= last && u >= 0 && u < 1) {
            const x = (hash01(seed, i, 1) * 2 - 1) * width * 0.62;
            const y = (hash01(seed, i, 2) * 2 - 1) * width * 0.42;
            const base = (0.05 + 0.05 * hash01(seed, i, 3)) * (0.75 + 0.25 * width);
            const open = 0.35 + 0.65 * ease.outCubic(clamp01(u / 0.55));
            const fade = 1 - u;
            pen.mark({
              x, y, sprite: 'ring', size: base * open * (flat ? Math.sqrt(fade) : 1), color: water,
              alpha: flat ? 1 : 0.55 + 0.3 * density, glow: soft ? 0.2 : 0,
            });
          }
        }
      },
    });

    fx.sound('rain', { loop: true, volume: 0.22 + 0.006 * hail });
    fx.sound('hiss', { loop: true, volume: 0.16 + 0.08 * density, pitch: 1.05 });
  };
}

export default defineEffect({
  id: 'weather.hail-melting-in-steam',
  title: 'Hail melting in steam',
  category: 'weather',
  use: 'Play over a steaming vent or hot spring: hailstones drop from above and shrink into water drops as they pass through the rising steam plume.',
  find: {
    en: ['falling hailstones melting in steam', 'hail shrinking to water in a steam plume', 'ice pellets melting in rising steam', 'hailstones thawing over a hot spring vent', 'steam plume melting hail'],
    zh: ['冰雹落入蒸汽中融化', '下落的冰雹在蒸汽中变成水', '蒸汽柱融化冰雹', '热泉蒸汽里的冰粒化水', '冰粒缩成水滴'],
  },
  events: ['weather.storm', 'weather.rain'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.05, extentMax: 2.3, center: [0, 1.4],
  kind: 'drops', objects: [], elemental: true,
  params: {
    hail: { default: 26, min: 10, max: 52, about: 'Ice pellets falling through the plume each second.' },
    hailSize: { default: 0.1, min: 0.062, max: 0.14, about: 'Half-width of the largest hailstone.' },
    fall: { default: 1, min: 0.72, max: 1.3, about: 'How fast the hailstones drop into the steam.' },
    plume: { default: BASE_PLUME, min: 1.35, max: 2.75, about: 'Height the steam plume rises to, and where its melt band sits.' },
    width: { default: 1.5, min: 1, max: 2.1, about: 'Width of the steam plume and the hail shower above it.' },
    density: { default: 1, min: 0.55, max: 1.5, about: 'Thickness and opacity of the steam plume.' },
    curl: { default: 1, min: 0.4, max: 1.7, about: 'Turbulence that swirls the rising steam and melt glints.' },
    puddles: { default: 7, min: 3, max: 14, about: 'Wet contact ripples opening on the floor each second; 3 scattered rings, 14 dense overlapping ones.' },
  },
  variants: {
    cloudburst: {
      about: 'A dense, fast shower of big hailstones batters a tall thick plume and floods the floor with ripples.',
      params: { hail: 48, hailSize: 0.118, fall: 1.24, plume: 2.45, density: 1.42, puddles: 13 },
    },
    thinMist: {
      about: 'A sparse slow drizzle of small pellets melts in a low thin wisp of steam with faint rings.',
      params: { hail: 11, hailSize: 0.066, fall: 0.78, plume: 1.42, width: 1.12, density: 0.58, curl: 0.55, puddles: 3 },
    },
    winterSquall: {
      about: 'Cold blue hail gusts through a wide swirling pillar of steam with heavy floor ripples.',
      colors: ['#4aa6ff', '#1e5296', '#a9deff', '#e8f7ff'],
      params: { hail: 36, hailSize: 0.1, fall: 1.18, width: 1.92, plume: 2.5, curl: 1.55, puddles: 12 },
    },
    hotBath: {
      about: 'A low billowing bath of thick steam melts heavy hailstones close to the ground amid dense drops.',
      params: { hail: 32, hailSize: 0.132, fall: 0.92, plume: 1.5, width: 1.78, density: 1.45, curl: 0.6, puddles: 10 },
    },
  },
  build: hailInSteam(false),
  reduced: hailInSteam(true),
});

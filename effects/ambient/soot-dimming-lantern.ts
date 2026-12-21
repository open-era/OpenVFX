import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flatGlow } from '../../shapes/soot-dimming-lantern.ts';

// Solid lantern parts stand on the ground at the effect origin: local x right, y away, z up.
const BASE_PROFILE: readonly Vec2[] = [
  [0.42, 0], [0.46, 0.04], [0.44, 0.10], [0.33, 0.15],
  [0.27, 0.17], [0.27, 0.23], [0.31, 0.25], [0.31, 0.29],
];
const GLASS_PROFILE: readonly Vec2[] = [
  [0.27, 0.29], [0.34, 0.38], [0.39, 0.56], [0.38, 0.76], [0.33, 0.93], [0.28, 1.02],
];
const SOOT_PROFILE: readonly Vec2[] = [
  [0.285, 0.295], [0.353, 0.385], [0.404, 0.56], [0.394, 0.76], [0.343, 0.93], [0.292, 1.015],
];
const ROOF_PROFILE: readonly Vec2[] = [
  [0.36, 1.02], [0.48, 1.04], [0.50, 1.09], [0.46, 1.13], [0.36, 1.17], [0.22, 1.34],
  [0.10, 1.46], [0.06, 1.50], [0.10, 1.53], [0.09, 1.56], [0.05, 1.58], [0, 1.61],
];
const HANDLE_OUTLINE: readonly Vec2[] = [
  [-0.36, 1.44], [-0.36, 1.52], [-0.30, 1.66], [-0.17, 1.79], [0, 1.84],
  [0.17, 1.79], [0.30, 1.66], [0.36, 1.52], [0.36, 1.44],
  [0.27, 1.44], [0.27, 1.52], [0.22, 1.63], [0.12, 1.72], [0, 1.76],
  [-0.12, 1.72], [-0.22, 1.63], [-0.27, 1.52], [-0.27, 1.44],
];

const BASE_GEO = { kind: 'lathe', profile: BASE_PROFILE, segments: 14 } as const;
const GLASS_GEO = { kind: 'lathe', profile: GLASS_PROFILE, segments: 16 } as const;
const SOOT_GEO = { kind: 'lathe', profile: SOOT_PROFILE, segments: 14 } as const;
const ROOF_GEO = { kind: 'lathe', profile: ROOF_PROFILE, segments: 16 } as const;
const HANDLE_GEO = { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.07, bevel: 0.012 } as const;

export default defineEffect({
  id: 'ambient.soot-dimming-lantern',
  title: 'Soot choking a lantern',
  category: 'ambient',
  use: 'Place on a standing ground lantern as drifting soot settles on its glass and slowly smothers the light.',
  find: {
    en: ['soot buildup dimming lantern', 'soot blackening lantern glass', 'smoke stained lantern going dark', 'buildup of soot dims a lamp'],
    zh: ['烟灰积聚使提灯变暗', '灯罩积炭变黑', '煤烟熏黑灯笼玻璃', '灯火渐渐被烟灰遮暗'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4.8, center: [0, 0.9], extent: 1.75, extentMax: 2.5,
  kind: 'motes', objects: ['lantern'], elemental: true,
  params: {
    count: { default: 116, min: 40, max: 220, about: 'Number of soot flakes drifting down onto the lantern.' },
    flake: { default: 0.07, min: 0.045, max: 0.11, about: 'Half width of the larger soot flakes in units.' },
    fall: { default: 1.6, min: 0.9, max: 2.3, about: 'Settling speed of the falling soot.' },
    curl: { default: 0.42, min: 0.1, max: 0.88, about: 'Sideways swirl of the soot in the air.' },
    spread: { default: 1, min: 0.68, max: 1.32, about: 'Width of the cloud of soot around the lantern.' },
    size: { default: 1, min: 0.82, max: 1.24, about: 'Height and width of the lantern.' },
    soot: { default: 0.86, min: 0.5, max: 1, about: 'How much of the glass the soot ends up covering; 1 for the whole pane.' },
    dim: { default: 0.82, min: 0.45, max: 0.96, about: 'Share of the lantern light the soot finally smothers.' },
  },
  variants: {
    chimney: {
      about: 'Thick fast soot and a wide dark cloud choke a larger lantern almost completely.',
      params: { count: 214, flake: 0.104, fall: 2.1, curl: 0.66, spread: 1.28, size: 1.12, soot: 0.99, dim: 0.94 },
    },
    northWind: {
      about: 'A brisk cold wind sweeps sparse silver soot across a smaller lantern.',
      colors: ['#8fc9f8', '#394376', '#cfe7ff'],
      params: { count: 74, flake: 0.058, fall: 1.15, curl: 0.86, spread: 0.86, size: 0.88, soot: 0.62, dim: 0.58 },
    },
    slowEmber: {
      about: 'Fine amber soot drifts down slowly and leaves the lamp half lit.',
      colors: ['#f2a24a', '#6b3a2f', '#ffe9b0'],
      params: { count: 48, flake: 0.046, fall: 0.95, curl: 0.18, spread: 0.76, size: 1.06, soot: 0.56, dim: 0.48 },
    },
  },
  build(fx) {
    const { count, flake, fall, curl, spread, size, soot, dim } = fx.p as Record<
      'count' | 'flake' | 'fall' | 'curl' | 'spread' | 'size' | 'soot' | 'dim', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();

    const envelope = keys([0, 0], [0.075, 1], [0.84, 1], [0.92, 0.72], [0.985, 0]);
    const scaleAt = (u: number) => size * envelope(u);
    const progress = (u: number) => ease.smooth(clamp01((u - 0.14) / 0.66));
    const flick = calm ? 0.02 : 0.06;
    const light = (u: number) => {
      const dimmed = 1 - dim * ease.smooth(clamp01((u - 0.12) / 0.68));
      return Math.max(0.03, dimmed * (1 + flick * Math.sin(phase + 23 * u)));
    };

    // ---- 1. Soot flakes drifting down through a 3D cloud around and above the lantern. ----
    // Emitted first so this part keeps its layer seed whatever other parts a game switches off.
    const n = Math.round(count * fx.intensity);
    const flakeK = fx.look.theme.pixel > 0 ? 1.5 : flat ? 1.7 : 1.15;
    if (n > 0) {
      fx.field({
        name: 'flakes', sprite: 'mote', count: n, at: 0.04, emit: 2.65,
        from3d: { shape: 'box', at: [0, 1.58 * size, 0], w: 1.9 * spread * size, h: 0.78 * size, d: 1.55 * spread * size },
        life: [1.3, 1.95], speed: [0.02, 0.2],
        gravity: 1.8 * fall, drag: 4.2,
        flow: { strength: 0.3 * curl, scale: 0.62, scroll: 1.7, z: 0.22 * curl },
        size: [flake * 0.6 * flakeK, flake * flakeK], aspect: [0.7, 1.15],
        rot: [0, 3.14], spin: calm ? [0, 0.4] : [-2.4, 2.4],
        sizeOver: keys([0, 0.15], [0.14, 1], [0.62, 0.92], [0.86, 0.52], [1, 0]),
        alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.9], [1, 0]),
        color: 'secondary', glow: 0.12,
      });
    }

    // ---- 2. Contact shadow and warm light pool on the floor, the pool shrinking as the light dies. ----
    if (flat) {
      fx.shape(flatGlow, {
        name: 'glow', space: 'ground', pos: [0, 0], facing: 'floor',
        size: (u) => 1.15 * scaleAt(u) * (0.42 + 0.58 * light(u)),
        color: 'secondary', color2: 'primary', alpha: 1, glow: 0,
        p: { radius: 0.92 },
      });
      fx.shape(flatGlow, {
        name: 'shadow', space: 'ground', pos: [0, 0],
        size: (u) => 0.6 * scaleAt(u),
        color: 'ink', color2: 'ink', alpha: 1, glow: 0,
        p: { radius: 0.92 },
      });
    } else {
      fx.shape(glow, {
        name: 'glow', space: 'ground', pos: [0, 0], facing: 'floor',
        size: (u) => 1.24 * scaleAt(u) * (0.42 + 0.58 * light(u)),
        color: 'primary', color2: 'accent', glow: 0.72,
        alpha: (u) => 0.62 * light(u),
        p: { radius: 0.95, power: 2.2 },
      });
      fx.shape(glow, {
        name: 'shadow', space: 'ground', pos: [0, 0],
        size: (u) => 0.6 * scaleAt(u),
        color: 'ink', color2: 'ink', alpha: 0.42, glow: 0,
        p: { radius: 0.94, power: 1.6 },
      });
    }

    // ---- 3. Soft halo around the glass chamber, dimming with the soot. ----
    if (flat) {
      fx.shape(flatGlow, {
        name: 'glow', pos: (u) => [0, 0.66 * scaleAt(u), 0],
        size: (u) => 0.78 * scaleAt(u) * (0.78 + 0.3 * light(u)),
        color: 'accent', color2: 'core', alpha: 1, glow: 0,
        p: { radius: 0.92 },
      });
    } else {
      fx.shape(glow, {
        name: 'glow', pos: (u) => [0, 0.66 * scaleAt(u), 0],
        size: (u) => 0.98 * scaleAt(u) * (0.78 + 0.3 * light(u)),
        color: 'secondary', color2: 'core', glow: 0.85,
        alpha: (u) => 0.72 * light(u),
        p: { radius: 0.9, power: 2.4 },
      });
    }

    // ---- 4. Solid standing lantern: brass foot, lit glass chamber, peaked roof and carrying handle. ----
    fx.mesh({
      name: 'lantern', geometry: BASE_GEO, size: scaleAt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.5, emissive: 0.05, fallback: 'none',
    });
    fx.mesh({
      name: 'lantern', geometry: GLASS_GEO, size: scaleAt,
      color: 'core', color2: 'primary', color3: 'accent',
      rim: 0.75, emissive: 0.95, fallback: 'none',
    });
    // Soot crust grows over a shell around the glass; its noisy front leaves glowing panes showing through.
    fx.mesh({
      name: 'soot', geometry: SOOT_GEO, size: scaleAt,
      color: 'secondary', color2: 'secondary', color3: 'accent',
      rim: 0.2, emissive: 0, fallback: 'none',
      erode: (u) => 1 - soot * progress(u),
    });
    fx.mesh({
      name: 'lantern', geometry: ROOF_GEO, size: scaleAt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.05, fallback: 'none',
    });
    fx.mesh({
      name: 'lantern', geometry: HANDLE_GEO, size: scaleAt,
      color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.5, emissive: 0.05, fallback: 'none',
    });

    // ---- 5. The lamp's real light, dimming with the soot buildup. ----
    fx.light({
      name: 'glow', color: 'primary', radius: 4.2 * size, pos: [0, 0.65 * size],
      intensity: (u) => 1.8 * light(u) * envelope(u),
    });
    fx.sound('wind', { volume: 0.16, pitch: 0.7 });
  },
});

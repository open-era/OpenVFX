import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import {
  fountainBacklight,
  fountainPedestal,
  fountainWaterVeil,
} from '../../shapes/backlit-fountain-water.ts';

type Params =
  | 'fountainScale'
  | 'jetCount'
  | 'jetHeight'
  | 'jetSpread'
  | 'glowSpread'
  | 'rayCount'
  | 'sprayRate'
  | 'mistRate';

const UP = Math.PI / 2;
// Two seconds: exact whole steps in toon (30 at 15 fps) and pixel (24 at 12 fps) so loops never stutter.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;

/** Clean solid closing curve over release: shrinks smoothly to zero by e = 0.56 with no ghosting. */
function closeShut(e: number): number {
  if (e > 0.56) return 0;
  return 1 - ease.in(e / 0.56);
}

/** Backlight rays dim and shrink slightly ahead of the water veil and fountain silhouette. */
function closeLight(e: number): number {
  if (e > 0.48) return 0;
  return 1 - ease.in(e / 0.48);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const fScale = fx.p.fountainScale;
  const N = Math.round(fx.p.jetCount);
  const jetH = fx.p.jetHeight;
  const jetS = fx.p.jetSpread;
  const gSpread = fx.p.glowSpread;
  const rays = Math.round(fx.p.rayCount);
  const sprayPerSec = fx.p.sprayRate;
  const mistPerSec = fx.p.mistRate;

  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const S = fScale * k;
  const H = jetH * k;
  const W = jetS * k;

  // Subtle seeded orientation offset so distinct seeds vary slightly while staying balanced.
  const swaySeed = fx.rand.range(-0.04, 0.04);
  const breathe = pulse(1);
  const introScale = (u: number): number => 0.18 + 0.82 * ease.outCubic(u);
  const pulseLoop = (u: number): number => (calm ? 0.52 : 0.36 + 0.64 * breathe(u));

  // Shared fountain coordinate frame: lower basin water at y = -0.20*S, upper spout at y = +0.76*S.
  const fountainPos: Vec2 = [0, 0.24 * S];
  const fountainQuadW = 1.24 * S;
  const fountainQuadH = 1.10 * S;
  const spoutY = 0.76 * S;
  const basinWaterY = -0.18 * S;
  const upperRimY = 0.49 * S;

  // Backlight centered behind the upper bowl & rising water plume so light fans dramatically past the arcs.
  const haloPos: Vec2 = [0, 0.62 * S + H * 0.20];
  const haloQuad = (1.02 * S + 0.48 * W) * (0.64 + 0.40 * gSpread);
  const haloSpreadUv = Math.min(0.95, 0.68 + 0.20 * gSpread);

  // ---- 1. backlight: luminous halo and fanning sunbeams radiating behind the fountain water plume
  fx.shape(fountainBacklight, {
    name: 'backlight', loop: false, dur: OPEN, pos: haloPos, rot: swaySeed,
    size: (u) => haloQuad * introScale(u),
    color: 'primary', color2: 'accent', color3: hot('backlight'),
    glow: soft ? 0.88 : 0.14,
    p: { power: (u) => 0.9 * ease.outCubic(u), spread: haloSpreadUv, rays, pulse: (u) => 0.5 * ease.outCubic(u) },
    close: { size: closeLight },
  });
  fx.shape(fountainBacklight, {
    name: 'backlight', at: OPEN, pos: haloPos, rot: swaySeed,
    size: (u) => haloQuad * (calm ? 1 : 1 + 0.05 * Math.sin(u * TAU)),
    color: 'primary', color2: 'accent', color3: hot('backlight'),
    glow: soft ? 0.92 : 0.14,
    p: { power: (u) => 0.78 + 0.26 * pulseLoop(u), spread: haloSpreadUv, rays, pulse: pulseLoop },
    close: { size: closeLight },
  });
  fx.light({
    name: 'backlight', at: OPEN * 0.5, pos: haloPos,
    color: 'primary',
    intensity: (u) => (0.78 + 0.34 * pulseLoop(u)) * (0.72 + 0.28 * gSpread) * k,
    radius: haloQuad * 1.55 + 0.8,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 2. fountain: sculpted two-tier stone fountain silhouette strongly rim-lit from behind (objects: ['fountain'])
  const pedestalRim = (u: number): number => 0.75 + 0.32 * pulseLoop(u);
  fx.shape(fountainPedestal, {
    name: 'fountain', loop: false, dur: OPEN, pos: fountainPos,
    size: [(u) => fountainQuadW * introScale(u), (u) => fountainQuadH * introScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    p: { rim: (u) => 0.85 * ease.outCubic(u), shimmer: calm ? 0 : 0.6 },
    close: { size: closeShut },
  });
  fx.shape(fountainPedestal, {
    name: 'fountain', at: OPEN, pos: fountainPos,
    size: [fountainQuadW, fountainQuadH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    p: { rim: pedestalRim, shimmer: calm ? 0 : 0.65 },
    close: { size: closeShut },
  });

  // ---- 3. waterVeil: glowing backlit cascading water sheets and shimmering lower basin reflection pool
  const veilSpreadNorm = Math.min(1.15, Math.max(0.45, (jetS / Math.max(0.65, fScale)) * 0.82));
  const veilQuadW = fountainQuadW * 1.14;
  const veilQuadH = fountainQuadH * 1.14;
  fx.shape(fountainWaterVeil, {
    name: 'waterVeil', loop: false, dur: OPEN, pos: fountainPos,
    size: [(u) => veilQuadW * introScale(u), (u) => veilQuadH * introScale(u)],
    color: 'primary', color2: 'accent', color3: hot('waterVeil'),
    glow: soft ? 0.58 : 0.08,
    p: { spread: veilSpreadNorm, shimmer: (u) => 0.85 * ease.outCubic(u), glow: soft ? 0.85 : 0, calm: calm ? 1 : 0 },
    close: { size: closeShut },
  });
  fx.shape(fountainWaterVeil, {
    name: 'waterVeil', at: OPEN, pos: fountainPos,
    size: [veilQuadW, veilQuadH],
    color: 'primary', color2: 'accent', color3: hot('waterVeil'),
    glow: soft ? 0.64 : 0.08,
    p: { spread: veilSpreadNorm, shimmer: (u) => 0.78 + 0.34 * pulseLoop(u), glow: soft ? 0.9 : 0, calm: calm ? 1 : 0 },
    close: { size: closeShut },
  });

  // ---- 4. waterJets: symmetric backlit arcing water streams spouting from the upper finial into the tiers
  const jetClose = flat
    ? { size: keys([0, 1], [0.18, 0.62], [0.24, 0]), alpha: keys([0, 1], [0.23, 1], [0.24, 0]) }
    : { size: keys([0, 1], [0.24, 0.45], [0.38, 0]), alpha: keys([0, 1], [0.36, 1], [0.38, 0]) };
  const baseJetW = (0.088 + 0.016 * (1 - Math.min(1, (N - 2) / 10))) * (flat ? Math.max(1, chunk * 0.72) : 1) * k;
  const jetTaper = (s: number): number => {
    const start = 0.68 + 0.32 * ease.out(Math.min(1, s / 0.16));
    const end = s > 0.68 ? 1 - 0.56 * ((s - 0.68) / 0.32) : 1;
    return start * end;
  };

  for (let i = 0; i < N; i += 1) {
    // Symmetric spread across [-1, +1] so jets fan gracefully left and right in front of the backlight.
    const frac = N === 1 ? 0 : (i / (N - 1)) * 2 - 1;
    const absF = Math.abs(frac);
    const sx = frac * 0.075 * S;
    const sy = spoutY;
    // Inner arcs land softly into the upper bowl when N >= 5; outer arcs cascade cleanly inside the lower basin water.
    const innerTier = N >= 5 && absF < 0.38;
    const landX = innerTier ? frac * 0.56 * S : frac * (0.20 * S + 0.62 * W);
    const landY = innerTier ? upperRimY : basinWaterY;
    const arcPeak = innerTier ? H * (0.72 + 0.18 * (1 - absF)) : H * (0.76 + 0.24 * (1 - absF * 0.65));
    const phase = (i / Math.max(1, N)) * TAU;
    const shimmerAmp = calm ? 0 : 0.026 * Math.min(1.25, H / 1.1);

    const jetColors: readonly Role[] = own('waterJets')
      ? ['primary', 'accent', 'secondary']
      : i % 2 === 0
        ? [hot('waterJets'), 'accent', 'primary']
        : [hot('waterJets'), 'primary', 'secondary'];

    const arcPath = (s: number, u: number, moving: boolean): Vec2 => {
      const ripple = moving ? Math.sin((s * 2.5 - u * 4) * TAU + phase) * shimmerAmp * s * (1 - s) : 0;
      const x = sx + (landX - sx) * s + Math.sign(frac || 1) * ripple * 0.6;
      const y = sy * (1 - s) + landY * s + 4 * arcPeak * s * (1 - s) + ripple;
      return [x, y];
    };

    fx.ribbon({
      name: 'waterJets', loop: false, dur: OPEN, segments: 18,
      path: (s, u) => arcPath(s, u, false), head: ramp(0.1, 1, ease.outCubic), tail: 0,
      width: (u) => baseJetW * (0.55 + 0.45 * ease.out(u)), taper: jetTaper,
      color: jetColors, alpha: 1, glow: soft && !calm ? 0.92 : 0.12,
    });
    fx.ribbon({
      name: 'waterJets', at: OPEN, segments: 18,
      path: (s, u) => arcPath(s, u, true), head: 1, tail: 0,
      width: (u) => baseJetW * (1 + (calm ? 0 : 0.08 * Math.sin(u * 2 * TAU + phase))), taper: jetTaper,
      color: jetColors, alpha: 1, glow: soft && !calm ? 0.94 : 0.12,
      close: jetClose,
    });
  }

  // ---- 5. spray: ballistic backlit water droplets arcing out from the plume under real gravity (max life 1 s divides PERIOD 2 s)
  const particleClose = { size: keys([0, 1], [0.34, 0]) };
  if (sprayPerSec > 0) {
    const dropG = 9.2;
    const vPeak = Math.sqrt(2 * dropG * Math.max(0.45, H));
    const dropSpread = Math.min(1.65, 0.52 + 0.36 * (W / Math.max(0.55, H)));
    fx.sprites({
      name: 'spray', at: OPEN, sprite: 'spark',
      rate: sprayPerSec * (calm ? 0.5 : 1) * n,
      life: [0.45, 1.0],
      from: { shape: 'ring', r: 0.10 * S, at: [0, spoutY] },
      dir: UP, spread: dropSpread,
      speed: [vPeak * 0.68, vPeak * 0.94],
      gravity: dropG, drag: 0.48, rot: 'velocity',
      size: [0.064 * k, 0.106 * k],
      aspect: [1.35, 1.9],
      sizeOver: pix ? keys([0, 0.44], [0.18, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.78, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.28),
      color: own('spray') ? ['primary', 'accent', 'secondary'] : [hot('spray'), 'accent', 'primary'],
      glow: soft && !calm ? 0.92 : 0.14,
      close: particleClose,
    });
  }

  // ---- 6. mist: radiant backlit mist motes and prism glints lifting softly through the halo (max life 1 s divides PERIOD 2 s)
  const mistScale = flat ? 0.68 : 1;
  if (mistPerSec > 0) {
    fx.sprites({
      name: 'mist', at: OPEN, sprite: 'mote',
      rate: mistPerSec * (calm ? 0.5 : 1) * n,
      life: [0.5, 1.0],
      from: { shape: 'box', w: (0.82 * S + 0.72 * W) * 1.32, h: 0.44 * S, at: [0, basinWaterY + 0.26 * S] },
      dir: UP, spread: 0.85,
      speed: [0.22 * k, 0.58 * k],
      gravity: -1.15 * k, drag: 0.95,
      wobble: calm ? undefined : { amp: 0.11 * k, freq: 1.5 },
      size: [0.062 * mistScale * k, 0.112 * mistScale * k],
      sizeOver: pix ? keys([0, 0.46], [0.2, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.22], [0.24, 1], [0.74, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.32),
      color: own('mist') ? ['primary', 'accent', 'secondary'] : ['accent', 'primary', 'secondary'],
      glow: soft ? 0.86 : 0.14,
      close: particleClose,
    });

    if (!calm) {
      fx.sprites({
        name: 'mist', at: OPEN, sprite: 'flare',
        rate: mistPerSec * 0.55 * n,
        life: [0.25, 0.5],
        from: { shape: 'disc', r: 0.56 * S + 0.36 * W, at: [0, spoutY + H * 0.24] },
        dir: UP, spread: 2.2,
        speed: [0.14 * k, 0.42 * k],
        gravity: -0.45 * k, drag: 1.3,
        size: [0.068 * mistScale * k, 0.12 * mistScale * k],
        sizeOver: keys([0, 0.3], [0.28, 1], [0.74, 0.74], [1, 0]),
        alphaOver: flat ? undefined : fade(0.12, 0.3),
        rot: [-0.35, 0.35],
        spin: [-1.2, 1.2],
        color: [hot('mist'), 'accent', 'primary'],
        glow: soft ? 1 : 0.18,
        close: particleClose,
      });
    }

    // Soft rising backlit mist shimmer as the fountain light dims out on stop.
    fx.sprites({
      name: 'mist', when: 'stop', sprite: 'mote',
      count: Math.max(4, Math.round(mistPerSec * 0.4)) * n, emit: 0.08,
      life: [0.16, 0.28],
      from: { shape: 'line', from: [-0.68 * S, upperRimY], to: [0.68 * S, upperRimY] },
      dir: UP, spread: 0.8,
      speed: [0.35 * k, 0.85 * k],
      gravity: -0.9 * k, drag: 1.4,
      size: [0.056 * mistScale * k, 0.095 * mistScale * k],
      sizeOver: keys([0, 0.48], [0.22, 1], [0.72, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.3),
      color: [hot('mist'), 'primary', 'accent'],
      glow: soft ? 0.88 : 0.16,
    });
  }

  // ---- Sound: gentle sparkling backlight onset, steady fountain water loop, and soft whoosh on stop.
  fx.sound('sparkle', { at: 0.04, pitch: 1.06, volume: 0.32 });
  fx.sound('rain', { loop: true, pitch: 1.28, volume: 0.36 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.88, volume: 0.34 });
}

export default defineEffect({
  id: 'light.backlit-fountain-water-glow',
  title: 'Backlit Fountain Water Glow',
  category: 'light',
  kind: 'lightcast',
  objects: ['fountain'],
  use: 'A tiered courtyard fountain backlit by a glowing halo and fanning beams illuminating its arcing jets, cascading water veil and mist; place at the basin centre.',
  find: {
    en: [
      'backlit fountain water glow',
      'backlit fountain',
      'glowing fountain water',
      'sunlit water fountain',
      'luminous fountain spray',
      'fountain backlight',
      'backlit water arcs',
      'courtyard fountain glow',
      'illuminated fountain mist',
    ],
    zh: [
      '背光喷泉水光',
      '逆光喷泉微光',
      '发光喷泉水流',
      '阳光穿透喷泉',
      '喷泉背光光晕',
      '逆光水帘喷泉',
    ],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  center: [0, 0.56],
  extent: 1.92,
  extentMax: 3.35,
  elemental: true,
  params: {
    fountainScale: {
      default: 1.0, min: 0.7, max: 1.35,
      about: 'Overall size of the rim-lit stone fountain silhouette, basin pool and cascading water veil in units.',
    },
    jetCount: {
      default: 6, min: 2, max: 10,
      about: 'Number of backlit arcing water jets spouting symmetrically from the upper finial; rounded to a whole number.',
    },
    jetHeight: {
      default: 1.05, min: 0.55, max: 1.55,
      about: 'Peak height of the arcing backlit water jets above the upper spout in units.',
    },
    jetSpread: {
      default: 0.95, min: 0.55, max: 1.45,
      about: 'Horizontal spread of the arcing backlit jets and cascading water curtain in units.',
    },
    glowSpread: {
      default: 1.0, min: 0.55, max: 1.45,
      about: 'Reach and fullness of the backlit halo and fanning light rays glowing behind the fountain.',
    },
    rayCount: {
      default: 8, min: 4, max: 14,
      about: 'Number of luminous backlight beams fanning outward behind the water plume.',
    },
    sprayRate: {
      default: 22, min: 0, max: 44,
      about: 'Backlit water droplets arcing out from the plume and falling under gravity per second; 0 for none.',
    },
    mistRate: {
      default: 16, min: 0, max: 34,
      about: 'Luminous backlit mist motes and prism glints drifting around the fountain per second; 0 for none.',
    },
  },
  variants: {
    goldenSunset: {
      about: 'Low-angle amber-gold sunset backlight blazing through tall wide fountain arcs with strong rays and abundant sparkling spray.',
      colors: ['#ffb338', '#4f2136', '#fff099', '#fffbe6'],
      params: { jetCount: 8, jetHeight: 1.32, jetSpread: 1.22, glowSpread: 1.28, rayCount: 10, sprayRate: 34, mistRate: 22 },
    },
    moonlitCourtyard: {
      about: 'Cool silver-azure moonlight glowing gently behind a slender night fountain with serene slow arcs and lush drifting mist.',
      colors: ['#5cc8ff', '#162952', '#d4f5ff', '#f5fcff'],
      speed: 0.78,
      pitch: 1.12,
      params: { jetCount: 4, jetHeight: 0.85, jetSpread: 0.75, glowSpread: 1.15, rayCount: 6, sprayRate: 10, mistRate: 26 },
    },
    prismSunburst: {
      about: 'Vivid turquoise-and-gold noon light bursting through high cascading jets with dense sunlit spray and dramatic fanning rays.',
      colors: ['#2ee8d6', '#184e77', '#ffe66d', '#ffffff'],
      params: { fountainScale: 1.12, jetCount: 8, jetHeight: 1.4, glowSpread: 1.32, rayCount: 12, sprayRate: 38, mistRate: 24 },
    },
    waterOnly: {
      about: 'Pure backlit glowing water jets, veil, halo and mist without the stone fountain silhouette, ready to layer over game art.',
      colors: ['#7ce8ff', '#2168b5', '#fff4b8'],
      parts: { fountain: { off: true } },
      params: { glowSpread: 1.2, mistRate: 24 },
    },
    liquidMoonlight: {
      about: 'Twin streams of liquid moonlight arc into a shimmering blue pool.',
      colors: ['#88b4ff', '#526cc9', '#d5e7ff', '#fafcff'],
      speed: 0.72,
      parts: {
        fountain: { off: true },
        backlight: { off: true },
        waterVeil: { colors: ['#537fd2', '#101d47', '#132457'] },
        waterJets: { size: 1.6 },
      },
      params: { fountainScale: 1.12, jetCount: 2, jetHeight: 1.06, jetSpread: 0.77, sprayRate: 3, mistRate: 16 },
    },
    compactGarden: {
      about: 'Small, brisk courtyard fountain glow with low tight arcs and crisp light spray for compact scenes.',
      scale: 0.72,
      speed: 1.2,
      params: { fountainScale: 0.82, jetCount: 4, jetHeight: 0.7, jetSpread: 0.72, sprayRate: 12, mistRate: 10 },
    },
    pulsingTiers: {
      about: 'Two clear tiers of bright glowing water jets pulsing in a brisk rhythm, the inner arcs falling into the upper bowl and the wide outer arcs cascading into the basin.',
      colors: ['#28dcff', '#0a4a94', '#8fe9ff', '#e6fbff'],
      speed: 1.3,
      glow: 1.0,
      parts: { backlight: { glow: 0.75 }, waterVeil: { glow: 0.5 } },
      params: { fountainScale: 1.04, jetCount: 10, jetHeight: 1.2, jetSpread: 1.15, glowSpread: 0.85, rayCount: 6, sprayRate: 22, mistRate: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

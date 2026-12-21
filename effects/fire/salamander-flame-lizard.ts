import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { coalBed, spinefireCrest } from '../../shapes/fire-salamander-flame-lizard.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'coalGlow'
  | 'heatShimmer'
  | 'emberCount'
  | 'bedRadius'
  | 'spineFlames'
  | 'flameHeight'
  | 'ashFlakes'
  | 'breathRate';

// Two seconds: exact whole frames at both 15 fps (toon: 30) and 12 fps (pixel: 24).
const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.65;
const UP = Math.PI / 2;

/** Warm swell then clean contraction to zero well before the release ends, staying solid in flat themes. */
function closeIn(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.14
      ? 1 + 0.06 * ease.out(e / 0.14)
      : 1.06 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.62)));
    const cutoff = flat ? 0.24 : 0.05;
    return s < cutoff ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bedRadius;
  const glow = fx.p.coalGlow;
  const shimmer = fx.p.heatShimmer;
  const spines = Math.round(fx.p.spineFlames);
  const flameH = fx.p.flameHeight;
  const rate = calm ? 1 : Math.round(fx.p.breathRate);
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onDark ? 'core' : 'accent';
  const closeShapes = { size: closeIn(flat) };
  const closeParticles = { size: keys([0, 1], [0.36, 0]) };
  // Thin ribbons cleanly to zero width first (solid in flat themes), then zero alpha once width is gone.
  const closeRibbons = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 1], [0.42, 0]) };

  const bedY = -0.5;
  const lizardY = 0.12;
  const shimmerRise = (1.35 + 0.85 * flameH) * (0.76 + 0.24 * R);

  // 1. Banked oval coal bed underneath the basking salamander (opening flare + sustained breathing hearth + light).
  const bedW = R * 1.28;
  const bedH = R * 0.86;
  fx.shape(coalBed, {
    name: 'coalBed',
    loop: false,
    dur: OPEN,
    space: 'ground',
    pos: [0, bedY],
    size: [
      (u) => bedW * (0.28 + 0.72 * ease.outBack(u)),
      (u) => bedH * (0.28 + 0.72 * ease.outBack(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { radius: 0.82, glow, rate: 1, bloom: 0.7 },
  });

  fx.shape(coalBed, {
    name: 'coalBed',
    at: OPEN,
    space: 'ground',
    pos: [0, bedY],
    size: [bedW, bedH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    p: { radius: 0.82, glow, rate, bloom: 0.7 },
    close: closeShapes,
  });

  fx.light({
    name: 'coalBed',
    at: OPEN,
    pos: [0, bedY + 0.25],
    color: 'primary',
    intensity: (u) => (0.55 + 0.35 * glow) * (0.8 + 0.2 * pulse(rate)(u)),
    radius: R * 3.4,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // 2. Slow pulsing heat ring spreading out across the hearth stone once per breath.
  if (flat) {
    fx.shape(solidRing, {
      name: 'hearthRing',
      at: OPEN,
      space: 'ground',
      pos: [0, bedY],
      size: [R * 1.44, R * 1.02],
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: (u) => 0.36 + 0.56 * ease.out((u * rate) % 1),
        width: (u) => {
          const ph = (u * rate) % 1;
          return keys([0, 0], [0.1, 0.088 * chunk * Math.min(1.45, 0.65 + 0.4 * glow)], [0.85, 0])(ph);
        },
      },
      close: closeShapes,
    });
  } else {
    fx.shape(ring, {
      name: 'hearthRing',
      at: OPEN,
      space: 'ground',
      pos: [0, bedY],
      size: [R * 1.54, R * 1.1],
      color: 'accent',
      color2: hot,
      glow: 0.72,
      alpha: (u) => {
        const ph = (u * rate) % 1;
        return Math.min(0.85, 0.38 + 0.24 * glow) * keys([0, 0], [0.16, 1], [0.92, 0])(ph);
      },
      p: {
        radius: (u) => 0.3 + 0.54 * ease.out((u * rate) % 1),
        width: (u) => ramp(0.085, 0.025)((u * rate) % 1),
        bloom: 0.7,
      },
      close: closeShapes,
    });
  }

  // 3. Rising wobbling heat-shimmer waves drifting upward above the coals and salamander's spine.
  const waveAmp = (calm ? 0.03 : 0.16) * shimmer;
  const waveWidth = (0.12 + 0.085 * shimmer) * (0.8 + 0.2 * R);
  const shimmerTaper = (s: number): number => Math.sin(Math.PI * Math.min(1, s)) * (1 - 0.28 * s);
  const shimmerSpecs: readonly [number, number, number, number][] = [
    [-0.58 * R, 0.0, 0.88, 1.35],
    [0.04 * R, 0.34, 1.0, 1.6],
    [0.6 * R, 0.68, 0.84, 1.45],
  ];
  for (let idx = 0; idx < shimmerSpecs.length; idx++) {
    const [ox, phOff, hMul, freq] = shimmerSpecs[idx]!;
    fx.ribbon({
      name: 'heatShimmer',
      at: OPEN,
      width: waveWidth * (idx === 1 ? 1.15 : 0.88),
      taper: shimmerTaper,
      color: idx === 1
        ? (onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'])
        : ['primary', 'accent', 'secondary'],
      alpha: flat ? 1 : Math.min(0.75, 0.4 + 0.18 * shimmer),
      glow: 0.62,
      segments: 20,
      path: (s, u) => {
        const y = bedY + 0.45 + s * shimmerRise * hMul;
        const flare = ox * (1 + 0.22 * s);
        const sway = Math.sin(TAU * (s * freq - u * rate + phOff)) * waveAmp * (0.3 + 0.7 * s);
        return [flare + sway, y];
      },
      close: closeRibbons,
    });
  }

  // 4. Sprawled salamander basking on the coals: contrasting accent body with crisp silhouette over the oval coal bed.
  const lizardSize = R * 1.46;
  fx.shape(spinefireCrest, {
    name: 'salamander',
    loop: false,
    dur: OPEN,
    pos: [0, lizardY],
    size: (u) => lizardSize * (0.25 + 0.75 * ease.outBack(u)),
    color: 'primary',
    color2: 'accent',
    color3: hot,
    glow: 0.34,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { spines, flameH: flameH * 0.88, rate: 1, wobble: calm ? 0.25 : 0.9, bloom: 0.7 },
  });

  fx.shape(spinefireCrest, {
    name: 'salamander',
    at: OPEN,
    pos: [0, lizardY],
    size: lizardSize,
    color: 'primary',
    color2: 'accent',
    color3: hot,
    glow: 0.34,
    p: { spines, flameH, rate, wobble: calm ? 0.2 : 1.0, bloom: 0.7 },
    close: closeShapes,
  });

  // 5. Buoyant ash flakes peeling out from beneath the basking belly and drifting wide into the warm air.
  const ashRate = fx.p.ashFlakes * k;
  if (ashRate > 0) {
    fx.sprites({
      name: 'ashFlakes',
      sprite: 'shard',
      rate: ashRate,
      life: [0.7, 1],
      from: { shape: 'box', w: R * 1.9, h: 0.35, at: [0, bedY + 0.25] },
      dir: UP,
      spread: 0.95,
      speed: [0.85, 1.65],
      gravity: -2.45 * (0.72 + 0.28 * flameH),
      drag: 0.68,
      size: [0.1, 0.165],
      aspect: [1.35, 2.1],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.42], [0.18, 1], [1, 0.24]),
      rot: [-3.14, 3.14],
      spin: calm ? [-1.0, 1.0] : [-4.0, 4.0],
      wobble: { amp: calm ? 0.04 : 0.2 * Math.min(1.5, shimmer), freq: 1.65 },
      alpha: flat ? 1 : 0.88,
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.25,
      close: closeParticles,
    });
  }

  // 6. Bright glowing embers rising buoyantly off the banked coals and spinefire ridge.
  const emberRate = fx.p.emberCount * k;
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers',
      sprite: 'spark',
      rate: emberRate,
      life: [0.55, 1],
      from: { shape: 'box', w: R * 1.6, h: 0.42, at: [0, bedY + 0.35] },
      dir: UP,
      spread: 0.64,
      speed: [0.95, 1.75],
      gravity: -3.2 * (0.74 + 0.26 * flameH),
      drag: 0.65,
      size: [0.072, 0.12],
      aspect: [1.6, 2.7],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [1, 0.2]),
      wobble: { amp: calm ? 0.03 : 0.14 * Math.min(1.5, shimmer), freq: 2.0 },
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.95,
      close: closeParticles,
    });
  }

  // ---- Opening warm puff as the lizard settles onto the coals.
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers',
      loop: false,
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.emberCount * 0.45 * k)),
      emit: 0.12,
      life: [0.35, 0.55],
      from: { shape: 'ring', r: R * 0.8, at: [0, bedY + 0.25] },
      dir: UP,
      spread: 1.1,
      speed: [0.95, 1.75],
      gravity: -1.9,
      drag: 1.7,
      size: [0.07, 0.115],
      sizeOver: keys([0, 0.4], [0.22, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- Ending lift as the salamander leaves and the coals bank down cleanly.
  if (ashRate > 0) {
    fx.sprites({
      name: 'ashFlakes',
      when: 'stop',
      sprite: 'shard',
      count: Math.max(3, Math.round(fx.p.ashFlakes * 0.4 * k)),
      emit: 0.08,
      life: [0.22, 0.3],
      from: { shape: 'box', w: R * 1.25, h: 0.3, at: [0, bedY + 0.22] },
      dir: UP,
      spread: 0.9,
      speed: [0.75, 1.45],
      gravity: -2.1,
      drag: 1.4,
      size: [0.08, 0.13],
      aspect: [1.3, 1.9],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.75, 0.8], [1, 0]),
      rot: [-3.14, 3.14],
      spin: [-3, 3],
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['secondary', 'primary'],
      glow: 0.25,
    });
  }

  if (emberRate > 0) {
    fx.sprites({
      name: 'embers',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.emberCount * 0.4 * k)),
      emit: 0.08,
      life: [0.22, 0.32],
      from: { shape: 'box', w: R * 1.15, h: 0.35, at: [0, lizardY] },
      dir: UP,
      spread: 0.75,
      speed: [1.1, 2.2],
      gravity: -2.4,
      drag: 1.3,
      size: [0.07, 0.115],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: onDark ? ['core', 'accent'] : ['accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- Audio and camera feel.
  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 0.78 });
  fx.sound('rain', { loop: true, volume: Math.min(0.65, 0.24 + 0.14 * glow), pitch: 0.52 });
  fx.sound('sweep', { when: 'stop', volume: 0.4, pitch: 0.72 });
  fx.feel({ at: 0.05, shake: Math.min(0.22, 0.06 * glow) });
}

export default defineEffect({
  id: 'fire.salamander-flame-lizard',
  title: 'Salamander Flame Lizard',
  category: 'fire',
  kind: 'flame',
  objects: ['salamander'],
  source: 'salamander-flame-lizard/spinefire-lizard-coal-bask',
  use: 'A mythic fire salamander sprawls across a bed of banked glowing coals with flickering spine flames, rising ash flakes and slow heat shimmer; place on a hearth or ground spot and stop when it moves on.',
  find: {
    en: ['salamander', 'flame lizard', 'fire lizard', 'coal bed', 'basking', 'spinefire', 'embers', 'heat shimmer', 'hearth', 'ash flakes'],
    zh: ['火蜥蜴', '蝾螈', '炭火', '背脊火焰', '热浪', '余烬', '灰烬'],
  },
  events: ['fire.burn', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.9,
  center: [0, 0.75],
  // At bedRadius 1.9, flameHeight 1.8, heatShimmer 2.0, coalGlow 2.0, emberCount 48.
  extentMax: 5.0,
  elemental: true,
  params: {
    coalGlow: {
      default: 1, min: 0.3, max: 2,
      about: 'Brightness, fissure width and hearth-ring pulse strength of the banked coal bed.',
    },
    heatShimmer: {
      default: 1, min: 0.25, max: 2,
      about: 'Width and wobble amplitude of the rising heat-shimmer waves above the coals.',
    },
    emberCount: {
      default: 18, min: 0, max: 48,
      about: 'Glowing embers rising buoyantly from the coal bed and spine ridge per second; 0 for none.',
    },
    bedRadius: {
      default: 1.25, min: 0.7, max: 1.9,
      about: 'Radius of the banked coal bed and hearth heat ring in units.',
    },
    spineFlames: {
      default: 5, min: 3, max: 7,
      about: 'Number of flickering dorsal flame tongues along the salamander spine; rounded to a whole number.',
    },
    flameHeight: {
      default: 1, min: 0.45, max: 1.8,
      about: 'Height of the dorsal spine flames and how high the heat shimmer and embers climb.',
    },
    ashFlakes: {
      default: 16, min: 0, max: 40,
      about: 'Buoyant ash flakes lifting out from beneath the basking lizard per second; 0 for none.',
    },
    breathRate: {
      default: 2, min: 1, max: 4,
      about: 'Hearth breath and spine-flame ripple cycles per 2 s period; rounded to a whole number so the loop never jumps.',
    },
  },
  variants: {
    forgeCinder: {
      about: 'Deep blacksmith forge coals with intense crimson-gold fissures, seven tall spine flames and thick ember showers.',
      colors: ['#ff551a', '#8c1d10', '#ffd23f'],
      params: { coalGlow: 1.8, spineFlames: 7, flameHeight: 1.45, emberCount: 38, breathRate: 3 },
    },
    blueBrimstone: {
      about: 'Superheated sulfur-blue flame lizard basking over azure coals with rapid heat shimmer and bright sparks.',
      colors: ['#22a6ff', '#163d82', '#9ef0ff'],
      glow: 1.3,
      params: { heatShimmer: 1.75, coalGlow: 1.4, spineFlames: 6, breathRate: 3 },
    },
    dyingHearth: {
      about: 'A quiet, cooling bed of dull coals: slow single breath, compact radius, gentle ash drift and no rising embers.',
      speed: 0.7,
      params: { coalGlow: 0.45, bedRadius: 0.85, flameHeight: 0.6, emberCount: 0, breathRate: 1 },
      parts: { hearthRing: { off: true } },
    },
    jadeAlchemy: {
      about: 'An emerald alchemical fire-newt perched on glowing viridian slag with crisp tall dorsal flames.',
      colors: ['#29c76f', '#14593d', '#c7ff4a'],
      params: { spineFlames: 6, flameHeight: 1.5, ashFlakes: 26, heatShimmer: 1.4 },
    },
    baskingHaze: {
      about: 'Gentle amber heat waves drift up around a basking golden lizard.',
      colors: ['#d58b43', '#885538', '#ffda83'],
      speed: 0.72,
      glow: 0.72,
      params: { bedRadius: 1.52, heatShimmer: 0.9, spineFlames: 3, flameHeight: 0.45, emberCount: 0, ashFlakes: 0, breathRate: 1 },
      parts: {
        coalBed: { off: true },
        hearthRing: { off: true },
        heatShimmer: { size: 1.6, colors: ['#e5ac67', '#bb793f', '#f6cf8e'] },
      },
    },
    volcanicGiant: {
      about: 'A broad volcanic basking nest with wide coals, tall billowing shimmer waves and heavy ash and ember lift.',
      params: { bedRadius: 1.75, coalGlow: 1.65, heatShimmer: 1.8, flameHeight: 1.5, ashFlakes: 34, emberCount: 40 },
    },
    moonlitSpines: {
      about: 'A midnight-blue lizard edged by low pale silver-white spine flames and a cool moonlit halo, with no coal fire, mist or embers.',
      colors: ['#d6e6ff', '#081120', '#13233c', '#ffffff'],
      glow: 1.8,
      speed: 0.8,
      scale: 1.3,
      params: { flameHeight: 0.45, spineFlames: 7, coalGlow: 0.3, emberCount: 0, ashFlakes: 0, heatShimmer: 0.25, breathRate: 1 },
      parts: {
        coalBed: { off: true },
        hearthRing: { off: true },
        heatShimmer: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

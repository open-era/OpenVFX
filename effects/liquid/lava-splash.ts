import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow, core, scorch } from '../../shapes/matter.ts';
import { splashColumn, splashCrown, splashRipple } from '../../shapes/splash.ts';

type Params =
  | 'splashSize'
  | 'crownHeight'
  | 'lobes'
  | 'dropletCount'
  | 'arcSpread'
  | 'ringReach'
  | 'emberCount'
  | 'steamAmount';

const DURATION = 1.12;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion (`calm`) versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    splashSize: S,
    crownHeight,
    lobes,
    dropletCount,
    arcSpread,
    ringReach,
    emberCount,
    steamAmount,
  } = fx.p as Record<Params, number>;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const calmK = calm ? 0.72 : 1;

  const crownH = S * 1.15 * crownHeight * calmK;
  const colH = S * 1.32 * crownHeight * calmK;
  const ringR = S * ringReach;
  const swayDir = fx.rand.next() < 0.5 ? -1 : 1;
  const lean = fx.rand.range(-0.28, 0.28);
  const rotSeed = fx.rand.angle();

  // ---- 1. Molten surface impact puddle & thick sloshing lava waves (space: 'ground').
  // Incandescent cracked magma bed flares hot, cools, and shrinks cleanly to 0 before 0.96 s (zero flat ghost).
  const poolSize = ringR * 0.88;
  const poolScale = keys([0, 0.24], [0.1, 1], [0.68, 0.92], [0.94, 0]);
  fx.shape(scorch, {
    name: 'ring',
    space: 'ground',
    at: 0,
    dur: 0.96,
    rot: rotSeed,
    size: (u) => poolSize * poolScale(u),
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.76,
    alpha: flat ? 1 : keys([0, 0.88], [0.12, 1], [0.66, 0.78], [0.95, 0]),
    p: { radius: 0.85, heat: keys([0, 1], [0.24, 0.96], [0.76, 0.36], [1, 0]), cracks: 9 },
  });

  // Thick organic molten surface surge rings with noticeable viscous wobble so they read as lava, not crisp water.
  const rippleQuad = ringR * 0.98;
  const rippleW = (soft ? 0.072 : 0.078) * (0.9 + 0.1 * chunk);
  fx.shape(splashRipple, {
    name: 'ring',
    space: 'ground',
    at: 0.02,
    dur: 0.94,
    size: rippleQuad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.86,
    p: {
      radius: ramp(0.18, 0.82, ease.outCubic),
      width: keys([0, rippleW * 1.25], [0.18, rippleW], [0.72, rippleW * 0.45], [0.88, 0.015], [1, 0]),
      wobble: calm ? 0.014 : 0.04,
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(splashRipple, {
    name: 'ring',
    space: 'ground',
    at: 0.14,
    dur: 0.82,
    size: rippleQuad * 0.78,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.82,
    p: {
      radius: ramp(0.15, 0.78, ease.outCubic),
      width: keys([0, rippleW * 1.15], [0.2, rippleW * 0.88], [0.72, rippleW * 0.4], [0.88, 0.015], [1, 0]),
      wobble: calm ? 0.012 : 0.036,
      bloom: soft ? 0.95 : 0,
    },
  });

  // ---- 2. Erupting 3D molten lava crown: volumetric torus lip + upright viscous crown + delayed central jet.
  fx.mesh({
    name: 'crown',
    geometry: 'ring3',
    at: 0.01,
    dur: 0.56,
    pos: (u) => [0, 0, crownH * 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.05))],
    size: (u) => S * (0.34 + 0.68 * ease.outCubic(u)) * keys([0, 0.64], [0.22, 1], [0.76, 0.82], [0.95, 0])(u),
    rot: (u) => rotSeed + u * (calm ? 0.15 : 0.72),
    tilt: (u) => (calm ? 0.03 : 0.09) * Math.sin(u * Math.PI),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    emissive: flat ? 0.3 : 0.84,
    rim: 0.88,
    erode: keys([0, 0], [0.52, 0.12], [0.95, 1]),
    alpha: flat ? 1 : keys([0, 0.9], [0.2, 1], [0.76, 0.86], [0.96, 0]),
    fallback: 'none',
  });

  const crownQuadW = S * 1.38;
  const crownQuadH = crownH / 1.68;
  fx.shape(splashCrown, {
    name: 'crown',
    facing: 'upright',
    at: 0,
    dur: 0.54,
    pos: [0, crownH * 0.46, 0],
    size: [crownQuadW, crownQuadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.88,
    p: {
      height: keys([0, 0.18], [0.28, 0.9], [0.58, 0.82], [0.86, 0.24], [1, 0]),
      spread: keys([0, 0.48], [0.3, 0.82], [0.82, 0.86], [1, 0.68]),
      spikes: Math.round(lobes),
      tear: keys([0, 0], [0.26, 0.18], [0.64, 0.7], [1, 1]),
      bloom: soft ? 1 : 0,
    },
  });

  const colQuadW = S * 0.92;
  const colQuadH = colH / 1.68;
  fx.shape(splashColumn, {
    name: 'crown',
    facing: 'upright',
    at: 0.08,
    dur: 0.58,
    pos: [0, colH * 0.48, 0.04],
    size: [colQuadW, colQuadH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.88,
    p: {
      rise: keys([0, 0.1], [0.34, 0.92], [0.56, 0.84], [0.86, 0.22], [1, 0]),
      width: keys([0, 0.42], [0.32, 0.36], [0.76, 0.26], [1, 0.14]),
      sway: calm ? 0 : ramp(0, swayDir * 0.52, ease.out),
      pinch: keys([0, 0.12], [0.44, 0.68], [1, 0.2]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Viscous glowing molten droplets & tumbling lava globs arcing boldly in 3D space under real gravity & wind.
  const totalDrops = Math.max(6, Math.round(dropletCount * fx.intensity));
  const chunkCount = Math.max(4, Math.min(20, Math.round(totalDrops * 0.3)));
  const fieldDrops = Math.max(4, Math.round(totalDrops * 0.5));
  const spriteDrops = Math.max(3, totalDrops - fieldDrops);
  const gDrop = 12.2 * Math.sqrt(S / 1.25);
  const speedScale = Math.sqrt(S / 1.25) * (0.76 + 0.3 * arcSpread) * calmK;
  const dropSizeOver = pix
    ? keys([0, 0.58], [0.16, 1], [0.8, 0.85], [1, 0])
    : keys([0, 0.48], [0.16, 1], [0.8, 0.84], [1, 0]);
  const dropAlphaOver = pix ? undefined : fade(0.05, 0.22);

  // Tumbling 3D molten globs launching radially over the splash rim.
  fx.mesh({
    name: 'droplets',
    geometry: 'chunks',
    count: chunkCount,
    at: 0.03,
    dur: 0.92,
    pos: [0, 0, 0.18 * S],
    radius: 0.24 * S,
    speed: 2.05 * speedScale,
    lift: 3.85 * speedScale,
    gravity: gDrop * 0.82,
    drag: 0.54,
    spin: calm ? 1.5 : 5.2,
    variation: 0.46,
    size: (u) => S * 0.125 * k * keys([0, 0.48], [0.14, 1], [0.76, 0.74], [0.94, 0])(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    emissive: flat ? 0.32 : 0.82,
    rim: 0.88,
    erode: keys([0, 0], [0.65, 0.14], [0.96, 1]),
    alpha: flat ? 1 : keys([0, 0.9], [0.15, 1], [0.78, 0.85], [0.96, 0]),
    fallback: 'none',
  });

  // 3D volumetric cone spray of thick glowing viscous magma drops (fx.field with from3d).
  fx.field({
    name: 'droplets',
    sprite: 'drop',
    at: 0.03,
    emit: 0.12,
    count: fieldDrops,
    life: [0.44, 0.74],
    from3d: { shape: 'cone', r: S * 0.46 * arcSpread, h: Math.max(0.2, crownH * 0.44), at: [0, 0.08 * S, 0] },
    dir: UP,
    spread: Math.min(2.2, 1.2 * arcSpread),
    speed: [3.0 * speedScale, 4.9 * speedScale],
    gravity: gDrop,
    drag: 0.56,
    dragZ: 0.64,
    flow: { strength: calm ? 0.06 : 0.18, scale: 0.8, z: calm ? 0.06 : 0.18 },
    rot: 'velocity',
    size: [0.082 * k, 0.148 * k],
    aspect: [1.3, 2.15],
    sizeOver: dropSizeOver,
    alphaOver: dropAlphaOver,
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.9,
  });

  // Secondary streaking incandescent sparks flicked off the molten crown rim.
  fx.sprites({
    name: 'droplets',
    sprite: 'spark',
    at: 0.05,
    emit: 0.1,
    count: spriteDrops,
    life: [0.36, 0.6],
    from: { shape: 'line', from: [-S * 0.56, crownH * 0.34], to: [S * 0.56, crownH * 0.34] },
    flight: {
      from3d: { shape: 'sphere', at: [0, crownH * 0.34, 0], r: S * 0.4 },
      tilt: 0.3,
      dragZ: 0.68,
      flowZ: calm ? 0.08 : 0.25,
    },
    depthOffset: (p) => (p.r[3] - 0.5) * S * 1.55 * arcSpread * ease.out(p.u),
    dir: UP,
    spread: Math.min(2.05, 1.25 * arcSpread),
    speed: [3.1 * speedScale, 5.1 * speedScale],
    gravity: gDrop,
    drag: 0.64,
    rot: 'velocity',
    size: [0.062 * k, 0.112 * k],
    aspect: [1.5, 2.45],
    sizeOver: dropSizeOver,
    alphaOver: dropAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.94,
  });

  // ---- 4. Rising hot embers: buoyant glowing cinders drifting up in 3D space (finishing cleanly by ~0.92 s).
  if (emberCount >= 1) {
    const nEmbers = Math.max(2, Math.round(emberCount * fx.intensity));
    fx.sprites({
      name: 'embers',
      sprite: 'mote',
      at: 0.08,
      emit: 0.16,
      count: nEmbers,
      life: [0.4, 0.66],
      from: { shape: 'disc', r: S * 0.58, at: [0, 0.18 * S] },
      flight: {
        from3d: { shape: 'sphere', at: [0, 0.22 * S, 0], r: S * 0.56 },
        tilt: 0.2,
        dragZ: 1.45,
        flowZ: calm ? 0.1 : 0.32,
      },
      depthOffset: (p) => (p.r[3] - 0.5) * S * 1.6 * ease.out(p.u),
      dir: UP,
      spread: 1.2,
      speed: [0.65 * calmK, 1.45 * calmK],
      gravity: -(calm ? 1.0 : 2.1),
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.16, freq: 2.1 },
      size: [0.058 * k, 0.108 * k],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.94,
    });
  }

  // ---- 5. Rising hot steam wisp: 3D volumetric vapour box with light graceful billow fallback.
  // Colour order follows steam material law (secondary -> primary -> accent) so it reads bright and clean in all themes.
  if (steamAmount > 0.02) {
    const steamScale = (flat ? 0.32 : 0.44) + (flat ? 0.24 : 0.36) * steamAmount;
    const steamSize = (u: number): number => S * steamScale * keys([0, 0.22], [0.26, 0.85], [0.7, 1.0], [0.94, 0])(u);
    fx.volume({
      name: 'steam',
      material: 'steam',
      fallback: billow,
      at: 0.12,
      dur: 0.86,
      pos: (u) => [lean * S * u, (0.36 + 0.92 * ease.out(u) * calmK) * S],
      size: [steamSize, (u) => steamSize(u) * 0.86],
      thickness: 0.78,
      density: (u) => steamAmount * keys([0, 0.16], [0.24, 0.88], [0.7, 0.42], [0.94, 0])(u),
      turbulence: calm ? 0.35 : 0.8,
      flow: calm ? 0.18 : 0.54,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      alpha: flat ? 1 : keys([0, 0], [0.2, 0.5], [0.7, 0.26], [0.94, 0]),
      p: {
        age: ramp(0.1, 0.95),
        light: 2.2 - lean,
        relief: 0.52,
      },
    });
  }

  // ---- 6. Brief incandescent splash core flash + dynamic scene light.
  const flashSize = (u: number): number => S * 0.72 * keys([0, 0.5], [0.22, 1], [0.84, 0.22], [1, 0])(u);
  fx.shape(core, {
    name: 'flash',
    at: 0,
    dur: 0.3,
    pos: [0, 0.14 * S, 0],
    size: flashSize,
    rot: rotSeed,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.96,
    alpha: flat ? 1 : ramp(0.94, 0, ease.out),
    p: {
      radius: keys([0, 0.46], [0.28, 0.58], [1, 0.05]),
      corona: ramp(0.88, 0.08),
      speed: calm ? 0.35 : 1.25,
    },
  });

  fx.light({
    name: 'flash',
    at: 0,
    dur: 0.85,
    pos: [0, 0.28 * S, 0],
    color: 'primary',
    intensity: (u) => 1.9 * (1 - u) * (1 - u) * fx.intensity,
    radius: S * 3.4,
  });

  // ---- Feel & audio: heavy viscous splash, molten sizzle, steam hiss and settling pop.
  fx.feel({ at: 0, shake: 0.18, zoom: 0.025 });
  fx.sound('splash', { at: 0, volume: 0.75, pitch: 0.64 });
  fx.sound('fire', { at: 0.04, volume: 0.44, pitch: 0.84 });
  fx.sound('hiss', { at: 0.18, volume: 0.34, pitch: 1.08 });
  fx.sound('pop', { at: 0.36, volume: 0.26, pitch: 0.76 });
}

export default defineEffect({
  id: 'liquid.lava-splash',
  title: 'Lava splash',
  category: 'liquid',
  kind: 'spray',
  objects: [],
  use: 'An incandescent splash of molten lava erupts from a hot surface with arcing glowing droplets, a molten ring and rising steam; place at the impact point on the floor.',
  find: {
    en: ['lava splash', 'molten splash', 'magma splash', 'lava burst', 'molten eruption', 'lava splatter', 'volcanic splash'],
    zh: ['岩浆溅射', '熔岩飞溅', '岩浆喷溅', '熔岩水花'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [0, 0.55],
  extentMax: 6.5,
  elemental: true,
  params: {
    splashSize: { default: 1.25, min: 0.65, max: 2.1, about: 'Overall radius and scale of the molten splash crown and surface ring, in units.' },
    crownHeight: { default: 1.0, min: 0.45, max: 1.75, about: 'Peak height of the erupting lava crown relative to splash size.' },
    lobes: { default: 6, min: 4, max: 10, about: 'Number of viscous molten cusps around the splash crown rim; rounded to a whole number.' },
    dropletCount: { default: 30, min: 8, max: 60, about: 'Number of glowing molten droplets and chunks arcing outward through space.' },
    arcSpread: { default: 1.0, min: 0.45, max: 1.65, about: 'How wide the molten droplets scatter outward as they arc and fall.' },
    ringReach: { default: 1.5, min: 0.85, max: 2.3, about: 'Outer radius the molten surface ring reaches on the floor, relative to splash size.' },
    emberCount: { default: 16, min: 0, max: 40, about: 'Buoyant glowing embers drifting upward from the hot splash; 0 for none.' },
    steamAmount: { default: 0.75, min: 0, max: 1.4, about: 'Density and size of the rising hot steam wisp above the splash; 0 for none.' },
  },
  variants: {
    magma: {
      about: 'Classic incandescent volcanic magma in orange-gold and deep crimson with lively embers and a high crown.',
      colors: ['#ff6a14', '#8f1400', '#ffe04d'],
      params: { crownHeight: 1.25, dropletCount: 42, emberCount: 28 },
    },
    eruption: {
      about: 'A violent heavy magma geyser: towering crown, dense wide shower of glowing chunks, heavy steam and strong shake.',
      params: { splashSize: 1.8, crownHeight: 1.55, dropletCount: 54, arcSpread: 1.45, emberCount: 36, steamAmount: 1.2 },
      shake: 1.8,
    },
    plop: {
      about: 'A small heavy molten drop: compact low crown, few chunky droplets, tight ring and no rising steam.',
      params: { splashSize: 0.72, crownHeight: 0.58, lobes: 4, dropletCount: 10, ringReach: 1.05, emberCount: 4, steamAmount: 0 },
      parts: { steam: { off: true } },
      speed: 0.86,
    },
    bluePlasma: {
      about: 'Superheated cobalt-cyan molten plasma: tall fast splash with spiky lobes, dense embers and glowing steam.',
      colors: ['#38c4ff', '#1034a6', '#e0f7ff'],
      params: { crownHeight: 1.35, lobes: 8, emberCount: 32, steamAmount: 1.1 },
      speed: 1.15,
    },
    sludge: {
      about: 'Thick bubbling toxic acid-magma: slow low splatter in venomous lime and dark bile green with heavy steam and no embers.',
      colors: ['#8cff26', '#215c08', '#ecff70'],
      params: { crownHeight: 0.7, lobes: 5, arcSpread: 1.35, steamAmount: 1.25, emberCount: 0 },
      parts: { embers: { off: true } },
      speed: 0.74,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

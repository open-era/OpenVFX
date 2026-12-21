import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { focusSpot, iceCrown, sunRays } from '../../shapes/sun-focus-lens.ts';

type Controls =
  | 'beams' | 'width' | 'radius' | 'fan' | 'height' | 'iceSize' | 'prisms' | 'spot' | 'motes' | 'glints' | 'flare';

function lens(fx: Fx<Controls>, calm: boolean) {
  const { beams, width, radius, fan, height, iceSize, prisms, spot, motes, glints, flare } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const g = 0.86 + 0.14 * k;
  const R = radius * g;
  const H = height * g;
  const iceH = iceSize * g;
  const spotR = spot * g;
  const n = Math.max(2, Math.round(beams));
  const ringCount = Math.max(3, Math.round(prisms));
  const motion = calm ? 0.3 : 1;
  const rot0 = fx.rand.angle();

  const DUR = fx.duration;
  const raysAt = 0.06;
  const raysDur = 1.85;
  const lockAt = 0.76;
  const lockU = clamp01((lockAt - raysAt) / raysDur);

  // ---- 1. Ice crown: a 3D ring of faceted prisms leaning inward around the focal spot.
  const grow = keys([0, 0.46], [0.13, 1], [0.79, 1.03], [0.95, 0], [1, 0]);
  const glint = keys([0, 0], [0.22, 1], [0.6, 1], [0.78, 0], [0.95, 1]);
  const fbH = R * 1.556;
  const fbW = R / 0.64;
  const riseUv = Math.min(0.92, iceH / fbH);
  fx.mesh({
    name: 'crown', geometry: 'spikes', count: ringCount, dur: DUR,
    pos: [0, 0, 0], radius: R, tilt: -0.5,
    size: (u) => iceH * grow(u),
    rot: rot0, spin: 0.2 * motion, variation: 0.5,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.7, emissive: 0.32,
    fallback: {
      shape: iceCrown,
      spec: {
        dur: DUR, pos: [0, 0.24 * fbH], size: [fbW, fbH],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
        p: { count: ringCount, open: grow, glint, rise: riseUv, lean: 0.2 },
      },
    },
  });

  // ---- 2. Sun rays: shafts fall onto the crown, split into separate rays and bend inward to the spot.
  const sxRays = R * 1.35;
  const syRays = H / 1.82;
  const posYRays = 0.88 * syRays;
  const bendUv = (iceH * 0.86 - posYRays) / syRays;
  fx.shape(sunRays, {
    name: 'rays', at: raysAt, dur: raysDur,
    pos: [0, posYRays], size: [sxRays, syRays],
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.75,
    p: {
      beams: n,
      width: (u) => width * keys([0, 1], [0.86, 1], [1, 0])(u),
      reach: keys([0, 0], [lockU * 0.55, 0.6], [lockU, 1], [1, 1]),
      fan, bend: bendUv,
      flare: (u) => flare * keys([0, 0], [lockU * 0.88, 0], [lockU, 1], [0.55, 0.55], [1, 0])(u),
    },
  });

  // ---- 3. Focused spot on the floor: hot core, star flare and the locked ring, with a matching light.
  const spotAt = 0.72;
  const spotQuad = spotR * 2.4;
  const spotGrow = keys([0, 0], [0.07, 1.2], [0.14, 1], [0.62, 1.02], [0.88, 0.78], [1, 0]);
  fx.shape(disc, {
    name: 'spot', space: 'ground', at: spotAt, dur: DUR - spotAt,
    size: [(u) => spotR * 2.45 * spotGrow(u), (u) => spotR * 2.45 * 0.46 * spotGrow(u)],
    color: 'secondary', color2: 'accent', glow: 0.35,
    p: { radius: 0.88, hole: 0.52, bloom: 0.4 },
  });
  fx.shape(focusSpot, {
    name: 'spot', space: 'ground', at: spotAt, dur: DUR - spotAt,
    size: [(u) => spotQuad * spotGrow(u), (u) => spotQuad * 0.46 * spotGrow(u)],
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.9,
    p: {
      core: 0.36 * (0.85 + 0.15 * flare),
      spark: (u) => Math.min(0.82, (0.46 + 0.16 * flare) * keys([0, 0.5], [0.16, 1.05], [0.6, 1], [0.86, 0.72], [1, 0])(u)),
      ring: (u) => 0.34 + 0.5 * ease.outCubic(clamp01(u * 1.6)),
      ringWidth: (u) => 0.06 * (1 - 0.6 * clamp01(u)) * (0.7 + 0.3 * flare),
    },
  });
  fx.light({
    name: 'spot', at: spotAt, dur: DUR - spotAt, pos: [0, 0], color: 'gold', radius: spotR * 4.2,
    intensity: (u) => flare * keys([0, 0], [0.1, 1], [0.5, 0.8], [0.85, 0.35], [1, 0])(u),
  });

  // ---- 4. Ripples on the floor where the focused light lands.
  const rippleAt = lockAt - 0.04;
  for (const echo of [0, 1]) {
    const dur = 0.74 - echo * 0.08;
    const span = spotR * (3.2 - echo * 0.7);
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: rippleAt + echo * 0.12, dur,
      size: [(u) => span * (0.35 + 0.65 * ease.outCubic(u)), (u) => span * 0.46 * (0.35 + 0.65 * ease.outCubic(u))],
      color: echo ? 'gold' : 'accent', color2: 'core', glow: 0.5,
      p: {
        radius: (u) => 0.24 + 0.66 * ease.outCubic(u),
        width: (u) => (0.16 - echo * 0.05) * (1 - u),
        bloom: 0.45,
      },
    });
  }

  // ---- 5. Sunlit motes drifting in the ray cone and drawn into the spot.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.max(4, Math.round(motes * fx.intensity)),
    at: 0.28, dur: 1.85, emit: 0.95, life: [0.5, 0.95],
    from3d: { shape: 'cone', r: R * 0.95, h: H * 0.85, at: [0, 0.04, 0] },
    speed: [0.02, 0.2], drag: 0.5, gravity: 0.45,
    pull: { to: [0, 0], over: (u) => u * u },
    size: [0.018 * g, 0.045 * g],
    sizeOver: keys([0, 0], [0.18, 1], [0.72, 1], [1, 0]),
    color: ['gold', 'core', 'accent'], glow: 0.85,
  });

  // ---- 6. Glints thrown off the bright core when the focus locks.
  fx.sprites({
    name: 'glints', sprite: 'spark', at: lockAt + 0.02, dur: 0.72,
    count: Math.max(2, Math.round(glints * fx.intensity)),
    from: { shape: 'disc', at: [0, 0.12], r: 0.14 * spotR },
    flight: { from3d: { shape: 'sphere', at: [0, 0.15, 0], r: 0.16 * spotR }, tilt: 0.45 },
    dir: Math.PI / 2, spread: 1.9, speed: [1.4, 3.2], drag: 1.4, gravity: 3.2,
    life: [0.35, 0.65], size: [0.045 * g, 0.085 * g], aspect: [1.4, 2.4], spin: [-4, 4],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.72, 1], [1, 0]),
    color: ['core', 'gold', 'primary'], glow: 0.85,
  });

  fx.feel({ at: lockAt, shake: 0.07, zoom: 0.025 });
  fx.sound('shimmer', { at: 0.02, pitch: 1.2, volume: 0.28 });
  fx.sound('sweep', { at: raysAt, pitch: 1.15, volume: 0.42 });
  fx.sound('sparkle', { at: lockAt, pitch: 1.3, volume: 0.8 });
}

export default defineEffect({
  id: 'ice.sun-focus-lens',
  title: 'Ice lens focusing sunlight into a spot',
  category: 'ice',
  use: 'Place where a ring of ice prisms catches the sun and bends its rays together into one bright hot spot on the ground.',
  find: {
    en: ['ice focusing sunlight into a spot', 'sunlight through ice lens', 'ice prisms converging light', 'focused sunbeam on the floor', 'burning glass of ice'],
    zh: ['冰透镜聚焦阳光', '阳光聚焦成光斑', '冰棱聚光', '冰晶引火'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.4,
  elemental: true,
  extent: 2.05,
  extentMax: 3.1,
  center: [0, 1.35],
  kind: 'lightcast',
  objects: ['crown'],
  params: {
    beams: { default: 7, min: 4, max: 11, about: 'How many separate sun rays the ice splits the light into.' },
    width: { default: 0.55, min: 0.28, max: 0.95, about: 'Thickness of each sun ray relative to its spacing.' },
    radius: { default: 1.25, min: 0.85, max: 1.75, about: 'Radius of the ring of ice prisms around the spot.' },
    fan: { default: 0.25, min: 0, max: 0.32, about: 'Outward lean of the falling sun shafts above the ice.' },
    height: { default: 3.2, min: 2.4, max: 4.2, about: 'Height the sun shafts start above the focal spot.' },
    iceSize: { default: 1.35, min: 0.85, max: 2, about: 'Height of the tallest ice prism in the lens.' },
    prisms: { default: 7, min: 5, max: 8, about: 'How many ice prisms form the lens ring.' },
    spot: { default: 0.62, min: 0.4, max: 0.95, about: 'Radius of the bright focused spot on the ground.' },
    motes: { default: 90, min: 24, max: 180, about: 'Number of sunlit motes drifting down the rays.' },
    glints: { default: 22, min: 8, max: 42, about: 'Number of light glints thrown off the spot when the focus locks.' },
    flare: { default: 1, min: 0.45, max: 1.7, about: 'Strength of the star flare and hot core of the focused spot.' },
  },
  variants: {
    narrowBeam: {
      about: 'A tight bundle of fewer, thicker rays burns a small sharp spot on the ice.',
      params: { beams: 5, width: 0.82, fan: 0.04, height: 3.7, spot: 0.48, flare: 1.25 },
    },
    goldenHour: {
      about: 'A low wide amber sun spreads many soft rays into a broad warm spot.',
      colors: ['#ffd27a', '#b3591f', '#fff3c8', '#ffe9a8'], speed: 0.82,
      params: { beams: 9, width: 0.72, fan: 0.3, height: 2.6, spot: 0.82, flare: 1.45, motes: 140 },
    },
    prismCrown: {
      about: 'A wide violet crown of many prisms scatters a fine fan of rays around a bright core.',
      colors: ['#c9a8ff', '#5a3df0', '#ecfff6', '#ffffff'],
      params: { beams: 10, width: 0.34, radius: 1.6, iceSize: 1.75, prisms: 8, spot: 0.7, motes: 150, glints: 38 },
    },
    swift: {
      about: 'The whole gathering snaps together quickly and ends in a sudden bright flash of the spot.',
      speed: 1.6, params: { height: 2.6, spot: 0.56, beams: 6, glints: 34, flare: 1.35 },
    },
  },
  build(fx) { lens(fx, false); },
  reduced(fx) { lens(fx, true); },
});

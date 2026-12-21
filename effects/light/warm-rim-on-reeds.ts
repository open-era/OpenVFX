import { defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { reedBacklight, reedClump, reedMist, reedRipple, reedWater } from '../../shapes/warm-rim-on-reeds.ts';

type Params = 'stalks' | 'height' | 'spread' | 'plume' | 'sway' | 'rim' | 'sun' | 'mist' | 'motes' | 'drift' | 'pool';

const DUR = 3;
const RELEASE = 0.55;

/** Shrinks standing layers cleanly to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

/** One shared builder for the full play and the calm reduced-motion edition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stalks, height, spread, plume, sway, rim, sun, mist, motes, drift, pool } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.28 : 1;

  const H = height * k;
  const S = spread * k;
  const nStalks = Math.max(4, Math.min(8, Math.round(stalks)));
  const w = (spread * 1.62 + 0.34 + sway) * k;
  const phase = fx.rand.range(0, TAU);
  const breeze = drift * (calm ? 0.45 : 1);
  const wave = (u: number): number => 0.55 * Math.sin(TAU * u + phase * 0.4) + 0.45 * Math.sin(2 * TAU * u + phase * 0.9 + 1.3);
  const close = { size: closeShut };

  // ---- 1. The low sun behind the clump: warm disc, broad halo and a fan of rays, plus one scene light.
  const sunR = 1.08 * sun * k;
  const sunX = S * 0.42;
  const sunY = H * 0.30;
  fx.shape(reedBacklight, {
    name: 'sun', dur: DUR, pos: [sunX, sunY],
    size: (u) => sunR * (0.97 + 0.03 * wave(u)),
    color: 'gold', color2: 'core', color3: 'secondary',
    alpha: 1, glow: soft ? 0.72 : 0.12,
    p: { rays: Math.round(4 + sun * 3), open: sun, sway: 0.45 * motion, phase },
    close,
  });
  fx.light({
    name: 'sun', pos: [sunX, sunY], color: 'gold',
    radius: (2.2 + 0.9 * sun) * k,
    intensity: (u) => (0.35 + 0.45 * sun) * (0.9 + 0.1 * wave(u)),
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 2. Warm backlit mist bank between the stems: a ray-marched volume in 3D hosts, its mist shape elsewhere.
  fx.volume({
    name: 'mist', material: 'holy', fallback: reedMist,
    dur: DUR, pos: [0, H * 0.12],
    size: [(S * 1.18 + 0.36 * k) * (0.86 + 0.14 * mist), H * 0.18 * (0.55 + 0.45 * mist)],
    thickness: 0.85, density: 0.7 + 0.5 * mist, turbulence: 0.72, flow: 0.34,
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.16 : 0,
    alpha: 1,
    p: { crest: Math.max(0.25, Math.min(1, 0.35 + 0.5 * mist)), drift: (u) => u * 2.2 * breeze, wisp: 0.75 },
    close,
  });

  // ---- 3. Warm reflection pool and broken ripples on the marsh water at the foot of the reeds.
  fx.shape(reedWater, {
    name: 'water', space: 'ground', dur: DUR, pos: [0, 0.04 * k],
    size: [(spread * 0.9 + 0.36) * pool * k, 0.5 * pool * k],
    color: 'gold', color2: 'secondary', color3: 'accent',
    alpha: 1, glow: soft ? 0.5 : 0.06,
    p: { rows: Math.round(4 + 2 * pool), drift: 0.75 * breeze, pool },
    close,
  });
  const ringR = (S * 0.86 + 0.16 * k) * (0.72 + 0.28 * pool);
  fx.mesh({
    name: 'water', geometry: 'ring3', count: 1, size: ringR * 0.9, pos: [0, 0, 0.02],
    dur: DUR, color: 'gold', color2: 'accent', color3: 'core',
    rim: 0.8, emissive: soft ? 0.42 : 0.22,
    alpha: flat ? 1 : (u) => 0.5 + 0.25 * wave(u),
    close,
    fallback: {
      shape: reedRipple,
      spec: {
        dur: DUR, pos: [0, 0.04 * k], space: 'ground',
        size: [ringR, ringR * 0.46],
        color: 'gold', color2: 'accent', alpha: flat ? 1 : (u) => 0.6 + 0.2 * wave(u),
        glow: flat ? 0 : 0.6,
        p: { radius: 0.86, width: flat ? 0.08 : 0.05, phase },
        close,
      },
    },
  });

  // ---- 4. The reed clump: backlit stems, plumes and leaves standing in the water, as an object.
  const reed = {
    stalks: nStalks, w, hh: H * 0.5, spread: S, plume: plume * k,
    sway: sway * k * motion, rim, phase,
  };
  fx.shape(reedClump, {
    name: 'reeds', dur: DUR, pos: [0, H * 0.5],
    size: [w, H * 0.5],
    color: 'secondary', color2: 'primary', color3: 'gold',
    alpha: 1, glow: soft ? 0.08 : 0,
    p: { ...reed, pass: 0 },
    close,
  });

  // ---- 5. The warm rim light itself: a golden edge band and glow on the sunlit side of every stem and plume.
  fx.shape(reedClump, {
    name: 'rim', dur: DUR, pos: [0, H * 0.5],
    size: [w, H * 0.5],
    color: 'gold', color2: 'core', color3: 'accent',
    alpha: 1, glow: soft ? 0.78 : 0.06,
    p: { ...reed, pass: 1 },
    close,
  });

  // ---- 6. Golden pollen motes drifting in the warm air around the reeds, with true 3D depth in 3D hosts.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: (motes * n) / 1.0,
    life: [0.75, 1.0],
    from3d: { shape: 'box', at: [0, H * 0.55, 0], w: S * 2.0 + 0.5 * k, h: H, d: 1.5 * k },
    speed: [0.04 * k, 0.22 * breeze * k],
    gravity: -0.18 * breeze,
    drag: 0.9, dragZ: 1.1,
    flow: { strength: 0.18 * breeze, scale: 0.8, scroll: 0.7, z: 0.35 },
    size: [0.032 * k, 0.07 * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    alphaOver: (u) => Math.sin(Math.PI * u),
    color: ['gold', 'core', 'accent'],
    glow: 0.82,
  });

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.warm-rim-on-reeds',
  title: 'Warm rim light on reeds',
  category: 'light',
  use: 'Place at a clump of tall reeds on a marsh bank when low golden sun backlights the stems and plumes with a warm rim.',
  find: {
    en: ['warm rim light on reeds', 'backlit reeds at sunset', 'golden rim light on reed stalks', 'sunlit reed plumes', 'warm glow on marsh reeds'],
    zh: ['芦苇暖色轮廓光', '逆光芦苇', '夕照芦苇金边', '芦苇上的暖色边光', '金色芦苇剪影'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: DUR,
  release: RELEASE,
  extent: 1.88,
  extentMax: 2.5,
  center: [0, 1.05],
  kind: 'rim',
  objects: ['reeds'],
  params: {
    stalks: { default: 6, min: 4, max: 8, about: 'Number of tall reed stems in the clump.' },
    height: { default: 2.1, min: 1.7, max: 2.4, about: 'Height of the tallest reed plumes above the water.' },
    spread: { default: 0.85, min: 0.62, max: 1.12, about: 'Half-width of the reed clump at its base.' },
    plume: { default: 0.56, min: 0.36, max: 0.8, about: 'Length of the feathery seed plumes.' },
    sway: { default: 0.14, min: 0.03, max: 0.3, about: 'Sideways bend of the reed tips in the breeze.' },
    rim: { default: 0.85, min: 0.3, max: 1.25, about: 'Brightness and thickness of the warm rim light on the reeds.' },
    sun: { default: 0.85, min: 0.45, max: 1.35, about: 'Size and strength of the low sun behind the reeds.' },
    mist: { default: 0.8, min: 0.35, max: 1.25, about: 'Thickness of the warm backlit mist at the base.' },
    motes: { default: 44, min: 14, max: 80, about: 'Number of golden pollen motes drifting in the air.' },
    drift: { default: 0.9, min: 0.35, max: 1.8, about: 'Speed of the breeze swaying the reeds and carrying the motes.' },
    pool: { default: 1, min: 0.6, max: 1.45, about: 'Spread of the warm reflection on the water.' },
  },
  variants: {
    goldenDusk: {
      about: 'A deep orange sunset floods a wide reed bed with a large sun and long golden reflections on the water.',
      colors: ['#ff8a3c', '#5a2a52', '#ffd27a', '#fff3d6'],
      speed: 0.82,
      params: { rim: 1.1, sun: 1.2, pool: 1.3, motes: 64, drift: 0.7, sway: 0.2, mist: 1 },
    },
    mistyDawn: {
      about: 'A pale cool dawn wraps the reeds in thick low mist with a soft rim and very few motes.',
      colors: ['#ffc98a', '#6b5f8e', '#9fd8e8', '#fff6e6'],
      params: { rim: 0.55, sun: 0.6, mist: 1.25, pool: 0.75, motes: 16, sway: 0.08, drift: 0.5 },
    },
    bare: {
      about: 'Only the warm rim light, sun, mist and drifting motes draw, ready to play over a game\'s own reeds.',
      objects: false,
      params: { rim: 1.05, sun: 1.0, motes: 56 },
    },
    slender: {
      about: 'A sparse stand of four narrow tall stems carries long luminous plumes in a sharp golden rim.',
      params: { stalks: 4, height: 2.35, spread: 0.62, plume: 0.78, rim: 1.15, sway: 0.09, sun: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

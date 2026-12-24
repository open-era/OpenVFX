import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glintDust, iceBlock, icePool, starCast } from '../../shapes/cube-star-reflections.ts';

type Control = 'cubes' | 'cubeSize' | 'spread' | 'reach' | 'count' | 'size' | 'spikes' | 'twinkle' | 'sparkles';

const GOLDEN = 2.39996323;

/** Shared builder: `calm` 1 is the full play, a small value holds the shader's twinkle steady for reduced motion. */
function cast(fx: Fx<Control>, calm: number): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const nCubes = Math.max(1, Math.round(p.cubes));
  const nStars = Math.max(1, Math.round(p.count));
  const spikes = Math.max(3, Math.round(p.spikes));
  const twinkle = Math.max(1, Math.round(p.twinkle));
  const phase = fx.rand.angle();
  const turn = fx.rand.angle();
  const spread = p.spread * k;
  const reach = p.reach * k;
  const starSize = p.size * k;
  const cubeBase = p.cubeSize * k;
  const closing = { size: (u: number) => Math.max(0, 1 - Math.pow(clamp01(u), 0.7)) };

  // Loose cluster of ice cubes resting on the surface, the first near the middle.
  const cubes: { x: number; y: number; r: number; rot: number; tilt: number }[] = [];
  for (let i = 0; i < nCubes; i++) {
    const ringR = nCubes === 1 ? 0 : spread * 0.62 * Math.sqrt((i + 0.55) / nCubes);
    const a = phase + i * GOLDEN;
    cubes.push({
      x: Math.cos(a) * ringR,
      y: Math.sin(a) * ringR,
      r: cubeBase * fx.rand.range(0.84, 1.12),
      rot: fx.rand.angle(),
      tilt: fx.rand.range(-0.12, 0.12),
    });
  }

  // Pool of refracted light under the whole cluster, laid on the floor first so the cubes and stars sit on it.
  const poolR = spread * 0.38 + reach * 0.75 + starSize * 0.7;
  fx.shape(icePool, {
    name: 'glow', space: 'ground', size: poolR, close: closing,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: 0.62, glow: 0.16,
    p: { reach: 0.86, rays: 0.5, lobes: 4 },
  });

  // One faceted ice cube mesh per block in the cluster; the flat host gets the faceted block fallback.
  for (const c of cubes) {
    fx.mesh({
      name: 'iceCubes', geometry: 'chunks', count: 1, size: c.r,
      pos: [c.x, c.y, c.r * 0.82], rot: c.rot, tilt: c.tilt,
      variation: 0.14, spin: 0, speed: 0, lift: 0, gravity: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.35,
      close: closing,
      fallback: {
        shape: iceBlock,
        spec: {
          name: 'iceCubes', space: 'ground', pos: [c.x, c.y], size: c.r, rot: c.rot,
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
          close: closing,
          p: { bevel: 0.09, gleam: 0.55 + 0.3 * calm, frost: 0.5 },
        },
      },
    });
  }

  // Star reflections cast from each cube across the nearby surface: one ground quad per cube chunk of up to 8 stars.
  const share = Math.floor(nStars / nCubes);
  const extra = nStars % nCubes;
  for (let i = 0; i < nCubes; i++) {
    const c = cubes[i]!;
    const total = share + (i < extra ? 1 : 0);
    if (total > 0) {
      const cubePhase = phase + i * 1.73;
      const nearUnits = c.r * 0.95 + starSize * 0.45;
      const farUnits = Math.max(c.r + reach, nearUnits + starSize * 0.3);
      const span = farUnits + starSize * 1.34 + 0.01;
      for (let s = 0; s < total; s += 8) {
        fx.shape(starCast, {
          name: 'starReflections', space: 'ground',
          pos: [c.x, c.y], size: span, close: closing,
          color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
          p: {
            n: Math.min(8, total - s), base: s,
            near: nearUnits / span, far: farUnits / span, star: starSize / span,
            phase: cubePhase, spikes, tw: twinkle, calm, turn: turn + c.rot,
          },
        });
      }
    }
  }

  // Tiny glints twinkling in place across the patch of floor around the reflections.
  const sAmt = Math.round(p.sparkles);
  if (sAmt > 0) {
    const patchR = spread * 0.5 + reach + starSize * 0.6;
    fx.shape(glintDust, {
      name: 'sparkles', space: 'ground', size: patchR, close: closing,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
      p: { grid: 6, amount: Math.min(1, sAmt / 36), size: 0.85, tw: twinkle, calm, phase },
    });
  }

  fx.sound('sparkle', { volume: 0.22, pitch: 1.3 });
  fx.sound('shimmer', { at: 0.4, volume: 0.16, pitch: 1.12 });
}

export default defineEffect({
  id: 'ice.cube-star-reflections',
  title: 'Ice cubes casting star reflections',
  category: 'ice',
  use: 'Place on a cold tabletop or icy floor where light through a scatter of ice cubes throws twinkling star-shaped reflections across the nearby surface.',
  find: {
    en: [
      'ice cubes casting star reflections',
      'ice cubes throwing star glints',
      'star reflections from ice cubes',
      'frozen cubes casting stars on the floor',
      'star shaped caustics from ice cubes',
    ],
    zh: ['冰块投下星形倒影', '冰块投射星光反射', '冰块在桌面映出星星', '冰立方星形反光', '冰块的星芒倒影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.6, attack: 0.25,
  extent: 2.55, extentMax: 3.55,
  kind: 'glints', objects: ['iceCubes'], elemental: true,
  params: {
    cubes: { default: 3, min: 1, max: 6, about: 'Ice cubes resting on the surface; rounded to a whole number.' },
    cubeSize: { default: 0.36, min: 0.26, max: 0.48, about: 'Radius of each ice cube.' },
    spread: { default: 1.6, min: 1.0, max: 2.1, about: 'Radius of the loose cluster of cubes on the floor.' },
    reach: { default: 0.65, min: 0.3, max: 1.1, about: 'How far the star reflections are cast from the ice.' },
    count: { default: 14, min: 4, max: 24, about: 'Number of star reflections cast across the surface.' },
    size: { default: 0.4, min: 0.22, max: 0.5, about: 'Half-size of each star reflection.' },
    spikes: { default: 4, min: 4, max: 8, about: 'Points on each star reflection; rounded to a whole number.' },
    twinkle: { default: 1, min: 1, max: 3, about: 'Twinkles each star makes per loop; rounded to a whole number.' },
    sparkles: { default: 18, min: 0, max: 36, about: 'Tiny glints twinkling over the surface; 0 for none.' },
  },
  variants: {
    single: {
      about: 'One large ice cube casts a handful of broad stars across the surface.',
      params: { cubes: 1, cubeSize: 0.48, count: 5, size: 0.5, reach: 0.95, spikes: 4 },
    },
    cluster: {
      about: 'Six smaller cubes scatter a dense field of small star reflections.',
      params: { cubes: 6, cubeSize: 0.3, count: 22, size: 0.26, reach: 0.55, spread: 1.9, sparkles: 28 },
    },
    eightPoint: {
      about: 'Eight-pointed stars twinkle twice as fast around the ice cubes.',
      params: { spikes: 8, twinkle: 2, size: 0.46, count: 16 },
    },
    amber: {
      about: 'Warm amber lamplight turns the ice cubes and their star reflections golden.',
      colors: ['#ffb347', '#8a4a1f', '#ffd98a', '#fff6e0'],
      params: { twinkle: 2, sparkles: 26 },
    },
    kitchenFloor: {
      about: 'Pale star glints spread wide and twinkle across a bright kitchen floor without any cubes.',
      colors: ['#ffd27a', '#a05c28', '#fff1b8', '#fffbe8'],
      params: { cubes: 6, cubeSize: 0.26, spread: 1.8, reach: 0.85, count: 16, size: 0.28, spikes: 4, twinkle: 2, sparkles: 36 },
      parts: { iceCubes: { off: true }, glow: { off: true } },
    },
  },
  build(fx) {
    cast(fx, 1);
  },
  reduced(fx) {
    cast(fx, 0.25);
  },
});

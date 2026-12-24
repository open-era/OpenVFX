import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { balloonSkin, balloonSolid, ceilingBoard, ceilingContact } from '../../shapes/ceiling-balloons.ts';

type Params = 'count' | 'balloonSize' | 'spread' | 'bob' | 'sway' | 'bobs' | 'stringLength' | 'contact' | 'motes';

/** One loop of bobbing: a whole number of drawings at 12 and 15 drawings a second. */
const DURATION = 4;
const RELEASE = 0.55;
const SLAB_T = 0.16;
const SLAB_DEPTH = 1.0;
const SLAB_Z = -0.55;

/** Close curve shared by every layer: shrink to nothing and fade with the release. */
const closeAll = { size: (e: number): number => 1 - ease.in(clamp01(e / 0.85)), alpha: (e: number): number => 1 - ease.in(clamp01(e / 0.85)) };

interface Balloon {
  x: number;
  z: number;
  size: number;
  phase: number;
  drift: number;
  tilt: number;
  rate: number;
}

/** One bobbing scene; `motion` scales the bobbing and sway, and 0.16 is the calm reduced-motion version. */
function bobbing(fx: Fx<Params>, motion: number): void {
  const { count, balloonSize, spread, bob, sway, bobs, stringLength, contact, motes } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const cycles = Math.max(1, Math.round(bobs));
  const R = spread * k;
  const S = balloonSize * k;
  const bobAmp = bob * k;
  const swayAmp = sway * k;
  const strLen = stringLength * k;
  const n = Math.max(2, Math.min(6, Math.round(count * (0.75 + 0.25 * k))));

  // ---- The ceiling slab, a real horizontal board above the balloons in view space (right, up, toward viewer).
  const halfW = R * 1.28 + 0.42;
  const slabGeom = {
    kind: 'extrude' as const,
    depth: SLAB_T,
    bevel: 0.02,
    outline: [[-halfW, -SLAB_DEPTH / 2], [halfW, -SLAB_DEPTH / 2], [halfW, SLAB_DEPTH / 2], [-halfW, SLAB_DEPTH / 2]] as [number, number][],
  };
  fx.mesh({
    name: 'ceiling', space: 'view', geometry: slabGeom, size: 1, dur: DURATION,
    pos: [0, SLAB_T / 2, SLAB_Z],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: flat ? 0.04 : 0.08,
    close: closeAll,
    fallback: {
      shape: ceilingBoard,
      spec: {
        name: 'ceiling', dur: DURATION, pos: [0, SLAB_T / 2], size: [halfW / 0.96, SLAB_T / 1.56],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: closeAll,
      },
    },
  });

  // ---- The balloons: each is a turned solid bobbing against the ceiling underside, in front of the slab.
  const balloons: Balloon[] = [];
  for (let i = 0; i < n; i += 1) {
    const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const x = R * (lane * 0.82 + fx.rand.range(-0.12, 0.12));
    const z = R * fx.rand.range(-0.04, 0.36);
    const size = S * fx.rand.range(0.82, 1.08);
    const phase = fx.rand.range(0, TAU);
    const drift = fx.rand.range(0, TAU);
    const tilt = fx.rand.range(-0.34, 0.34);
    const rate = cycles + (i % 2);
    balloons.push({ x, z, size, phase, drift, tilt, rate });
  }

  // ---- The soft contact pool on the ceiling underside where each balloon presses, drawn behind the balloons.
  for (const b of balloons) {
    const theta = (u: number): number => TAU * b.rate * u + b.phase;
    const press = (u: number): number => 0.5 + 0.5 * motion * Math.cos(theta(u));
    const xAt = (u: number): number =>
      b.x + swayAmp * motion * (0.72 * Math.sin(theta(u) + b.drift) + 0.28 * Math.sin(2 * theta(u) + b.drift * 1.7));
    const zAt = (u: number): number => b.z + swayAmp * 0.38 * motion * Math.cos(theta(u) + b.drift * 1.3);
    fx.shape(ceilingContact, {
      name: 'contact', dur: DURATION,
      pos: (u: number): [number, number, number] => [xAt(u), -0.012, zAt(u)],
      size: (u: number): number => b.size * (1.45 + 0.45 * contact) * (0.85 + 0.2 * press(u)),
      color: 'core', color2: 'accent', color3: 'accent',
      glow: flat ? 0.08 : 0.5,
      p: {
        pool: (u: number): number => 0.4 + 0.6 * contact * (0.55 + 0.45 * press(u)),
        ring: (u: number): number => 0.42 + 0.36 * motion * (1 - press(u)),
        rings: (u: number): number => 0.7 * contact * motion * press(u) ** 1.6,
      },
      close: closeAll,
    });
  }

  for (const b of balloons) {
    const theta = (u: number): number => TAU * b.rate * u + b.phase;
    // 1 when the balloon presses the ceiling, 0 at the bottom of its dip; calm keeps it nearly steady.
    const press = (u: number): number => 0.5 + 0.5 * motion * Math.cos(theta(u));
    const xAt = (u: number): number =>
      b.x + swayAmp * motion * (0.72 * Math.sin(theta(u) + b.drift) + 0.28 * Math.sin(2 * theta(u) + b.drift * 1.7));
    const zAt = (u: number): number => b.z + swayAmp * 0.38 * motion * Math.cos(theta(u) + b.drift * 1.3);
    // Its top kisses the ceiling underside (y = 0) at the top of the bob and dips by `bob`.
    const yAt = (u: number): number => -0.02 - b.size - bobAmp * (1 - press(u));
    const pos = (u: number): [number, number, number] => [xAt(u), yAt(u), zAt(u)];

    fx.mesh({
      name: 'balloons', space: 'view', dur: DURATION, geometry: balloonSolid,
      pos, size: b.size, variation: 0,
      tilt: (u: number): number => b.tilt + 0.05 * motion * Math.sin(theta(u) + b.drift * 0.7),
      rot: (u: number): number => 0.06 * motion * Math.sin(theta(u) + b.drift + 1.1),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: flat ? 0.05 : 0.12,
      close: closeAll,
      fallback: {
        shape: balloonSkin,
        spec: {
          name: 'balloons', dur: DURATION, pos, size: b.size / 0.83,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: closeAll,
        },
      },
    });

    // The string hangs from the knot in space, trailing the bobbing knot with a gentle wave.
    const curl = (0.075 + 0.05 * b.size) * k;
    fx.ribbon({
      name: 'balloons', dur: DURATION, segments: 8, width: 0.03 * k,
      taper: (s: number): number => 1 - 0.55 * s,
      path: (s: number, u: number): [number, number, number] => {
        const th = theta(u);
        const wave = s ** 1.35;
        const cx = xAt(u) + curl * motion * wave * Math.sin(th + b.drift + 1.4 - s * 2.8);
        const cz = zAt(u) + curl * 0.6 * motion * wave * Math.cos(th + b.drift * 1.3 - s * 2.1);
        return [cx, yAt(u) - b.size - s * strLen, cz];
      },
      color: ['primary', 'accent'], glow: flat ? 0.05 : 0.2,
      close: closeAll,
    });
  }

  // ---- Fine dust motes drifting up around the balloons, given depth by their own seeded offset.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity, life: [1, 2],
    from: { shape: 'box', w: 2.25 * R, h: 0.55 * k, at: [0, -0.66 * k] },
    dir: Math.PI / 2, spread: 1.0, speed: [0.03, 0.16],
    gravity: -0.14 * k, drag: 0.8,
    wobble: { amp: 0.07 * motion, freq: 1.1 },
    size: [0.028, 0.055],
    sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.9], [1, 0]),
    alpha: flat ? 1 : 0.88,
    alphaOver: flat ? 1 : keys([0, 0.5], [0.2, 1], [0.8, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.06 : 0.55,
    depthOffset: (pt) => (pt.r[3] - 0.5) * 0.85 * k,
    close: closeAll,
  });

  fx.sound('rise', { loop: true, volume: 0.07, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.ceiling-balloons',
  title: 'Balloons bobbing against the ceiling',
  category: 'ambient',
  use: 'Place at a point on the underside of a ceiling where a cluster of helium balloons drifts up and bobs gently against it, their strings trailing below.',
  find: {
    en: ['balloons bobbing against ceiling', 'party balloons bobbing at ceiling', 'helium balloons bumping ceiling', 'balloons floating up to ceiling', 'balloons pressed to ceiling with strings'],
    zh: ['气球顶着天花板', '气球在天花板下浮动', '派对气球飘到天花板', '气球轻碰屋顶', '天花板下的气球'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 1.6, extentMax: 2.15, center: [0, -0.72],
  kind: 'bubbles', objects: ['ceiling', 'balloons'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'How many balloons bob against the ceiling.' },
    balloonSize: { default: 0.42, min: 0.3, max: 0.52, about: 'Half-height of the largest balloon in units.' },
    spread: { default: 0.85, min: 0.58, max: 1.12, about: 'Half-width of the ceiling area the balloons bob across.' },
    bob: { default: 0.14, min: 0.05, max: 0.24, about: 'How far a balloon drops away from the ceiling on each bob; 0 keeps it pressed up.' },
    sway: { default: 0.1, min: 0.02, max: 0.2, about: 'Sideways drift of each balloon and its string as it bobs.' },
    bobs: { default: 2, min: 1, max: 4, about: 'Whole bobs per loop of the animation.' },
    stringLength: { default: 0.72, min: 0.4, max: 1.0, about: 'Length of the string hanging below each balloon.' },
    contact: { default: 0.7, min: 0.25, max: 1, about: 'Strength and reach of the soft contact glow where a balloon presses the ceiling.' },
    motes: { default: 16, min: 6, max: 30, about: 'Dust motes glinting in the air around the balloons per second.' },
  },
  variants: {
    partyBunch: {
      about: 'Four bright balloons crowd the ceiling, swaying wide and bobbing quickly.',
      colors: ['#ff4d8d', '#c22762', '#ffb347', '#fff3b0'],
      params: { count: 4, balloonSize: 0.48, spread: 0.95, bob: 0.2, sway: 0.18, bobs: 3, stringLength: 0.6, contact: 0.9, motes: 26 },
    },
    quietPair: {
      about: 'Two small pastel balloons float slowly near the ceiling with long calm strings.',
      colors: ['#9fc7ff', '#4f6fb8', '#ffe1ef', '#ffffff'],
      params: { count: 2, balloonSize: 0.32, spread: 0.62, bob: 0.07, sway: 0.05, bobs: 1, stringLength: 0.95, contact: 0.4, motes: 8 },
      speed: 0.7, scale: 0.92,
    },
    nightGlow: {
      about: 'An indigo pair of slow glowing balloons under a broad wide pool of ceiling light.',
      colors: ['#7c88ff', '#262a70', '#c9f2ff', '#ffffff'],
      params: { count: 2, balloonSize: 0.44, spread: 0.8, bob: 0.12, sway: 0.08, bobs: 1, stringLength: 0.78, contact: 1, motes: 20 },
      speed: 0.85,
    },
    bumpyCrowd: {
      about: 'Four big balloons bump the ceiling in a broad lively band with short strings.',
      colors: ['#ffcf5c', '#b3741f', '#ff6f61', '#fffbe8'],
      params: { count: 4, balloonSize: 0.52, spread: 1.06, bob: 0.24, sway: 0.2, bobs: 4, stringLength: 0.44, contact: 0.75, motes: 14 },
    },
  },
  build: (fx) => bobbing(fx, 1),
  reduced: (fx) => bobbing(fx, 0.16),
});

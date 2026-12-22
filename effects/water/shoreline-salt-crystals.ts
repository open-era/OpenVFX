import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { saltCrust, shoreWater } from '../../shapes/shoreline-salt.ts';

type Params = 'bandWidth' | 'arc' | 'crystalSize' | 'clusters' | 'glints' | 'glintSize' | 'spray' | 'wash';

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const DUR = 3;
/** Half-length of the shoreline band along x, in units at intensity 1. */
const HALF = 1.55;
/** Seconds the salt crystals take to grow up out of the crust. */
const GROW = 0.5;
/** Seconds the band starts receding and finishes receding, left to right. */
const OUT0 = 2.18;
const OUT1 = 2.82;
/** Shoreline curve frequency along x. */
const SHORE_K = 0.85;

/** A tall pointed salt crystal standing on the ground (outline in right/up, extruded in depth). */
const CRYSTAL = {
  kind: 'extrude' as const,
  outline: [
    [-0.22, 0], [0.22, 0], [0.34, 0.18], [0.3, 0.62],
    [0, 1], [-0.3, 0.62], [-0.34, 0.18],
  ] as const,
  depth: 0.3,
};

/** A squat cubic salt block standing on the ground. */
const CHIP = {
  kind: 'extrude' as const,
  outline: [[-0.3, 0], [0.3, 0], [0.32, 0.5], [-0.32, 0.5]] as const,
  depth: 0.52,
};

/** Shared builder: `calm` is the reduced-motion version, with a still foam line instead of a travelling sweep. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bandWidth, arc, crystalSize, clusters, glints, glintSize, spray, wash } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const R = HALF;
  const W = R + 0.15;
  // Quad half-height holds the arc of the waterline, the far water sheet and the near crust and wet sheen.
  const H = bandWidth + 0.45 + arc;
  const shoreY = (x: number): number => arc * Math.sin(x * SHORE_K);
  const curveUv = arc / H;
  const kxUv = W * SHORE_K;
  const waterUv = Math.max(0.06, 0.92 - curveUv);
  const crustUv = Math.min(bandWidth * 1.15 / H, (0.88 - curveUv) / 1.25);
  const wetUv = Math.min(bandWidth * 1.2 / H, (0.86 - curveUv) / 1.1);
  const sweep = calm ? 0.14 : Math.max(0.12, wash);
  const tOf = (u: number): number => u * DUR;

  // The wash runs along the shore and later drains back, so the ground bands and the foam crests agree.
  const recede = (t: number): number => ease.inOut(clamp01((t - OUT0) / (OUT1 - OUT0)));
  const growDur = Math.max(0.2, sweep + 0.25);
  const front = (t: number): number => ease.outCubic(clamp01((t - 0.06) / growDur)) * (1 - recede(t));
  const crestHead = (t: number): number => Math.min(ease.outCubic(clamp01((t - 0.06) / sweep)), 1 - recede(t));
  const crestTail = (t: number): number => Math.min(Math.max(0, ease.outCubic(clamp01((t - 0.06) / sweep)) - 0.4), crestHead(t));
  const rippleHead = (t: number): number => Math.min(ease.outCubic(clamp01((t - 0.18) / sweep)), 1 - recede(t));
  const rippleTail = (t: number): number => Math.min(Math.max(0, ease.outCubic(clamp01((t - 0.18) / sweep)) - 0.26), rippleHead(t));
  // Both ground shapes fade out over the last half second, so no ghost lingers in any theme.
  const shapeOut = (u: number): number => 1 - ease.inOut(clamp01((tOf(u) - 2.34) / 0.42));

  // ---- 1. The shallow water sheet and foam line on the far side of the waterline, washing along the arc.
  fx.shape(shoreWater, {
    name: 'waterline', space: 'ground', dur: DUR, pos: [0, 0, 0.004],
    size: [W, H], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: shapeOut,
    p: {
      curve: curveUv, kx: kxUv, water: waterUv, foamW: 0.06, wet: wetUv,
      front: (u) => front(tOf(u)),
    },
  });

  // ---- 2. The granular salt crust drying along the shore side of the waterline, following the wash in and out.
  fx.shape(saltCrust, {
    name: 'crust', space: 'ground', dur: DUR, pos: [0, 0, 0.012],
    size: [W, H], color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: shapeOut,
    p: {
      curve: curveUv, kx: kxUv, width: crustUv,
      front: (u) => front(tOf(u)),
    },
  });

  // ---- 3. The bright foam crest running along the shoreline and a thinner ripple trailing behind it.
  const crestPath = (off: number) => (s: number) => {
    const x = -R + 2 * R * s;
    return [x, shoreY(x) + off, 0.03] as const;
  };
  fx.ribbon({
    name: 'waterline', space: 'ground', dur: DUR, segments: 44,
    path: (s) => crestPath(0.02)(s),
    head: (u) => crestHead(tOf(u)),
    tail: (u) => crestTail(tOf(u)),
    width: (u) => (0.17 - 0.06 * u) * k,
    taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.6),
    color: ['primary', 'accent', 'core'],
    alpha: 1,
    glow: soft ? 0.8 : 0.35,
  });
  fx.ribbon({
    name: 'waterline', space: 'ground', dur: DUR, segments: 44,
    path: (s) => crestPath(0.11)(s),
    head: (u) => rippleHead(tOf(u)),
    tail: (u) => rippleTail(tOf(u)),
    width: (u) => (0.085 - 0.03 * u) * k,
    taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.7),
    color: ['secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.7 : 0.3,
  });

  // ---- 4. Solid salt crystals growing out of the crust in four clusters along the band (pointed prisms and cubes).
  const cx = [-1.18, -0.4, 0.4, 1.18];
  const per = Math.max(1, Math.round((clusters * fx.intensity) / 4));
  for (let i = 0; i < 4; i++) {
    const x0 = cx[i]!;
    const start = 0.09 + 0.02 * i + (i % 2 === 0 ? 0 : 0.04);
    const big = i % 2 === 0 ? 1.05 : 1.2;
    fx.mesh({
      name: 'crystals',
      geometry: i % 2 === 0 ? CRYSTAL : CHIP,
      count: per,
      pos: [x0, shoreY(x0) - 0.05, 0],
      radius: 0.27,
      rot: 0.4 + i * 0.7,
      tilt: 0.12,
      variation: 0.62,
      size: (u) => {
        const t = tOf(u);
        const grow = ease.outCubic(clamp01((t - start) / GROW));
        const leave = 1 - ease.inOut(clamp01((t - OUT0) / (OUT1 - OUT0)));
        return crystalSize * k * big * grow * leave;
      },
      erode: (u) => ease.inOut(clamp01((u * DUR - OUT0 - 0.06) / 0.46)),
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.9, emissive: soft ? 0.14 : 0.06,
      fallback: 'none',
    });
  }

  // ---- 5. Twinkling glints scattered through the air over the crystals and the wet band (from3d box, one draw call).
  fx.field({
    name: 'glints', sprite: 'flare',
    count: Math.max(1, Math.round(glints * fx.intensity)),
    at: 0.16, emit: Math.max(0.2, OUT0 - 0.42),
    life: [0.32, 0.62],
    from3d: { shape: 'box', w: 2 * R, h: 0.54, d: bandWidth * 3 + 0.3, at: [0, 0.24, 0] },
    speed: 0, gravity: 0,
    size: [glintSize * 0.45, glintSize * 1.2],
    sizeOver: keys([0, 0.12], [0.14, 1], [0.42, 0.5], [0.68, 1], [1, 0.06]),
    rot: [0, Math.PI * 2],
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.34, 0.1], [0.54, 0.95], [0.76, 0.15], [1, 0]),
    glow: soft ? 1 : 0.7,
  });

  // ---- 6. Fine salt spray hopping up off the waterline and falling back (from3d box, upward fan).
  fx.field({
    name: 'spray', sprite: 'mote',
    count: Math.max(1, Math.round(spray * fx.intensity)),
    at: 0.08, emit: 1.5,
    life: [0.4, 0.78],
    from3d: { shape: 'box', w: 2 * R * 0.98, h: 0.03, d: bandWidth * 2.2 + 0.25, at: [0, 0.04, 0] },
    dir: Math.PI / 2, spread: 0.55,
    speed: [0.3 * k, 0.9 * k], gravity: 3.8, drag: 0.3,
    size: [0.04 * k, 0.085 * k],
    sizeOver: keys([0, 0.6], [0.2, 1], [1, 0.3]),
    color: ['core', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.8, 0.85], [1, 0]),
    glow: soft ? 0.65 : 0.35,
  });

  fx.sound('splash', { at: 0.04, pitch: 1.25, volume: 0.5 });
  fx.sound('sparkle', { at: 0.5, pitch: 1.45, volume: 0.4 });
  if (!flat) fx.feel({ at: 0.05, shake: 0.04 });
}

export default defineEffect({
  id: 'water.shoreline-salt-crystals',
  title: 'Shoreline Salt Crystals',
  category: 'water',
  use: 'Play along the waterline of a beach, lake edge or wet floor as a shallow wash leaves a glittering band of salt crystals that shimmer in the light.',
  find: {
    en: [
      'shimmering salt crystals along shoreline', 'salt crystals waterline', 'glittering salt crust shore',
      'tide line salt crystals', 'sparkling beach salt', 'salt glittering at the shore', 'shimmering salt band',
    ],
    zh: ['海岸盐晶闪烁', '水边盐晶', '海岸盐霜', '海边盐晶闪光', '盐晶水线', '闪耀的盐晶'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 1.95,
  extentMax: 2.2,
  kind: 'glints',
  objects: [],
  params: {
    bandWidth: { default: 0.52, min: 0.22, max: 0.72, about: 'How wide the wet shore band and its salt crust are, in units.' },
    arc: { default: 0.22, min: 0, max: 0.48, about: 'How much the shoreline curves across the scene; 0 for a straight waterline.' },
    crystalSize: { default: 0.38, min: 0.14, max: 0.55, about: 'Height of the tallest salt crystals in units.' },
    clusters: { default: 14, min: 4, max: 24, about: 'How many salt crystals grow along the shoreline band.' },
    glints: { default: 320, min: 80, max: 520, about: 'How many glints twinkle over the crystals and wet band.' },
    glintSize: { default: 0.115, min: 0.05, max: 0.18, about: 'Size of each twinkling glint in units.' },
    spray: { default: 100, min: 20, max: 180, about: 'How many fine salt droplets hop up along the waterline.' },
    wash: { default: 0.5, min: 0.22, max: 0.95, about: 'Seconds the foam crest takes to sweep along the shore.' },
  },
  variants: {
    tidewash: {
      about: 'A slow, wide tide that leaves a low, broad salt crust and a long sweep of foam.',
      params: { bandWidth: 0.68, arc: 0.14, crystalSize: 0.22, clusters: 14, glints: 300, glintSize: 0.1, spray: 50, wash: 0.9 },
    },
    brine: {
      about: 'Sharp tall crystals in a narrow cold glitter with heavy sparkle and little spray.',
      colors: ['#7fe4ff', '#2f7bff', '#f2fbff'],
      params: { bandWidth: 0.32, arc: 0.26, crystalSize: 0.52, clusters: 20, glints: 420, glintSize: 0.14, spray: 26, wash: 0.42 },
    },
    duskGlow: {
      about: 'A warm sunset shimmer over a low narrow crust, quiet and slow.',
      colors: ['#ffb46a', '#e8613c', '#fff3cc'],
      speed: 0.8,
      params: { bandWidth: 0.3, arc: 0.4, crystalSize: 0.3, clusters: 10, glints: 160, glintSize: 0.08, spray: 42, wash: 0.75 },
    },
    surge: {
      about: 'A heavy surf breaking along the shore with tall crystals and a dense plume of spray.',
      params: { bandWidth: 0.58, arc: 0.3, crystalSize: 0.5, clusters: 16, glints: 340, glintSize: 0.11, spray: 150, wash: 0.34 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

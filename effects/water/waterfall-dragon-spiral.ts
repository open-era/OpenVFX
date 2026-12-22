import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { waterDragonHead } from '../../shapes/water-dragon-head.ts';
import { waterfallRipples } from '../../shapes/waterfall-foam.ts';

type Params = 'height' | 'radius' | 'turns' | 'width' | 'flow' | 'spray' | 'mist' | 'pool';

/** One cycle of the coil: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Release time after stop(): the water thins out, spray lands and the pool settles. */
const RELEASE = 0.9;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Shrinks anything still standing or in flight to nothing well inside the release. */
const shut = (u: number): number => Math.max(0, 1 - u * 1.7);
const closeShape = keys([0, 1], [0.62, 1], [0.78, 0]);

/** Jagged cliff face, one unit tall and roughly 0.7 wide, extruded to give the crag real thickness. */
const cragGeometry = {
  kind: 'extrude' as const,
  outline: [
    [-0.36, 0], [0.38, 0], [0.36, 0.28], [0.33, 0.5], [0.3, 0.64], [0.24, 0.86], [0.17, 0.72],
    [0.1, 0.8], [0.03, 1], [-0.04, 0.82], [-0.11, 0.86], [-0.17, 0.62], [-0.24, 0.72], [-0.3, 0.44], [-0.36, 0.22],
  ] as [number, number][],
  depth: 0.28,
  bevel: 0.025,
};

/** Shared builder for the running and the calm reduced-motion build, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, radius, turns, width, flow, spray, mist, pool } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Seeded per play: a lean of the head round the front and phases for the swell and the pool.
  const aHead = 0.34 + fx.rand.range(-0.26, 0.26);
  const swellPhase = fx.rand.next() * TAU;
  const poolPhase = fx.rand.next() * TAU;

  // Whole cycles per period keep the swell and the ripples seamless at the loop boundary.
  const waveN = calm ? 1 : Math.max(1, Math.round(flow * 2));
  const waveK = turns * 1.65;
  const topY = height;
  const botY = 0.84;
  const zAxis = 0.18;
  const rTop = radius * 0.34;
  const W = width;

  // The dragon body: one helical band of falling water from the cliff crest (s = 0) to the head above the
  // pool (s = 1). Right, height and depth toward the viewer in three.js; x/y projection everywhere else.
  const helix = (s: number, u: number): [number, number, number] => {
    const t = clamp01(s);
    const wave = TAU * (waveK * t - waveN * u) + swellPhase;
    const r = (rTop + (radius - rTop) * Math.pow(t, 1.18)) * (1 + 0.075 * Math.sin(wave));
    const a = aHead + TAU * turns * (1 - t) + 0.10 * Math.sin(wave + 1.1);
    const belly = Math.sin(Math.PI * t);
    const y = botY + (topY - botY) * (1 - t) + 0.07 * Math.sin(wave + 2.1) * belly;
    return [r * Math.cos(a), y, zAxis + r * Math.sin(a)];
  };
  const headAt = (u: number): [number, number, number] => helix(1, u);
  const headTurn = (u: number): number => {
    const a = helix(1, u);
    const b = helix(0.9, u);
    return Math.atan2(a[1] - b[1], a[0] - b[0]);
  };
  const [hx, , hz] = helix(1, 0);

  // ---- 1. Jagged cliff crag the dragon coils around (objects: ['cliff']): two rock faces with real thickness.
  const cliffAway = radius * 0.55 + 1.05;
  const crag = { name: 'cliff', geometry: cragGeometry, variation: 0, spin: 0, alpha: 1,
    color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, rim: 0.5, emissive: 0.1,
    fallback: 'none' as const, close: { size: shut } };
  fx.mesh({ ...crag, size: height * 1.0, pos: [0, cliffAway, 0], rot: 0.08 });
  fx.mesh({ ...crag, size: height * 0.78, pos: [-radius * 0.55 - 0.28, cliffAway + 0.42, 0], rot: 0.35 });
  fx.mesh({ ...crag, size: height * 0.84, pos: [radius * 0.45 + 0.32, cliffAway + 0.55, 0], rot: -0.42 });

  // ---- 2. The water dragon itself: a broad band of cascading water, a bright foam crest riding it, and the head.
  fx.ribbon({
    name: 'dragon', segments: 88, loop: true,
    path: (s, u) => helix(s, u),
    width: (u) => W * (0.88 + 0.12 * Math.sin(TAU * (u * waveN) + swellPhase)),
    taper: (s) => {
      const rise = clamp01(s / 0.1);
      const neck = 1 - 0.16 * Math.pow(clamp01((s - 0.9) / 0.1), 2);
      return (0.1 * rise + 0.9 * Math.pow(clamp01(s), 0.5)) * neck;
    },
    color: ['core', 'primary', 'accent', 'secondary', 'primary'],
    alpha: 1,
    glow: flat ? 0.05 : 0.32,
    close: { size: shut, alpha: shut },
  });
  fx.ribbon({
    name: 'dragon', segments: 64, loop: true,
    path: (s, u) => {
      const [x, y, z] = helix(s, u);
      const rx = x;
      const rz = z - zAxis;
      const len = Math.hypot(rx, rz) || 1;
      const off = W * (0.1 + 0.14 * clamp01(s));
      return [x + (rx / len) * off, y + W * 0.16, z + (rz / len) * off];
    },
    width: (u) => W * 0.34 * (0.82 + 0.18 * Math.sin(TAU * (u * waveN) + swellPhase + 1.4)),
    taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.42) * (0.55 + 0.45 * clamp01(s)),
    color: ['accent', 'core', 'accent', 'primary', 'core'],
    alpha: 1,
    glow: flat ? 0.12 : 0.6,
    close: { size: shut, alpha: shut },
  });
  fx.shape(waterDragonHead, {
    name: 'dragon',
    pos: (u) => headAt(u),
    size: 0.98 * (0.75 + 0.25 * Math.min(1.2, radius / 1.25)),
    rot: (u) => headTurn(u),
    facing: 'camera',
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: 1,
    glow: flat ? 0.05 : 0.35,
    p: {
      open: (u) => 0.55 + 0.28 * Math.sin(TAU * (u * waveN) + swellPhase),
      froth: (u) => 0.45 + 0.35 * Math.sin(TAU * (u * waveN) + swellPhase + 0.8),
      bloom: onDark ? 0.6 : 0.3,
    },
    close: { size: closeShape },
  });

  // ---- 3. Spray beads peeling off the coils and falling round the whole fall (spatial, from3d volume).
  const sBot = 0.55;
  const sH = Math.max(0.5, topY - sBot);
  fx.field({
    name: 'spray', sprite: 'spark', loop: true,
    rate: spray * n * (calm ? 0.55 : 1),
    life: [0.25, 0.5],
    from3d: { shape: 'box', w: radius * 1.85, h: sH, d: radius * 1.55, at: [0, sBot + sH * 0.5, zAxis] },
    dir: DOWN, spread: 0.95,
    speed: [0.22 * (calm ? 0.6 : 1), 0.82],
    gravity: 6.2, drag: 0.35,
    flow: { strength: calm ? 0.1 : 0.32, scale: 0.65, scroll: 1.25, z: 0.22 },
    size: [0.05, 0.1],
    aspect: [1.6, 2.6],
    rot: 'velocity',
    sizeOver: flat
      ? keys([0, 0.18], [0.6, 1], [0.86, 0.8], [1, 0])
      : keys([0, 0.86], [0.2, 1], [0.8, 0.85], [1, 0.3]),
    alphaOver: flat ? undefined : fade(0.08, 0.3),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: flat ? 0 : 0.55,
    close: { size: shut },
  });

  // ---- 4. Cool mist rolling up and out from the foot of the fall.
  fx.field({
    name: 'mist', sprite: soft ? 'mote' : 'puff', loop: true,
    rate: mist * 32 * n * (calm ? 0.6 : 1),
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: radius * 1.7, h: 0.22, d: radius * 1.4, at: [0, 0.24, zAxis] },
    dir: UP, spread: 1.7,
    speed: [0.52 * (calm ? 0.7 : 1), 1.12],
    gravity: -0.55, drag: 1.35,
    flow: { strength: calm ? 0.1 : 0.28, scale: 0.8, scroll: 1.0, z: 0.12 },
    size: flat ? [0.16, 0.26] : [0.38, 0.64],
    sizeOver: flat
      ? keys([0, 0.34], [0.22, 1], [0.7, 0.85], [1, 0])
      : keys([0, 0.5], [0.35, 1], [1, 1.55]),
    rot: [0, TAU],
    spin: calm ? [-0.15, 0.15] : [-0.5, 0.5],
    alpha: flat ? 1 : onDark ? 0.4 : 0.48,
    alphaOver: flat ? undefined : fade(0.14, 0.45),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: flat ? 0 : 0.35,
    close: { size: shut },
  });

  // ---- 5. Pool: broken ripples on the floor, a churning foam mound where the head plunges, and foam puffs.
  const ripHalfW = 1.02 * radius + 0.62 * pool;
  const ripHalfH = 0.42 * radius + 0.62 * pool;
  const ripSeg = clamp01((radius * 0.3) / Math.max(ripHalfW, 0.2));
  const px = hx * 0.25;
  const py = -(zAxis + (hz - zAxis) * 0.25);
  fx.shape(waterfallRipples, {
    name: 'pool', space: 'ground', loop: true,
    pos: [px, py],
    size: [ripHalfW, ripHalfH],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: flat ? 0 : 0.42, alpha: flat ? 1 : 0.76,
    p: {
      seg: ripSeg, inner: 0.16, outer: 0.82,
      width: (pix ? 0.058 : flat ? 0.052 : 0.045) * (0.8 + 0.2 * pool),
      waves: calm ? 1 : Math.max(1, Math.round(flow * 2)),
      scale: 1,
    },
    close: { size: closeShape, p: { scale: keys([0, 1], [0.52, 0]) } },
  });
  fx.mesh({
    name: 'pool', geometry: 'dome',
    size: (u) => 0.44 * pool * (1 + 0.07 * Math.sin(TAU * 2 * u + poolPhase)),
    pos: [hx * 0.86, -(zAxis + (hz - zAxis) * 0.86), 0], variation: 0, rot: 0, spin: 0,
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.12, alpha: 1,
    fallback: {
      shape: disc,
      spec: { pos: [hx * 0.86, 0.12], size: [0.48 * pool, 0.2 * pool], color: 'core', color2: 'primary', alpha: 1 },
    },
    close: { size: shut },
  });
  fx.field({
    name: 'pool', sprite: soft ? 'mote' : 'puff', loop: true,
    rate: 30 * pool * n * (calm ? 0.5 : 1),
    life: [0.25, 0.5],
    from3d: { shape: 'box', w: radius * 1.3, h: 0.16, d: radius * 1.1, at: [hx * 0.45, 0.14, zAxis + (hz - zAxis) * 0.45] },
    dir: UP, spread: 2.0,
    speed: [0.5, 1.25],
    gravity: 2.8, drag: 1.5,
    size: flat ? [0.1, 0.18] : [0.16, 0.28],
    sizeOver: flat
      ? keys([0, 0.34], [0.22, 1], [0.72, 0.85], [1, 0])
      : keys([0, 0.4], [0.24, 1], [0.72, 1.15], [1, 0.8]),
    rot: [0, TAU],
    spin: calm ? [-0.2, 0.2] : [-1.1, 1.1],
    alpha: flat ? 1 : onDark ? 0.62 : 0.7,
    alphaOver: flat ? undefined : fade(0.15, 0.42),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: flat ? 0 : 0.45,
    close: { size: shut },
  });

  // ---- 6. Soft water-glow light over the pool for hosts that light the scene.
  fx.light({
    name: 'pool', pos: [hx * 0.3, 0.35, zAxis], color: 'primary',
    intensity: (u) => (calm ? 0.5 : 0.62 + 0.16 * Math.sin(TAU * 2 * u + poolPhase)),
    radius: 1.6 * pool + 0.9 * radius,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- Continuous rushing water.
  fx.sound('rain', { loop: true, volume: 0.44, pitch: 0.9 });
  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.86 });
}

export default defineEffect({
  id: 'water.waterfall-dragon-spiral',
  title: 'Waterfall dragon spiral',
  category: 'water',
  kind: 'vortex',
  objects: ['cliff'],
  use: 'Play at the foot of a cliff where a waterfall should coil down the rock face as a water dragon and plunge into a pool; keep it until the fall is turned off.',
  find: {
    en: ['waterfall dragon spiraling down cliff', 'water dragon spiral', 'coiling waterfall dragon', 'cliff water dragon', 'serpent cascade down cliff', 'spiral waterfall plunge pool'],
    zh: ['悬崖瀑布水龙盘旋而下', '瀑布水龙', '盘旋水龙瀑布', '悬崖盘龙瀑布', '螺旋瀑布龙'],
  },
  events: ['weather.rain'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 3.3,
  extentMax: 4.1,
  center: [0, 1.72],
  elemental: true,
  params: {
    height: { default: 4.2, min: 3.2, max: 5.2, about: 'Height of the cliff and where the coil begins at its crest, in units.' },
    radius: { default: 1.25, min: 0.85, max: 1.7, about: 'Reach of the lowest coil around the rock and the pool it lands in.' },
    turns: { default: 2.25, min: 1.5, max: 3.0, about: 'How many times the water dragon coils around the cliff on its way down.' },
    width: { default: 0.6, min: 0.34, max: 0.95, about: 'Width of the band of falling water that makes the dragon body.' },
    flow: { default: 1, min: 0.4, max: 1.8, about: 'Speed of the surging swell down the coil and the pool ripples; 1 is a steady fall.' },
    spray: { default: 150, min: 40, max: 260, about: 'Water droplets peeling off the coils and falling each second.' },
    mist: { default: 1, min: 0.3, max: 1.8, about: 'How much cool mist rolls up from the foot of the fall.' },
    pool: { default: 1, min: 0.5, max: 1.6, about: 'Size of the plunge pool, its ripples and the foam mound under the head.' },
  },
  variants: {
    torrent: {
      about: 'A tall, fast white-water dragon that coils low and wide and pounds the pool with heavy spray.',
      colors: ['#9fe8ff', '#2f7fc4', '#e9fbff', '#ffffff'],
      speed: 1.15,
      params: { height: 4.7, radius: 1.5, turns: 2.6, width: 0.82, flow: 1.6, spray: 230, mist: 1.45, pool: 1.35 },
    },
    trickle: {
      about: 'A slender, gentle thread of water winding slowly down the crag with only a faint mist.',
      colors: ['#b8f4e4', '#3d8f8a', '#f0fffa', '#ffffff'],
      speed: 0.85,
      params: { height: 3.8, radius: 0.95, turns: 1.8, width: 0.36, flow: 0.6, spray: 52, mist: 0.4, pool: 0.65 },
    },
    storm: {
      about: 'A dark storm-fed cascade that whips round the rock in many tight turns with dense cold spray.',
      colors: ['#a6c8ff', '#24365e', '#dfe9ff', '#f6fbff'],
      speed: 1.25,
      params: { height: 4.35, radius: 1.35, turns: 3.0, width: 0.68, flow: 1.75, spray: 250, mist: 1.7, pool: 1.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

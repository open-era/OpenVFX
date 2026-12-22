import { defineEffect, keys, type Fx, type Vec2 } from '../../core/index.ts';
import { milkPailScene } from '../../shapes/milk-pail-swing.ts';

const TAU = Math.PI * 2;
// Hanging rig in effect units: pivot height, bail height, body height, bail half-width, patch centre.
const PIVOT = 2.85;
const HH = 0.45;
const HB = 0.85;
const RH = 0.52;
const PATCH_X = 1;
const PATCH_Y = 0.45;
const PATCH_SHARE = 0.86;

// Turned pail body from its base to the rim, with its origin at the bail's hanging apex.
const PAIL_PROFILE: readonly Vec2[] = [
  [0, -1.3],
  [0.36, -1.3],
  [0.4, -1.24],
  [0.44, -0.95],
  [0.49, -0.62],
  [0.53, -0.5],
  [0.56, -0.47],
  [0.56, -0.42],
  [0.5, -0.415],
];

/** A thin wire arch for the pail's bail handle: right/up outline, thick along away. */
function bailOutline(): Vec2[] {
  const n = 14;
  const w = 0.048;
  const c: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = (Math.PI * i) / n;
    c.push([-RH * Math.cos(a), -HH * (1 - Math.sin(a))]);
  }
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const p = c[i] as Vec2;
    const prev = c[Math.max(0, i - 1)] as Vec2;
    const next = c[Math.min(n, i + 1)] as Vec2;
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    outer.push([p[0] + nx * w, p[1] + ny * w]);
    inner.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return outer.concat(inner.reverse());
}

const PAIL_SOLID = { kind: 'lathe', profile: PAIL_PROFILE, segments: 18 } as const;
const BAIL_SOLID = { kind: 'extrude', outline: bailOutline(), depth: 0.095, bevel: 0.016 } as const;
const BEAM_SOLID = {
  kind: 'extrude',
  outline: [[-1, -0.055], [1, -0.055], [1, 0.055], [-1, 0.055]] as readonly Vec2[],
  depth: 0.1,
  bevel: 0.016,
} as const;
const ROPE_SOLID = {
  kind: 'lathe',
  profile: [[0, -1], [0.03, -1], [0.03, 0], [0, 0]] as readonly Vec2[],
  segments: 6,
} as const;

type Params = 'radius' | 'swing' | 'girth' | 'rope' | 'cast' | 'slant' | 'az' | 'ripples' | 'soft' | 'depth' | 'dust';

function pailSwing(fx: Fx<Params>, calm: boolean) {
  const { radius, swing, girth, rope, cast, slant, az, ripples, soft, depth, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.22 : 1;
  const phase = fx.rand.angle();
  const ripPhase = fx.rand.range(0, TAU);
  const quad = (radius * k) / PATCH_SHARE;
  const theta = (u: number) => swing * motion * (Math.sin(TAU * u + phase) + 0.1 * Math.sin(2 * TAU * u + phase * 2 - 0.5));
  const dirX = Math.cos(az);
  const dirY = Math.sin(az);
  const reachOf = (u: number) => rope * k * Math.sin(theta(u));
  const heightOf = (u: number) => PIVOT * k - rope * k * Math.cos(theta(u));
  const posOf = (u: number): [number, number, number] => [reachOf(u) * dirX, reachOf(u) * dirY, heightOf(u)];
  const close = { size: keys([0, 1], [0.28, 0.92], [0.66, 0.12], [0.86, 0]) };
  const common = {
    layer: 0, cx: PATCH_X * k, cy: PATCH_Y * k, radius: radius * k, ridges: ripples, phase: ripPhase,
    slant, cast, az, girth: girth * k, rope: rope * k, pivot: PIVOT * k, depth, soft: soft * k, u: quad, swing: 0,
  };

  // Sunlit rippled sand bed and the cast shadow of the swinging pail on it, both laid on the floor.
  fx.shape(milkPailScene, {
    name: 'sand', space: 'ground', pos: [PATCH_X * k, PATCH_Y * k, 0.006], size: quad, close, glow: 0,
    color: 'gold', color2: 'secondary', color3: 'accent', p: common,
  });
  fx.shape(milkPailScene, {
    name: 'shadow', space: 'ground', pos: [PATCH_X * k, PATCH_Y * k, 0.014], size: quad, close, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...common, layer: 1, swing: (u: number) => theta(u) },
  });

  // The hanging rig: overhead beam, rope and the turned milk pail with its bail handle.
  fx.mesh({
    name: 'beam', geometry: BEAM_SOLID, pos: [0, 0, PIVOT * k], size: 1.15 * k, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.16, close, fallback: 'none',
  });
  fx.mesh({
    name: 'rope', geometry: ROPE_SOLID, pos: [0, 0, PIVOT * k], rot: az, tilt: (u: number) => -theta(u),
    size: rope * k, variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.12,
    close, fallback: 'none',
  });
  fx.mesh({
    name: 'pail', geometry: PAIL_SOLID, pos: posOf, rot: az, tilt: (u: number) => -theta(u),
    size: girth * k, variation: 0, color: 'core', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.18,
    close, fallback: 'none',
  });
  fx.mesh({
    name: 'pail', geometry: BAIL_SOLID, pos: posOf, rot: az, tilt: (u: number) => -theta(u),
    size: girth * k, variation: 0, color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.18,
    close, fallback: 'none',
  });

  // Sand motes drifting in the sunlit air over the patch, spread through a volume so they read with depth.
  fx.field({
    name: 'grains', sprite: 'mote', rate: dust * fx.intensity, life: [0.75, 1.5],
    from3d: { shape: 'box', at: [PATCH_X * k, 0.95 * k, -PATCH_Y * k], w: 3.6 * k, h: 1.7 * k, d: 2.4 * k },
    dir: -Math.PI / 2, spread: 2.6, tilt: 0.35, speed: [0.02, 0.14], gravity: -0.5, drag: 0.9,
    flow: { strength: 0.18, z: 0.05, scale: 0.8 },
    size: [0.022 * k, 0.046 * k], aspect: [1, 1.25], alphaOver: keys([0, 0], [0.18, 1], [0.55, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.6,
    close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
  });
  fx.sound('whoosh', { loop: true, pitch: 0.62, volume: 0.07 + 0.12 * swing });
}

export default defineEffect({
  id: 'shadow.milk-pail-swing',
  title: 'Swinging milk pail shadow',
  category: 'shadow',
  use: 'Place on sunlit sand under a hanging beam where a milk pail swings, sweeping its pail silhouette shadow back and forth across the rippled sand.',
  find: {
    en: [
      'swinging milk bucket shadow', 'swinging pail shadow on sand', 'milk pail cast shadow swinging',
      'bucket shadow sweeping over sand', 'hanging milk bucket pendulum shadow',
    ],
    zh: ['摆动的奶桶影子', '沙地上的水桶影子', '吊桶投影来回摆动', '牛奶桶剪影在沙地晃动', '水桶摆动投影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.72,
  extent: 2.55,
  center: [1, 0.45],
  extentMax: 2.9,
  kind: 'shadow',
  objects: ['sand', 'pail', 'rope', 'beam'],
  params: {
    radius: { default: 2.1, min: 1.85, max: 2.45, about: 'Half-width of the rippled sand patch in world units.' },
    swing: { default: 0.45, min: 0.16, max: 0.62, about: 'Peak pendulum angle of the hanging pail to either side in radians.' },
    girth: { default: 1.18, min: 0.95, max: 1.25, about: 'Size of the milk pail and its cast silhouette.' },
    rope: { default: 1.15, min: 0.85, max: 1.2, about: 'Length of the rope the pail hangs from, in world units.' },
    cast: { default: 1.15, min: 0.6, max: 1.6, about: 'Length of the cast shadow per unit of pail height.' },
    slant: { default: 0.34, min: 0.15, max: 0.95, about: 'Direction the cast shadow falls across the sand, in radians.' },
    az: { default: -0.22, min: -0.6, max: 0.3, about: 'Angle of the swing plane across the floor, in radians.' },
    ripples: { default: 6, min: 3, max: 12, about: 'Wind ripples across the half-width of the sand.' },
    soft: { default: 0.09, min: 0.025, max: 0.18, about: 'Width of the penumbra around the cast shadow in world units.' },
    depth: { default: 0.9, min: 0.45, max: 1, about: 'Darkness of the cast shadow.' },
    dust: { default: 14, min: 0, max: 30, about: 'Sand motes drifting in the sunlit air each second; 0 for none.' },
  },
  variants: {
    bucketShadow: {
      about: 'Only the pail silhouette shadow swings back and forth across the rippled sand, with the bucket, rope and beam hidden.',
      params: { swing: 0.54, cast: 1.45, slant: 0.28, ripples: 7, dust: 9 },
      parts: { pail: { off: true }, rope: { off: true }, beam: { off: true } },
    },
    moonlit: {
      about: 'A slow, long cool-blue shadow rocks gently over pale night sand with a wide soft edge.',
      colors: ['#7f9bd1', '#25355f', '#e6f0ff'], speed: 0.65,
      params: { cast: 1.55, slant: 0.5, depth: 0.85, dust: 6, swing: 0.39, soft: 0.11 },
    },
    highSun: {
      about: 'A brisk short midday shadow with tight ripples and a sharp edge on warm sand.',
      colors: ['#f2b357', '#7a3b2e', '#ffe6a8'],
      params: { cast: 0.62, slant: 0.6, swing: 0.34, ripples: 8, soft: 0.03 },
    },
    sandstorm: {
      about: 'A fast, wide swing churns thick sand dust over heavily rippled sand in gusty air.',
      colors: ['#9fc6b0', '#3c5a52', '#e8f5d8'], speed: 1.3,
      params: { swing: 0.6, dust: 30, ripples: 11, soft: 0.15, cast: 0.8, depth: 0.78 },
    },
  },
  build: fx => pailSwing(fx, false),
  reduced: fx => pailSwing(fx, true),
});

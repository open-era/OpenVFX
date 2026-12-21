import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { podArms, podCasts, podGlints, podHub, podPool, podStalk, podWheel } from '../../shapes/turning-pods.ts';

type Param = 'pods' | 'radius' | 'podSize' | 'height' | 'turns' | 'gloss' | 'depth' | 'shadowLen' | 'motes';

// Four seconds: whole drawings in toon (60 at 15 fps) and pixel (48 at 12 fps), and a multiple of 1/3 s.
const DURATION = 4;
const RELEASE = 0.6;

// World frame: x right, y up, z away from the viewer. The pods hang on a horizontal ring above the floor.
const BETA = 0.60;    // radians each pod's long axis hangs out from straight down
const DROP = 0.30;    // hub height above a pod's centre
const R0 = 0.15;      // where each arm leaves the hub ball
const HUB_R = 0.24;   // half extent of the hub knob's quad
const STALK_R = 0.34; // half width of the stalk quad
const SB = Math.sin(BETA);
const CB = Math.cos(BETA);

// Fixed key light from above-left-front and the viewer above-front, as world directions.
const LIGHT = { x: -0.36, y: 0.88, z: -0.31 };
const VIEW = { x: 0, y: 0.26, z: -0.966 };
const norm = (v: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
  const n = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / n, y: v.y / n, z: v.z / n };
};
// Half vector between the light and the viewer: the surface normal that catches the specular highlight.
const HALF = norm({ x: LIGHT.x + VIEW.x, y: LIGHT.y + VIEW.y, z: LIGHT.z + VIEW.z });
// Horizontal direction toward the light, for which pods are brightest.
const HLIT = norm({ x: LIGHT.x, y: 0, z: LIGHT.z });
// Cast shadows fall away from the light: floor displacement per unit of height.
const SHADOW_X = -LIGHT.x / LIGHT.y;
const SHADOW_Z = -LIGHT.z / LIGHT.y;

function make(fx: Fx<Param>, calm: boolean): void {
  const { pods, radius, podSize, height, turns, gloss, depth, shadowLen, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(7, Math.round(pods)));
  const phase = fx.rand.angle();
  const spin = calm ? 0 : TAU * Math.max(1, Math.round(turns));
  const R = radius * k;
  const L = podSize * k;
  const H = height * k;
  const f = depth;
  const sl = shadowLen;
  const persp = 0.14 * (f / 0.42);
  const soft = fx.look.edge > 0.2;
  const drop = DROP * k;
  const Yc = H - drop;
  const r0 = R0 * k;
  const sx = SHADOW_X * sl;
  const sz = SHADOW_Z * sl;

  // One clock for the whole ring: whole turns per loop, plus a gentle rock in reduced motion.
  const turn = (u: number): number => phase + spin * u + (calm ? 0.05 * Math.sin(TAU * u) : 0);

  // Release: every part collapses cleanly to its anchor, in place of a see-through fade.
  const closeSize = keys([0, 1], [0.14, 1], [0.58, 0.26], [0.84, 0], [1, 0]);
  const closeMote = keys([0, 1], [0.12, 1], [0.64, 0], [1, 0]);

  // ---- Floor pool under the ring (ground space: x right, y away, squashed by the game's view).
  const poolX = sx * Yc * 0.5;
  const poolY = f * sz * Yc * 0.45;
  const poolRx = R * 0.98 + L * 0.55 + 0.1;
  const poolRy = f * R * 1.02 + L * 0.5 + 0.12;
  fx.shape(podPool, {
    name: 'pool', space: 'ground', pos: [poolX, poolY],
    size: [poolRx / 0.88, poolRy / 0.863],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    p: { power: 1.9, strength: 0.42, flat: fx.look.solid > 0 ? 1 : 0 },
    close: { size: closeSize },
  });

  // ---- Cast shadows on the floor, over the pool: the stalk's long shadow and one oval per pod.
  const shadeX = sx * Yc;
  const shadeY = f * sz * Yc;
  const recol = fx.recoloured('shadows');
  const shade = recol ? 'primary' : 'dark';
  fx.shape(podCasts, {
    name: 'shadows', space: 'ground', pos: [shadeX, shadeY],
    size: [R + 1.4 * L + 0.15, f * R + 1.15 * L + 0.12],
    color: shade, color2: shade, color3: shade, glow: 0,
    p: { count: n, turn, R, L, f, sx, sz, sl, drop, ax: shadeX, ay: shadeY, mul: recol ? 0.22 : 1, scale: 1 },
    close: { size: closeSize, p: { scale: closeSize } },
  });

  // ---- The stalk from the floor up to the hub.
  fx.shape(podStalk, {
    name: 'stalk', pos: [0, H * 0.5], size: [STALK_R * k, H * 0.5],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.24 : 0.05,
    p: { bend: 0.09 + 0.05 * fx.rand.range(-1, 1), flare: 0.6 },
    close: { size: closeSize },
  });

  // ---- Curved arms from the hub out to each pod's stem.
  const arch = (0.13 + 0.05 * radius) * k;
  const armTop = Math.max(f * r0, -drop + CB * L + f * (R - SB * L)) + arch + 0.06;
  const armBot = Math.min(-f * r0, -drop + CB * L - f * (R - SB * L)) - 0.06;
  fx.shape(podArms, {
    name: 'arms', pos: [0, H], size: [R * (1 + persp) + 0.15, Math.max(Math.abs(armTop), Math.abs(armBot))],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.3 : 0.06,
    p: { count: n, turn, R, L, drop, f, r0, arch, armW: 0.105 * k, scale: 1 },
    close: { size: closeSize, p: { scale: closeSize } },
  });

  // ---- The glossy pods hanging on the turning ring, the hub knob, and their glints share the ring's quad.
  const ringW = R + 1.2 * L + 0.15;
  const ringH = f * R + 1.12 * L + 0.1;
  fx.shape(podWheel, {
    name: 'pods', pos: [0, Yc], size: [ringW, ringH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.34 : 0.06,
    p: {
      count: n, turn, R, L, f, gloss, sheen: 0.66,
      hx: HALF.x, hy: HALF.y, hz: HALF.z, lx: HLIT.x, lz: HLIT.z, scale: 1,
    },
    close: { size: closeSize, p: { scale: closeSize } },
  });
  fx.shape(podHub, {
    name: 'stalk', pos: [0, H], size: HUB_R * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.3 : 0.06,
    p: { sheen: 0.7 }, close: { size: closeSize },
  });
  fx.shape(podGlints, {
    name: 'glints', pos: [0, Yc], size: [ringW, ringH],
    color: 'core', color2: 'accent', glow: 0.95,
    p: {
      count: n, turn, R, L, f, gloss,
      hx: HALF.x, hy: HALF.y, hz: HALF.z, calm: calm ? 1 : 0, scale: 1,
    },
    close: { size: closeSize, p: { scale: closeSize } },
  });

  // ---- Fine dust motes drifting through the light around the ring, scattered in 3D.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity * (calm ? 0.6 : 1),
    life: [1, 2],
    from3d: { shape: 'sphere', at: [0, H, 0], r: R * 0.95 },
    speed: [0.05, 0.18], drag: 0.9, gravityZ: 0.05,
    size: [0.028 * k, 0.062 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.75,
    close: { size: closeMote },
  });

  fx.sound('hum', { loop: true, pitch: 0.82, volume: 0.3 });
  fx.sound('sparkle', { at: DURATION * 0.36, pitch: 1.12, volume: 0.12 });
}

export default defineEffect({
  id: 'nature.turning-pods',
  title: 'Turning glossy pods',
  category: 'nature',
  use: 'Place on a patch of floor to show a cluster of glossy pods turning slowly on a stalk above the ground, sweeping their highlights and shadows across it.',
  find: {
    en: ['turning glossy red pods casting shadows', 'glossy red pods rotating', 'red pods turning on a stalk', 'spinning pod cluster shadows', 'turning pods and their shadows'],
    zh: ['旋转的光泽红荚与影子', '转动红色果荚投影', '有光泽的红色豆荚旋转', '旋转果荚和影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.05,
  extentMax: 2.85,
  center: [0.17, 0.48],
  kind: 'orbit',
  objects: [],
  params: {
    pods: { default: 6, min: 3, max: 7, about: 'Number of glossy pods hanging around the hub.' },
    radius: { default: 1.12, min: 0.85, max: 1.4, about: 'Radius of the ring the pods turn on, in world units.' },
    podSize: { default: 0.44, min: 0.34, max: 0.5, about: 'Half length of each pod in world units.' },
    height: { default: 1.15, min: 0.85, max: 1.35, about: 'Height of the hub above the floor.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns the pod ring makes each loop.' },
    gloss: { default: 0.8, min: 0.3, max: 1.15, about: 'Size and strength of each pod’s moving specular highlight.' },
    depth: { default: 0.42, min: 0.28, max: 0.56, about: 'How far the ring opens up toward the viewer, flattening or deepening its ellipse.' },
    shadowLen: { default: 1, min: 0.4, max: 1.5, about: 'How far the cast shadows stretch away from the pods.' },
    motes: { default: 12, min: 0, max: 28, about: 'Dust motes drifting around the pods per second; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'Deep red pods with bright white-hot highlights and rich dark shadows, for a ripe pod cluster.',
      colors: ['#e02a2f', '#7c1122', '#ff8f6b', '#fff0dc'],
      params: { gloss: 1.05, pods: 6, radius: 1.16, shadowLen: 1.1 },
    },
    dusk: {
      about: 'A low light stretches long sweeping shadows from four big pods turning slowly.',
      colors: ['#ffb054', '#8f3a56', '#ffdca8', '#fff8e0'],
      speed: 0.72, params: { pods: 4, podSize: 0.5, radius: 0.96, height: 1.24, shadowLen: 1.5, depth: 0.5, gloss: 0.68 },
    },
    swift: {
      about: 'A tight ring of seven small pods whips around three turns a loop with many dust motes.',
      params: { pods: 7, radius: 0.9, podSize: 0.34, turns: 3, gloss: 0.96, height: 0.92, shadowLen: 0.72, motes: 26 },
      speed: 1.12,
    },
    moonlit: {
      about: 'Pale blue pods turn once in cool moonlight with faint soft highlights and slender shadows.',
      colors: ['#cfe6ff', '#3b4a86', '#9fd8ff', '#ffffff'],
      speed: 0.8, params: { turns: 1, pods: 5, gloss: 0.55, shadowLen: 0.8, motes: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

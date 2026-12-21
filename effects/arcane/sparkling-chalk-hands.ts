// Twinkling chalk powder sheds from two open chalk-drawn hands and circles them in broken chalk orbits.
import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chalkHand, chalkOrbit } from '../../shapes/arcane-sparkling-chalk-hands.ts';

type Params = 'handSize' | 'orbitRadius' | 'orbitSpeed' | 'sparkles' | 'dust' | 'grain' | 'tilt' | 'ringWidth' | 'fingerChalk';

const DUR = 2;
const RELEASE = 0.5;
const ATTACK = 0.2;
// Fingers keep the same spread in the shape and in the fingertip emitter positions.
const FAN = 0.4;
const HAND_ROT = 0.14;
const HAND_X = 0.56;
const HAND_Y = -0.05;
// chalkHand insets the hand by this scale inside its quad.
const HAND_INSET = 1.16;

/** World position of fingertip `i` (0 pinky .. 3 index) of the hand on `side`, matching chalkHand's layout. */
function fingertip(hs: number, side: -1 | 1, i: number): readonly [number, number] {
  const bx = -0.27 + 0.52 * (i / 3);
  const ang = (i - 1.35) * (0.20 + 0.20 * FAN);
  const len = 0.52 + 0.13 * (1 - Math.pow(Math.abs(i - 1.75) / 2, 1.4));
  const ux = ((bx + Math.sin(ang) * len) * (side > 0 ? -1 : 1)) / HAND_INSET;
  const uy = (0.12 + Math.cos(ang) * len) / HAND_INSET;
  const rot = side * HAND_ROT;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [side * HAND_X * hs + (ux * c - uy * s) * hs, HAND_Y * hs + (ux * s + uy * c) * hs];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { handSize, orbitRadius, orbitSpeed, sparkles, dust, grain, tilt, ringWidth, fingerChalk } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const speedMul = calm ? 0.26 : 1;
  const hs = handSize * k;
  const R = orbitRadius * k;
  const gs = grain * k;
  // Chalk shape roughness follows the grain size so dry, coarse chalk reads rougher.
  const rough = 0.4 + grain * 11;
  const turnDir = fx.rand.sign() || 1;
  const baseTurn = fx.rand.angle();
  const bobPhase = fx.rand.range(0, TAU);
  const omega = turnDir * TAU * orbitSpeed * speedMul;

  // ---- 1. Two open hands sketched in chalk, palm toward the viewer, rocking gently.
  for (const side of [-1, 1] as const) {
    const bob = (calm ? 0.3 : 1) * 0.035 * hs;
    fx.shape(chalkHand, {
      name: 'hands',
      pos: (u: number) => [side * HAND_X * hs, HAND_Y * hs + bob * Math.sin(TAU * u + bobPhase + (side > 0 ? 0.9 : 0))],
      size: hs,
      rot: side * HAND_ROT,
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: soft ? 0.3 : 0,
      alpha: 1,
      p: { flip: side > 0 ? 1 : 0, fan: FAN, grain: rough, glowAmt: 1 },
      close: { size: keys([0, 1], [0.3, 1.035], [0.64, 0]), alpha: keys([0, 1], [0.3, 1], [0.64, 0]) },
    });
  }

  // ---- 2. Three tilted chalk rings crossing round the hands, their grain and glints circling steadily.
  const bands = [
    { r: R, squash: tilt, turn: baseTurn + 0.2, flow: omega * 0.9, sparks: 4, color: 'primary' as const },
    { r: R * 0.94, squash: Math.min(0.84, tilt * 1.34 + 0.06), turn: baseTurn + 1.35, flow: -omega * 0.68, sparks: 3, color: 'accent' as const },
    { r: R * 0.72, squash: Math.max(0.18, tilt * 0.72), turn: baseTurn - 0.75, flow: omega * 1.22, sparks: 3, color: 'primary' as const },
  ];
  for (const b of bands) {
    const S = b.r / 0.68;
    fx.shape(chalkOrbit, {
      name: 'orbits',
      size: S,
      color: b.color, color2: 'secondary', color3: 'core',
      glow: soft ? 0.42 : 0.12,
      alpha: 1,
      p: { radius: 0.68, squash: b.squash, width: ringWidth / S, grain: rough, turn: b.turn, flow: b.flow, sparks: b.sparks, glint: 1 },
      close: {
        size: keys([0, 1], [0.3, 1.04], [0.66, 0]),
        alpha: keys([0, 1], [0.35, 1], [0.66, 0]),
        p: { width: keys([0, 1], [0.3, 1], [0.6, 0]) },
      },
    });
  }

  // ---- 3. Fine chalk powder circling the hands in a depth-filled cloud.
  fx.field({
    name: 'dust', sprite: 'mote',
    rate: dust * 0.85 * n, life: [0.5, 1],
    from3d: { shape: 'sphere', r: R * 0.10 },
    speed: [2.4 * R, 4.8 * R], drag: 5.5,
    orbit: [omega * 0.86, omega * 1.14],
    size: [gs * 0.36, gs * 0.82],
    sizeOver: keys([0, 0.6], [0.14, 1], [0.78, 0.86], [1, 0]),
    alphaOver: keys([0, 0.35], [0.14, 1], [0.62, 0.85], [0.86, 0.35], [1, 0]),
    color: ['primary', 'secondary', 'accent', 'core'],
    glow: 0.2,
    close: { size: keys([0, 1], [0.36, 0]) },
  });

  // ---- 4. Twinkling chalk sparkles circling round the hands at different depths.
  fx.field({
    name: 'sparkles', sprite: 'flare',
    rate: sparkles * 0.85 * n, life: [0.5, 1],
    from3d: { shape: 'sphere', r: R * 0.12 },
    speed: [2.4 * R, 4.6 * R], drag: 5.5,
    orbit: [omega * 1.02, omega * 1.32],
    size: [gs * 1.05, gs * 1.85],
    aspect: [1, 1.25],
    rot: [0, TAU], spin: [-1.4, 1.4],
    alphaOver: keys([0, 0], [0.22, 1], [0.62, 0.75], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: 0.95,
    close: { size: keys([0, 1], [0.36, 0]) },
  });

  // ---- 5. Chalk shed from each middle fingertip, streaming off and circling the hands.
  for (const side of [-1, 1] as const) {
    const [tx, ty] = fingertip(hs, side, 2);
    const z0 = 0.07;
    fx.field({
      name: 'fingertips', sprite: 'mote',
      rate: fingerChalk * n, life: [0.5, 1],
      from3d: { shape: 'sphere', at: [tx, ty, z0], r: 0.065 * hs },
      speed: [0.07 * k, 0.55 * k], drag: 0.85, dragZ: 0.85,
      orbit: [omega * 0.72, omega * 1.05],
      size: [gs * 0.5, gs * 1.0],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.72, 0.82], [1, 0.15]),
      alphaOver: keys([0, 0.4], [0.14, 1], [0.66, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.55,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
    fx.field({
      name: 'sparkles', sprite: 'spark',
      rate: fingerChalk * 0.42 * n, life: [0.5, 1],
      from3d: { shape: 'sphere', at: [tx, ty, z0 + 0.02], r: 0.05 * hs },
      speed: [0.15 * k, 0.85 * k], drag: 0.7, dragZ: 0.7,
      orbit: [omega * 1.0, omega * 1.38],
      size: [gs * 0.85, gs * 1.55],
      aspect: [1.5, 2.5],
      alphaOver: keys([0, 0], [0.14, 1], [0.58, 0.85], [1, 0]),
      color: ['accent', 'core', 'primary'],
      glow: 0.9,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
  }

  fx.sound('sparkle', { loop: true, volume: 0.4, pitch: 1.08 });
  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 1 });
}

export default defineEffect({
  id: 'arcane.sparkling-chalk-hands',
  title: 'Sparkling chalk circling hands',
  category: 'arcane',
  kind: 'orbit',
  objects: ['hands'],
  use: 'Play on a character’s raised hands while they gather chalk magic: twinkling chalk powder spills from the fingertips and circles both open palms in grainy chalk orbits.',
  find: {
    en: [
      'sparkling chalk circling hands',
      'chalk sparkles around hands',
      'chalk dust circling palms',
      'glittering chalk hand orbit',
      'chalk magic swirling in hands',
      'sparkling chalk ring around hands',
    ],
    zh: ['闪亮粉笔绕手', '粉笔星尘绕手旋转', '手中粉笔光芒环绕', '粉笔微光在掌心打转', '指尖粉笔闪烁环绕'],
  },
  events: ['charge.gather', 'buff.luck'],
  timing: 'sustained',
  duration: DUR,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.65,
  extentMax: 2.25,
  params: {
    handSize: { default: 0.86, min: 0.62, max: 1.12, about: 'Size of each open chalk hand.' },
    orbitRadius: { default: 1.32, min: 0.95, max: 1.8, about: 'Radius of the chalk rings circling the hands.' },
    orbitSpeed: { default: 0.55, min: 0.2, max: 1.15, about: 'Turns per second the chalk sparkles and ring grain circle the hands.' },
    sparkles: { default: 84, min: 32, max: 150, about: 'Twinkling chalk sparkles circling the hands per second.' },
    dust: { default: 100, min: 44, max: 240, about: 'Fine chalk powder motes swirling around the hands per second.' },
    grain: { default: 0.055, min: 0.036, max: 0.08, about: 'Half-width of a chalk grain or sparkle.' },
    tilt: { default: 0.44, min: 0.2, max: 0.76, about: 'How open the tilted chalk orbit rings look, from edge-on to round.' },
    ringWidth: { default: 0.12, min: 0.06, max: 0.18, about: 'Width of each chalk orbit band.' },
    fingerChalk: { default: 46, min: 18, max: 84, about: 'Chalk grains shed from each fingertip per second.' },
  },
  variants: {
    blackboard: {
      about: 'Pale white and slate-blue chalk on a dark board: coarser grain, wider rings and a slower spin.',
      colors: ['#f4f1e6', '#7d8fa8', '#cfe3ff', '#ffffff'],
      speed: 0.85,
      params: { grain: 0.072, ringWidth: 0.15, orbitSpeed: 0.42, sparkles: 96, dust: 200 },
    },
    pastel: {
      about: 'Soft rose and mint pastel chalk with smaller hands, a wide open orbit and a livelier swirl.',
      colors: ['#ff9ec2', '#7c6bd6', '#9ef0d8', '#fff6fb'],
      speed: 1.15,
      params: { handSize: 0.74, orbitRadius: 1.15, orbitSpeed: 0.75, sparkles: 130, dust: 170, grain: 0.048, tilt: 0.6 },
    },
    goldRush: {
      about: 'A golden storm of sparkling chalk: more sparkles and powder, a wider orbit and thick rings.',
      colors: ['#ffd35c', '#c97a1e', '#ffe9a8', '#fffbe8'],
      params: { sparkles: 150, dust: 240, orbitSpeed: 0.95, orbitRadius: 1.55, fingerChalk: 84, ringWidth: 0.16, grain: 0.064 },
    },
    mini: {
      about: 'A small, tidy version with tiny hands and a tight quick orbit for icons and small characters.',
      scale: 0.72,
      speed: 1.2,
      params: { handSize: 0.62, orbitRadius: 0.95, ringWidth: 0.08, grain: 0.042, sparkles: 44, dust: 96, fingerChalk: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

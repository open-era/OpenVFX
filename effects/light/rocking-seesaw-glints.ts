import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { seesawBoard, seesawGlints, seesawPool } from '../../shapes/seesaw-plank.ts';

type Params =
  | 'length'
  | 'thickness'
  | 'swing'
  | 'rocks'
  | 'glintCount'
  | 'glintSize'
  | 'twinkle'
  | 'glitter'
  | 'poolSize'
  | 'pivotSize';

const PERIOD = 2;
const RELEASE = 0.5;
const ATTACK = 0.12;
/** Top height of the hemisphere fulcrum per unit of its size. */
const PIVOT_TOP = 1;
/** Share of the board's quad the stadium fills; the shader uses the same fit. */
const BOARD_FIT = 0.7;

function wrap01(x: number): number {
  return x - Math.floor(x);
}

/** Closing size multiplier over the release: shrinks cleanly shut before the release ends. */
function closePinch(e: number): number {
  return 1 - ease.in(Math.min(1, e / 0.58));
}

/** Shared builder for the normal and reduced-motion versions so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const length = fx.p.length;
  const thickness = fx.p.thickness;
  const rocks = Math.max(1, Math.round(fx.p.rocks));
  const glintCount = Math.max(1, Math.round(fx.p.glintCount));
  const twinkle = Math.max(1, Math.round(fx.p.twinkle));
  const glintSize = fx.p.glintSize;
  const pivotSize = fx.p.pivotSize;
  const poolSize = fx.p.poolSize;
  // Small phase offset: different on every seed, yet quarter-period frames always show the rock.
  const phase = fx.rand.range(-0.5, 0.5);
  const flat = fx.look.solid > 0;

  // The fulcrum rock stands on the floor; the plank balances on its top.
  const pivotTop = PIVOT_TOP * pivotSize;
  const pivotY = pivotTop + thickness * 0.5 - 0.005;
  // A gentle angle when reduced motion is on, and never dip the low end through the floor.
  const maxSwing = Math.asin(Math.max(0.08, Math.min(0.95, (pivotY - thickness * 0.5 - 0.004) / Math.max(length, 0.2))));
  const swing = Math.min(fx.p.swing, maxSwing) * (calm ? 0.22 : 1);
  const rate = (u: number): number => TAU * rocks * u + phase;
  const angle = (u: number): number => swing * Math.sin(rate(u));
  // The raised end catches the most light, so the sheen band slides with the rock.
  const sheen = (u: number): number => (calm ? 0.18 : 0.92) * Math.sin(rate(u) + 0.75);

  // 1. The long red plank, rocking around its pivot hub.
  fx.shape(seesawBoard, {
    name: 'plank',
    pos: [0, pivotY],
    rot: angle,
    size: [length / BOARD_FIT, (thickness * 0.5) / BOARD_FIT],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.4,
    p: { sheen, sheenWidth: 0.34, hub: 1, ink: 6 },
    close: { size: closePinch },
  });

  // 2. The rounded fulcrum the plank balances on, standing on the floor.
  fx.mesh({
    name: 'pivot',
    geometry: 'dome',
    count: 1,
    variation: 0,
    size: pivotSize,
    pos: [0, 0.15, 0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.22,
    fallback: {
      shape: disc,
      spec: {
        size: [pivotSize * 1.25, pivotSize * 0.8],
        pos: [0, pivotSize * 0.42],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        p: { radius: 0.9, hole: -0.1, bloom: 0.5 },
      },
    },
    close: { size: closePinch },
  });

  // 3. Star glints strung along the plank, riding its rocking angle.
  const glintHalf = length * 1.06;
  fx.shape(seesawGlints, {
    name: 'glints',
    pos: [0, pivotY],
    rot: angle,
    size: glintHalf,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.8,
    p: {
      count: glintCount,
      size: glintSize / glintHalf,
      turns: twinkle,
      spread: 0.8,
      cross: 0.55,
    },
    close: { size: closePinch },
  });

  // 4. A spatial cloud of glittering motes twinkling around and above the rocking plank.
  const glitter = fx.p.glitter;
  const boxW = 2 * length + 0.4;
  const boxH = Math.max(0.45, 1.5 * length * Math.max(swing, 0.14) + 0.32);
  const boxD = 0.55 + 0.25 * length;
  const sparkleOver = keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]);
  fx.field({
    name: 'glitter',
    sprite: 'flare',
    rate: glitter * fx.intensity,
    life: [0.35, 0.5],
    from3d: { shape: 'box', at: [0, pivotY, 0], w: boxW, h: boxH, d: boxD },
    speed: [0.05, 0.28],
    gravity: -0.35,
    drag: 1.1,
    size: [0.06, 0.12],
    sizeOver: sparkleOver,
    alphaOver: flat ? 1 : keys([0, 0], [0.18, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: closePinch },
  });

  // 5. Soft pool of bounced light lying on the floor beneath the seesaw.
  fx.shape(seesawPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0],
    size: (u) => poolSize * (0.94 + 0.07 * Math.abs(Math.sin(rate(u)))),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.3,
    p: { radius: 0.88, power: 2.2 },
    close: { size: closePinch },
  });

  // 6. A short dynamic light glowing from the board onto the scene.
  fx.light({
    name: 'light',
    pos: [0, pivotY],
    color: 'primary',
    intensity: (u) => 0.55 + 0.3 * Math.abs(Math.sin(rate(u))),
    radius: poolSize * 2.2,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // A knock each time an end dips to the floor, plus a bright sparkle per period.
  for (let k = 0; k < rocks * 2; k++) {
    const uKnock = wrap01((0.25 + 0.5 * k - phase / TAU) / rocks);
    fx.sound('tick', { at: uKnock * PERIOD, volume: 0.26, pitch: k % 2 === 0 ? 0.84 : 0.96 });
  }
  fx.sound('sparkle', { at: 0.18, volume: 0.38, pitch: 1.22 });
}

export default defineEffect({
  id: 'light.rocking-seesaw-glints',
  title: 'Rocking seesaw glints',
  category: 'light',
  kind: 'glints',
  objects: ['plank', 'pivot'],
  use: 'A long red seesaw plank rocks back and forth on a faceted pivot with twinkling star glints running along its length and a soft pool of light on the floor; place it at floor height for a playground or prop and stop it when it is taken away.',
  find: {
    en: ['rocking red seesaw glints', 'red seesaw', 'rocking seesaw plank', 'seesaw on a pivot', 'tilting plank glints', 'playground seesaw', 'red rocker board'],
    zh: ['摇晃的红色跷跷板', '跷跷板闪光', '红色跷跷板', '跷跷板亮光', '摇摆木板'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.85,
  center: [0, 0.62],
  extentMax: 2.35,
  elemental: true,
  needs: ['light'],
  params: {
    length: { default: 1.35, min: 0.95, max: 1.85, about: 'Half the plank length in units from the pivot to either end.' },
    thickness: { default: 0.27, min: 0.18, max: 0.4, about: 'Thickness of the red plank in units.' },
    swing: { default: 0.26, min: 0.12, max: 0.45, about: 'Rocking angle of each end in radians; it is capped so the low end never dips through the floor.' },
    rocks: { default: 1, min: 1, max: 2, about: 'Whole back-and-forth rocking cycles in one 2 s period; rounded.' },
    glintCount: { default: 4, min: 1, max: 6, about: 'Number of twinkling star glints strung along the plank; rounded.' },
    glintSize: { default: 0.24, min: 0.14, max: 0.4, about: 'Arm radius of each star glint in units before crowding shrinks it.' },
    twinkle: { default: 2, min: 1, max: 3, about: 'Whole twinkle cycles each glint runs in one period; rounded.' },
    glitter: { default: 18, min: 0, max: 40, about: 'Glittering motes twinkling around the plank per second; 0 for none.' },
    poolSize: { default: 1.05, min: 0.65, max: 1.55, about: 'Half-size of the soft pool of bounced light on the floor in units.' },
    pivotSize: { default: 0.44, min: 0.28, max: 0.6, about: 'Size of the rounded fulcrum the plank balances on: its height and half-width in units.' },
  },
  variants: {
    mini: {
      about: 'A short, nimble red seesaw with small quick glints for a tight corner.',
      params: { length: 0.98, thickness: 0.2, swing: 0.2, rocks: 2, glintCount: 3, glintSize: 0.15, twinkle: 3, glitter: 9, poolSize: 0.72, pivotSize: 0.3 },
    },
    gold: {
      about: 'A gold-plated seesaw throwing many big golden glints over a wide pool of light.',
      colors: ['#ffc247', '#8a4a12', '#fff0a0'],
      params: { glintCount: 6, glintSize: 0.38, twinkle: 3, glitter: 34, swing: 0.4, poolSize: 1.4 },
    },
    calm: {
      about: 'A slow, gentle sway with one soft glint and sparse drifting motes for a quiet scene.',
      speed: 0.6,
      params: { swing: 0.18, glintCount: 1, glintSize: 0.17, twinkle: 1, glitter: 6, poolSize: 0.85 },
    },
    bare: {
      about: 'Only the twinkling glints, drifting glitter and floor pool, to lay over an existing seesaw prop.',
      objects: false,
      params: { glintCount: 5, glintSize: 0.27, twinkle: 2, glitter: 26 },
    },
    redRock: {
      about: 'A fiery red sawing board rocking fast through bright red star glints and warm glitter.',
      colors: ['#ff3030', '#6d0d0d', '#ffe9df'],
      params: { swing: 0.38, glintCount: 5, glintSize: 0.34, twinkle: 3, glitter: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

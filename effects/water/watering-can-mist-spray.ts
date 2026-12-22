import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { dampPatch, wateringCan } from '../../shapes/watering-can-mist-spray.ts';

type Param =
  | 'sprayReach'
  | 'mistCount'
  | 'mistPuffs'
  | 'mistSize'
  | 'dropletSize'
  | 'canTilt'
  | 'pourTime'
  | 'wetPatch'
  | 'canScale'
  | 'rippleCount';

const DURATION = 3.0;
// Rose face in the can shape's own uv, and the spout's angle in that shape (radians from +x).
const ROSE_U: readonly [number, number] = [0.718, 0.349];
const SPOUT_ANGLE = 0.876;
const CAN_HALF: readonly [number, number] = [0.84, 0.80];
const CAN_HOME: readonly [number, number] = [-1.20, 1.04];
const GRAVITY = 4.8;
const DRAG = 0.5;
const POUR_START = 0.36;
const TILT_IN = 0.34;
const REST_DUR = 0.40;

/** Seconds for a drop launched at `angle` with `speed` from `height` to reach the ground, and its x travel. */
function landingTravel(angle: number, speed: number, height: number, gravity: number, drag: number): number {
  const vx = speed * Math.cos(angle);
  const vy = speed * Math.sin(angle);
  const yAt = (t: number): number => {
    const d = (1 - Math.exp(-drag * t)) / drag;
    const gg = (t - d) / drag;
    return height + vy * d - gravity * gg;
  };
  let lo = 0;
  let hi = 4;
  for (let i = 0; i < 26; i += 1) {
    const mid = (lo + hi) / 2;
    if (yAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  const tEnd = (lo + hi) / 2;
  return vx * (1 - Math.exp(-drag * tEnd)) / drag;
}

function mistSpray(fx: Fx<Param>, calm: boolean): void {
  const { sprayReach, mistCount, mistPuffs, mistSize, dropletSize, canTilt, pourTime, wetPatch, canScale, rippleCount } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.42 : 1;
  const spd = calm ? 0.78 : 1;
  const dur = DURATION;

  const cs = canScale;
  const tilt = canTilt;
  const pourEnd = POUR_START + pourTime;
  const restEnd = Math.min(dur - 0.34, pourEnd + REST_DUR);
  const halfW = CAN_HALF[0] * cs;
  const halfH = CAN_HALF[1] * cs;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  // The rose stays still while the can is held tipped, so the emitters match the drawn can there exactly.
  const roseX = CAN_HOME[0] + (ROSE_U[0] * halfW) * cosT + (ROSE_U[1] * halfH) * sinT;
  const roseY = CAN_HOME[1] - (ROSE_U[0] * halfW) * sinT + (ROSE_U[1] * halfH) * cosT;
  const sprayAngle = SPOUT_ANGLE - tilt - 0.14;
  const gEff = GRAVITY * (calm ? 0.72 : 1);
  const meanSpeed = 1.825 * sprayReach * spd;
  const landX = roseX + landingTravel(sprayAngle, meanSpeed, roseY, gEff, DRAG);
  const patchR = 0.44 * wetPatch * sprayReach;

  // Pieces of the can's arrival and departure kept as plain helpers of time (seconds).
  const holdWin = (t: number): number =>
    ease.smooth(clamp01((t - (POUR_START - 0.16)) / 0.16)) * (1 - ease.smooth(clamp01((t - (pourEnd + 0.1)) / 0.2)));
  const canTiltAt = (t: number): number => {
    const base = 0.05;
    if (t < TILT_IN) return base + (tilt - base) * ease.outCubic(clamp01(t / TILT_IN));
    if (t < pourEnd) return tilt + (calm ? 0 : 0.016 * Math.sin((t - TILT_IN) * 7.2));
    return tilt + (base - tilt) * ease.smooth(clamp01((t - pourEnd) / REST_DUR));
  };
  const canPos = (t: number): readonly [number, number] => {
    const idle = 1 - holdWin(t);
    const bob = motion * 0.034 * Math.sin(t * 1.75 + 0.4) * idle;
    const sway = motion * 0.03 * Math.sin(t * 1.3) * idle;
    const rise = 0.10 * ease.in(clamp01((t - restEnd) / Math.max(0.2, dur - restEnd)));
    return [CAN_HOME[0] + sway, CAN_HOME[1] + bob + rise];
  };
  const fadeAt = Math.max(0.05, Math.min(restEnd - 0.02, dur - 0.35) / dur);
  const canAlpha = keys([0, 0], [0.06, 1], [fadeAt, 1], [1, 0]);

  // 1. dampPatch: the soaked patch spreading on the ground where the fine mist lands.
  const patchAt = Math.min(POUR_START + 0.36, pourEnd - 0.05);
  const patchDur = Math.max(0.4, dur - patchAt - 0.04);
  const grow = (u: number): number => 0.14 + 0.86 * ease.outCubic(clamp01(u / 0.55));
  const patchA = soft ? 0.82 : 1;
  fx.shape(dampPatch, {
    name: 'dampPatch',
    space: 'ground',
    at: patchAt,
    dur: patchDur,
    pos: [landX, 0],
    size: [patchR * 1.42, patchR * 1.0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 0], [0.10, patchA], [0.72, patchA], [1, 0]),
    glow: soft ? 0.18 : 0,
    p: { radius: (u) => 0.78 * grow(u), ragged: 0.85, edge: 0.55 + 0.15 * motion },
  });

  // 2. ripples: soft rings spreading from where the drops meet the wet soil.
  const rippleN = Math.max(1, Math.round(rippleCount));
  const landSpan = Math.max(0.14, pourTime - 0.25);
  for (let i = 0; i < rippleN; i += 1) {
    const ringAt = POUR_START + 0.42 + (i / rippleN) * landSpan * 0.72 + fx.rand.range(0, 0.05);
    const ringDur = 0.58;
    const rx = landX + fx.rand.range(-0.7, 0.7) * patchR;
    const ry = fx.rand.range(-0.5, 0.5) * patchR;
    const rr = fx.rand.range(0.5, 0.85) * patchR;
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at: ringAt,
      dur: ringDur,
      pos: [rx, ry],
      size: [rr * 1.25, rr * 1.25],
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.12, 0.95], [0.62, 0.68], [1, 0]),
      glow: 0.3,
      p: { radius: ramp(0.16, 0.92, ease.outCubic), width: ramp(0.22, 0.03, ease.out), bloom: 1 },
    });
  }

  // 3. wateringCan: the metal can hovering at upper left, tipping to pour, then righting and lifting away.
  fx.shape(wateringCan, {
    name: 'wateringCan',
    at: 0,
    dur,
    pos: (u) => canPos(u * dur),
    size: [halfW, halfH],
    rot: (u) => -canTiltAt(u * dur),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: canAlpha,
    glow: soft ? 0.12 : 0,
    p: { sheen: (u) => 0.55 + (calm ? 0.04 : 0.12) * Math.sin(u * dur * 2.2), solid: 0 },
  });

  // 4. splashes: tiny beads kicked up where the first drops meet the ground, clipped as they land.
  const splashCount = Math.max(4, Math.round(mistCount * 0.22));
  fx.sprites({
    name: 'splashes',
    sprite: 'mote',
    at: POUR_START + 0.42,
    emit: Math.max(0.2, pourTime * 0.85),
    count: splashCount * n,
    life: [0.14, calm ? 0.22 : 0.30],
    from: { shape: 'disc', at: [landX, 0.025], r: 0.34 * patchR },
    flight: { from3d: { shape: 'sphere', at: [landX, 0.03, 0], r: 0.34 * patchR } },
    dir: Math.PI / 2,
    spread: calm ? 0.85 : 1.15,
    speed: [0.34 * spd, 0.88 * spd],
    gravity: GRAVITY,
    drag: 0.8,
    size: [0.024 * dropletSize * k, 0.05 * dropletSize * k],
    sizeOver: keys([0, 0.4], [0.22, 1], [1, 0.12]),
    color: soft ? ['core', 'primary', 'accent'] : 'core',
    alpha: soft ? 0.95 : 1,
    alphaOver: fall(0.42, ease.out),
    glow: 0.72,
    each(p) {
      if (p.y < 0.12) p.alpha *= clamp01((p.y - 0.02) / 0.08);
    },
  });

  // 5. mistBank: a soft ray-marched volume of fine mist hanging over the wet patch and thinning away.
  const bankAt = POUR_START + 0.32;
  const bankDur = Math.max(0.5, dur - bankAt - 0.06);
  const bankW = 0.48 * patchR;
  const bankH = 0.26 * patchR * (0.72 + 0.28 * mistSize);
  const bankIn = (u: number): number => ease.outCubic(clamp01(u / 0.42));
  const bankOut = (u: number): number => 1 - 0.35 * ease.in(clamp01((u - 0.7) / 0.3));
  fx.volume({
    name: 'mist',
    material: 'steam',
    fallback: billow,
    at: bankAt,
    dur: bankDur,
    pos: (u) => [
      landX - 0.1 * patchR + 0.12 * patchR * motion * u,
      0.36 + 0.12 * ease.out(u),
    ],
    size: [
      (u) => bankW * (0.25 + 0.75 * bankIn(u)) * bankOut(u),
      (u) => bankH * (0.3 + 0.7 * bankIn(u)) * bankOut(u),
    ],
    thickness: 0.6,
    density: keys([0, 0.12], [0.22, 0.85], [0.6, 1.05], [0.85, 0.55], [1, 0]),
    turbulence: 0.52 + 0.3 * mistSize,
    flow: 0.32,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.22 : 0,
    alpha: keys([0, 0], [0.1, 1], [0.78, 0.85], [1, 0]),
    p: {
      age: keys([0, 0.1], [0.5, 0.4], [1, 0.92]),
      light: 2.1,
      relief: 1,
    },
  });

  // 6. spray: the fine fan of droplets thrown from the rose in a 3D cone, fading to mist as they fall.
  const dropLifeMax = Math.min(0.58, Math.max(0.34, dur - 0.06 - pourEnd));
  const dropLifeMin = Math.max(0.3, dropLifeMax * 0.64);
  fx.field({
    name: 'spray',
    sprite: 'mote',
    at: POUR_START,
    emit: pourTime,
    count: mistCount * n,
    life: [dropLifeMin, dropLifeMax],
    from3d: { shape: 'cone', r: 0.10 * cs, h: 0.20 * cs, at: [roseX, roseY, 0] },
    dir: sprayAngle,
    speed: [1.45 * sprayReach * spd, 2.2 * sprayReach * spd],
    gravity: gEff,
    drag: DRAG,
    gravityZ: -0.22,
    dragZ: 0.6,
    flow: { strength: 0.10 * motion, scale: 0.55, scroll: 0.9, z: 0.06 * motion },
    size: [0.055 * dropletSize * k, 0.105 * dropletSize * k],
    aspect: [1.1, 1.9],
    rot: 'velocity',
    sizeOver: keys([0, 0.35], [0.2, 1], [0.7, 0.86], [1, 0.12]),
    alpha: soft ? 0.92 : 1,
    alphaOver: keys([0, 0], [0.06, 1], [0.48, 0.95], [0.84, 0.55], [1, 0]),
    color: soft ? ['core', 'primary', 'accent'] : 'core',
    glow: 0.82,
  });

  // 7. mist: soft 3D puffs rolling out of the rose, billowing, then sinking gently apart.
  const puffIdle = Math.max(0.34, Math.min(1.35, dur - 0.08 - pourEnd));
  const puffMin = Math.max(0.3, puffIdle * 0.62);
  const puffScale = (soft ? 1.12 : 1.0) / Math.sqrt(fx.look.chunk);
  fx.field({
    name: 'mist',
    sprite: 'puff',
    at: POUR_START + 0.04,
    emit: pourTime * 0.9,
    count: mistPuffs * n,
    life: [puffMin, puffIdle],
    from3d: { shape: 'cone', r: 0.20 * cs, h: 0.36 * cs, at: [roseX, roseY, 0] },
    dir: sprayAngle,
    speed: [0.62 * sprayReach * spd, 1.3 * sprayReach * spd],
    gravity: 0.38 * (calm ? 0.7 : 1),
    drag: 1.0,
    gravityZ: -0.10,
    dragZ: 1.0,
    flow: { strength: 0.2 * motion, scale: 0.55, scroll: 0.75, z: 0.08 * motion },
    size: [0.17 * mistSize * puffScale * k, 0.34 * mistSize * puffScale * k],
    sizeOver: keys([0, 0.2], [0.28, 0.85], [0.62, 1.08], [1, 1.15]),
    alpha: soft ? 0.55 : 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.82], [1, 0]),
    color: soft ? ['core', 'accent', 'primary'] : 'core',
    glow: 0.26,
  });

  // 8. glints: tiny bright beads of water catching the light in the mist over the damp soil.
  const glintAt = POUR_START + 0.3;
  const glintEmit = pourTime * 0.95;
  const glintMax = Math.max(0.32, Math.min(0.85, dur - 0.08 - (glintAt + glintEmit)));
  const glintMin = Math.max(0.24, glintMax * 0.58);
  const glintCount = Math.max(5, Math.round(mistCount * 0.16));
  fx.field({
    name: 'mist',
    sprite: 'mote',
    at: glintAt,
    emit: glintEmit,
    count: glintCount * n,
    life: [glintMin, glintMax],
    from3d: {
      shape: 'box',
      w: 1.35 * patchR,
      h: 0.6 * mistSize * (0.8 + 0.2 * patchR),
      d: 0.9 * patchR,
      at: [landX - 0.25 * patchR, 0.34, 0],
    },
    speed: [0.04 * motion, 0.15 * motion],
    gravity: -0.08 * (calm ? 0.6 : 1),
    drag: 0.7,
    gravityZ: 0.02,
    size: [0.03 * dropletSize * k, 0.07 * dropletSize * k],
    sizeOver: keys([0, 0.1], [0.35, 1], [0.7, 0.8], [1, 0.1]),
    color: ['core', 'accent'],
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.2, 0.9], [0.45, 0.32], [0.68, 0.9], [1, 0]),
    glow: 0.95,
  });

  fx.sound('water', { at: 0.12, volume: 0.34, pitch: 1.14 });
  fx.sound('splash', { at: POUR_START + 0.42, volume: 0.2, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.watering-can-mist-spray',
  title: 'Watering can mist spray',
  category: 'water',
  use: 'Play in a garden bed or at the foot of a potted plant as a metal watering can tips and sprays a gentle fine mist that dampens the soil and settles into ripples.',
  find: {
    en: ['watering can mist spray', 'watering can', 'gentle mist', 'garden water spray', 'tilted watering can', 'fine water mist', 'water the garden'],
    zh: ['洒水壶', '水壶喷雾', '细水雾', '浇花', '温柔喷雾', '园艺浇水', '浇水壶'],
  },
  events: ['water.splash', 'spawn'],
  kind: 'spray',
  objects: ['wateringCan'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 2.4,
  center: [-0.42, 0.62],
  elemental: true,
  params: {
    sprayReach: {
      default: 1.0,
      min: 0.75,
      max: 1.5,
      about: 'How far the fine spray arcs out to the right before the mist settles; larger values also widen the damp patch.',
    },
    mistCount: {
      default: 140,
      min: 40,
      max: 220,
      about: 'How many fine droplets stream from the rose and how many tiny splashes meet the soil.',
    },
    mistPuffs: {
      default: 26,
      min: 6,
      max: 56,
      about: 'How many soft mist puffs roll out of the rose along the spray arc.',
    },
    mistSize: {
      default: 1.0,
      min: 0.55,
      max: 1.55,
      about: 'Size of the mist puffs and the hanging bank of mist over the wet soil.',
    },
    dropletSize: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Size of the fine droplets, ground splashes and water glints.',
    },
    canTilt: {
      default: 0.62,
      min: 0.18,
      max: 0.95,
      about: 'How far the watering can tips toward the plants, in radians; a shallower tip throws the spray higher.',
    },
    pourTime: {
      default: 1.15,
      min: 0.6,
      max: 1.65,
      about: 'Seconds the can holds its tipped pose and pours the mist.',
    },
    wetPatch: {
      default: 1.0,
      min: 0.5,
      max: 1.5,
      about: 'Radius of the damp patch spreading on the ground and the spread of the ripples and splashes.',
    },
    canScale: {
      default: 1.0,
      min: 0.72,
      max: 1.3,
      about: 'Size of the watering can prop.',
    },
    rippleCount: {
      default: 3,
      min: 1,
      max: 6,
      about: 'How many ripple rings spread over the damp soil as the mist lands.',
    },
  },
  variants: {
    seedling: {
      about: 'A small gentle shower for seedlings: a short pour from a little can, with a tight damp patch.',
      colors: ['#7fe0b4', '#2f7c69', '#e9fff5', '#ffffff'],
      params: { sprayReach: 0.78, mistCount: 65, mistPuffs: 13, mistSize: 0.72, canTilt: 0.42, pourTime: 0.8, wetPatch: 0.62, canScale: 0.8, rippleCount: 2 },
    },
    roseBush: {
      about: 'A generous long pour over a rose bush, with a deep tilt, a wide damp patch and plenty of hanging mist.',
      colors: ['#ff8fc4', '#8e2f6b', '#fff0f7', '#ffffff'],
      params: { sprayReach: 1.32, mistCount: 185, mistPuffs: 42, mistSize: 1.2, canTilt: 0.82, pourTime: 1.55, wetPatch: 1.25, canScale: 1.16, rippleCount: 5 },
    },
    morningMist: {
      about: 'A slow cool morning mist: a shallower tilt throws the spray higher, and large soft puffs hang and glint.',
      colors: ['#9fd8ff', '#3a6f9e', '#eaf7ff', '#ffffff'],
      speed: 0.82,
      params: { sprayReach: 1.05, mistCount: 90, mistPuffs: 48, mistSize: 1.35, canTilt: 0.48, pourTime: 1.5, wetPatch: 0.95, rippleCount: 3 },
    },
    quickDip: {
      about: 'A brisk quick tip that splashes a tight puddle and rights the can at once, with no lingering glints.',
      speed: 1.35,
      params: { pourTime: 0.66, canTilt: 0.9, sprayReach: 0.9, mistCount: 130, mistPuffs: 16, rippleCount: 2 },
      parts: { mist: { density: 0.35 } },
    },
    tinyRainbows: {
      about: 'Tiny rainbow glints: the droplets, splashes and hanging mist shimmer through every hue of the spectrum as the can pours.',
      params: { mistCount: 170, mistPuffs: 32, dropletSize: 1.2, mistSize: 1.05 },
      parts: {
        spray: {
          colors: [
            { at: 0, color: '#ff4d4d' },
            { at: 0.12, color: '#ff4d4d' },
            { at: 0.24, color: '#ff9a3d' },
            { at: 0.36, color: '#ffe94d' },
            { at: 0.5, color: '#5cff7a' },
            { at: 0.64, color: '#3fd6ff' },
            { at: 0.78, color: '#5a7bff' },
            { at: 0.92, color: '#c069ff' },
            { at: 1, color: '#c069ff' },
          ],
        },
        splashes: {
          colors: [
            { at: 0, color: '#ff9a3d' },
            { at: 0.2, color: '#ffe94d' },
            { at: 0.42, color: '#5cff7a' },
            { at: 0.64, color: '#3fd6ff' },
            { at: 0.84, color: '#5a7bff' },
            { at: 1, color: '#c069ff' },
          ],
        },
        mist: {
          colors: [
            { at: 0, color: '#8fe2ff' },
            { at: 0.2, color: '#ff9ed8' },
            { at: 0.4, color: '#ffe066' },
            { at: 0.6, color: '#94ffb0' },
            { at: 0.8, color: '#9a90ff' },
            { at: 1, color: '#ff8fe0' },
          ],
        },
      },
    },
  },
  build(fx) {
    mistSpray(fx, fx.reduced === true);
  },
});

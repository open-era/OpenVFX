import { defineEffect, ease, keys, clamp01 } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { coinBody, coinField, coinGlint, coinMark, coinSheen } from '../../shapes/accelerating-coin-shine.ts';

const D = 1.4;
const ROUND = 32;
const STAR_PTS = 24;

/** Closed round outline of `n` points for an extruded solid. */
function circleOutline(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Four-point star outline with concave sides, matching the painted star emblem. */
function starOutline(n: number, r: number, inner: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.abs(Math.cos(2 * a));
    const rad = r * (inner + (1 - inner) * c);
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  return pts;
}

const THICK = 0.16;
const BODY_SOLID = { kind: 'extrude' as const, outline: circleOutline(ROUND, 1), depth: THICK, bevel: 0.045 };
const FIELD_SOLID = { kind: 'extrude' as const, outline: circleOutline(ROUND, 0.72), depth: THICK + 0.03, bevel: 0.02 };
const MARK_SOLID = { kind: 'extrude' as const, outline: starOutline(STAR_PTS, 0.38, 0.32), depth: THICK + 0.055 };

// Sweep window and travel range along the band normal: the sheen enters just touching the rim and leaves past the
// farthest trailing echo.
const S0 = 0.12;
const S1 = 0.82;
const SWEEP = S1 - S0;
const T0 = -1.15;
const T1 = 1.85;
const TRAVEL_SPAN = T1 - T0;

function shine(fx: Fx, calm: boolean) {
  const { coinRadius, bandWidth, slant, rush, echo, glint, sparkles, sparkSize, shadow } = fx.p as Record<
    'coinRadius' | 'bandWidth' | 'slant' | 'rush' | 'echo' | 'glint' | 'sparkles' | 'sparkSize' | 'shadow', number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const angle = slant + (phase - 0.5) * 0.22;
  const nx = Math.cos(angle);
  const ny = Math.sin(angle);
  const R = coinRadius * k;
  const accel = calm ? 1.15 : rush;
  const open = keys([0, 0], [0.06, 0.86], [0.13, 1.05], [0.21, 1], [0.8, 1], [0.93, 0.62], [1, 0]);
  const sizeAt = (u: number): number => R * open(u);
  const pos2 = (u: number): Vec2 => [0, sizeAt(u)];
  const pos3 = (u: number): [number, number, number] => [0, 0, sizeAt(u)];

  const travelOf = (p: number): number => T0 + TRAVEL_SPAN * Math.pow(p, accel);
  const pAt = (target: number): number => Math.pow(clamp01((target - T0) / TRAVEL_SPAN), 1 / accel);
  const pSweep = (u: number): number => clamp01((u - S0) / SWEEP);
  const travel = (u: number): number => travelOf(pSweep(u));
  const uEntry = S0 + SWEEP * pAt(-0.9);
  const uExit = S0 + SWEEP * pAt(0.9);
  const exitAt = uExit * D;

  // ---- 1. Contact marks on the floor under the coin: shadow, warm pool in soft styles, and the exit ripple.
  const shadowW = (u: number): number => R * shadow * Math.pow(open(u), 0.9);
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: (u: number): [number, number, number] => [0, -0.06 * sizeAt(u), 0.002],
    size: [(u: number): number => shadowW(u), (u: number): number => shadowW(u) * 0.38],
    color: 'dark', color2: 'dark', alpha: 0.55, glow: 0,
    p: { radius: 0.76, hole: -0.1, bloom: 0.3 },
  });
  if (soft) {
    const poolR = (u: number): number => {
      const burst = Math.exp(-((u - uExit) / 0.18) * ((u - uExit) / 0.18));
      return R * (1.35 + 0.4 * burst);
    };
    fx.shape(glow, {
      name: 'floorLight', space: 'ground', dur: D, pos: [0, 0, 0.006],
      size: [(u: number): number => poolR(u), (u: number): number => poolR(u) * 0.5],
      color: 'primary', color2: 'accent', glow: 0.8,
      alpha: (u: number): number => {
        const rise = Math.min(1, u / 0.25) * 0.16;
        const burst = 0.5 * Math.exp(-((u - uExit) / 0.17) * ((u - uExit) / 0.17));
        const tail = 1 - clamp01((u - 0.88) / 0.1);
        return (rise + burst) * tail;
      },
      p: { radius: 0.94, power: 1.9 },
    });
  }
  const ringDur = Math.max(0.2, Math.min(0.32, D - exitAt - 0.02));
  const ringR = (u: number): number => R * (0.72 + 0.78 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'floorLight', space: 'ground', at: exitAt, dur: ringDur, pos: [0, 0, 0.004],
    size: [(u: number): number => ringR(u), (u: number): number => ringR(u) * 0.36],
    color: 'accent', color2: 'primary', glow: soft ? 0.5 : 0, alpha: 1,
    p: { radius: 0.82, width: (u: number): number => 0.2 * (1 - u) * (1 - u), bloom: 0.8 },
  });

  // ---- 2. The solid coin: outer disc with a rolled lip, raised inner field and a minted four-point star.
  const yaw = (u: number): number => (calm ? 0 : -0.22 + 0.36 * ease.outCubic(clamp01(u / 0.72)));
  const coinBase = { name: 'coin', size: sizeAt, pos: pos3, rot: yaw, variation: 0 };
  fx.mesh({
    ...coinBase, geometry: BODY_SOLID, color: 'gold', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.14,
    fallback: { shape: coinBody, spec: { pos: pos2, size: sizeAt, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.1, p: { radius: 0.99, rim: 0.13 } } },
  });
  fx.mesh({
    ...coinBase, geometry: FIELD_SOLID, color: 'gold', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.22,
    fallback: { shape: coinField, spec: { pos: pos2, size: sizeAt, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.1, p: { radius: 0.71, groove: 0.09 } } },
  });
  fx.mesh({
    ...coinBase, geometry: MARK_SOLID, color: 'accent', color2: 'primary', color3: 'core', rim: 0.4, emissive: 0.3,
    fallback: { shape: coinMark, spec: { pos: pos2, size: sizeAt, color: 'accent', color2: 'accent', color3: 'core', glow: 0.25, p: { radius: 0.38, inner: 0.32 } } },
  });

  // ---- 3. The travelling sheen on the coin's front face plane, accelerating from the entry rim to the exit rim.
  fx.shape(coinSheen, {
    name: 'shine', facing: 'upright', dur: D,
    pos: (u: number): [number, number, number] => [0, sizeAt(u), 0.115 * sizeAt(u)],
    size: sizeAt, color: 'core', color2: 'accent', color3: 'accent', glow: 0.55,
    p: { nx, ny, travel, width: bandWidth, core: 0.42, echo, echow: 0.4, mask: 0.93 },
  });

  // ---- 4. Star glints where the band enters the rim and, larger, where it leaves it.
  const rimX = nx * 0.88;
  const rimY = ny * 0.88;
  const rimPos = (dir: number) => (u: number): [number, number, number] => {
    const s = sizeAt(u);
    return [s * rimX * dir, s * (1 + rimY * dir), 0.17 * s];
  };
  const env = (peak: number, spanU: number) => (u: number): number => {
    const x = Math.max(0, 1 - Math.abs(u - peak) / spanU);
    return Math.pow(x, 1.6);
  };
  const entryEnv = env(uEntry, 0.18);
  const exitEnv = env(uExit, calm ? 0.32 : 0.24);
  const glintAlpha = (e: number): number => clamp01((e - 0.45) / 0.3);
  fx.shape(coinGlint, {
    name: 'glints', facing: 'upright', dur: D, pos: rimPos(-1),
    size: (u: number): number => glint * 0.58 * 1.25 * sizeAt(u) * Math.pow(entryEnv(u), 1.5) * (calm ? 0.85 : 1),
    alpha: (u: number): number => glintAlpha(entryEnv(u)),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.55, rot: (phase - 0.5) * 0.3,
  });
  fx.shape(coinGlint, {
    name: 'glints', facing: 'upright', dur: D, pos: rimPos(1),
    size: (u: number): number => glint * 1.25 * sizeAt(u) * Math.pow(exitEnv(u), 1.5) * (calm ? 0.75 : 1),
    alpha: (u: number): number => glintAlpha(exitEnv(u)),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.8, rot: (phase - 0.5) * 0.3,
  });

  // ---- 5. Sparkles thrown off the exit rim through space.
  const exitX = nx * 0.92 * R;
  const exitY = R * (1 + ny * 0.92);
  const exitZ = 0.14 * R;
  fx.sprites({
    name: 'sparkles', sprite: 'spark', at: Math.max(0, exitAt - 0.12), dur: 0.42,
    count: Math.max(1, Math.round(sparkles * fx.intensity)), life: [0.18, 0.3], emit: 0.12,
    from: { shape: 'disc', r: 0.1 * R, at: [exitX, exitY] },
    flight: { from3d: { shape: 'sphere', at: [exitX, exitY, exitZ], r: 0.14 * R }, tilt: 0.32, dragZ: 1.6 },
    dir: angle, spread: 1.6, speed: [1.8 * R + 0.5, 4.0 * R + 0.5], gravity: 2.2, drag: 3.6,
    size: [sparkSize * 0.45, sparkSize], aspect: [1.4, 2.6], rot: 'velocity',
    depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
    sizeOver: (u: number): number => 1 - u * 0.85,
    alphaOver: (u: number): number => 1 - u * u,
    color: ['core', 'primary', 'accent'], glow: 0.9,
  });

  fx.sound('coin', { at: 0.02, volume: 0.7 });
  fx.sound('sweep', { at: S0 * D, volume: 0.4 });
  fx.sound('sparkle', { at: exitAt, volume: 0.6 });
}

export default defineEffect({
  id: 'pickup.accelerating-coin-shine',
  title: 'Accelerating coin shine',
  category: 'pickup',
  use: 'Play over a coin in a reward popup or pickup moment as a bright shine sweeps across its face faster and faster.',
  find: {
    en: ['accelerating shine across coin', 'accelerating coin shine', 'speeding coin glint sweep', 'coin sheen rushing across face', 'gold coin shine sweep'],
    zh: ['硬币上加速的闪光', '加速扫过硬币的高光', '金币反光加速掠过', '硬币扫光'],
  },
  events: ['pickup.coin', 'reward.big'],
  timing: 'once',
  duration: D,
  center: [0, 1.15],
  extent: 1.55,
  extentMax: 1.75,
  kind: 'sweep',
  objects: ['coin'],
  params: {
    coinRadius: { default: 0.82, min: 0.62, max: 1.02, about: 'Radius of the coin in effect units.' },
    bandWidth: { default: 0.17, min: 0.09, max: 0.3, about: 'Half width of the bright sheen band as a share of the coin radius.' },
    slant: { default: 0.62, min: 0.12, max: 1.25, about: 'Angle at which the sheen band crosses the coin in radians.' },
    rush: { default: 2.2, min: 1, max: 4, about: 'How hard the shine speeds up across the coin; 1 crosses at a steady pace.' },
    echo: { default: 0.34, min: 0.12, max: 0.7, about: 'Gap between the main sheen and its thinner trailing echo, in coin radii.' },
    glint: { default: 0.58, min: 0.32, max: 0.86, about: 'Reach of the star glint at the coin rim in coin radii.' },
    sparkles: { default: 12, min: 4, max: 24, about: 'How many sparkles fly off when the sheen leaves the coin.' },
    sparkSize: { default: 0.13, min: 0.08, max: 0.2, about: 'Size of the largest sparkle.' },
    shadow: { default: 0.92, min: 0.55, max: 1.2, about: 'Width of the soft contact shadow on the floor in coin radii.' },
  },
  variants: {
    steady: { about: 'A slow, even polish with a broad band, one faint echo and only a few sparkles.', params: { rush: 1.05, bandWidth: 0.25, echo: 0.6, sparkles: 5, glint: 0.42 } },
    twinBands: { about: 'A narrow pair of streaks crossing steeply with a wider echo and more sparkles.', params: { bandWidth: 0.1, echo: 0.55, slant: 0.95, sparkles: 18, glint: 0.66, rush: 2.6 } },
    silver: { about: 'A pale silver coin with cool highlights and a bright long star glint.', colors: ['#e6eef8', '#34455e', '#3f9bff', '#ffffff'], params: { glint: 0.76, sparkles: 16, bandWidth: 0.14, rush: 2.4 } },
    jackpot: { about: 'A huge coin with the widest rush of shine and a shower of sparkles.', params: { coinRadius: 1.02, bandWidth: 0.24, glint: 0.86, sparkles: 24, rush: 2.9, shadow: 1.1 } },
  },
  build(fx) { shine(fx, false); },
  reduced(fx) { shine(fx, true); },
});

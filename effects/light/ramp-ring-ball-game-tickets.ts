import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { arcadeBall, mapleRamp, targetRings } from '../../shapes/light-ramp-ring-ball-game-tickets.ts';

type Param =
  | 'lacquerSheen'
  | 'glintSweep'
  | 'rampTilt'
  | 'rampLength'
  | 'ballSize'
  | 'ringGlow'
  | 'chalkDust'
  | 'tickets';

// 2 s is an exact integer number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Converts a normalized ramp position t (0 bottom .. 1 lip) and perpendicular lift into effect coordinates. */
function rampPoint(
  t: number,
  lift: number,
  cx: number,
  cy: number,
  quadW: number,
  halfLenUv: number,
  cosT: number,
  sinT: number,
): Vec2 {
  const halfLen = quadW * halfLenUv;
  const lx = (t * 2 - 1) * halfLen;
  const lipT = clamp01((t - 0.66) / 0.34);
  const lipLift = 0.11 * quadW * lipT * lipT;
  const ly = lipLift + lift;
  return [cx + lx * cosT - ly * sinT, cy + lx * sinT + ly * cosT];
}

/** Smooth release shrink curve: slight settle then clean collapse to 0 before release ends. */
function makeClose(flat: boolean): (e: number) => number {
  return (e: number): number => {
    if (e < 0.12) return 1 + 0.03 * ease.out(e / 0.12);
    const t = Math.min(1, (e - 0.12) / 0.7);
    const val = 1.03 * (1 - ease.in(t));
    if (flat && val < 0.16) return 0;
    return val;
  };
}

/** Shared builder for standard and reduced-motion playback. */
function buildRamp(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.rampLength;
  const unitScale = L / 2.65;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const tilt = fx.p.rampTilt;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const sheen = fx.p.lacquerSheen * (calm ? 0.78 : 1);
  const cycles = calm ? 1 : Math.max(1, Math.round(fx.p.glintSweep));
  const ballR = fx.p.ballSize;
  const ringGlow = fx.p.ringGlow;

  const cx = -0.32 * (L / 2.65);
  const cy = -0.14 * (L / 2.65);
  const quadW = L * 0.56;
  const quadH = L * 0.34;
  const halfLenUv = 0.88;

  // Bold target scoring ring gallery perched just past the upturned top lip of the maple ramp.
  const ringPos = rampPoint(1.22, 0.24 * (L / 2.65), cx, cy, quadW, halfLenUv, cosT, sinT);
  const ringQuad = (0.68 + 0.14 * ringGlow) * (L / 2.65);

  const bottomPt = rampPoint(0.08, 0.06, cx, cy, quadW, halfLenUv, cosT, sinT);
  const topPt = rampPoint(0.95, 0.08, cx, cy, quadW, halfLenUv, cosT, sinT);

  const closeDown = makeClose(flat);
  const introAlpha = flat ? 1 : fade(0.14, 0);
  const handoffAlpha = (u: number): number =>
    u < 1 ? (typeof introAlpha === 'function' ? introAlpha(u) : introAlpha) : 0;
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };

  const rampParams = {
    halfLen: halfLenUv,
    halfH: 0.27,
    cycles,
    sheen,
    solid: flat ? 1 : 0,
  };
  const ringParams = {
    radius: 0.88,
    glowAmt: ringGlow,
    cycles,
    solid: flat ? 1 : 0,
  };

  // ---- Opening (0..OPEN): ramp and target gallery settle into place, handing off cleanly to the standing loop.
  const ringFacing = [-0.28, 0.22, 0.93] as const;
  fx.shape(mapleRamp, {
    name: 'ramp',
    facing: 'upright',
    loop: false,
    dur: OPEN,
    pos: [cx, cy, 0],
    rot: tilt,
    size: [
      (u: number): number => quadW * (0.35 + 0.65 * ease.outCubic(u)),
      (u: number): number => quadH * (0.35 + 0.65 * ease.outCubic(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.22,
    alpha: handoffAlpha,
    p: { ...rampParams, active: 0 },
  });

  fx.shape(targetRings, {
    name: 'rings',
    facing: ringFacing,
    loop: false,
    dur: OPEN,
    pos: [ringPos[0], ringPos[1], 0],
    rot: tilt * 0.45,
    size: (u: number): number => ringQuad * (0.25 + 0.75 * ease.outBack(u)),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: flat ? 0 : 0.45,
    alpha: handoffAlpha,
    p: { ...ringParams, active: 0 },
  });

  // ---- Standing loop (from OPEN onward, exact 2 s period)
  // 1. Pale maple ramp sculpted across 5 tight upright slices for a chunky 3D wooden arcade lane.
  for (const slice of [-2, -1, 0, 1, 2] as const) {
    fx.shape(mapleRamp, {
      name: 'ramp',
      facing: 'upright',
      at: OPEN,
      pos: [cx, cy, slice * 0.08 * unitScale],
      rot: tilt,
      size: [quadW, quadH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: slice === 2 && !flat ? 0.22 : 0,
      p: { ...rampParams, active: 1 },
      close: { size: closeDown },
    });
  }

  // 2. Concentric arcade target ring gallery tilted slightly above the ramp lip with a recessed backing.
  for (const slice of [-1, 0] as const) {
    fx.shape(targetRings, {
      name: 'rings',
      facing: ringFacing,
      at: OPEN,
      pos: [ringPos[0], ringPos[1], slice * 0.1 * unitScale],
      rot: tilt * 0.45,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: slice === 0 && !flat ? 0.48 : 0,
      p: { ...ringParams, active: 1 },
      close: { size: closeDown },
    });
  }

  // 3. Sweeping lacquer highlight ribbon sliding along the maple deck underneath and ahead of the rolling ball.
  const sheenWidth = (0.095 + 0.06 * sheen) * unitScale * (flat ? 1.15 : 1);
  fx.ribbon({
    name: 'sheen',
    at: OPEN,
    dur: PERIOD / cycles,
    path: (s: number): Vec3 => {
      const [rx, ry] = rampPoint(0.06 + 0.92 * s, 0.02, cx, cy, quadW, halfLenUv, cosT, sinT);
      return [rx, ry, 0.17 * unitScale];
    },
    head: keys([0, 0.14], [0.68, 1], [1, 1]),
    tail: keys([0, 0], [0.16, 0.04], [0.78, 0.96], [1, 1]),
    width: keys([0, 0], [0.12, sheenWidth], [0.66, sheenWidth * 0.92], [0.88, 0], [1, 0]),
    taper: (s: number): number => Math.sin(clamp01(s) * Math.PI) ** 0.65,
    color: ['accent', 'core', 'primary'],
    alpha: 1,
    glow: flat ? 0 : 0.82,
    segments: 16,
    close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.36, 1], [0.42, 0]) },
  });

  // 4. Glossy rolling arcade ball nestled inside the maple lane and arcing cleanly into the scoring rings.
  const ballQuad = ballR / 0.58;
  const ballPos = (u: number): Vec3 => {
    const run = (u * cycles) % 1;
    if (run <= 0.72) {
      const climb = ease.inOut(clamp01(run / 0.72));
      const t = 0.08 + 0.92 * climb;
      const [bx, by] = rampPoint(t, ballR * 0.36, cx, cy, quadW, halfLenUv, cosT, sinT);
      return [bx, by, 0.06 * unitScale];
    }
    const hop = clamp01((run - 0.72) / 0.18);
    const t = 1 + 0.22 * hop;
    const arcLift = ballR * 0.36 + 0.32 * unitScale * Math.sin(hop * Math.PI * 0.82);
    const [bx, by] = rampPoint(t, arcLift, cx, cy, quadW, halfLenUv, cosT, sinT);
    return [bx, by, 0.06 * unitScale * (1 - hop)];
  };
  const ballScale = (u: number): number => {
    const run = (u * cycles) % 1;
    const popIn = ease.out(clamp01(run / 0.08));
    const dropIn = 1 - ease.in(clamp01((run - 0.82) / 0.11));
    const s = popIn * dropIn;
    if (flat && s < 0.18) return 0;
    return ballQuad * s;
  };
  fx.shape(arcadeBall, {
    name: 'ball',
    facing: 'camera',
    at: OPEN,
    pos: ballPos,
    size: ballScale,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.32,
    p: { radius: 0.58, cycles, solid: flat ? 1 : 0 },
    close: { size: closeDown },
  });

  // 5. Fine chalk dust puffs lifted gently along the maple lane wake and settling back under real gravity.
  if (fx.p.chalkDust > 0) {
    const dustScale = 1 / Math.sqrt(Math.max(chunk, 1));
    fx.sprites({
      name: 'chalkDust',
      sprite: 'puff',
      at: 0.18,
      rate: fx.p.chalkDust * n,
      life: [0.32, 0.5],
      from: { shape: 'line', from: bottomPt, to: topPt },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.44 * unitScale,
      dir: UP,
      spread: 1.35,
      speed: calm ? [0.22, 0.52] : [0.38, 0.88],
      gravity: 1.45,
      drag: 2.2,
      size: [0.135 * dustScale, 0.24 * dustScale],
      sizeOver: flat
        ? keys([0, 0.3], [0.2, 1], [0.74, 0.85], [1, 0])
        : keys([0, 0.42], [0.22, 1.05], [1, 0.3]),
      rot: [0, TAU],
      spin: [-1.2, 1.2],
      color: ['primary', 'secondary'],
      alpha: flat ? 0.88 : 0.56,
      alphaOver: flat ? undefined : fade(0.14, 0.44),
      glow: flat ? 0 : 0.2,
      close: shrinkSprites,
    });
  }

  // 6. Paper prize tickets fluttering out from the scoring ring gallery under real gravity.
  if (fx.p.tickets > 0) {
    fx.sprites({
      name: 'tickets',
      sprite: 'shard',
      at: 0.2,
      rate: fx.p.tickets * n,
      life: [0.48, 1],
      from: { shape: 'box', w: ringQuad * 0.9, h: ringQuad * 0.7, at: ringPos },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.56 * unitScale,
      dir: UP + 0.25,
      spread: 1.3,
      speed: calm ? [0.55, 1.15] : [0.95, 2.05],
      gravity: 3.4,
      drag: 1.45,
      size: [0.09, 0.15],
      aspect: [1.75, 2.45],
      rot: [0, TAU],
      spin: calm ? [-2.2, 2.2] : [-6.5, 6.5],
      wobble: { amp: 0.09, freq: 3.2 },
      sizeOver: pix
        ? keys([0, 0.4], [0.16, 1], [0.74, 0.85], [1, 0])
        : keys([0, 0.3], [0.16, 1], [0.8, 0.78], [1, 0.18]),
      alphaOver: flat ? undefined : fade(0.1, 0.34),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.5,
      close: shrinkSprites,
    });
  }

  // Warm hall-lamp specular light centered along the maple ramp lane.
  fx.light({
    name: 'ramp',
    at: OPEN,
    pos: [cx + 0.25, cy + 0.14],
    color: 'accent',
    intensity: (u: number): number => {
      const run = (u * cycles) % 1;
      return (0.45 + 0.55 * Math.sin(clamp01(run / 0.85) * Math.PI)) * Math.min(sheen, 1.5);
    },
    radius: L * 1.4,
    close: { alpha: keys([0, 1], [0.72, 0], [1, 0]) },
  });

  // ---- Closing payout flourish on stop(): brief celebratory ticket flutter finishing cleanly inside RELEASE.
  if (fx.p.tickets > 0) {
    fx.sprites({
      name: 'tickets',
      when: 'stop',
      sprite: 'shard',
      count: Math.max(4, Math.round(fx.p.tickets * 0.45 * k)),
      emit: 0.1,
      life: [0.22, 0.34],
      from: { shape: 'box', w: ringQuad * 0.7, h: ringQuad * 0.5, at: ringPos },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.56 * unitScale,
      dir: UP,
      spread: 1.5,
      speed: [0.8, 1.7],
      gravity: 3.4,
      drag: 1.8,
      size: [0.068, 0.115],
      aspect: [1.85, 2.5],
      rot: [0, TAU],
      spin: [-6, 6],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.78, 0.6], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.32),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.6,
    });
  }

  fx.sound('rise', { volume: 0.42, pitch: 1.08 });
  fx.sound('sweep', { loop: true, volume: 0.24, pitch: 1.15 });
  fx.sound('coin', { when: 'stop', volume: 0.46, pitch: 1.24 });
}

export default defineEffect({
  id: 'light.ramp-ring-ball-game-tickets',
  kind: 'sweep',
  title: 'Maple ramp lacquer glint',
  category: 'light',
  source: 'ramp-ring-ball-game-tickets/maple-ramp-lacquer-glint',
  use: 'A varnished maple arcade ramp throws a moving hall-light highlight ahead of a rolling ball into glowing scoring rings and fluttering prize tickets. Play it on an arcade prop or scoring lane until stopped.',
  find: {
    en: [
      'maple ramp',
      'lacquer glint',
      'arcade ball game',
      'skee ball ramp',
      'ring target tickets',
      'varnish sheen',
      'prize tickets',
      'hall light glint',
    ],
    zh: ['枫木斜坡', '漆面反光', '滚球游戏', '投环计分', '奖券飘落', '木板光泽'],
  },
  events: ['buff.luck', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.5,
  // At rampLength 3.3 with rampTilt 0.58 and ringGlow 1.8, ramp + target gallery + fluttering tickets stay inside 4.1.
  extentMax: 4.1,
  elemental: true,
  params: {
    lacquerSheen: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Brightness and breadth of the hall-light varnish highlight sliding up the maple ramp ahead of the ball.',
    },
    glintSweep: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Ball climbs and lacquer highlight sweeps per 2 s cycle; rounded to a whole number so the loop stays seamless.',
    },
    rampTilt: {
      default: 0.32,
      min: 0.08,
      max: 0.58,
      about: 'Upward incline angle of the lacquered wooden ramp, in radians.',
    },
    rampLength: {
      default: 2.65,
      min: 1.55,
      max: 3.3,
      about: 'Length of the maple arcade ramp lane, in units.',
    },
    ballSize: {
      default: 0.28,
      min: 0.16,
      max: 0.42,
      about: 'Radius of the glossy ball climbing the ramp, in units.',
    },
    ringGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and rim weight of the concentric arcade scoring rings above the ramp lip.',
    },
    chalkDust: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Fine chalk dust puffs lifting along the maple lane per second; 0 for none.',
    },
    tickets: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Paper prize tickets fluttering from the scoring ring gallery per second; 0 for none.',
    },
  },
  variants: {
    amberHall: {
      about: 'A warm golden arcade hall lane: bright amber varnish sheen over rich maple wood with steady prize tickets.',
      colors: ['#f2c272', '#6e3d1c', '#fff0a6'],
      params: { lacquerSheen: 1.45, tickets: 22 },
    },
    neonAlley: {
      about: 'A midnight cyber-arcade ramp: steep cyan-magenta lane, rapid triple ball climbs and blazing target rings.',
      colors: ['#38e4ff', '#2b1b5e', '#ff4fd8'],
      params: { glintSweep: 3, rampTilt: 0.5, ringGlow: 1.65 },
    },
    brassClassic: {
      about: 'A vintage boardwalk ramp in burnished copper and mint lamps with a steep incline, large ball and chalk dust.',
      colors: ['#e8a45c', '#592c1e', '#7ef2c8'],
      params: { rampTilt: 0.46, chalkDust: 22, ballSize: 0.32 },
    },
    quietPractice: {
      about: 'A gentle low-slope practice lane with soft sheen, single unhurried run and no flying prize tickets.',
      params: { rampTilt: 0.14, lacquerSheen: 0.65, tickets: 0 },
      parts: { tickets: { off: true } },
    },
    jackpotRush: {
      about: 'A full-length jackpot arcade lane: wide bright rings, double climb pace and a dense cascade of prize tickets.',
      params: { rampLength: 2.95, glintSweep: 2, ringGlow: 1.75, tickets: 30, chalkDust: 18 },
    },
  },
  build(fx) {
    buildRamp(fx, false);
  },
  reduced(fx) {
    buildRamp(fx, true);
  },
});

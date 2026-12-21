import { clamp01, defineEffect, ease, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { plankBoard, steelNail } from '../../shapes/nailed-planks.ts';

type Param = 'boards' | 'battens' | 'span' | 'reach' | 'nailLength' | 'stagger' | 'flight' | 'chips' | 'sparks' | 'dust';

/** Total play length in seconds. */
const DURATION = 2.4;
/** Seconds after which the finished panel starts to shrink shut. */
const END = 2.0;
/** Seconds the panel takes to shrink away at the end. */
const COLLAPSE = DURATION - END;
/** Share of a plank quad its drawn body fills, matching the shader. */
const PLANK_BODY_X = 0.90;
const PLANK_BODY_Y = 0.80;
/** Drawn nail length in uv.y units from the point (-0.94) to the top of the head. */
const NAIL_SPAN = 1.82;
/** Shank half-width as a share of the nail quad's half-width. */
const NAIL_GAUGE = 0.18;
/** Local y of the point and of the bury cut that hides the driven shank. */
const NAIL_TIP_Y = -0.94;
const NAIL_CUT_END = 0.62;
/** Seconds a nail takes from touching the wood to sitting flush. */
const DRIVE = 0.12;
/** Seconds until the first nail strikes the panel. */
const FIRST_STRIKE = 0.74;

interface PlankPlan {
  home: Vec2;
  rot: number;
  halfW: number;
  halfH: number;
  offset: Vec2;
  spin: number;
  arrive: number;
  batten: boolean;
}

interface NailPlan {
  target: Vec2;
  launch: Vec2;
  /** World direction of the nail's head (local +y) at rest. */
  out: Vec2;
  /** Rest angle that aims the point at the target. */
  angle: number;
  spin: number;
  strike: number;
  launchAt: number;
  gleam: number;
}

/** Shared builder: `calm` is the reduced-motion version, with shorter flights, little spin and no shake. */
function assemble(fx: Fx<Param>, calm: boolean): void {
  const { boards, battens, span, reach, nailLength, stagger, flight, chips, sparks, dust } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const nBoards = Math.min(3, Math.max(2, Math.round(boards)));
  const nBattens = Math.min(2, Math.max(1, Math.round(battens)));
  const halfSpan = span * k;
  const fly = reach * k * (calm ? 0.55 : 1);
  const L = nailLength * k;
  const soft = fx.look.edge > 0.2;
  const puffSize = soft ? 1.7 : 0.5;
  const sparkSize: [number, number] = soft ? [0.068, 0.12] : [0.04, 0.065];

  // The finished panel sits on the origin: upright boards side by side, cross battens across their face.
  const gap = 0.07 * halfSpan;
  const boardW = (2 * halfSpan - gap * (nBoards - 1)) / nBoards;
  const panelHalf = 0.92 * halfSpan;
  const boardLen = 2 * panelHalf;
  const battenH = 0.31 * halfSpan;
  const battenLen = 2 * halfSpan + 0.22 * halfSpan;
  const boardX: number[] = [];
  for (let b = 0; b < nBoards; b += 1) boardX.push(-halfSpan + boardW / 2 + b * (boardW + gap));
  const battenY: number[] = [];
  for (let j = 0; j < nBattens; j += 1) battenY.push(nBattens === 1 ? 0 : (j === 0 ? -0.52 * panelHalf : 0.52 * panelHalf));

  // 0 at the end of the play, 1 while the panel stands; everything shrinks together at the finish.
  const endScale = (t: number): number => (t <= END ? 1 : 1 - ease.inOut(clamp01((t - END) / COLLAPSE)));

  // ---- 1. Planks: boards first, then the cross battens across their face.
  const plans: PlankPlan[] = [];
  for (let b = 0; b < nBoards; b += 1) {
    const x = boardX[b]!;
    const centre = Math.abs(x) < halfSpan * 0.18;
    const ang = centre
      ? (b % 2 === 0 ? Math.PI / 2 : -Math.PI / 2) + fx.rand.range(-0.22, 0.22)
      : (x < 0 ? Math.PI : 0) + fx.rand.range(-0.36, 0.36);
    const travel = fly * fx.rand.range(0.62, 0.88);
    plans.push({
      home: [x, 0],
      rot: Math.PI / 2,
      halfW: (boardLen / 2) / PLANK_BODY_X,
      halfH: (boardW / 2) / PLANK_BODY_Y,
      offset: [Math.cos(ang) * travel, Math.sin(ang) * travel],
      spin: fx.rand.sign() * fx.rand.range(0.55, 0.95) * (calm ? 0.22 : 1),
      arrive: 0.22 + 0.062 * b,
      batten: false,
    });
  }
  for (let j = 0; j < nBattens; j += 1) {
    const ang = (j % 2 === 0 ? Math.PI : 0) + fx.rand.range(-0.28, 0.28);
    const travel = fly * fx.rand.range(0.66, 0.9);
    plans.push({
      home: [0, battenY[j]!],
      rot: 0,
      halfW: (battenLen / 2) / PLANK_BODY_X,
      halfH: (battenH / 2) / PLANK_BODY_Y,
      offset: [Math.cos(ang) * travel, Math.sin(ang) * travel],
      spin: fx.rand.sign() * fx.rand.range(0.42, 0.8) * (calm ? 0.22 : 1),
      arrive: nBattens === 1 ? 0.44 : 0.44 + 0.095 * j,
      batten: true,
    });
  }
  // ---- 2. Nail plans: one for every crossing of a batten over a board, sweeping around the panel by bearing.
  const targets: Vec2[] = [];
  for (let b = 0; b < nBoards; b += 1) {
    for (let j = 0; j < nBattens; j += 1) targets.push([boardX[b]!, battenY[j]!]);
  }
  targets.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  const nails: NailPlan[] = targets.map((target, i) => {
    const radial = Math.hypot(target[0], target[1]) < 0.14 * k
      ? (i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2)
      : Math.atan2(target[1], target[0]);
    const ang = radial + fx.rand.range(-0.42, 0.42);
    const launchDist = fly * fx.rand.range(0.92, 1.16);
    const strike = FIRST_STRIKE + stagger * i;
    const out: Vec2 = [Math.cos(ang), Math.sin(ang)];
    return {
      target,
      launch: [target[0] + out[0] * launchDist, target[1] + out[1] * launchDist],
      out,
      angle: Math.atan2(-out[0], out[1]),
      spin: fx.rand.sign() * fx.rand.range(2.1, 3.7) * (calm ? 0.18 : 1),
      strike,
      launchAt: Math.max(0, strike - flight),
      gleam: fx.rand.range(-0.55, 0.55),
    };
  });
  const kickAmt = calm ? 0.018 : 0.065;
  const travelAt = (t: number, pl: PlankPlan): number => {
    const back = 1 - ease.inCubic(clamp01(t / pl.arrive));
    const q = t - pl.arrive;
    const kick = q > 0 ? -kickAmt * Math.exp(-q * 22) * Math.sin(q * 54) : 0;
    return back + kick;
  };
  // A small damped shudder of the whole panel each time a nail bites.
  const joltAmp = calm ? 0.006 : 0.024;
  const jolt = (t: number): Vec2 => {
    let jx = 0;
    let jy = 0;
    nails.forEach((n, i) => {
      const q = t - n.strike;
      if (q <= 0) return;
      const e = joltAmp * Math.exp(-q * 28) * Math.sin(q * 68);
      jx += e * (i % 2 === 0 ? 1 : -0.7);
      jy += e * (i % 3 === 0 ? 0.8 : -0.5);
    });
    return [jx, jy];
  };
  plans.forEach((pl) => {
    const grain = fx.rand.range(0.55, 0.86);
    fx.shape(plankBoard, {
      name: 'planks',
      dur: DURATION,
      pos: (u: number): Vec2 => {
        const t = u * DURATION;
        const f = travelAt(t, pl);
        const s = endScale(t);
        const j = jolt(t);
        return [(pl.home[0] + pl.offset[0] * f + j[0]) * s, (pl.home[1] + pl.offset[1] * f + j[1]) * s];
      },
      rot: (u: number): number => pl.rot + pl.spin * travelAt(u * DURATION, pl),
      size: [
        (u: number): number => pl.halfW * endScale(u * DURATION),
        (u: number): number => pl.halfH * endScale(u * DURATION),
      ],
      color: pl.batten ? 'secondary' : 'primary',
      color2: pl.batten ? 'primary' : 'secondary',
      color3: 'accent', glow: 0,
      p: { grain },
    });
  });

  const radius = 0.095 * L;
  const halfWFull = radius / NAIL_GAUGE;
  const halfHFull = L / NAIL_SPAN;
  nails.forEach((n) => {
    const tAt = (u: number): number => n.launchAt + u * (DURATION - n.launchAt);
    const buryAt = (t: number): number => (t <= n.strike ? 0 : ease.outCubic(clamp01((t - n.strike) / DRIVE)));
    const rotAt = (t: number): number => {
      if (t >= n.strike) return n.angle;
      const q = clamp01((t - n.launchAt) / Math.max(1e-4, n.strike - n.launchAt));
      return n.angle + n.spin * (1 - q) * (1 - q);
    };
    const posAt = (t: number): Vec2 => {
      const s = endScale(t);
      if (t < n.strike) {
        const q = clamp01((t - n.launchAt) / Math.max(1e-4, n.strike - n.launchAt));
        const pe = calm ? ease.smooth(q) : ease.inCubic(q);
        const tipX = n.launch[0] + (n.target[0] - n.launch[0]) * pe;
        const tipY = n.launch[1] + (n.target[1] - n.launch[1]) * pe;
        const rot = rotAt(t);
        return [(tipX - Math.sin(rot) * 0.94 * halfHFull) * s, (tipY + Math.cos(rot) * 0.94 * halfHFull) * s];
      }
      const cut = lerp(NAIL_TIP_Y, NAIL_CUT_END, buryAt(t));
      const j = jolt(t);
      return [
        (n.target[0] - n.out[0] * cut * halfHFull + j[0]) * s,
        (n.target[1] - n.out[1] * cut * halfHFull + j[1]) * s,
      ];
    };
    fx.shape(steelNail, {
      name: 'nails',
      at: n.launchAt,
      dur: DURATION - n.launchAt,
      pos: (u: number): Vec2 => posAt(tAt(u)),
      rot: (u: number): number => rotAt(tAt(u)),
      size: [
        (u: number): number => halfWFull * endScale(tAt(u)),
        (u: number): number => halfHFull * endScale(tAt(u)),
      ],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { gauge: NAIL_GAUGE, bury: (u: number): number => buryAt(tAt(u)), gleam: n.gleam },
    });
  });

  // ---- 3. Impact debris at every nail head: sparks, wood chips and little sawdust puffs.
  nails.forEach((n) => {
    const dir = Math.atan2(n.out[1], n.out[0]);
    fx.sprites({
      name: 'sparks', at: n.strike, emit: 0.03,
      count: Math.max(1, Math.round(sparks * fx.intensity)),
      sprite: 'spark', from: { shape: 'point', at: n.target },
      dir, spread: 1.7, speed: [2.8 * k, 6.4 * k], drag: 4.2, gravity: 6.5,
      life: [0.14, 0.28], size: sparkSize, aspect: [1.5, 2.8],
      sizeOver: (u: number): number => 1 - u * u, velocityStretch: 0.45,
      alphaOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.sprites({
      name: 'chips', at: n.strike, emit: 0.04,
      count: Math.max(1, Math.round(chips * fx.intensity)),
      sprite: 'shard', from: { shape: 'point', at: n.target },
      dir, spread: 2.1, speed: [1.4 * k, 3.7 * k], drag: 1.6, gravity: 9.0,
      life: [0.3, 0.46], size: [0.085, 0.145], aspect: [1.7, 3.0], rot: [0, TAU], spin: [-9, 9],
      sizeOver: keys([0, 1], [0.6, 0.9], [1, 0]),
      alphaOver: keys([0, 1], [0.6, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.12,
    });
    fx.sprites({
      name: 'dust', at: n.strike, emit: 0.06,
      count: Math.max(1, Math.round(dust * fx.intensity)),
      sprite: 'puff', from: { shape: 'point', at: n.target },
      dir, spread: 2.4, speed: [0.4 * k, 1.15 * k], drag: 2.8, gravity: -0.2,
      life: [0.3, 0.46], size: [0.12 * puffSize, 0.24 * puffSize], aspect: [1, 1.35], rot: [0, Math.PI],
      sizeOver: keys([0, 0.16], [0.55, 1], [0.72, 1.18], [1, 0.08]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.72], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.3,
    });
  });

  // ---- 4. Impact glints: a brief starburst on top of every seated nail head.
  nails.forEach((n) => {
    const rot = fx.rand.angle();
    const at = n.strike + 0.005;
    const dur = 0.22;
    fx.shape(burst, {
      name: 'glints', at, dur, rot,
      pos: (u: number): Vec2 => {
        const t = at + u * dur;
        const s = endScale(t);
        const j = jolt(t);
        return [(n.target[0] + j[0]) * s, (n.target[1] + j[1]) * s];
      },
      size: (u: number): number => {
        const s = endScale(at + u * dur);
        const flash = (0.45 + 0.75 * ease.outCubic(u)) * Math.max(0, 1 - u * u);
        return 0.68 * (L / 0.66) * s * flash;
      },
      color: 'core', color2: 'accent', glow: 0.85,
      p: { spikes: 8, sharp: 2.0, inner: ramp(0.26, 0.1), jitter: 0.42 },
    });
  });

  // ---- Sound, feel and the moment the panel is fully fastened.
  fx.sound('whoosh', { at: 0.02, pitch: calm ? 0.55 : 0.62, volume: 0.26 });
  for (let b = 0; b < nBoards; b += 1) {
    fx.sound('hit', { at: 0.22 + 0.062 * b, pitch: 0.55 + 0.06 * b, volume: 0.16 });
  }
  for (let j = 0; j < nBattens; j += 1) {
    const at = nBattens === 1 ? 0.44 : 0.44 + 0.095 * j;
    fx.sound('pop', { at, pitch: 0.76 + 0.1 * j, volume: 0.46 });
    if (!calm) fx.feel({ at, shake: 0.06 });
  }
  nails.forEach((n, i) => {
    fx.sound('hit', { at: n.strike, pitch: 0.92 + 0.14 * (i % 3), volume: 0.5 / Math.sqrt(nails.length) });
  });
  const lastSeat = nails.length > 0 ? nails[nails.length - 1]!.strike + DRIVE : END;
  if (!calm) {
    fx.feel({ at: nails[0]?.strike ?? FIRST_STRIKE, shake: 0.04 });
    fx.feel({ at: lastSeat, shake: 0.09, hitstop: 14 });
  }
  fx.sound('pop', { at: lastSeat, pitch: 0.62, volume: 0.28 });
  fx.signal('fastened', lastSeat);
}

export default defineEffect({
  id: 'ambient.nails-fastening-planks',
  title: 'Nails fastening planks',
  category: 'ambient',
  use: 'Play where loose planks fly together into a panel and nails drive into their joints, as a crate or door is nailed shut.',
  find: {
    en: ['flying nails fastening planks', 'nails drive into planks', 'planks nailed together', 'wooden panel assembly', 'crate nailed shut', 'nail impact in wood'],
    zh: ['飞钉固定木板', '钉子钉入木板', '木板拼接钉牢', '木箱钉合', '飞钉钉木板'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 4.3,
  elemental: true,
  kind: 'debris',
  objects: ['planks'],
  params: {
    boards: { default: 3, min: 2, max: 3, about: 'Upright boards in the panel, rounded to a whole number.' },
    battens: { default: 2, min: 1, max: 2, about: 'Cross battens nailed across the face of the boards, rounded to a whole number.' },
    span: { default: 1, min: 0.72, max: 1.28, about: 'Half-width of the finished panel in units; every plank and batten scales with it.' },
    reach: { default: 1.15, min: 0.7, max: 1.7, about: 'How far the planks and nails fly in from, in units.' },
    nailLength: { default: 0.66, min: 0.5, max: 0.82, about: 'Length of each nail in units.' },
    stagger: { default: 0.16, min: 0.1, max: 0.22, about: 'Seconds between one nail striking the panel and the next.' },
    flight: { default: 0.42, min: 0.28, max: 0.56, about: 'Seconds a nail spends flying in before its head reaches the wood.' },
    chips: { default: 9, min: 3, max: 16, about: 'Wood chips knocked out of the planks at each nail impact.' },
    sparks: { default: 10, min: 3, max: 16, about: 'Bright sparks thrown from each nail head as it seats.' },
    dust: { default: 4, min: 1, max: 6, about: 'Sawdust puffs loosed around each nail impact.' },
  },
  variants: {
    oakPallet: {
      about: 'A warm oak pallet nailed together with plenty of chips and a bright crackle of sparks.',
      colors: ['#c98a4b', '#7a4b23', '#f5d29a', '#fff3d6'],
      params: { chips: 11, sparks: 9, nailLength: 0.6, stagger: 0.14 },
    },
    heavyCrate: {
      about: 'A wide, thickly braced crate panel driven shut by long nails in slow, heavy blows.',
      colors: ['#8f5a33', '#3c2414', '#e0a96d', '#ffe9c4'],
      speed: 0.85, shake: 1.6,
      params: { span: 1.2, nailLength: 0.7, reach: 1.7, stagger: 0.2, flight: 0.5, chips: 9, dust: 5 },
    },
    quickTack: {
      about: 'A small narrow board tacked fast with two boards, one batten and a quick rattle of short nails.',
      colors: ['#e2b06a', '#8a5a2c', '#fff0c8', '#fffbe8'],
      speed: 1.25,
      params: { boards: 2, battens: 1, span: 0.78, nailLength: 0.52, reach: 1.05, stagger: 0.1, flight: 0.28, chips: 3, sparks: 4, dust: 1 },
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});

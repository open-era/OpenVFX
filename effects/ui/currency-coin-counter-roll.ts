import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { brassCasing, coinCrest, odometerReels } from '../../shapes/ui-currency-coin-counter-roll.ts';

type Params =
  | 'digitSpacing'
  | 'rollSpeed'
  | 'settleBounce'
  | 'digits'
  | 'counterSize'
  | 'coinFlips'
  | 'sparks'
  | 'glints';

const DUR = 1.35;
const LOCK_AT = 0.62 * DUR;
const ROOM = 1.22;
const UP = Math.PI / 2;

/** Builds a rounded-rectangle casing outline matching brassCasing's corner ellipse. */
function casingOutline(hw: number, hh: number, rx: number, ry: number): Vec2[] {
  const pts: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - rx, hh - ry, 0],
    [-(hw - rx), hh - ry, Math.PI * 0.5],
    [-(hw - rx), -(hh - ry), Math.PI],
    [hw - rx, -(hh - ry), Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i < 4; i++) {
      const a = a0 + (i / 3) * (Math.PI * 0.5);
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
  }
  return pts;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const {
    digitSpacing: spacing,
    rollSpeed: rawRoll,
    settleBounce: rawBounce,
    digits: rawDigits,
    counterSize,
    coinFlips: rawFlips,
    sparks,
    glints,
  } = fx.p as Record<Params, number>;
  const S = counterSize * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const digits = Math.round(rawDigits);
  const bounce = calm ? 0.25 * rawBounce : rawBounce;
  const rollSpeed = calm ? 0.35 * rawRoll : rawRoll;
  const flips = calm ? 0 : Math.round(rawFlips);

  // Housing quad scales naturally with digit count and spacing so reels never crowd or clip
  const quadW = S * (0.76 + 0.26 * digits * (0.72 + 0.28 * spacing));
  const quadH = 1.16 * S;
  const lift = 0.85 * S;
  const drumY = lift - 0.14 * S;
  const badgeY = lift + 0.94 * S;
  const badgeQuad = 0.52 * S;
  const casingDepth = 0.52 * S;
  const casingHalfD = casingDepth * 0.5;
  const depthSpread = fx.rand.range(0.75, 1.05) * S;

  // Pop-in, hold through rolling and lock-in celebration, then shrink cleanly to 0 before DUR
  const drumDur = DUR * 0.9;
  const popScale = (u: number): number => {
    if (u < 0.1) return 0.22 + 0.78 * ease.outBack(u / 0.1);
    if (u < 0.78) return 1;
    const s = 1 - ease.inCubic((u - 0.78) / 0.22);
    return flat && s < 0.26 ? 0 : s;
  };
  // Subtle mechanical vertical thump each time a drum locks in across u = 0.22..0.62
  const recoil = (u: number): number => {
    if (calm) return 0;
    if (u < 0.2 || u > 0.78) return 0;
    const t = (u - 0.2) / 0.58;
    const wave = Math.sin(t * Math.PI * digits * 2);
    const lockKick = u > 0.62 ? Math.exp(-16 * (u - 0.62)) * Math.sin((u - 0.62) * 34) * 1.4 : 0;
    return 0.045 * bounce * (wave * 0.45 + lockKick);
  };
  const sheenSweep = (u: number): number => (u < 0.58 || u > 0.84 ? -1 : (u - 0.58) / 0.26);

  // ====================================================================
  // 1. LOCK RING & BACKGLOW: celebratory tally ring behind the odometer
  // ====================================================================
  const lockRingDur = 0.28;
  const ringReach = Math.max(quadW * 0.92, 1.45 * S);
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'lockRing', at: LOCK_AT, dur: 0.22,
      pos: [0, drumY + 0.15 * S, -casingHalfD - 0.12 * S], facing: 'upright',
      size: [quadW * 1.12, quadH * 1.35],
      color: 'accent', color2: 'core', glow: 0.9,
      alpha: keys([0, 0.35], [0.25, 0.48], [1, 0]),
      p: { power: 2.0 },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing', at: LOCK_AT, dur: lockRingDur,
      pos: [0, drumY + 0.15 * S, -casingHalfD - 0.08 * S], facing: 'upright',
      size: ringReach, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.36, 0.94, ease.outCubic), width: ramp(0.16 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing', at: LOCK_AT, dur: lockRingDur,
      pos: [0, drumY + 0.15 * S, -casingHalfD - 0.08 * S], facing: 'upright',
      size: ringReach * ROOM, color: 'accent', color2: 'core', glow: 1,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.34 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.13 / ROOM, 0.04 / ROOM, ease.out) },
    });
  }
  fx.light({
    name: 'lockRing', at: LOCK_AT, dur: 0.36, pos: [0, 0],
    color: 'accent', radius: 3.4 * S,
    intensity: keys([0, 1.4], [0.25, 0.9], [1, 0]),
  });

  // ====================================================================
  // 2. HOUSING: solid extruded brass odometer body behind the bevelled face
  // ====================================================================
  fx.mesh({
    name: 'housing', dur: drumDur,
    pos: [0, 0, drumY], size: popScale, fallback: 'none',
    geometry: {
      kind: 'extrude',
      outline: casingOutline(quadW * 0.86, quadH * 0.58, quadW * 0.12, quadH * 0.12),
      depth: casingDepth,
    },
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.18,
  });
  fx.shape(brassCasing, {
    name: 'housing', dur: drumDur,
    pos: [0, drumY, casingHalfD + 0.015 * S], facing: 'upright',
    size: [(u) => quadW * popScale(u), (u) => quadH * popScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
    p: { halfW: 0.86, halfH: 0.58, sheen: sheenSweep, recoil },
  });

  // ====================================================================
  // 3. REELS: staggered spinning cylindrical brass numeral drums
  // ====================================================================
  fx.shape(odometerReels, {
    name: 'reels', dur: drumDur,
    pos: [0, drumY, casingHalfD + 0.032 * S], facing: 'upright',
    size: [(u) => quadW * popScale(u), (u) => quadH * popScale(u)],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.28,
    p: {
      digits,
      bankW: 0.74,
      bankH: 0.42,
      spacing,
      rollSpeed,
      bounce,
      recoil,
    },
  });

  // ====================================================================
  // 4. COIN BADGE: stacked stamped currency crest discs spinning in depth
  // ====================================================================
  const badgePos = (zOff: number) => (u: number): [number, number, number] => {
    const hop = u < 0.64 ? 0.14 * bounce * Math.sin(u * Math.PI * 2.5) : 0.12 * bounce * Math.exp(-12 * (u - 0.64)) * Math.sin((u - 0.64) * 28);
    return [0, badgeY + hop * S, zOff];
  };
  const badgeTurn = (u: number): number => {
    if (flips === 0) return 0;
    if (u >= 0.64) return flips;
    return flips * ease.outCubic(u / 0.64);
  };
  const coinSlices: readonly (readonly [number, 'primary' | 'secondary', 'primary' | 'accent', 'accent' | 'core'])[] = [
    [-0.036 * S, 'secondary', 'primary', 'accent'],
    [0, 'secondary', 'accent', 'core'],
    [0.036 * S, 'primary', 'accent', 'core'],
  ];
  for (const [zOff, c1, c2, c3] of coinSlices) {
    fx.shape(coinCrest, {
      name: 'coinBadge', dur: drumDur,
      pos: badgePos(zOff), facing: 'upright',
      size: (u) => badgeQuad * popScale(u),
      color: c1, color2: c2, color3: c3, glow: zOff > 0 ? 0.45 : 0.15,
      p: {
        radius: 0.74,
        turn: badgeTurn,
        sheen: sheenSweep,
      },
    });
  }

  // ====================================================================
  // 5. SPARKS: metallic brass click-sparks kicking off the locking reels
  // ====================================================================
  if (sparks > 0) {
    // Rolling tick sparks during the staggered digit locks
    fx.sprites({
      name: 'sparks', at: 0.22 * DUR, sprite: 'spark',
      count: Math.max(3, sparks * 0.45) * n, emit: 0.36 * DUR,
      life: [0.22, 0.38],
      depthOffset: p => (p.r[3] - 0.5) * depthSpread + casingHalfD + 0.04 * S,
      from: { shape: 'box', w: quadW * 1.3, h: 0.12 * S, at: [0, drumY + quadH * 0.44] },
      dir: UP, spread: 1.8, speed: [1.4 * S, 2.8 * S],
      gravity: 5.4 * S, drag: 1.4,
      size: [0.055 * S, 0.09 * S], aspect: [2.2, 3.8],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.7, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    // Celebratory lock-in click burst right as the final digit settles
    fx.sprites({
      name: 'sparks', at: LOCK_AT, sprite: 'spark',
      count: Math.max(4, sparks * 0.55) * n, emit: 0.06,
      life: [0.2, 0.34],
      depthOffset: p => (p.r[3] - 0.5) * depthSpread + casingHalfD + 0.06 * S,
      from: { shape: 'box', w: quadW * 1.35, h: 0.2 * S, at: [0, drumY + quadH * 0.35] },
      dir: UP, spread: 2.3, speed: [1.9 * S, 3.6 * S],
      gravity: 5.6 * S, drag: 1.6,
      size: [0.06 * S, 0.095 * S], aspect: [2.3, 4.0],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.72, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }

  // ====================================================================
  // 6. GLINTS: buoyant currency star glints lifting off the locked drum
  // ====================================================================
  if (glints > 0) {
    fx.sprites({
      name: 'glints', at: LOCK_AT - 0.04, sprite: 'flare',
      count: glints * 0.6 * n, emit: 0.1,
      life: [0.22, 0.34],
      depthOffset: p => (p.r[3] - 0.5) * depthSpread * 1.1 + 0.14 * S,
      from: { shape: 'box', w: quadW * 1.45, h: quadH * 0.85, at: [0, drumY + 0.25 * S] },
      dir: UP, spread: 0.9, speed: [0.6 * S, 1.5 * S],
      gravity: -1.3 * S, drag: 0.8,
      size: [0.11 * S, 0.19 * S],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.72, 0.85], [1, 0]) : bump(0.3),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      spin: calm || pix ? 0 : [-3.5, 3.5],
      color: ['core', 'accent'], glow: 1,
    });
    fx.sprites({
      name: 'glints', at: LOCK_AT, sprite: 'mote',
      count: glints * 0.4 * n, emit: 0.08,
      life: [0.2, 0.32],
      depthOffset: p => (p.r[3] - 0.5) * depthSpread + 0.08 * S,
      from: { shape: 'box', w: quadW * 1.35, h: 0.3 * S, at: [0, badgeY] },
      dir: UP, spread: 1.2, speed: [0.8 * S, 1.8 * S],
      gravity: -1.1 * S, drag: 1.0,
      size: [0.065 * S, 0.11 * S],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.72, 0.85], [1, 0]) : bump(0.25),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['primary', 'secondary'], glow: 0.85,
    });
  }

  // ====================================================================
  // SOUND & CAMERA FEEL
  // ====================================================================
  fx.sound('coin', { at: 0.04, volume: 0.5, pitch: 0.92 });
  fx.sound('coin', { at: 0.34 * DUR, volume: 0.55, pitch: 1.05 });
  fx.sound('sparkle', { at: LOCK_AT, volume: 0.7, pitch: 1.15 });

  if (!calm) {
    fx.feel({ at: LOCK_AT, shake: 0.08 * Math.min(1.5, fx.p.settleBounce), zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'ui.currency-coin-counter-roll',
  title: 'Currency Coin Counter Roll',
  category: 'ui',
  kind: 'hud',
  objects: ['housing'],
  source: 'currency-coin-counter-roll/tarvan-brass-odometer',
  use: 'A mechanical brass odometer drum spins stamped numerals upward and locks each digit in sequence with a springy bounce, coin crest flip and click sparks; play over a wallet, currency HUD or payout readout.',
  find: {
    en: [
      'currency counter', 'coin counter', 'brass odometer', 'digit roll', 'score roll', 'tally counter',
      'money count', 'wallet readout', 'number drum', 'coin payout', 'hud counter', 'odometer spin',
    ],
    zh: ['货币计数器', '金币滚动', '黄铜里程表', '数字滚轮', '得分滚字', '结算跳数', '钱包计数', '金币统计'],
  },
  events: ['score.gain', 'pickup.coin', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  center: [0, 1.05],
  // At counterSize 1.6, digits 6, digitSpacing 1.75, housing width (~3.97) + lockRing + rising glints stay inside 5.0.
  extentMax: 5.0,
  elemental: true,
  params: {
    digitSpacing: {
      default: 1.0, min: 0.45, max: 1.75,
      about: 'Spacing between adjacent brass numeral drums, widening the odometer frame.',
    },
    rollSpeed: {
      default: 1.0, min: 0.4, max: 2.2,
      about: 'How fast the stamped numeral wheels spin before each locks into its window.',
    },
    settleBounce: {
      default: 1.0, min: 0.2, max: 2.0,
      about: 'Amplitude of each digit wheel bounce and housing recoil as numerals click into place.',
    },
    digits: {
      default: 4, min: 3, max: 6,
      about: 'Number of spinning brass numeral drums in the odometer row; rounded to a whole number.',
    },
    counterSize: {
      default: 1.0, min: 0.6, max: 1.6,
      about: 'Overall scale of the brass odometer housing, coin crest and burst in units.',
    },
    coinFlips: {
      default: 2, min: 1, max: 4,
      about: 'Full flips the stamped currency coin crest completes while the drums roll; rounded to a whole number.',
    },
    sparks: {
      default: 12, min: 0, max: 30,
      about: 'Metallic click-sparks thrown off the odometer as the digits lock in; 0 for none.',
    },
    glints: {
      default: 10, min: 0, max: 26,
      about: 'Currency star glints lifting off the locked brass counter; 0 for none.',
    },
  },
  variants: {
    tarvanBrass: {
      about: 'Classic burnished Tarvan gold and antique bronze odometer with crisp ivory numerals and lively brass sparks.',
      colors: ['#f5c242', '#7a4b1e', '#fff0a8'],
      params: { digits: 4, settleBounce: 1.25, sparks: 18 },
    },
    jackpotSix: {
      about: 'A wide six-drum high-roller tally in blazing gold and emerald with rapid spin, extra flips and a shower of glints.',
      colors: ['#ffd43b', '#1c7c54', '#72efdd'],
      params: { digits: 6, rollSpeed: 1.8, coinFlips: 4, sparks: 26, glints: 24, counterSize: 1.15 },
      volume: 1.25, shake: 1.5,
    },
    silverMint: {
      about: 'A cool silver-and-cobalt compact three-digit tally that rolls briskly with crisp glints and no click sparks.',
      colors: ['#90e0ef', '#3a506b', '#caf0f8'],
      speed: 1.25,
      params: { digits: 3, counterSize: 0.8, sparks: 0, glints: 16 },
      parts: { sparks: { off: true } },
    },
    quietTick: {
      about: 'A subtle, compact ledger roll with soft bounce and no coin crest or sparks, for routine small purchases.',
      params: { digits: 3, counterSize: 0.72, settleBounce: 0.4, sparks: 0, glints: 6 },
      parts: { coinBadge: { off: true }, sparks: { off: true } },
      volume: 0.55, shake: 0,
    },
    newYearRoll: {
      about: 'A midnight-blue and warm-gold four-digit New Year odometer whose year numerals spin upward and lock in with a bright shower of glints.',
      colors: ['#ffd75e', '#16224a', '#9ad8ff'],
      params: { digits: 4, digitSpacing: 1.1, rollSpeed: 0.75, settleBounce: 0.85, coinFlips: 1, counterSize: 1.08, sparks: 10, glints: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { bump, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { jammedCogHex } from '../../shapes/debuff-jammed-gear-cog-hex.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'turnAngle'
  | 'lockGlow'
  | 'ringWidth'
  | 'cogRadius'
  | 'toothCount'
  | 'tremble'
  | 'sparkRate'
  | 'dripRate';

const DOWN = -Math.PI / 2;
// 5/3 s = exact whole frames in stepped themes (25 at 15 fps toon, 20 at 12 fps pixel) so loops join cleanly.
const PERIOD = 5 / 3;
const GROW = 0.28;
const RELEASE = 0.50;
const ROOM = 1.22;

/**
 * Closing envelope over the release (0 at stop, 1 at end): jolts outward slightly as the hex snaps free,
 * then shrinks smoothly to 0 so flat themes show no faint grey ghost.
 */
function closeIn(e: number): number {
  if (e < 0.15) return 1 + 0.07 * ease.out(e / 0.15);
  return 1.07 * (1 - ease.in(Math.min(1, (e - 0.15) / 0.60)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const baseTurn = fx.p.turnAngle;
  const lockG = fx.p.lockGlow;
  const ringW = fx.p.ringWidth;
  const R = fx.p.cogRadius;
  const teeth = Math.round(fx.p.toothCount);
  const shakeAmt = calm ? fx.p.tremble * 0.25 : fx.p.tremble;
  const sRate = fx.p.sparkRate;
  const dRate = fx.p.dripRate;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const breathe = pulse(1);
  // Periodic straining tremble (0 at u=0 and u=1 so every loop repeats seamlessly without jumping).
  const strain = (u: number): number => {
    const burst = Math.sin(u * Math.PI);
    return Math.sin(u * TAU * 4) * burst * burst * 0.022 * shakeAmt;
  };
  const cogQuad = R * 1.48 * k;
  const cogPos: Vec2 = [0, 0.04];
  const shrinkOut = { size: keys([0, 1], [0.38, 0]) };
  const closeFlat = (e: number): number => (closeIn(e) < 0.22 ? 0 : closeIn(e));
  const closeAlpha = (e: number): number => ((flat ? closeFlat(e) : closeIn(e)) > 0.005 ? 1 : 0);

  // ---- 1. Jammed brass cog, meshing pinion & stationary hexagonal axle seal (`cog`).
  if (soft) {
    fx.shape(glow, {
      name: 'cog',
      at: GROW,
      pos: cogPos,
      size: cogQuad * (1.06 + 0.12 * lockG),
      color: 'secondary',
      color2: 'accent',
      glow: 0.75,
      alpha: (u) => (0.20 + 0.16 * lockG) * (0.78 + 0.22 * breathe(u)),
      p: { power: 1.8 },
      close: { size: closeIn },
    });
  }
  // Opening half-turn: the brass cog swings into baseTurn and jams hard at GROW, then hands off seamlessly to the loop.
  fx.shape(jammedCogHex, {
    name: 'cog',
    loop: false,
    dur: GROW,
    pos: cogPos,
    size: (u) => cogQuad * (0.30 + 0.70 * ease.outBack(u)),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.65,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      turn: (u) => baseTurn - 0.18 * (1 - ease.outCubic(u)),
      pinionTurn: (u) => 0.28 * (1 - ease.outCubic(u)),
      teeth,
      glow: (u) => lockG * (0.35 + 0.65 * ease.out(u)),
      ringW,
      solid: flat ? 1 : 0,
    },
  });
  // Sustained loop: teeth tremble against the stopped pinion while the hexagonal axle ring holds still.
  fx.shape(jammedCogHex, {
    name: 'cog',
    at: GROW,
    pos: cogPos,
    size: cogQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.65,
    alpha: 1,
    p: {
      turn: (u) => baseTurn + strain(u),
      pinionTurn: (u) => -strain(u) * 1.4,
      teeth,
      glow: (u) => lockG * (0.82 + 0.24 * breathe(u)),
      ringW,
      solid: flat ? 1 : 0,
    },
    close: flat ? { size: closeFlat } : { size: closeIn },
  });

  // ---- 2. Arcane hex pushback ring sealing the gear assembly (`lockRing`).
  const ringPeak = R * 1.24 * k;
  const axlePos: Vec2 = [-0.14 * cogQuad / 1.26, 0.04 - 0.10 * cogQuad / 1.26];
  // Opening cinch ring tightening onto the axle.
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      loop: false,
      dur: GROW * 1.25,
      pos: axlePos,
      size: ringPeak,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.92, 0.36, ease.outCubic),
        width: keys([0, 0.095 * chunk * ringW * 0.78], [0.75, 0.07 * chunk * ringW * 0.78], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      loop: false,
      dur: GROW * 1.25,
      pos: axlePos,
      size: ringPeak * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.22, 0.85], [1, 0]),
      p: {
        radius: ramp(0.90 / ROOM, 0.34 / ROOM, ease.outCubic),
        width: ramp((0.09 * ringW) / ROOM, (0.03 * ringW) / ROOM, ease.out),
        bloom: 0.85,
      },
    });
  }
  // Looping pushback pulse radiating from the sealed axle once per period.
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      at: GROW,
      pos: axlePos,
      size: ringPeak,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => 0.30 + 0.64 * ease.out(Math.max(0, (u - 0.22) / 0.78)),
        width: keys([0, 0], [0.22, 0], [0.30, 0.08 * chunk * ringW * 0.75], [0.90, 0]),
      },
      close: { size: closeFlat },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      at: GROW,
      pos: axlePos,
      size: ringPeak * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.85,
      alpha: keys([0, 0], [0.22, 0], [0.38, 0.42 + 0.30 * lockG], [1, 0]),
      p: {
        radius: (u) => (0.28 + 0.64 * ease.out(Math.max(0, (u - 0.22) / 0.78))) / ROOM,
        width: ramp((0.085 * ringW) / ROOM, (0.024 * ringW) / ROOM),
        bloom: 0.8,
      },
      close: { size: closeIn },
    });
  }
  // Stop release snap ring bursting free when the hex breaks.
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      when: 'stop',
      dur: RELEASE * 0.85,
      pos: axlePos,
      size: ringPeak * 1.12,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.32, 0.94, ease.outCubic),
        width: keys([0, 0.10 * chunk * ringW * 0.75], [0.4, 0.07 * chunk * ringW * 0.75], [0.92, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      when: 'stop',
      dur: RELEASE * 0.85,
      pos: axlePos,
      size: ringPeak * 1.12 * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: keys([0, 0], [0.18, 0.85], [1, 0]),
      p: {
        radius: ramp(0.32 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp((0.10 * ringW) / ROOM, (0.02 * ringW) / ROOM, ease.out),
        bloom: 0.9,
      },
    });
  }

  // ---- 3. Twin arcane hex clamp tether ribbons arcing tightly over the jammed axle (`hexArcs`).
  for (let side = -1; side <= 1; side += 2) {
    const arcR = R * 0.62 * k;
    const arcPath = (s: number, u: number): Vec2 => {
      const pinch = 1 - 0.08 * breathe(u) * lockG * 0.7;
      const a0 = (side > 0 ? 0.10 : 0.60) * TAU;
      const a = a0 + (s - 0.5) * 0.34 * TAU;
      const jitter = (calm ? 0 : 0.03 * shakeAmt) * Math.sin(s * Math.PI * 3 + u * TAU * 4) * Math.sin(s * Math.PI);
      const rad = arcR * (pinch + jitter);
      return [axlePos[0] + Math.cos(a) * rad, axlePos[1] + Math.sin(a) * rad];
    };
    const ribW = Math.max((0.048 + 0.036 * ringW) * (flat ? Math.max(1.15, chunk * 0.8) : 1), pix ? 0.085 : 0) * k;
    if (soft) {
      fx.ribbon({
        name: 'hexArcs',
        at: GROW,
        path: arcPath,
        width: (u) => ribW * (1.85 + 0.35 * lockG) * (0.82 + 0.22 * breathe(u)),
        taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
        color: ['accent', 'core', 'accent'],
        alpha: (u) => (0.28 + 0.22 * lockG) * (0.75 + 0.25 * breathe(u)),
        glow: 0.95,
        segments: 16,
        close: { size: closeIn, alpha: closeAlpha },
      });
    }
    fx.ribbon({
      name: 'hexArcs',
      at: GROW,
      path: arcPath,
      width: (u) => ribW * (0.85 + 0.18 * breathe(u)),
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['accent', 'core', 'accent'],
      alpha: 1,
      glow: 0.9,
      segments: 16,
      close: { size: flat ? closeFlat : closeIn, alpha: closeAlpha },
    });
  }

  // ---- 4. Hot grinding tooth sparks spitting from the locked pinion mesh (`sparks`, real gravity).
  const jamPos: Vec2 = [0.24 * cogQuad / 1.26, 0.04 + 0.21 * cogQuad / 1.26];
  if (sRate > 0) {
    fx.sprites({
      name: 'sparks',
      at: GROW * 0.6,
      sprite: 'spark',
      rate: sRate * fx.intensity,
      life: [0.34, 0.62],
      from: { shape: 'disc', r: R * 0.12, at: jamPos },
      dir: 0.55,
      spread: 1.55,
      speed: [1.0 + 0.40 * shakeAmt, 2.05 + 0.50 * shakeAmt],
      gravity: 3.6,
      drag: 1.0,
      size: [0.070, 0.115],
      aspect: [2.0, 3.4],
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.4], [0.15, 1], [0.8, 0.6], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: 1,
      close: shrinkOut,
    });
    // Crisp burst of freed sparks when the hex releases on stop.
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.min(14, Math.max(4, Math.round(sRate * 0.55))) * fx.intensity,
      emit: 0.08,
      life: [0.20, 0.30],
      from: { shape: 'disc', r: R * 0.20, at: jamPos },
      dir: 0.4,
      spread: TAU,
      speed: [1.3, 2.5],
      gravity: 3.2,
      drag: 1.5,
      size: [0.06, 0.10],
      aspect: [2.0, 3.2],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'primary', 'accent'],
      glow: 1,
    });
  }

  // ---- 5. Thick cursed bearing oil drips falling under real gravity from the jammed axle (`oilDrips`).
  fx.sprites({
    name: 'oilDrips',
    at: GROW * 0.5,
    sprite: 'drop',
    rate: dRate * fx.intensity,
    life: [0.50, 0.78],
    from: { shape: 'box', w: R * 0.82, h: R * 0.18, at: [axlePos[0], axlePos[1] - R * 0.32] },
    dir: DOWN,
    spread: 0.28,
    speed: [0.35, 0.75],
    gravity: 3.4,
    drag: 0.42,
    size: [0.092, 0.145],
    aspect: [1.2, 1.8],
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.4], [0.18, 1], [0.8, 0.72], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.10, 0.32),
    color: ['accent', 'core'],
    glow: 0.75,
    close: shrinkOut,
  });

  // ---- 6. Pulsing arcane axle-lock light (`light`).
  fx.light({
    name: 'light',
    at: GROW,
    pos: axlePos,
    color: 'accent',
    intensity: (u) => (0.48 + 0.42 * lockG) * (0.76 + 0.24 * breathe(u)),
    radius: R * 2.5 + 1,
  });
  fx.light({
    name: 'light',
    when: 'stop',
    dur: RELEASE * 0.8,
    pos: axlePos,
    color: 'accent',
    intensity: (u) => (0.65 + 0.35 * lockG) * bump(0.2)(u),
    radius: R * 2.8 + 1,
  });

  fx.feel({ at: GROW * 0.85, shake: 0.05, zoom: 0.02 });
  fx.sound('shield', { at: 0.04, volume: 0.48, pitch: 0.82 });
  fx.sound('zap', { when: 'stop', volume: 0.42, pitch: 1.18 });
}

export default defineEffect({
  id: 'debuff.jammed-gear-cog-hex',
  title: 'Jammed Gear Cog Hex',
  category: 'debuff',
  kind: 'orbit',
  objects: ['cog'],
  source: 'jammed-gear-cog-hex/jammed-cog-hex-half-turn',
  use: 'A brass cogwheel locks halfway through a turn as a glowing hexagonal seal clamps its axle while teeth shudder against a stopped pinion, spitting sparks and oil drips until stopped.',
  find: {
    en: [
      'jammed gear',
      'cog hex',
      'clockwork curse',
      'machine jinx',
      'locked cog',
      'gear jam',
      'axle seal',
      'mechanical debuff',
      'grinding sparks',
    ],
    zh: ['卡壳齿轮诅咒', '齿轮封印', '发条诅咒', '机械卡死', '轴心咒环', '摩擦火花'],
  },
  events: ['debuff.stun', 'debuff.slow', 'debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.5,
  center: [0, -0.05],
  // At max params (cogRadius 1.70, lockGlow 1.5, ringWidth 1.65, tremble 1.6), the gear assembly & release ring
  // reach ~2.85 from center and sparks/oil drips fall to ~3.4 from center.
  extentMax: 4.3,
  elemental: true,
  params: {
    turnAngle: {
      default: 0.25,
      min: 0,
      max: 0.5,
      about: 'Orientation where the brass cog jams during its half-turn, in turns (0 to 0.5).',
    },
    lockGlow: {
      default: 0.95,
      min: 0.25,
      max: 1.5,
      about: 'Brightness of the arcane hexagonal axle seal, clamping arcs and pushback pulse.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Thickness of the hexagonal axle-locking ring and arcane clamp bands.',
    },
    cogRadius: {
      default: 1.32,
      min: 0.85,
      max: 1.70,
      about: 'Radius of the jammed brass cog and pinion assembly, in units.',
    },
    toothCount: {
      default: 10,
      min: 6,
      max: 14,
      about: 'Number of teeth on the jammed brass cogwheel; rounded to a whole number.',
    },
    tremble: {
      default: 0.95,
      min: 0.25,
      max: 1.6,
      about: 'Strength of the cog teeth shuddering against the stopped pinion under hex pressure.',
    },
    sparkRate: {
      default: 14,
      min: 0,
      max: 28,
      about: 'Hot grinding sparks spitting per second from the locked gear teeth; 0 for none.',
    },
    dripRate: {
      default: 8,
      min: 2,
      max: 18,
      about: 'Cursed bearing oil drips falling per second under gravity from the jammed axle.',
    },
  },
  variants: {
    violetJinx: {
      about: 'Antique brass gear locked by a bright violet-magenta hex seal with thick clamp rings and steady grinding sparks.',
      colors: ['#f2b84b', '#52341c', '#c45cff'],
      params: { lockGlow: 1.2, ringWidth: 1.25, sparkRate: 18 },
    },
    overclockSeize: {
      about: 'High-strain fiery iron clockwork shuddering violently with fourteen fine teeth, heavy sparks and rapid oil drips.',
      colors: ['#ff8833', '#4d1f1c', '#ffe266'],
      speed: 1.3,
      params: { tremble: 1.5, sparkRate: 26, dripRate: 14, toothCount: 14 },
    },
    silentStall: {
      about: 'Cold steel clockwork frozen in stillness: pale frost-blue axle seal, eight broad teeth, soft tremble and zero sparks.',
      colors: ['#7fd4ff', '#24345c', '#d8f0ff'],
      speed: 0.78,
      params: { tremble: 0.35, lockGlow: 0.75, sparkRate: 0, toothCount: 8 },
    },
    hexSealOnly: {
      about: 'Pure emerald-gold arcane lock rings, tether arcs and oil drips with the brass cogwheel assembly switched off.',
      colors: ['#56f09e', '#1a4f40', '#ffe470'],
      params: { lockGlow: 1.35, ringWidth: 1.4, sparkRate: 20 },
      parts: { cog: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

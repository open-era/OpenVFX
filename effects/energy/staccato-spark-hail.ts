import { bump, defineEffect, ease, fade, fall, keys, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { boneWand, chanterBowl } from '../../shapes/energy-staccato-spark-hail.ts';

type Params =
  | 'tapRate'
  | 'flashSize'
  | 'bowlWidth'
  | 'wandLength'
  | 'sparksPerTap'
  | 'fanSpread'
  | 'sparkSpeed'
  | 'tallowEmbers';

const PERIOD = 2;
const OPEN = 0.22;
const RELEASE = 0.55;
const GONE_S = 0.42;
const LAND_S = 0.22;
const GONE_E = 0.76;
const ROOM = 1.22;
const STEP = 1 / 60;
const UP = Math.PI / 2;
const SPARK_GRAVITY = 6.2;

/** Spark shapes that look right when velocity-stretched; others stay unstretched. */
const STRETCHY = new Set<string>(['streak', 'triangle', 'drop', 'diamond', 'disc', 'glow', 'petal', 'smoke']);

interface HailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  r: number;
}

interface HailState {
  rng: Rng;
  sparks: HailSpark[];
  phase: number;
  lastKnock: number;
  opened: boolean;
  closed: boolean;
  t: number;
}

/**
 * Four-knock staccato phrase with a one-beat rest straddling the phrase boundary (5 beats total):
 * knocks land smoothly at beats 0.5, 1.5, 2.5, 3.5; beats 4.5..5.0 and 0.0..0.5 form the poised rest.
 * Because the phrase boundary (slot 0 / 5) sits in the quiet middle of the rest, looping is C1-continuous.
 */
function cadence(slotRaw: number, calm: boolean): { lift: number; flash: number; ringU: number; knockIdx: number } {
  const slot = ((slotRaw % 5) + 5) % 5;
  const maxLift = calm ? 0.14 : 0.34;
  // Shifted by 0.5 so active knocks occupy [0..4) and the rest occupies [4..5)
  const s = ((slot - 0.5) % 5 + 5) % 5;
  if (s < 4) {
    const kIdx = Math.floor(s);
    const f = s - kIdx;
    // Fast 0.06-beat rise then sharp staccato decay over 0.54 beats (no harsh 1-frame step)
    const flash = f < 0.06
      ? ease.out(f / 0.06)
      : f < 0.6
        ? (1 - (f - 0.06) / 0.54) ** 2.1
        : 0;
    const ringU = Math.min(1, f / 0.74);
    // Crisp rebound up to f=0.52, then snappy downstroke to strike at f=1.0
    const lift = f < 0.52
      ? maxLift * ease.outCubic(f / 0.52)
      : maxLift * (1 - ease.inCubic((f - 0.52) / 0.48));
    return { lift, flash, ringU, knockIdx: kIdx };
  }
  const f = s - 4;
  const lift = f < 0.32
    ? maxLift * ease.outCubic(f / 0.32)
    : f < 0.68
      ? maxLift
      : maxLift * (1 - ease.inCubic((f - 0.68) / 0.32));
  return { lift, flash: 0, ringU: 1, knockIdx: 3 };
}

/** Smooth scale-out close for the wooden bowl over the release, with zero flat-theme ghosts. */
function closeBody(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.16) return 1 + 0.04 * Math.sin((e / 0.16) * Math.PI);
    if (e >= GONE_E) return 0;
    const x = (e - 0.16) / (GONE_E - 0.16);
    const s = 1 - ease.inCubic(x);
    return flat && s < 0.22 ? 0 : s;
  };
}

/** Earlier close for the bone wand so it withdraws cleanly before the bowl shrinks away. */
function closeWand(flat: boolean): (e: number) => number {
  return (e) => {
    if (e >= 0.44) return 0;
    const s = 1 - ease.inCubic(e / 0.44);
    return flat && s < 0.24 ? 0 : s;
  };
}

/** Quick close for localized tip flashes and harmonic rings so they vanish well before the release ends. */
function closeQuick(flat: boolean): (e: number) => number {
  return (e) => {
    if (e >= 0.28) return 0;
    const s = 1 - ease.in(e / 0.28);
    return flat && s < 0.22 ? 0 : s;
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const stretchy = STRETCHY.has(fx.look.sprites.spark);

  const rate = calm ? Math.max(1.2, fx.p.tapRate * 0.55) : fx.p.tapRate;
  const flashSz = fx.p.flashSize * k;
  const W = fx.p.bowlWidth * k;
  const wandL = fx.p.wandLength * k;
  const sparksPerTap = fx.p.sparksPerTap;
  const fanSpread = fx.p.fanSpread;
  const sparkSpeed = fx.p.sparkSpeed;

  // Wooden bowl geometry anchored slightly left-of-centre to balance the angled bone wand
  const bowlX = -0.22 * k;
  const bowlY = -0.44 * k;
  const bowlHW = (W * 0.5) / 0.72;
  const bowlHH = bowlHW * 0.66;
  const rimY = bowlY + 0.24 * bowlHH;

  // Knock point on the right-hand lip of the wooden bowl rim
  const tipX = bowlX + 0.24 * W;
  const tipY = rimY + 0.02 * k;

  // Bone wand geometry: pivots from upper-right grip down onto [tipX, tipY]
  const baseAng = 0.56;
  const wandHW = (wandL * 0.5) / 0.82;
  const wandHH = wandHW * 0.36;
  const pivotX = tipX + wandL * Math.cos(baseAng);
  const pivotY = tipY + wandL * Math.sin(baseAng);

  const shut = closeBody(flat);
  const shutWand = closeWand(flat);
  const shutQuick = closeQuick(flat);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const introGrow = (u: number): number => 0.36 + 0.64 * ease.outBack(u);
  const introAlpha = flat ? 1 : fade(0.08, 0);

  const phraseDur = 5 / rate;

  // ====================================================================
  // 1. RITUAL BOWL: carved wooden bowl with inlaid runes & flashing lip
  // ====================================================================
  fx.shape(chanterBowl, {
    name: 'ritualBowl', loop: false, dur: OPEN,
    pos: [bowlX, bowlY],
    size: [(u) => bowlHW * introGrow(u), (u) => bowlHH * introGrow(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.32,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { rimFlash: 0.45, glow: 1.0 },
  });
  fx.shape(chanterBowl, {
    name: 'ritualBowl', at: OPEN, dur: phraseDur,
    pos: [bowlX, bowlY],
    size: [bowlHW, bowlHH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.34,
    p: {
      rimFlash: (u) => cadence(u * 5, calm).flash * 1.15,
      glow: Math.min(1.8, 0.7 + 0.45 * fx.p.flashSize),
    },
    close: { size: shut },
  });

  // ====================================================================
  // 2. BONE WAND: carved bone ritual wand tapping the bowl rim in 4-knock runs
  // ====================================================================
  const wandPos = (u: number): [number, number] => {
    const ang = baseAng - cadence(u * 5, calm).lift;
    return [pivotX - (wandL * 0.5) * Math.cos(ang), pivotY - (wandL * 0.5) * Math.sin(ang)];
  };
  const wandRot = (u: number): number => baseAng - cadence(u * 5, calm).lift;

  fx.shape(boneWand, {
    name: 'boneWand', loop: false, dur: OPEN,
    pos: (u) => {
      const g = introGrow(u);
      const maxLift = calm ? 0.14 : 0.34;
      const ang = baseAng - maxLift * ease.outCubic(u);
      const targetX = pivotX - (wandL * 0.5) * Math.cos(ang);
      const targetY = pivotY - (wandL * 0.5) * Math.sin(ang);
      return [bowlX + (targetX - bowlX) * g, bowlY + (targetY - bowlY) * g];
    },
    size: [(u) => wandHW * introGrow(u), (u) => wandHH * introGrow(u)],
    rot: (u) => baseAng - (calm ? 0.14 : 0.34) * ease.outCubic(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.42,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { tipGlow: 0.35, glow: 1.0 },
  });
  fx.shape(boneWand, {
    name: 'boneWand', at: OPEN, dur: phraseDur,
    pos: wandPos,
    size: [wandHW, wandHH],
    rot: wandRot,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.46,
    p: {
      tipGlow: (u) => cadence(u * 5, calm).flash * 1.35,
      glow: Math.min(1.8, 0.7 + 0.45 * fx.p.flashSize),
    },
    close: { size: shutWand },
  });

  // ====================================================================
  // 3. TAP FLASH: crisp white-hot starburst thrown from the wand tip on every knock
  // ====================================================================
  const flashRad = 0.64 * flashSz;
  fx.shape(burst, {
    name: 'tapFlash', at: OPEN, dur: phraseDur,
    pos: [tipX, tipY],
    size: (u) => {
      const fl = cadence(u * 5, calm).flash;
      if (flat && fl < 0.16) return 0;
      return flashRad * (0.28 + 0.92 * Math.sqrt(fl));
    },
    rot: (u) => cadence(u * 5, calm).knockIdx * 0.65 + 0.2,
    color: 'accent', color2: 'core', glow: 1.0,
    alpha: (u) => {
      const fl = cadence(u * 5, calm).flash;
      return flat ? (fl < 0.16 ? 0 : 1) : Math.min(1, fl * 1.2);
    },
    p: { spikes: 6, sharp: 3.1, inner: 0.34 },
    close: { alpha: shutQuick, size: shutQuick },
  });
  fx.light({
    name: 'tapFlash', at: OPEN, dur: phraseDur, pos: [tipX, tipY],
    color: 'accent',
    intensity: (u) => (0.25 + 1.2 * cadence(u * 5, calm).flash) * fx.p.flashSize,
    radius: 1.75 * flashSz + W * 0.45,
    close: { alpha: keys([0, 1], [0.4, 0]) },
  });

  // ====================================================================
  // 4. RIM WAVE: harmonic shock-ring rippling outward from the struck rim
  // ====================================================================
  const waveQuad = Math.max(0.62 * flashSz, W * 0.5);
  if (flat) {
    fx.shape(solidRing, {
      name: 'rimWave', at: OPEN, dur: phraseDur,
      pos: [tipX, tipY],
      size: (u) => {
        const ru = cadence(u * 5, calm).ringU;
        return ru >= 0.86 ? 0 : waveQuad;
      },
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: (u) => 0.16 + 0.74 * ease.outCubic(cadence(u * 5, calm).ringU),
        width: (u) => {
          const ru = cadence(u * 5, calm).ringU;
          return ru >= 0.86 ? 0 : 0.14 * Math.sqrt(chunk) * (1 - ru / 0.86);
        },
      },
      close: { size: shutQuick },
    });
    fx.shape(solidRing, {
      name: 'rimWave', when: 'stop', dur: 0.3,
      pos: [bowlX, rimY],
      size: W * 0.62, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.24, 0.92, ease.outCubic), width: ramp(0.12 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'rimWave', at: OPEN, dur: phraseDur,
      pos: [tipX, tipY],
      size: waveQuad * ROOM, color: 'primary', color2: 'core', glow: 0.85,
      alpha: (u) => {
        const ru = cadence(u * 5, calm).ringU;
        return ru >= 0.95 ? 0 : (1 - ease.out(ru)) * 0.88;
      },
      p: {
        radius: (u) => (0.16 + 0.76 * ease.outCubic(cadence(u * 5, calm).ringU)) / ROOM,
        width: (u) => (0.11 * (1 - 0.65 * cadence(u * 5, calm).ringU)) / ROOM,
      },
      close: { alpha: shutQuick, size: shutQuick },
    });
    fx.shape(ring, {
      name: 'rimWave', when: 'stop', dur: 0.32,
      pos: [bowlX, rimY],
      size: W * 0.62 * ROOM, color: 'accent', color2: 'core', glow: 0.85,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.24 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0.03 / ROOM, ease.out) },
    });
  }

  // ====================================================================
  // 5. SPARK HAIL: reactive physics sim firing crisp spark fans on every knock
  // ====================================================================
  const simSeed = fx.rand.int(0x7fffffff);
  const emitKnock = (s: HailState, io: SimIo, countScale: number): void => {
    const rng = s.rng;
    const liveFlash = Math.max(0.35, Math.min(2.5, io.input('flashSize', fx.p.flashSize)));
    const count = Math.max(2, Math.round(sparksPerTap * countScale * io.intensity * io.density));
    const spread = calm ? fanSpread * 0.72 : fanSpread;
    const room = Math.max(0, 180 - s.sparks.length);
    const emitCount = Math.min(count, room);
    for (let i = 0; i < emitCount; i += 1) {
      const frac = emitCount > 1 ? i / (emitCount - 1) - 0.5 : 0;
      // Fan centred slightly upward-left off the right bowl lip so sparks crown the whole bowl
      const jitter = rng.range(-0.14, 0.14);
      const ang = UP + 0.22 + frac * spread + jitter;
      const spd = sparkSpeed * rng.range(0.72, 1.24) * (calm ? 0.72 : 1) * (0.8 + 0.22 * liveFlash);
      const life = rng.range(0.34, 0.58);
      const sx = tipX + rng.range(-0.08, 0.08) * W;
      const sy = tipY + rng.range(-0.02, 0.04) * W;
      s.sparks.push({
        x: sx,
        y: io.floor ? Math.max(io.floor.y + 0.01, sy) : sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        age: 0,
        life,
        size: rng.range(0.075, 0.125) * (0.8 + 0.22 * liveFlash),
        r: rng.next(),
      });
    }
  };

  const initSim = (): HailState => ({
    rng: new Rng(simSeed),
    sparks: [],
    phase: 0,
    lastKnock: -1,
    opened: false,
    closed: false,
    t: 0,
  });

  const stepSim = (s: HailState, dt: number, t: number, _rng: unknown, io: SimIo): void => {
    s.t = t + dt;
    const liveRate = Math.max(0.8, Math.min(12, io.input('tapRate', rate)));
    if (!s.opened) {
      s.opened = true;
      emitKnock(s, io, 0.85);
      s.lastKnock = 0;
    }
    if (io.stopped && !s.closed) {
      s.closed = true;
      emitKnock(s, io, 1.1);
    }
    if (!io.stopped && t >= OPEN) {
      s.phase += liveRate * dt;
      const idx = Math.floor(s.phase - 0.5);
      if (idx >= 0 && idx > s.lastKnock) {
        s.lastKnock = idx;
        if (idx % 5 < 4) {
          emitKnock(s, io, 1.0);
        }
      }
    }
    const fallG = SPARK_GRAVITY * io.gravity;
    const drag = Math.max(0, 1 - 1.05 * dt);
    for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
      const p = s.sparks[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        s.sparks.splice(i, 1);
      } else {
        p.vx = (p.vx + io.wind * dt) * drag;
        p.vy = (p.vy - fallG * dt) * drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (io.floor && p.y < io.floor.y) {
          p.y = io.floor.y;
          if (p.vy < -0.25) p.vx *= 1 - io.floor.friction;
          p.vy = p.vy < 0 ? -p.vy * io.floor.bounce : p.vy;
        }
      }
    }
  };

  const simLeft = (io: SimIo): number =>
    !io.stopped ? 1 : Math.max(0, Math.min(1, (GONE_S - io.sinceStop) / (GONE_S - LAND_S)));

  const drawSim = (s: HailState, pen: Pen, lt: number, io: SimIo): void => {
    const gone = simLeft(io);
    if (gone <= 0) return;
    const since = Math.max(0, Math.min(STEP, lt - s.t));
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const p of s.sparks) {
      const u = Math.min(1, p.age / p.life);
      const x = p.x + p.vx * since;
      const y = Math.max(floorY, p.y + p.vy * since);
      const speed = Math.hypot(p.vx, p.vy);
      const rot = Math.atan2(p.vy, p.vx);
      const env = (1 - u) * gone;
      if (env > 0.01) {
        // Colour cools across life: core -> accent -> primary -> secondary
        const role: Role = u < 0.22 ? 'core' : u < 0.55 ? 'accent' : u < 0.82 ? 'primary' : 'secondary';
        if (soft) {
          pen.mark({
            x, y,
            size: p.size * (2.6 + 0.8 * (1 - u)) * gone,
            sprite: 'glow', color: u < 0.5 ? 'accent' : 'primary',
            alpha: 0.52 * env, glow: 0.9, rand: p.r,
          });
          pen.mark({
            x, y,
            size: p.size * (0.45 + 0.65 * (1 - u)) * gone,
            aspect: stretchy ? Math.min(3.8, 1.3 + speed * 0.65) : 1,
            rot, sprite: 'spark', color: role,
            alpha: Math.min(1, 1.1 * env), glow: 1.0, rand: p.r,
          });
        } else if (pix) {
          const sz = p.size * (0.95 * Math.sqrt(1 - u)) * gone;
          if (sz > 0.018) {
            pen.mark({ x, y, size: sz, sprite: 'mote', color: role, alpha: 1, glow: 0, rand: p.r });
          }
        } else {
          const sz = p.size * (1.05 * Math.sqrt(1 - u)) * gone;
          if (sz > 0.015) {
            pen.mark({
              x, y, size: sz,
              aspect: stretchy ? Math.min(2.6, 1.15 + speed * 0.38) : 1,
              rot, sprite: 'spark', color: role, alpha: 1, glow: 0, rand: p.r,
            });
          }
        }
      }
    }
  };

  fx.sim<HailState>({
    name: 'sparkHail',
    init: initSim,
    step: stepSim,
    draw: drawSim,
  });

  // ====================================================================
  // 6. TALLOW EMBERS: warm candle-like embers rising gently from the bowl
  // ====================================================================
  if (fx.p.tallowEmbers > 0) {
    fx.sprites({
      name: 'tallowEmbers', at: OPEN, sprite: 'mote',
      rate: fx.p.tallowEmbers * n,
      life: [0.55, 0.9],
      from: { shape: 'box', w: W * 0.62, h: 0.1, at: [bowlX, rimY + 0.04] },
      dir: UP, spread: 0.9, speed: [0.22, 0.58],
      // Buoyant tallow embers drift gently upward (scaled by io.gravity)
      gravity: -1.2, drag: 0.8,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.3 },
      size: [0.055, 0.095],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.72, 0.85], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      close: shrinkOut,
    });
  }

  // ====================================================================
  // SOUND & SUBTLE FEEL
  // ====================================================================
  fx.sound('pop', { volume: 0.52, pitch: 1.35 });
  fx.sound('charge', { loop: true, volume: 0.16, pitch: 1.25 });
  fx.sound('sparkle', { when: 'stop', volume: 0.5, pitch: 1.15 });

  if (!calm) {
    fx.feel({ zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'energy.staccato-spark-hail',
  title: 'Staccato Spark Hail',
  category: 'energy',
  source: 'staccato-spark-hail/tallow-chanter-tap-flash',
  use: 'A carved bone wand taps a ritual wooden bowl in crisp four-knock staccato runs, throwing bright flashes and fanning spark hail off the rim; place on a chanter, ritual altar or rhythmic caster.',
  find: {
    en: [
      'staccato sparks', 'wand tap', 'ritual bowl', 'chanter flash', 'spark hail', 'knock flash',
      'bone wand', 'wooden bowl', 'rhythm sparks', 'tallow chanter', 'cadence burst', 'rim sparks',
    ],
    zh: ['断奏火花', '法杖敲击', '仪式木碗', '吟唱闪光', '火花雨', '节拍火花', '骨杖敲碗', '灵光迸溅'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.8,
  // Measured max reach is ~2.34 at parameter extremes; 2.8 keeps sheets full with safe headroom.
  extentMax: 2.8,
  elemental: true,
  params: {
    tapRate: {
      default: 4, min: 1.5, max: 8,
      about: 'Staccato wand knocks per second during active chanting; can also be driven live with handle.set("tapRate", n).',
    },
    flashSize: {
      default: 1.0, min: 0.45, max: 1.85,
      about: 'Scale of the bright knock flash starburst thrown from the wand tip; live-drivable with handle.set("flashSize", n).',
    },
    bowlWidth: {
      default: 1.65, min: 1.0, max: 2.5,
      about: 'Width of the carved wooden ritual bowl below the wand, in units.',
    },
    wandLength: {
      default: 1.35, min: 0.85, max: 2.0,
      about: 'Length of the carved bone wand tapping the bowl rim, in units.',
    },
    sparksPerTap: {
      default: 10, min: 4, max: 20,
      about: 'Number of bright sparks fanned outward from the bowl rim on each knock.',
    },
    fanSpread: {
      default: 1.85, min: 0.75, max: 2.6,
      about: 'Angular spread of the spark hail fan thrown off the bowl rim, in radians.',
    },
    sparkSpeed: {
      default: 3.2, min: 1.6, max: 4.8,
      about: 'Outward launch speed of the fanned rim sparks, in units per second.',
    },
    tallowEmbers: {
      default: 9, min: 0, max: 24,
      about: 'Soft tallow-candle embers drifting gently upward from the bowl per second; 0 for none.',
    },
  },
  variants: {
    rapidChant: {
      about: 'Urgent fast-cadence staccato chanting with rapid knocks, wide bright flashes and a dense shower of rim sparks.',
      colors: ['#f5ebe0', '#6b3e26', '#ffd166'],
      params: { tapRate: 7, flashSize: 1.45, sparksPerTap: 16, sparkSpeed: 4.1 },
    },
    frostBellRite: {
      about: 'Cool silver-and-ice chime knocks on a slate-blue bowl with wide crystalline spark fans and rising motes.',
      colors: ['#bde0fe', '#3a506b', '#80ffdb'],
      params: { tapRate: 3, flashSize: 1.35, fanSpread: 2.45, tallowEmbers: 16 },
    },
    emberForgeTap: {
      about: 'Heavy smith-chanter cadence on a broad dark bowl throwing fierce amber-crimson spark hail.',
      colors: ['#ffb703', '#7f2b14', '#ff4d6d'],
      speed: 0.8,
      params: { bowlWidth: 2.25, wandLength: 1.75, sparkSpeed: 4.4, sparksPerTap: 18 },
    },
    quietVigil: {
      about: 'Compact slow meditative knocks on a small bowl with tallow embers and rim wave rings switched off.',
      params: { tapRate: 2, bowlWidth: 1.15, wandLength: 0.95, flashSize: 0.65, tallowEmbers: 0 },
      parts: { tallowEmbers: { off: true }, rimWave: { off: true } },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

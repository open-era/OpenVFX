import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { eggHalf } from '../../shapes/eggshell-confetti-hatch.ts';

type Params =
  | 'count'
  | 'height'
  | 'spread'
  | 'size'
  | 'split'
  | 'puff'
  | 'flutter'
  | 'streamers'
  | 'glints';

const UP = Math.PI / 2;
const DUR = 2.6;
const SPLIT_T = 0.22;

// All festive paper roles are reached by whole-effect and per-part recolouring.
const CONFETTI_ROLES: readonly { role: Role; share: number; glow: number }[] = [
  { role: 'primary', share: 0.28, glow: 0.78 },
  { role: 'secondary', share: 0.26, glow: 0.78 },
  { role: 'accent', share: 0.26, glow: 0.8 },
  { role: 'core', share: 0.2, glow: 0.9 },
];

const STREAMER_ROLES: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];

const GLINT_PAIRS: readonly { pair: readonly [Role, Role]; share: number }[] = [
  { pair: ['core', 'accent'], share: 0.4 },
  { pair: ['core', 'primary'], share: 0.3 },
  { pair: ['core', 'secondary'], share: 0.3 },
];

/** Shared builder for normal and reduced-motion plays; `calm` keeps the same hatch with less spin and sway. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = fx.p.count;
  const height = fx.p.height;
  const spread = fx.p.spread;
  const sz = fx.p.size;
  const split = fx.p.split;
  const puffAmt = fx.p.puff;
  const fl = fx.p.flutter * (calm ? 0.3 : 1);
  const streamerCount = Math.round(fx.p.streamers);
  const glintAmt = fx.p.glints;

  const n = fx.intensity;
  const k = Math.sqrt(n);
  const R = 0.94 * (0.8 + 0.2 * k);
  const EYE = 0.78 * R;
  const H = height;
  const S = spread;
  const pk = 0.6 + 0.4 * puffAmt;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const paperScale = sz / (1 + 0.56 * (fx.look.chunk - 1));
  const paperGravity = 5.0 * (0.62 + 0.38 * H);
  const minFace = pixel ? 0.46 : fx.look.outline > 0 ? 0.4 : 0.3;

  // ---- 1. Airy puff billowing up behind the open shell, carrying paper fluff.
  const puffCount = Math.max(1, Math.round(14 * puffAmt * n));
  fx.sprites({
    name: 'puff', at: SPLIT_T, sprite: 'puff', count: puffCount,
    emit: calm ? 0.12 : 0.08, life: [0.32, 0.68],
    from: { shape: 'disc', r: 0.2 * R * pk, at: [0, EYE] },
    dir: UP, spread: 2.8, speed: [1.0 * pk, 3.2 * pk], drag: 4.2, gravity: -0.8,
    size: [0.1 * pk, 0.21 * pk], sizeOver: ramp(0.5, 1.5, ease.outCubic),
    rot: [0, TAU], spin: calm ? [-0.4, 0.4] : [-0.9, 0.9],
    color: 'accent', alpha: flat ? 1 : 0.82,
    alphaOver: flat ? keys([0, 1], [0.72, 1], [0.96, 0]) : fade(0.08, 0.42),
    glow: 0.4,
  });

  // ---- 2. Eggshell halves: a jagged crack races across the shell, then the cap pops off and tumbles to rest.
  const shrink = keys([0, 1], [0.8, 1], [0.93, 0.22], [0.985, 0]);
  const crackCurve = (u: number): number => ease.out(clamp01((u * DUR) / 0.2));
  const seamCurve = keys([0, 0], [0.006, 1], [0.085, 1], [0.17, 0]);
  const tremble = (t: number): number => (t < SPLIT_T ? 0.016 * Math.sin(t * 62) * clamp01(t / 0.12) : 0);
  const shellPaint = { color: 'primary', color2: 'secondary', color3: 'core' } as const;

  fx.shape(eggHalf, {
    name: 'shell', at: 0, dur: DUR, ...shellPaint,
    size: (u) => R * shrink(u),
    pos: (u) => [0, EYE * shrink(u)],
    rot: (u) => {
      const t = u * DUR;
      const pop = ease.outCubic(clamp01((t - SPLIT_T) / 0.28));
      const rock = t > SPLIT_T ? 0.1 * split * pop * Math.sin((t - SPLIT_T) * 15) * Math.exp(-(t - SPLIT_T) * 2.8) : 0;
      return tremble(t) - 0.05 * split * pop + rock;
    },
    p: { top: 0, crack: crackCurve, seam: seamCurve, teeth: 4.2 },
  });

  fx.shape(eggHalf, {
    name: 'shell', at: 0, dur: DUR, ...shellPaint,
    size: (u) => R * shrink(u),
    pos: (u) => {
      const t = u * DUR;
      const rise = ease.outCubic(clamp01((t - SPLIT_T) / 0.34));
      const drop = ease.in(clamp01((t - 0.58) / 1.04));
      const riseH = (1.15 * split + 0.1) * R;
      const apex = EYE + riseH;
      const land = (0.42 + 0.08 * split) * R;
      const landX = (0.62 + 0.72 * split) * R;
      return [landX * ease.outCubic(clamp01((t - SPLIT_T) / 1.33)), EYE + riseH * rise + (land - apex) * drop];
    },
    rot: (u) => {
      const t = u * DUR;
      return tremble(t) - 0.85 * split * ease.outCubic(clamp01((t - SPLIT_T) / 1.38));
    },
    p: { top: 1, crack: crackCurve, seam: seamCurve, teeth: 4.2 },
  });

  // ---- 3. Split pop: flash burst, expanding ring and a short warm light at the mouth of the broken shell.
  const popSize = R * (0.75 + 0.35 * pk);
  if (flat) {
    fx.shape(solidRing, {
      name: 'pop', at: SPLIT_T, dur: 0.28, pos: [0, EYE], size: popSize * 1.2,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.2, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'pop', at: SPLIT_T, dur: 0.3, pos: [0, EYE], size: popSize * 1.2,
      color: 'accent', color2: 'core', glow: 0.9, alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
    });
  }
  fx.shape(burst, {
    name: 'pop', at: SPLIT_T, dur: 0.15, pos: [0, EYE],
    size: ramp(popSize * 0.35, popSize * 1.0, ease.outExpo),
    rot: fx.rand.angle(), color: 'core', color2: 'accent', glow: 0.95,
    alpha: flat ? 1 : fall(0.25, ease.out),
    p: { spikes: 8, sharp: 1.7, inner: ramp(0.36, 0.04, ease.out), jitter: 0.5 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pop', at: SPLIT_T, dur: 0.22, pos: [0, EYE], size: [popSize * 1.05, popSize * 1.25],
      color: 'core', color2: 'primary', glow: 1, alpha: keys([0, 0.9], [0.15, 0.55], [1, 0]), p: { power: 1.8 },
    });
  }

  fx.light({
    name: 'pop', at: SPLIT_T, dur: 0.45, pos: [0, EYE], color: 'core', radius: 4.0 * pk * k,
    intensity: keys([0, 0], [0.06, calm ? 1.0 : 1.8], [1, 0]),
  });
  if (!calm) {
    fx.feel({ at: SPLIT_T, shake: 0.14 * Math.min(1.5, 0.5 + 0.5 * pk), zoom: 0.02 });
  }

  // ---- 4. Confetti paper bits: pop out of the mouth in a wide upward puff, then flutter down.
  const tumble = (p: Particle): void => {
    const open = ease.smooth(clamp01((p.age - 0.08) / 0.36));
    if (calm) {
      const sway = Math.sin(p.age * (2.6 + p.r[2] * 2.2) + p.r[1] * TAU);
      p.rot = (p.r[0] - 0.5) * 0.9 + sway * 0.22 * fl * open;
    } else {
      const face = Math.abs(Math.cos(p.age * (5.8 + p.r[1] * 5.6) * (0.25 + 0.75 * fl) + p.r[0] * TAU));
      const wf = minFace + (1 - minFace) * face;
      p.size *= wf;
      p.aspect /= wf;
      if (soft) {
        const glint = face * face;
        p.glow = Math.min(1, p.glow + 0.24 * glint * fx.look.glow);
      }
      const sway = Math.sin(p.age * (2.8 + p.r[2] * 2.4) + p.r[1] * TAU);
      p.rot += sway * 0.42 * fl * open;
    }
    // Fade or shrink out at the ground line so no bit settles as a ghost past the last frame.
    if (p.age > 0.34 && p.y < 0.38) {
      const rest = clamp01((p.y + 0.02) / 0.4);
      if (flat) {
        p.size *= rest;
        if (rest < 0.12) p.alpha = 0;
      } else {
        p.alpha *= ease.smooth(rest);
      }
    }
  };

  const totalBits = count * n;
  const coneSpread = 1.12 * S;
  const paperAlpha = flat ? keys([0, 1], [0.85, 1], [1, 0]) : fade(0.02, 0.22);
  const paperSizeCurve = keys([0, 0.55], [0.05, 1], [0.88, 1], [1, flat ? 0 : 0.75]);

  for (const band of CONFETTI_ROLES) {
    const bandCount = totalBits * band.share;
    if (bandCount >= 0.5) {
      fx.sprites({
        name: 'confetti', at: SPLIT_T, sprite: 'square', count: bandCount,
        emit: calm ? 0.12 : 0.07, life: [1.65, 2.34],
        from: { shape: 'disc', r: 0.2 * R, at: [0, EYE] },
        dir: UP, spread: coneSpread, speed: [5.8 * H, 12.0 * H],
        drag: 3.0, gravity: paperGravity,
        size: [0.07 * paperScale, 0.12 * paperScale], sizeOver: paperSizeCurve,
        aspect: [1.5, 2.2], rot: [0, TAU], spin: calm ? [-0.5, 0.5] : [-2.6, 2.6],
        wobble: fl > 0 ? { amp: 0.045 * fl, freq: 1.6 } : undefined,
        color: band.role, alpha: 1, alphaOver: paperAlpha, glow: band.glow, each: tumble,
      });
    }
  }

  // ---- 5. Curling paper streamers weaving up through the puff.
  const ribbonWidth = (soft ? 0.105 : 0.085 + 0.012 * (fx.look.chunk - 1)) * (0.6 + 0.4 * sz);
  const ribbonSegments = pixel ? 18 : 26;
  const gx = fx.look.wind;
  const gy = -4.6 * (0.62 + 0.38 * H) * fx.look.gravity + fx.look.lift;

  for (let i = 0; i < streamerCount; i += 1) {
    const frac = streamerCount > 1 ? i / (streamerCount - 1) - 0.5 : 0;
    const ang = UP + (frac * 0.96 + (fx.rand.next() - 0.5) * 0.14) * S;
    const spd = (5.6 + fx.rand.next() * 3.4) * H;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;
    const dirX = Math.cos(ang);
    const dirY = Math.sin(ang);
    const drag = 2.9;
    const dur = Math.min(2.05, Math.max(1.25, 1.0 + (spd / (drag * 4.6)) * 0.9 + fx.rand.next() * 0.3));
    const startAt = SPLIT_T + i * 0.012;
    const len = (0.95 + fx.rand.next() * 0.4) * (0.6 + 0.4 * H) * R;
    const curls = 1.25 + fx.rand.next() * 0.65;
    const phase0 = fx.rand.angle();
    const spinDir = fx.rand.sign();
    const role = STREAMER_ROLES[i % STREAMER_ROLES.length]!;

    fx.ribbon({
      name: 'streamers', at: startAt, dur, segments: ribbonSegments,
      color: role === 'core' ? ['accent', 'core'] : [role, 'core'],
      glow: soft ? 0.72 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.05, 0.96], [0.72, 0.9], [1, 0]),
      head: keys([0, 0], [0.16, 1], [1, 1]),
      tail: keys([0, 0], [0.68, 0.05], [0.96, 1], [1, 1]),
      width: (u) => ribbonWidth * keys([0, 0.35], [0.08, 1], [0.76, 0.92], [0.96, 0])(u),
      taper: (s) => 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * s), 0.45),
      path: (s, u) => {
        const t = u * dur;
        const dec = Math.exp(-drag * t);
        const dd = (1 - dec) / drag;
        const gg = (t - dd) / drag;
        const hx = vx * dd + gx * gg;
        const hy = EYE + vy * dd + gy * gg;
        const unroll = ease.outCubic(clamp01(t / 0.28));
        const drape = ease.smooth(clamp01((t - 0.12) / 0.55));
        const back = (1 - s) * len * unroll;
        const tx = -dirX * (1 - drape * 0.65) + spinDir * 0.34 * drape;
        const ty = -dirY * (1 - drape * 0.75) + 0.56 * drape;
        const curlAmp = (0.85 + 0.85 * fl) * (0.2 + 0.8 * drape) * Math.pow(Math.sin(Math.PI * s), 0.45) * 0.1 * R;
        const theta = s * curls * TAU - spinDir * t * (calm ? 1.2 : 4.0) + phase0;
        const x = hx + tx * back + Math.sin(theta) * curlAmp;
        const y = hy + ty * back + Math.cos(theta) * curlAmp * 0.28;
        return [x, y];
      },
    });
  }

  // ---- 6. Foil sparkles twinkling up through the cloud.
  if (glintAmt > 0.01) {
    const sparkCount = Math.round(18 * glintAmt * n);
    const sparkGravity = 2.8 * (0.64 + 0.36 * H);
    const sparkSize = 0.12 * (0.65 + 0.35 * sz);
    const twinkle = (p: Particle): void => {
      const pulse = calm ? 0.85 + 0.15 * Math.sin(p.age * 4 + p.r[0] * TAU)
        : 0.45 + 0.55 * Math.abs(Math.sin(p.age * (8 + p.r[1] * 7) + p.r[0] * TAU));
      p.size *= pulse;
    };
    for (const group of GLINT_PAIRS) {
      const amount = sparkCount * group.share;
      if (amount >= 0.5) {
        fx.sprites({
          name: 'glints', at: SPLIT_T, sprite: 'flare', count: amount,
          emit: 0.22, life: [0.55, 1.25],
          from: { shape: 'disc', r: 0.16 * R, at: [0, EYE] },
          dir: UP, spread: 1.14 * S, speed: [6.4 * H, 12.6 * H],
          drag: 3.4, gravity: sparkGravity,
          size: [sparkSize * 0.85, sparkSize * 1.4], sizeOver: bump(0.28),
          rot: [0, TAU], spin: calm ? [-0.5, 0.5] : [-2.2, 2.2],
          color: group.pair, alpha: 1, alphaOver: fade(0.08, 0.45), glow: 0.95, each: twinkle,
        });
      }
    }
  }

  // ---- 7. Audio.
  fx.sound('tick', { at: 0.02, volume: 0.45, pitch: 1.35 });
  fx.sound('pop', { at: SPLIT_T, volume: calm ? 0.65 : 0.92, pitch: 0.96 });
  fx.sound('sparkle', { at: SPLIT_T + 0.14, volume: 0.7, pitch: 1.06 });
}

export default defineEffect({
  id: 'celebration.eggshell-confetti-hatch',
  title: 'Eggshell confetti hatch',
  category: 'celebration',
  kind: 'spray',
  objects: ['shell'],
  use: 'Play at a hatching egg, gift egg or surprise pod on the ground when its shell cracks open and releases a puff of paper confetti.',
  find: {
    en: ['eggshell confetti', 'egg split', 'egg pop', 'confetti puff', 'hatching egg confetti', 'confetti egg', 'surprise egg', 'shell crack confetti'],
    zh: ['蛋壳彩带', '彩蛋爆开', '蛋壳裂开', '五彩纸屑', '彩带喷发', '彩蛋'],
  },
  events: ['spawn', 'victory', 'achievement', 'level.complete'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  center: [0, 1.35],
  extentMax: 4.6,
  params: {
    count: { default: 88, min: 20, max: 150, about: 'How many tumbling paper confetti bits pop out of the splitting shell.' },
    height: { default: 1, min: 0.55, max: 1.35, about: 'How high the confetti puff shoots before blooming and fluttering down; 1 reaches about 3.5 units.' },
    spread: { default: 1, min: 0.45, max: 1.4, about: 'How wide the confetti puff opens; 0.45 is a narrow column, 1.4 a broad canopy.' },
    size: { default: 1, min: 0.55, max: 1.6, about: 'Size of the paper bits, streamer bands and foil sparkles.' },
    split: { default: 1, min: 0.3, max: 1.8, about: 'How far the shell cap pops off, drifts and tilts away from the lower cup.' },
    puff: { default: 1, min: 0.25, max: 1.8, about: 'Size and amount of the airy puff billowing out of the open shell.' },
    flutter: { default: 1, min: 0, max: 2, about: 'How much the falling paper sways and tumbles; 0 drops steadily, 2 dances wide.' },
    streamers: { default: 4, min: 0, max: 8, about: 'Number of curling paper streamers through the cloud; 0 for none.' },
    glints: { default: 1, min: 0, max: 2, about: 'Amount of foil sparkles twinkling in the puff; 0 for none.' },
  },
  variants: {
    golden: {
      about: 'A golden jackpot hatch: warm gold and champagne paper bits with extra foil sparkles.',
      colors: ['#ffd54a', '#ff9b1a', '#fff4b8'], params: { count: 112, glints: 1.8, streamers: 5 },
    },
    mini: {
      about: 'A small quick hatch: fewer, smaller confetti bits from a compact split for frequent surprises.',
      params: { count: 32, spread: 0.6, size: 0.72, streamers: 2, glints: 0.5, puff: 0.6, split: 0.6, height: 0.65 }, volume: 0.7,
    },
    grand: {
      about: 'A huge celebration finale: a tall, wide cloud packed with confetti, streamers and foil sparkles.',
      params: { count: 150, height: 1.35, spread: 1.4, streamers: 8, glints: 1.8, puff: 1.6, split: 1.6, size: 1.15 },
      shake: 1.5, volume: 1.25,
    },
    pastel: {
      about: 'Slow-drifting pastel confetti in a wide dreamy flutter with gentler gravity.',
      colors: ['#ff9ed2', '#8ee6ff', '#fff099'], speed: 0.78, gravity: 0.65, params: { flutter: 1.7, glints: 0.6 }, volume: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

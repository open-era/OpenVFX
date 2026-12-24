import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { critStar } from '../../shapes/impact-critical-hit-number-pop.ts';

type Params =
  | 'sparkCount'
  | 'launchHeight'
  | 'arcSpread'
  | 'numberSize'
  | 'starSize'
  | 'shockRadius'
  | 'embers'
  | 'hangTime';

const UP = Math.PI / 2;
const DURATION = 1.05;
const ROOM = 1.18;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.launchHeight;
  const spread = fx.p.arcSpread;
  const ns = fx.p.numberSize;
  const starR = fx.p.starSize;
  const shockR = fx.p.shockRadius;
  const hang = fx.p.hangTime;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';
  const hotCore: Role = onLight ? 'accent' : 'core';

  // Sideways drift over the anvil horn: gentle sweep scaled by arcSpread (0 in reduced motion).
  const hornSide = fx.rand.sign();
  const hornDrift = calm ? 0 : hornSide * (0.20 + 0.22 * spread);

  // ---- 1. Ground shockwave ring across the anvil face at impact ----
  if (flat) {
    fx.shape(solidRing, {
      name: 'shock',
      at: 0,
      dur: 0.36,
      space: 'ground',
      pos: [0, -0.05],
      size: shockR * 1.05,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.9, ease.outCubic),
        width: keys([0, 0.22 * Math.max(0.85, Math.sqrt(chunk))], [0.65, 0.08 * chunk], [0.85, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'shock',
      at: 0,
      dur: 0.44,
      space: 'ground',
      pos: [0, -0.05],
      size: shockR * ROOM,
      color: 'secondary',
      color2: 'accent',
      glow: 0.9,
      alpha: keys([0, 0.95], [0.3, 0.85], [0.95, 0]),
      p: {
        radius: ramp(0.12 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp(0.24 / ROOM, 0.05 / ROOM, ease.out),
        bloom: 0.85,
      },
    });
  }

  // Brief warm forge flash bloom behind the strike point on soft themes (outer secondary halo, hot primary core).
  if (soft) {
    fx.shape(glow, {
      name: 'star',
      at: 0,
      dur: 0.28,
      size: starR * 1.32,
      color: 'secondary',
      color2: 'primary',
      glow: 1,
      alpha: ramp(0.8, 0, ease.outCubic),
      p: { power: 1.75 },
    });
  }

  // ---- 2. Forged anvil impact starburst at the strike point ----
  fx.shape(critStar, {
    name: 'star',
    at: 0,
    dur: 0.3,
    size: (u) => {
      const grow = 0.25 + 0.75 * ease.outExpo(Math.min(1, u / 0.3));
      if (!flat) return starR * grow;
      const shrink = u > 0.55 ? 1 - ease.in((u - 0.55) / 0.35) : 1;
      const s = starR * grow * shrink;
      return s < starR * 0.28 ? 0 : s;
    },
    color: 'primary',
    color2: hotCore,
    color3: 'accent',
    glow: soft ? 0.92 : 0.1,
    alpha: flat ? (u) => (u > 0.88 ? 0 : 1) : keys([0, 0.95], [0.22, 1], [0.95, 0]),
    p: {
      radius: 0.84,
      spikes: 8,
      sharp: 2.1,
      inner: 0.26,
      rot: calm ? 0 : ramp(0, 0.22, ease.out),
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Curved spark-launch stream ribbon carrying the numeral up over the horn ----
  const streamPath = (s: number): Vec2 => {
    const x = hornDrift * 0.88 * (s * s * 0.65 + s * 0.35);
    const y = 0.04 + height * Math.sin(s * (Math.PI / 2)) * 0.98;
    return [x, y];
  };
  const streamW = (pix ? 0.20 : 0.18) * Math.max(0.85, Math.sqrt(chunk));
  fx.ribbon({
    name: 'stream',
    at: 0.01,
    dur: 0.44,
    path: streamPath,
    head: ramp(0.05, 1, ease.outCubic),
    tail: (u) => (u < 0.22 ? 0 : ease.inCubic((u - 0.22) / 0.72)),
    width: flat
      ? (u) => (u > 0.84 ? 0 : streamW * (1 - 0.72 * ease.in(u / 0.84)))
      : keys([0, streamW * 1.15], [0.35, streamW], [0.92, 0]),
    taper: (s) => Math.sin(Math.PI * s) ** 0.55,
    color: ['secondary', 'secondary', 'primary', 'accent'],
    alpha: flat ? (u) => (u > 0.84 ? 0 : 1) : keys([0, 0.95], [0.55, 0.75], [0.92, 0]),
    glow: soft ? 0.85 : 0,
    segments: 18,
  });

  // ---- 4. Wide sweeping fan of bright anvil sparks thrown upward from the strike point ----
  // Lower drag and brisk launch speed let sparks soar in wide golden parabolic arcs around the numeral
  // before falling cleanly under heavy real gravity (7.2), so Styling.gravity & wind visibly bend the shower.
  const sparkTotal = Math.round(fx.p.sparkCount * fx.intensity * (pix ? 0.78 : 1));
  const sparkPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary', 'secondary'];
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.16, 1], [0.68, 0.75], [0.85, 0])
    : flat
      ? keys([0, 0.4], [0.14, 1], [0.7, 0.6], [0.86, 0])
      : fall(0.25);

  if (sparkTotal > 0) {
    const fanHalf = (calm ? spread * 0.45 : spread) * 0.5;
    fx.sprites({
      name: 'sparks',
      at: 0.01,
      sprite: 'spark',
      count: sparkTotal,
      emit: 0.05,
      life: [0.42, 0.72],
      from: { shape: 'arc', r: pix ? 0.28 : 0.16, a0: UP - fanHalf, a1: UP + fanHalf },
      dir: UP + (calm ? 0 : hornSide * 0.08),
      spread: calm ? spread * 0.45 : spread,
      speed: [3.2 + 1.0 * height, 5.2 + 1.35 * height],
      gravity: 7.2,
      drag: 0.65,
      rot: 'velocity',
      size: [0.058, 0.092],
      aspect: [2.6, 4.6],
      sizeOver: sparkSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.04, 0.35),
      color: sparkPaint,
      glow: 0.95,
    });
  }

  // ---- 5. Slower cooling forge embers drifting out of the spark fan ----
  const emberTotal = Math.round(fx.p.embers * k);
  const emberSizeOver = flat
    ? keys([0, 0.45], [0.16, 1], [0.7, 0.55], [0.84, 0])
    : bump(0.2);

  if (emberTotal > 0) {
    fx.sprites({
      name: 'embers',
      at: 0.03,
      sprite: 'mote',
      count: emberTotal,
      emit: 0.14,
      life: [0.48, 0.84],
      from: { shape: 'arc', r: 0.3, a0: UP - spread * 0.5, a1: UP + spread * 0.5 },
      dir: UP,
      spread: spread * 0.95,
      speed: [1.6 + 0.55 * height, 3.0 + 0.85 * height],
      gravity: 3.2,
      drag: 1.35,
      wobble: { amp: calm ? 0.01 : 0.07, freq: 1.6 },
      size: [0.065, 0.11],
      sizeOver: emberSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.38),
      color: ['accent', 'secondary', 'secondary'],
      glow: 0.88,
    });
  }

  // ---- 6. Bold critical numeral trajectory & apex accent glint behind its shoulder ----
  const riseEnd = 0.32;
  const hangEnd = Math.min(0.84, riseEnd + hang);
  const numeralPos = (u: number): Vec2 => {
    if (calm) {
      return [0, 0.22 + height * 0.72 * ease.outCubic(Math.min(1, u / 0.35))];
    }
    if (u < riseEnd) {
      const t = ease.outCubic(u / riseEnd);
      return [hornDrift * 0.78 * t, 0.12 + height * t];
    }
    if (u < hangEnd) {
      const t = (u - riseEnd) / Math.max(0.05, hangEnd - riseEnd);
      return [
        hornDrift * (0.78 + 0.22 * ease.out(t)),
        0.12 + height + 0.06 * Math.sin(t * Math.PI),
      ];
    }
    const t = (u - hangEnd) / Math.max(0.05, 1 - hangEnd);
    return [
      hornDrift * (1 + 0.08 * t),
      0.12 + height - 0.34 * height * ease.in(t),
    ];
  };

  // Apex glint star drawn BEHIND the numeral at its upper shoulder so it highlights the crit without covering digits.
  const peakAt = 0.03 + riseEnd * 0.96;
  const peakPos = numeralPos(riseEnd);
  fx.shape(critStar, {
    name: 'star',
    at: peakAt,
    dur: 0.26,
    pos: [peakPos[0] + hornSide * 0.44, peakPos[1] + 0.22],
    size: (u) => {
      const s = starR * 0.48 * bump(0.32)(u);
      return flat && s < starR * 0.16 ? 0 : s;
    },
    color: 'accent',
    color2: hotCore,
    color3: 'primary',
    glow: soft ? 0.9 : 0.1,
    alpha: flat ? (u) => (u > 0.84 ? 0 : 1) : bump(0.3),
    p: {
      radius: 0.8,
      spikes: 4,
      sharp: 2.6,
      inner: 0.18,
      rot: calm ? 0 : ramp(0, 0.5, ease.out),
      solid: flat ? 1 : 0,
      phase: (phase + 0.37) % 1,
    },
  });

  // Auto-fit very long labels (e.g. '1234567') so wide strings stay crisp inside bounds while short crits pop huge.
  const lenFit = Math.min(1, 4.4 / Math.max(4, fx.label.length));
  const popCurve = keys([0, 0.2], [0.13, 1.2], [0.24, 0.96], [hangEnd, 0.94], [1, 0.86]);
  const shrinkStart = Math.max(hangEnd, 0.66);
  const leastText = pix ? 0.26 : 0.19;
  const numeralSize = (u: number): number => {
    const s = 0.92 * ns * lenFit * popCurve(u);
    if (!flat) return s;
    if (u <= shrinkStart) return s;
    const frac = Math.max(0, 1 - (u - shrinkStart) / Math.max(0.12, 0.92 - shrinkStart));
    const shrunk = s * frac;
    return shrunk < Math.max(leastText, 0.45 * s) ? 0 : shrunk;
  };
  const numeralRot = (u: number): number => {
    if (calm) return 0;
    if (u < 0.22) return -hornSide * 0.18 * (1 - ease.outBack(u / 0.22));
    return 0;
  };

  fx.text({
    name: 'number',
    at: 0.03,
    dur: 0.96,
    size: numeralSize,
    pos: numeralPos,
    rot: numeralRot,
    color: 'primary',
    alpha: flat ? fade(0.04, 0) : keys([0, 0], [0.06, 1], [Math.max(hangEnd, 0.68), 1], [0.96, 0]),
  });

  // ---- 7. Dynamic Forge Strike Light ----
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.4,
    color: 'primary',
    intensity: keys([0, 2.2], [0.2, 0.95], [0.95, 0]),
    radius: shockR * 3.2,
  });

  // Crisp hammer-on-anvil hitstop, shake, zoom punch, and forged impact sounds.
  fx.feel({ at: 0, shake: 0.38, hitstop: 45, zoom: 0.05 });
  fx.sound('heavy', { at: 0, volume: 0.85, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.06, volume: 0.45, pitch: 1.25 });
}

export default defineEffect({
  id: 'impact.critical-hit-number-pop',
  title: 'Critical Hit Number Pop',
  category: 'impact',
  kind: 'spray',
  objects: [],
  source: 'critical-hit-number-pop/anvil-spark-crit-launch',
  use: 'A hammer-hard critical strike throws a fan of bright anvil sparks and launches a bold damage numeral upward to hang at its peak before dropping into place; pass the damage string as text and play at the hit point.',
  find: {
    en: [
      'critical hit', 'crit number', 'damage number', 'crit pop', 'floating damage',
      'anvil sparks', 'combat text', 'critical strike', 'hit number', 'damage pop',
    ],
    zh: ['暴击数字', '暴击飘字', '伤害数字', '暴击特效', '铁砧火花', '重击数字', '战斗跳字'],
  },
  events: ['hit.crit', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 0.6],
  extentMax: 4.8,
  needs: ['text'],
  elemental: true,
  params: {
    sparkCount: {
      default: 28, min: 0, max: 64,
      about: 'Bright anvil sparks fanned upward from the strike point; 0 for none.',
    },
    launchHeight: {
      default: 1.35, min: 0.6, max: 2.4,
      about: 'How high the bold numeral launches above the strike point before hanging, in units.',
    },
    arcSpread: {
      default: 1.25, min: 0.45, max: 2.2,
      about: 'Angular width of the upward spark fan and sideways arc sweep, in radians.',
    },
    numberSize: {
      default: 0.95, min: 0.55, max: 1.65,
      about: 'Scale of the launched critical numeral: 0.55 compact, 1.65 oversized.',
    },
    starSize: {
      default: 1.05, min: 0.55, max: 1.85,
      about: 'Reach of the forged impact starburst at the strike point, in units.',
    },
    shockRadius: {
      default: 1.15, min: 0.55, max: 2,
      about: 'Radius of the ground shockwave ring spreading across the strike face, in units.',
    },
    embers: {
      default: 12, min: 0, max: 32,
      about: 'Slower glowing forge embers drifting out of the spark fan; 0 for none.',
    },
    hangTime: {
      default: 0.32, min: 0.1, max: 0.52,
      about: 'How long the numeral slows and hangs at its peak before dropping, as a share of its life.',
    },
  },
  variants: {
    forgeCrit: {
      about: 'A blazing white-gold blacksmith critical strike: dense sparks, tall launch, oversized numeral and loud ring.',
      colors: ['#ffae2b', '#b8320c', '#fff078'],
      params: { sparkCount: 44, launchHeight: 1.75, starSize: 1.4, numberSize: 1.2 },
      volume: 1.2,
    },
    frostShatter: {
      about: 'A crisp icy critical hit: tight upward shard fan, long glacial hang at the peak and wide ground shockwave.',
      colors: ['#4be3ff', '#2845b8', '#b8f7ff'],
      params: { arcSpread: 0.75, hangTime: 0.48, embers: 6, shockRadius: 1.5 },
    },
    quickHit: {
      about: 'A snappy compact crit pop for fast multi-hit combos: rapid pace, smaller numeral and no ground shockwave.',
      speed: 1.35,
      params: { sparkCount: 16, launchHeight: 0.9, numberSize: 0.72, starSize: 0.72 },
      parts: { shock: { off: true } },
    },
    bossBuster: {
      about: 'A slow-motion crimson-gold mega critical: towering numeral, massive starburst and wide shower of sparks.',
      colors: ['#ff3b4e', '#7d0d2e', '#ffd447'],
      speed: 0.8,
      params: { launchHeight: 2.05, numberSize: 1.42, starSize: 1.65, sparkCount: 52, arcSpread: 1.75 },
      volume: 1.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

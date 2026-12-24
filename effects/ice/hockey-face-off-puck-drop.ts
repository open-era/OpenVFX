import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { faceoffDot, hockeyPuck, rinkLampCone } from '../../shapes/ice-hockey-face-off-puck-drop.ts';

type Params =
  | 'dropHeight'
  | 'dustCount'
  | 'bounceHeight'
  | 'puckSize'
  | 'circleRadius'
  | 'echoRings'
  | 'chalkLift'
  | 'wakeStrength';

const DURATION = 1.15;
const IMPACT_T = 0.34;
const BOUNCE1_T = 0.56;
const BOUNCE2_T = 0.68;
const RING_ROOM = 1.42;

function puckAltitude(t: number, dropH: number, bounceH: number, calm: boolean): number {
  if (t < IMPACT_T) {
    const poise = 0.04;
    if (t <= poise) return dropH;
    const x = (t - poise) / (IMPACT_T - poise);
    return dropH * (calm ? 1 - ease.inOut(x) : 1 - x * x);
  }
  if (!calm && t < BOUNCE1_T) {
    const x = (t - IMPACT_T) / (BOUNCE1_T - IMPACT_T);
    return bounceH * 4 * x * (1 - x);
  }
  if (!calm && t < BOUNCE2_T) {
    const x = (t - BOUNCE1_T) / (BOUNCE2_T - BOUNCE1_T);
    return bounceH * 0.22 * 4 * x * (1 - x);
  }
  return 0;
}

function puckSquashAt(t: number, calm: boolean): number {
  if (calm) return 0;
  if (t >= IMPACT_T && t < IMPACT_T + 0.065) {
    const x = (t - IMPACT_T) / 0.065;
    return Math.sin(x * Math.PI) * 0.85;
  }
  if (t >= BOUNCE1_T && t < BOUNCE1_T + 0.045) {
    const x = (t - BOUNCE1_T) / 0.045;
    return Math.sin(x * Math.PI) * 0.35;
  }
  return 0;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const dropH = fx.p.dropHeight;
  const bounceH = fx.p.bounceHeight;
  const puckR = fx.p.puckSize * (0.85 + 0.15 * k);
  const circleR = fx.p.circleRadius * (0.9 + 0.1 * k);
  const dustN = Math.max(4, Math.round(fx.p.dustCount * fx.intensity));
  const echoN = Math.round(fx.p.echoRings);
  const lift = fx.p.chalkLift;
  const wake = fx.p.wakeStrength;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const dotDur = 1.12;
  const puckDur = 1.08;
  const lampDur = 0.72;

  // 1. Painted centre-ice face-off dot, outer circle, flanking L-hash marks, frost sheen & puck drop shadow
  fx.shape(faceoffDot, {
    name: 'faceoffDot',
    space: 'ground',
    dur: dotDur,
    size: circleR * 1.16,
    color: 'secondary',
    color2: hot('faceoffDot'),
    color3: 'accent',
    alpha: flat ? 1 : fade(0.08, 0.24),
    glow: 0.45,
    p: {
      reveal: keys([0, 0.16], [0.09, 1], [0.74, 1], [0.96, 0], [1, 0]),
      pulse: (u) => {
        const t = u * dotDur;
        const p1 = t >= IMPACT_T ? Math.exp(-(t - IMPACT_T) * 7.5) : 0;
        const p2 = !calm && t >= BOUNCE1_T ? Math.exp(-(t - BOUNCE1_T) * 10) * 0.55 : 0;
        return Math.min(1, p1 + p2);
      },
      sweep: ramp(0, 1, ease.inOut),
      shadow: (u) => {
        const t = u * dotDur;
        if (t > puckDur) return 0;
        const y = puckAltitude(t, dropH, bounceH, calm);
        const prox = 1 - Math.min(1, y / Math.max(dropH, 0.5));
        const exit = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.16) : 1;
        return (0.25 + 0.75 * prox * prox) * exit;
      },
    },
  });

  // 2. Overhead arena spotlight cone & opening gloved-hand release hush
  const coneHalfH = dropH * 0.56 + 0.34;
  const coneCenterY = dropH * 0.5 + 0.14;
  const coneHalfW = (0.52 + 0.36 * wake) * (0.85 + 0.15 * k);
  fx.shape(rinkLampCone, {
    name: 'lampHush',
    dur: lampDur,
    pos: [0, coneCenterY],
    size: [coneHalfW, coneHalfH],
    color: 'primary',
    color2: hot('lampHush'),
    color3: 'secondary',
    alpha: flat
      ? 1
      : keys(
          [0, 0],
          [0.12, Math.min(1, 0.42 + 0.32 * wake)],
          [0.48, Math.min(1, 0.55 + 0.35 * wake)],
          [0.88, 0.08],
          [1, 0],
        ),
    glow: 0.65,
    p: {
      open: keys([0, 0.45], [0.14, 1], [0.52, 0.92], [0.95, 0], [1, 0]),
      focus: keys([0, 0.25], [0.47, 1], [0.75, 0.5], [1, 0]),
      cuff: keys([0, 1], [0.32, 0.32], [0.62, 0], [1, 0]),
    },
  });

  // Impact & spotlight illumination on the ice surface
  fx.light({
    name: 'lampHush',
    dur: 0.78,
    pos: [0, 0.15],
    radius: circleR * 1.45,
    color: 'primary',
    intensity: keys(
      [0, 0.25 * wake],
      [0.42, 0.42 * wake],
      [0.46, (0.95 + 0.35 * wake) * fx.intensity],
      [0.72, 0.38 * fx.intensity],
      [1, 0],
    ),
  });

  // 3. Twin curving cold-air slipstream wake ribbons peeling off the glove release & falling puck
  const ribbonAt = 0.09;
  const ribbonDur = 0.52;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'wakeRibbons',
      at: ribbonAt,
      dur: ribbonDur,
      segments: calm ? 10 : 18,
      color: ['accent', hot('wakeRibbons')],
      glow: 0.82,
      width: (u) => {
        const wEnv = u < 0.2 ? ease.out(u / 0.2) : Math.max(0, 1 - (u - 0.2) / 0.78);
        return (0.042 + 0.068 * wake) * (0.85 + 0.15 * k) * wEnv;
      },
      taper: (s) => Math.sin(s * Math.PI),
      head: ramp(0.18, 1, ease.out),
      tail: ramp(0, 0.88, ease.in),
      alpha: flat
        ? 1
        : keys([0, 0], [0.16, Math.min(1, 0.58 + 0.3 * wake)], [0.62, Math.min(1, 0.48 + 0.25 * wake)], [0.96, 0], [1, 0]),
      path: (s, u) => {
        const t = ribbonAt + u * ribbonDur;
        const puckY = puckAltitude(Math.min(t, IMPACT_T), dropH, bounceH, calm);
        const yBot = Math.max(0.1, puckY * 0.92);
        const yTop = Math.max(yBot + 0.42, dropH + 0.06 * lift);
        const y = yBot + (yTop - yBot) * (1 - s);
        const swirl = calm ? 0 : Math.sin(s * Math.PI * 1.55 + u * 4.8) * 0.14 * wake;
        const flare = (0.2 + 0.42 * wake) * (0.25 + 0.75 * (1 - s)) * (0.65 + 0.5 * u);
        return [side * (flare + swirl), y];
      },
    });
  }

  // 4. Falling, spinning, bouncing bevelled vulcanised hockey puck
  fx.shape(hockeyPuck, {
    name: 'puck',
    dur: puckDur,
    pos: (u) => {
      const t = u * puckDur;
      const y = puckAltitude(t, dropH, bounceH, calm);
      return [0, y + puckR * 0.14];
    },
    size: puckR * 1.25,
    color: 'primary',
    color2: hot('puck'),
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.15], [0.06, 1], [0.84, 1], [0.98, 0], [1, 0]),
    glow: 0.35,
    p: {
      scale: keys([0, 0.72], [0.07, 1], [0.83, 1], [0.98, 0], [1, 0]),
      squash: (u) => puckSquashAt(u * puckDur, calm),
      spin: calm ? 0.2 : ramp(0, 1.35, ease.outCubic),
      sheen: (u) => {
        const t = u * puckDur;
        const hitFlash = t >= IMPACT_T ? Math.exp(-(t - IMPACT_T) * 9) : 0;
        const b1Flash = !calm && t >= BOUNCE1_T ? Math.exp(-(t - BOUNCE1_T) * 11) * 0.5 : 0;
        return Math.min(1, 0.38 + 0.62 * hitFlash + b1Flash);
      },
    },
  });

  // 5. Rebound ice-impact echo rings expanding across the face-off dot (0 for none)
  if (echoN > 0) {
    const maxRingR = circleR * (0.94 + 0.16 * Math.min(1, bounceH / 0.6));
    for (let i = 0; i < echoN; i++) {
      const isSecondBounce = i === 1 && !calm;
      const ringAt = isSecondBounce ? BOUNCE1_T : IMPACT_T + i * 0.085;
      const ringDur = Math.max(0.24, Math.min(0.46, DURATION - 0.04 - ringAt));
      const scaleFrac = 1 - i * 0.1;
      const startRad = (0.16 + i * 0.04) * scaleFrac;
      const endRad = (0.86 + 0.08 * (i === 0 ? 1 : 0)) * scaleFrac;
      const widthStart = (0.11 - i * 0.015) * (0.85 + 0.25 * (bounceH / 0.5));

      if (flat) {
        fx.shape(solidRing, {
          name: 'echoRings',
          space: 'ground',
          at: ringAt,
          dur: ringDur,
          size: maxRingR,
          color: 'accent',
          color2: hot('echoRings'),
          alpha: 1,
          p: {
            radius: ramp(startRad, endRad, ease.outCubic),
            width: ramp(Math.max(0.055, widthStart), 0, ease.out),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'echoRings',
          space: 'ground',
          at: ringAt,
          dur: ringDur,
          size: maxRingR * RING_ROOM,
          color: 'accent',
          color2: hot('echoRings'),
          alpha: fall(0.18, ease.out),
          glow: 0.85,
          p: {
            radius: ramp(startRad / RING_ROOM, endRad / RING_ROOM, ease.outCubic),
            width: ramp(Math.max(0.05, widthStart) / RING_ROOM, 0.01 / RING_ROOM, ease.out),
          },
        });
      }
    }
  }

  // 6. Ice-chalk motes off the glove, shaved-ice impact chips (real gravity), and low frost dust clouds
  const gloveCount = Math.max(3, Math.round(dustN * 0.3));
  const chipCount = Math.max(4, Math.round(dustN * 0.42));
  const puffCount = Math.max(3, dustN - gloveCount - chipCount);

  // 6a. Buoyant chalk specks lifted off the opening leather glove
  const chalkColors: readonly Role[] = own('iceDust') ? ['primary', 'secondary'] : ['accent', 'core'];
  fx.sprites({
    name: 'iceDust',
    at: 0.01,
    emit: 0.22,
    sprite: 'mote',
    count: gloveCount,
    from: { shape: 'ring', r: 0.24 + 0.12 * wake, at: [0, dropH - 0.04] },
    life: [0.34, 0.58],
    dir: Math.PI / 2,
    spread: 2.55,
    speed: [0.22 * lift, 0.72 * lift],
    drag: 3.4,
    gravity: calm ? -0.25 * lift : -0.55 * lift,
    size: [0.048 * (0.72 + 0.3 * lift), 0.095 * (0.72 + 0.3 * lift)],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.78, 0.62], [1, 0]),
    alpha: 1,
    alphaOver: flat ? 1 : fade(0.14, 0.44),
    color: chalkColors,
    glow: 0.9,
  });

  // 6b. Shaved-ice chips kicking up off the centre dot on puck impact (strong real gravity)
  const chipColors: readonly Role[] = own('iceDust') ? ['primary', 'secondary'] : ['primary', 'core', 'secondary'];
  const bounceBoost = 0.78 + 0.55 * (bounceH / 0.5);
  fx.sprites({
    name: 'iceDust',
    at: IMPACT_T,
    sprite: 'shard',
    count: chipCount,
    from: { shape: 'ring', r: puckR * 0.68, at: [0, 0.06] },
    life: [0.34, 0.62],
    dir: Math.PI / 2,
    spread: 1.82,
    speed: [1.95 * lift * bounceBoost, 4.0 * lift * bounceBoost],
    drag: 1.55,
    gravity: calm ? 4.8 : 8.4,
    spin: calm ? 0 : [-9, 9],
    size: [0.062 * (0.75 + 0.28 * lift), 0.125 * (0.75 + 0.28 * lift)],
    aspect: [1.3, 2.5],
    sizeOver: keys([0, 0.7], [0.15, 1], [0.76, 0.7], [1, 0]),
    alpha: 1,
    alphaOver: flat ? 1 : fall(0.32, ease.out),
    color: chipColors,
    glow: 0.9,
  });

  // 6c. Low curling frost-dust puffs hugging the ice around the painted dot
  const puffColors: readonly Role[] = own('iceDust') ? ['primary', 'secondary'] : ['secondary', 'primary'];
  fx.sprites({
    name: 'iceDust',
    at: IMPACT_T,
    sprite: 'puff',
    count: puffCount,
    from: { shape: 'ring', r: puckR * 0.95, at: [0, 0.04] },
    life: [0.36, 0.64],
    dir: Math.PI / 2,
    spread: 2.95,
    speed: [1.35 * lift, 2.85 * lift],
    drag: 3.2,
    gravity: 1.5,
    spin: calm ? 0 : [-2.5, 2.5],
    size: [0.095 * (0.75 + 0.3 * lift), 0.185 * (0.75 + 0.3 * lift)],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.8, 0.78], [1, 0]),
    alpha: flat ? 1 : 0.82,
    alphaOver: flat ? 1 : keys([0, 0], [0.14, 1], [0.7, 0.48], [1, 0]),
    color: puffColors,
    glow: 0.42,
  });

  // Timing signal, tactile feel & layered arena foley
  fx.signal('impact', IMPACT_T);
  fx.sound('whoosh', { at: 0.02, pitch: 1.18, volume: 0.52 });
  fx.sound('hit', { at: IMPACT_T, pitch: 0.86, volume: 0.92 });
  fx.sound('pop', { at: BOUNCE1_T, pitch: 1.25, volume: calm ? 0.32 : 0.45 });
  fx.sound('sparkle', { at: IMPACT_T + 0.03, pitch: 1.35, volume: calm ? 0.3 : 0.42 });
  if (!calm) {
    fx.feel({ at: IMPACT_T, shake: 0.14 * fx.intensity, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'ice.hockey-face-off-puck-drop',
  title: 'Hockey Face-Off Puck Drop',
  category: 'ice',
  kind: 'rings',
  objects: ['faceoffDot', 'puck'],
  source: 'hockey-face-off-puck-drop/referee-glove-drop-hush',
  use: 'Play at the centre face-off dot when a referee releases the puck to start or restart play on ice.',
  find: {
    en: ['hockey', 'face-off', 'puck drop', 'ice rink', 'centre dot', 'referee', 'ice chalk', 'sports start'],
    zh: ['冰球', '开球', '落球', '冰场', '中圈', '裁判', '冰粉', '比赛开始'],
  },
  events: ['land', 'item.drop', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 4.4,
  params: {
    dropHeight: {
      default: 1.45,
      min: 0.75,
      max: 2.35,
      about: 'Height above the centre dot where the gloved hand releases the puck.',
    },
    dustCount: {
      default: 36,
      min: 8,
      max: 72,
      about: 'Total ice-chalk motes, frost puffs and shaved-ice chips kicked up.',
    },
    bounceHeight: {
      default: 0.42,
      min: 0.12,
      max: 0.85,
      about: 'Peak height of the puck rebound off the ice after first impact.',
    },
    puckSize: {
      default: 0.48,
      min: 0.26,
      max: 0.72,
      about: 'Diameter scale of the falling hockey puck.',
    },
    circleRadius: {
      default: 1.35,
      min: 0.75,
      max: 2.1,
      about: 'Radius of the painted centre-ice face-off circle and dot.',
    },
    echoRings: {
      default: 2,
      min: 0,
      max: 4,
      about: 'Number of expanding ice-impact echo rings on the dot; 0 for none.',
    },
    chalkLift: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'Spread and buoyant lift strength of the glove-release chalk and ice-dust spray.',
    },
    wakeStrength: {
      default: 1.0,
      min: 0.3,
      max: 1.9,
      about: 'Visibility and width of the overhead rink spotlight hush and air-wake ribbons.',
    },
  },
  variants: {
    arenaRink: {
      about: 'Classic broadcast red-dot and cobalt-blue face-off circle on bright arena ice.',
      colors: ['#1e3a5f', '#2563eb', '#e11d48', '#e0f7ff'],
      params: { circleRadius: 1.5, echoRings: 3, wakeStrength: 1.25 },
    },
    overtimeHush: {
      about: 'High-stakes overtime drop from tall height under a dramatic overhead lamp beam.',
      speed: 0.78,
      colors: ['#38bdf8', '#818cf8', '#f43f5e', '#f8fafc'],
      params: { dropHeight: 2.25, bounceHeight: 0.62, wakeStrength: 1.75, echoRings: 4 },
    },
    quickDrop: {
      about: 'Rapid low face-off drop for snappy arcade restarts without air-wake ribbons.',
      speed: 1.45,
      params: { dropHeight: 0.85, bounceHeight: 0.16, circleRadius: 0.9, dustCount: 16 },
      parts: { wakeRibbons: { off: true } },
    },
    pondFrost: {
      about: 'Golden outdoor dusk ice with heavy swirling snow-chalk lift and no echo rings.',
      colors: ['#f59e0b', '#38bdf8', '#fb7185', '#fef3c7'],
      params: { chalkLift: 1.85, dustCount: 64, echoRings: 0, puckSize: 0.52 },
    },
    cyberIce: {
      about: 'High-contrast synth-rink drop with oversized holographic puck and vivid rebound waves.',
      colors: ['#00f5d4', '#9b5de5', '#f15bb5', '#ffffff'],
      intensity: 1.25,
      params: { puckSize: 0.6, bounceHeight: 0.72, circleRadius: 1.8, echoRings: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

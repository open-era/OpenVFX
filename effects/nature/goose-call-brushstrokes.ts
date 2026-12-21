import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { gooseCallWave, skyBrushstroke, skyGooseFlock } from '../../shapes/goose-call-brushstrokes.ts';

type Param =
  | 'geese'
  | 'gooseSize'
  | 'calls'
  | 'strokeLength'
  | 'strokeWidth'
  | 'sweep'
  | 'flapRate'
  | 'dryBrush'
  | 'flecks';

/** Whole play, in seconds: the skein crosses the sky while its calls paint brushstrokes that dry away. */
const DURATION = 3.6;
/** Flock centre travel across the sky. */
const GX0 = -1.95;
const GX1 = 2.35;
/** First and last call of the pass, in seconds. */
const CALL_START = 0.25;
const CALL_END = 2.45;
/** Spacing of the V arms in the flock shape's own units, and where the lead goose sits inside its quad. */
const SPREAD = 0.5;
const LEAD_X = (0.75 * SPREAD + 0.374) * 1.15;
const LEAD_Y = 0.075;
/** Stroke colour orders, rotated so every play shows all four painted roles. */
const STROKE_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'core'],
  ['secondary', 'primary', 'accent'],
  ['accent', 'secondary', 'core'],
  ['primary', 'accent', 'secondary'],
  ['core', 'primary', 'accent'],
];

/** Centre of the passing flock at time t, in effect units. */
function flockAt(t: number): [number, number] {
  const u = clamp01(t / DURATION);
  const x = GX0 + (GX1 - GX0) * u;
  const y = 2.1 + 0.5 * Math.sin(Math.PI * u) + 0.25 * (u - 0.5);
  return [x, y];
}

/** Rotate a local offset by an angle. */
function turned(vx: number, vy: number, ang: number): [number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [vx * c - vy * s, vx * s + vy * c];
}

/** One planned call: when it rings out, where the calling goose's beak is, and how its stroke sweeps away. */
interface CallPlan {
  at: number;
  beakX: number;
  beakY: number;
  angle: number;
  bend: number;
  up: boolean;
  dir: number;
}

/**
 * Shared builder for both normal and reduced-motion plays. In reduced motion the geese glide with shallow wing
 * beats and no bob, while every call still paints its sky stroke in time with the sound.
 */
function buildGooseCalls(fx: Fx<Param>, calm: boolean): void {
  const { geese, gooseSize, calls, strokeLength, strokeWidth, sweep, flapRate, dryBrush, flecks } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const glow = soft ? 0.42 : 0;
  const count = Math.max(1, Math.min(7, Math.round(geese)));
  const nCalls = Math.max(1, Math.round(calls));
  const gs = gooseSize * k;

  // ---- The passing V-skein of geese (one drawn flock).
  const flapPhase = fx.rand.angle();
  const swayPhase = fx.rand.angle();
  const rate = flapRate * TAU * (calm ? 0.35 : 1);
  const wing = calm ? 0.22 : 1;
  const sway = calm ? 0.012 : 0.05;
  const hh = 1.15 * gs;
  const hw = 1.48 * hh;
  const bobAt = (t: number): number => sway * k * Math.sin(swayPhase + t * 1.6);

  // ---- Plan the calls first so strokes, ripples and sounds share their exact moments and places.
  const callSpan = nCalls > 1 ? (CALL_END - CALL_START) / (nCalls - 1) : 0;
  const len = strokeLength * k;
  const sw = strokeWidth * k;
  const plans: CallPlan[] = [];
  for (let i = 0; i < nCalls; i += 1) {
    const at = CALL_START + i * callSpan;
    const [fx0, fy0] = flockAt(at);
    const beakX = fx0 + LEAD_X * gs;
    const beakY = fy0 + LEAD_Y * gs + bobAt(at);
    const up = i % 2 === 0;
    const a = 0.58 + fx.rand.range(-0.14, 0.10);
    // Each call lays its stroke back across the sky behind the passing flock, alternating up-left and
    // down-left so the marks stack into sweeping calligraphic bands instead of crossing at the centre.
    const dir = -1;
    const wx = dir * Math.cos(a);
    const wy = (up ? 1 : -1) * Math.sin(a);
    const angle = Math.atan2(wy, wx);
    const bend = (up ? 1 : -1) * dir * (0.36 + fx.rand.range(0, 0.12));
    plans.push({ at, beakX, beakY, angle, bend, up, dir });
  }

  // ---- 1. Brushstrokes painted by the calls, each sweeping away from the calling beak.
  for (let i = 0; i < plans.length; i += 1) {
    const plan = plans[i]!;
    const roles = STROKE_ROLES[i % STROKE_ROLES.length]!;
    const sh = 1.0 * k;
    const sHalfW = 0.53 * len;
    const [ox, oy] = turned(sHalfW, 0.45 * plan.bend * sh, plan.angle);
    const cx = plan.beakX + ox;
    const cy = plan.beakY + oy;
    const sdur = DURATION - plan.at;
    const paintDur = Math.min(sweep, sdur * 0.5);
    const dissolveStart = Math.max(plan.at + paintDur + 0.1, DURATION - 0.95);
    const dissolveEnd = DURATION - 0.08;
    fx.shape(skyBrushstroke, {
      name: 'brushstrokes',
      at: plan.at,
      dur: sdur,
      pos: [cx, cy],
      rot: plan.angle,
      size: [sHalfW, sh],
      color: roles[0], color2: roles[1], color3: roles[2], glow,
      alpha: keys([0, 1], [0.9, 1], [0.985, 0]),
      p: {
        draw: u => ease.out(clamp01((u * sdur) / paintDur)),
        width: 0.5 * sw,
        bend: plan.bend,
        bristles: 6.5,
        dry: dryBrush,
        dissolve: u => clamp01((plan.at + u * sdur - dissolveStart) / Math.max(0.08, dissolveEnd - dissolveStart)),
      },
    });
  }

  // ---- 2. The geese themselves, kept in front of the strokes they paint.
  fx.shape(skyGooseFlock, {
    name: 'geese',
    dur: DURATION,
    pos: u => {
      const t = u * DURATION;
      const [x, y] = flockAt(t);
      return [x, y + bobAt(t)];
    },
    rot: u => {
      const t = u * DURATION;
      const [xa, ya] = flockAt(t - 0.05);
      const [xb, yb] = flockAt(t + 0.05);
      return 0.6 * Math.atan2(yb - ya, xb - xa);
    },
    size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.25 : 0,
    alpha: keys([0, 1], [0.88, 1], [0.965, 0]),
    p: {
      count,
      spread: SPREAD,
      flap: u => flapPhase + u * DURATION * rate,
      wing,
    },
  });

  // ---- 3. Call ripples ringing out from the calling goose's beak, and the honk and brush whoosh.
  const pitch0 = 0.8 + fx.rand.range(-0.05, 0.05);
  for (let i = 0; i < plans.length; i += 1) {
    const plan = plans[i]!;
    const R = 0.85 * gs;
    fx.shape(gooseCallWave, {
      name: 'calls',
      at: plan.at,
      dur: 0.56,
      pos: u => [plan.beakX + 0.78 * R + 0.04 * R * u, plan.beakY + 0.02 * R * u],
      rot: 0.28 * plan.dir,
      size: R,
      color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.6 : 0,
      alpha: keys([0, 0], [0.08, 1], [0.55, 0.9], [0.88, 0]),
      p: {
        radius: ramp(0.34, 1.36, ease.outCubic),
        width: keys([0, 0.14], [0.15, 0.15], [1, 0.05]),
        angle: 0.6,
        arcs: 3,
      },
    });
    fx.sound('hiss', { at: plan.at, pitch: pitch0 - 0.04 * i, volume: 0.42 });
    fx.sound('whoosh', { at: plan.at + 0.03, pitch: 1.12 + 0.04 * i, volume: 0.18 });
  }

  // ---- 4. Ink flecks shaken loose from the passing strokes.
  fx.sprites({
    name: 'inkFlecks',
    sprite: 'spark',
    count: Math.max(1, Math.round(flecks * fx.intensity)),
    at: CALL_START,
    emit: Math.max(0.1, CALL_END - CALL_START),
    life: [0.45, 0.95],
    from: { shape: 'box', w: 5.0 * k, h: 3.2 * k, at: [-0.6 * k, 2.6 * k] },
    dir: Math.PI / 2,
    spread: 1.5,
    speed: [0.5, 1.9],
    gravity: 3.0,
    drag: 1.3,
    size: [0.035 * k, 0.08 * k],
    aspect: [1.4, 2.4],
    rot: 'velocity',
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.08, 0.5),
    glow: soft ? 0.7 : 0,
  });
}

export default defineEffect({
  id: 'nature.goose-call-brushstrokes',
  title: 'Goose calls as sky brushstrokes',
  category: 'nature',
  use: 'Play across the open sky when a skein of geese passes, each honk painting a broad calligraphic brushstroke in time with the calls.',
  find: {
    en: ['goose calls as sky brushstrokes', 'geese honk paint sky strokes', 'passing geese calligraphy sky', 'honking skein brush marks', 'geese ink strokes in the sky'],
    zh: ['雁鸣化作天空笔触', '大雁飞过天空水墨', '雁群鸣叫天空笔触', '雁阵天空刷痕', '飞雁鸣叫画天空'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 4.2,
  extentMax: 4.75,
  center: [-0.35, 2.6],
  kind: 'sky',
  objects: ['geese'],
  params: {
    geese: { default: 5, min: 3, max: 7, about: 'Number of geese in the passing V formation.' },
    gooseSize: { default: 1.35, min: 1.1, max: 1.65, about: 'Size of the geese and their formation.' },
    calls: { default: 4, min: 2, max: 5, about: 'Number of calls and sky brushstrokes.' },
    strokeLength: { default: 3.5, min: 2.7, max: 4.12, about: 'Length of each sky brushstroke.' },
    strokeWidth: { default: 1, min: 0.7, max: 1.35, about: 'Breadth of each brushstroke.' },
    sweep: { default: 0.48, min: 0.3, max: 0.75, about: 'Seconds each call takes to paint its stroke.' },
    flapRate: { default: 3.4, min: 2, max: 5, about: 'Wing beats per second of the geese.' },
    dryBrush: { default: 0.55, min: 0.25, max: 0.95, about: 'How dry and bristle-streaked the stroke tails are.' },
    flecks: { default: 36, min: 10, max: 64, about: 'Loose ink flecks flicked off the strokes.' },
  },
  variants: {
    dawnInk: {
      about: 'Warm gold and coral strokes unfurl wide and slow from a full skein at sunrise.',
      colors: ['#ffb347', '#e4572e', '#ff7b54', '#ffe9b0'],
      params: { calls: 3, geese: 7, gooseSize: 1.5, strokeWidth: 1.3, strokeLength: 3.95, dryBrush: 0.42, sweep: 0.62, flapRate: 2.6 },
      speed: 0.88,
    },
    quickHonk: {
      about: 'A fast small flock snaps off five short quick strokes in a hurried pass.',
      params: { calls: 5, geese: 4, gooseSize: 1.15, strokeLength: 2.9, strokeWidth: 0.82, sweep: 0.3, flapRate: 4.6, flecks: 52 },
      speed: 1.16,
    },
    nightScroll: {
      about: 'A sparse trio of geese paints long dry silver-blue strokes in the night sky.',
      colors: ['#8fc6ff', '#4c5dff', '#49e6ff', '#e6f4ff'],
      params: { calls: 2, geese: 3, gooseSize: 1.28, strokeLength: 4.05, strokeWidth: 1.08, dryBrush: 0.9, sweep: 0.68, flapRate: 2.2 },
      parts: { inkFlecks: { off: true } },
      speed: 0.92,
    },
  },
  build(fx) {
    buildGooseCalls(fx, false);
  },
  reduced(fx) {
    buildGooseCalls(fx, true);
  },
});

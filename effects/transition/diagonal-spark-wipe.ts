import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role, RngLike, SimIo } from '../../core/index.ts';
import { sparkCover, sparkEdge } from '../../shapes/spark-wipe.ts';

type Param = 'angle' | 'soft' | 'band' | 'edge' | 'sparks' | 'speed' | 'life' | 'jag' | 'hold' | 'closing';

const DURATION = 1.2;
const EXTENT = 4;
// Visible half-height in effect units at the preview framing (extent + 8% margin), 16:9 design aspect.
const HALF_H = EXTENT * 1.08;
const HALF_W = HALF_H * (16 / 9);
// Clean margins at the exact first and last moments so a transition never leaves pixels before or after a play.
const START_PAD = 0.004;
const END_PAD = 0.985;
const SPARK_DEAD = 0.95;
// Sparks are emitted along the cut only where it passes near the effect origin: keeps them bright on screen and inside bounds.
const SPARK_RADIUS = 2.35;
const DRAG = 2.4;
const GRAVITY = 6.5;

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  kind: number;
  tint: number;
}

interface SparkState {
  sparks: Spark[];
  acc: number;
}

/**
 * Shared builder for the full sweep and the calm reduced-motion version. `prog` sweeps a straight diagonal cut across
 * the screen to cover it (0..1), holds while the game swaps scenes, then carries the same cut on to reveal (1..2).
 * The sparks are a fixed-step simulation emitted along that same cut, so they spray off the edge exactly as it passes.
 */
function buildSweep(fx: Fx<Param>, calm: boolean): void {
  const { angle, soft, band, edge, sparks, speed, life, jag, hold, closing } = fx.p as Readonly<Record<Param, number>>;
  const rad = (angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const px = fx.look.theme.pixel;
  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;
  const edgeW = edge * (1 + (fx.look.chunk - 1) * 0.35) * Math.sqrt(fx.intensity);
  // Generous clear margin past every corner for the soft feather, the ragged cut and the edge halo.
  const margin = Math.max(soft * 1.1, edgeW * 4.5 + jag * 1.3 + 0.18) + 0.22;
  const span = Math.abs(dx) * HALF_W + Math.abs(dy) * HALF_H;
  const edgeSpan = span + margin;
  const spanU = END_PAD - START_PAD;
  const a = START_PAD + spanU * (1 - hold) * closing;
  const b = a + spanU * hold;
  const phase = fx.rand.next();
  const move = (x: number): number => ease.inOut(clamp01(x));

  const prog = (u: number): number => {
    if (u <= START_PAD) return 0;
    if (u >= END_PAD) return 2;
    if (u < a) return move((u - START_PAD) / Math.max(1e-5, a - START_PAD));
    if (u <= b) return 1;
    return 1 + move((u - b) / Math.max(1e-5, END_PAD - b));
  };

  const calmAlpha = (u: number): number => {
    if (u <= START_PAD || u >= END_PAD) return 0;
    if (u < a) return move((u - START_PAD) / Math.max(1e-5, a - START_PAD));
    if (u <= b) return 1;
    return 1 - move((u - b) / Math.max(1e-5, END_PAD - b));
  };

  const commonP = { angle: rad, margin, phase, jag, flat: flatFlag, px };
  const coverRecol = fx.recoloured() || fx.recoloured('cover') ? 1 : 0;

  if (calm) {
    // Reduced motion: the diagonal cover fades in place (no fast cut across the screen) while gentle sparks twinkle
    // along the diagonal seam. The cover is the dark role tinted with secondary so the fade never flashes.
    fx.post(sparkCover, {
      name: 'cover',
      anchored: true,
      color: 'dark',
      color2: 'primary',
      color3: 'secondary',
      alpha: calmAlpha,
      p: { ...commonP, prog: 1, soft, band, calm: 1, recol: coverRecol },
    });
  } else {
    fx.post(sparkCover, {
      name: 'cover',
      anchored: true,
      flash: true,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      p: { ...commonP, prog, soft, band, calm: 0 },
    });
    fx.post(sparkEdge, {
      name: 'edge',
      anchored: true,
      flash: true,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      p: { ...commonP, prog, edge: edgeW },
    });
  }

  const rateScale = Math.max(0.25, fx.intensity);

  fx.sim<SparkState>({
    name: 'sparks',
    init(rng: RngLike): SparkState {
      return { sparks: [], acc: rng.next() };
    },
    step(state: SparkState, dt: number, t: number, rng: RngLike, io: SimIo): void {
      // Advance existing sparks, with the game's gravity and wind reaching them.
      const damp = Math.exp(-DRAG * dt);
      const g = GRAVITY * io.gravity;
      const floor = io.floor;
      const list = state.sparks;
      let keep = 0;
      for (let i = 0; i < list.length; i += 1) {
        const s = list[i]!;
        s.age += dt;
        if (s.age < s.life) {
          s.vx = (s.vx + io.wind * dt) * damp;
          s.vy = (s.vy - g * dt) * damp;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (floor && s.y <= floor.y && s.vy < 0) {
            s.y = floor.y;
            s.vy = -s.vy * Math.min(0.85, Math.max(0.1, floor.bounce));
            s.vx *= Math.max(0.3, 1 - floor.friction * 0.4);
          }
          list[keep] = s;
          keep += 1;
        }
      }
      list.length = keep;

      const u = t / DURATION;
      if (u <= START_PAD || u >= END_PAD) {
        state.acc = 0;
        return;
      }
      const remaining = (SPARK_DEAD - u) * DURATION;
      if (remaining < 0.06) return;

      if (calm) {
        if (u <= 0.05 || u >= 0.88) {
          state.acc = 0;
          return;
        }
        const env = Math.sin(Math.PI * clamp01((u - 0.05) / 0.83));
        const calmRate = sparks * 0.55 * rateScale * io.density * (0.35 + 0.65 * env);
        state.acc += calmRate * dt;
        let births = Math.min(30, Math.floor(state.acc));
        state.acc -= births;
        if (births <= 0) return;
        for (let k = 0; k < births; k += 1) {
          const across = (rng.next() * 2 - 1) * SPARK_RADIUS * 0.95;
          const x = -across * dy;
          const y = across * dx;
          const base = life * (1.1 + 0.7 * rng.next());
          const l = Math.min(base, remaining * 0.96);
          if (l >= 0.08) {
            const ang = rng.next() * Math.PI * 2;
            const sp = speed * 0.22 * (0.4 + 0.6 * rng.next());
            const kind = rng.next() < 0.45 ? 0 : 1;
            const sz = (kind === 0 ? 0.07 + 0.05 * rng.next() : 0.055 + 0.04 * rng.next()) * Math.sqrt(rateScale);
            const asp = kind === 0 ? 1.9 + 1.3 * rng.next() : 1.0 + 0.5 * rng.next();
            list.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, life: l, size: sz, aspect: asp, kind, tint: rng.next() });
          }
        }
        return;
      }

      const p = prog(u);
      if (p <= 0 || p >= 2) return;
      const cut = -edgeSpan + 2 * edgeSpan * (p <= 1 ? p : p - 1);
      if (Math.abs(cut) >= SPARK_RADIUS) return;
      const rate = sparks * rateScale * io.density;
      state.acc += rate * dt;
      let births = Math.min(40, Math.floor(state.acc));
      state.acc -= births;
      if (births <= 0) return;

      // Intersect the cut with the screen rectangle and with the emission disc around the origin.
      const wMax = HALF_W * 0.96;
      const hMax = HALF_H * 0.96;
      const chord = Math.sqrt(Math.max(0, SPARK_RADIUS * SPARK_RADIUS - cut * cut));
      let lo = -chord;
      let hi = chord;
      if (Math.abs(dy) > 1e-5) {
        const x1 = (cut * dx - wMax) / dy;
        const x2 = (cut * dx + wMax) / dy;
        lo = Math.max(lo, Math.min(x1, x2));
        hi = Math.min(hi, Math.max(x1, x2));
      } else if (Math.abs(cut * dx) > wMax) {
        return;
      }
      if (Math.abs(dx) > 1e-5) {
        const y1 = (-hMax - cut * dy) / dx;
        const y2 = (hMax - cut * dy) / dx;
        lo = Math.max(lo, Math.min(y1, y2));
        hi = Math.min(hi, Math.max(y1, y2));
      } else if (Math.abs(cut * dy) > hMax) {
        return;
      }
      if (!(hi > lo)) return;

      for (let k = 0; k < births; k += 1) {
        const across = lo + (hi - lo) * rng.next();
        const x = cut * dx - across * dy;
        const y = cut * dy + across * dx;
        const base = life * (0.62 + 0.55 * rng.next());
        const l = Math.min(base, remaining * 0.98);
        if (l >= 0.06) {
          const off = (rng.next() - rng.next()) * 1.85;
          const dirAng = rad + off;
          const sp = speed * (0.35 + 0.65 * rng.next());
          const kind = rng.next() < 0.68 ? 0 : 1;
          const sz = (kind === 0 ? 0.064 + 0.055 * rng.next() : 0.048 + 0.04 * rng.next()) * Math.sqrt(rateScale);
          const asp = kind === 0 ? 2.5 + 1.6 * rng.next() : 1.0 + 0.9 * rng.next();
          list.push({
            x,
            y,
            vx: Math.cos(dirAng) * sp + (rng.next() - 0.5) * 0.6,
            vy: Math.sin(dirAng) * sp + (rng.next() - 0.5) * 0.6,
            age: 0,
            life: l,
            size: sz,
            aspect: asp,
            kind,
            tint: rng.next(),
          });
        }
      }
    },
    draw(state: SparkState, pen): void {
      for (let i = 0; i < state.sparks.length; i += 1) {
        const s = state.sparks[i]!;
        const k = clamp01(s.age / s.life);
        let size = s.size;
        let alpha = 1;
        if (flat) {
          // Flat themes have no see-through paint: solid sparks shrink away instead of fading.
          const grow = Math.min(1, 0.35 + k * 3.5);
          const die = 1 - Math.max(0, (k - 0.52) / 0.48);
          size *= clamp01(grow * die);
          alpha = 1;
        } else {
          const fadeIn = Math.min(1, 0.45 + k * 5.0);
          const fadeOut = 1 - Math.max(0, (k - 0.3) / 0.7);
          alpha = clamp01(fadeIn * fadeOut * 1.2);
          size *= 0.86 + 0.14 * (1 - k);
        }
        if (size >= 0.003 && alpha >= 0.01) {
          let col: Role;
          if (k < 0.26) col = 'core';
          else if (k < 0.58) col = 'accent';
          else if (k < 0.82) col = s.tint < 0.5 ? 'accent' : 'primary';
          else col = s.tint < 0.5 ? 'primary' : 'secondary';
          pen.mark({
            x: s.x,
            y: s.y,
            size,
            sprite: s.kind === 0 ? 'spark' : 'mote',
            color: col,
            alpha,
            rot: Math.atan2(s.vy, s.vx),
            aspect: s.aspect,
            glow: flat ? 0 : 0.85,
          });
        }
      }
    },
  });

  fx.signal('covered', fx.duration * ((a + b) / 2));
  fx.sound('sweep', { at: fx.duration * START_PAD, volume: 0.72, pitch: 0.96 });
  fx.sound('sparkle', { at: fx.duration * a * 0.85, volume: 0.42, pitch: 1.1 });
  fx.sound('sweep', { at: fx.duration * b, volume: 0.66, pitch: 1.2 });
}

export default defineEffect({
  id: 'transition.diagonal-spark-wipe',
  title: 'Diagonal spark wipe',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene or level with a fast diagonal slash: a ragged diagonal cut sweeps the screen with a bright plasma edge trailing sparks, fires "covered" while the screen is covered, then carries on to reveal the new scene.',
  find: {
    en: [
      'diagonal screen transition with sparks',
      'spark diagonal wipe',
      'diagonal spark transition',
      'sparking screen wipe',
      'spark sweep transition',
      'hot edge diagonal cut',
      'scene change sparks',
    ],
    zh: ['斜向火花转场', '对角闪屏转场', '火花擦除转场', '带火花的斜切转场', '场景切换火花'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'transition',
  duration: DURATION,
  extent: EXTENT,
  params: {
    angle: {
      default: 38,
      min: -180,
      max: 180,
      about: 'Direction the diagonal cut sweeps across the screen, in degrees: 0 sweeps left to right, 90 bottom to top, 38 a steep diagonal.',
    },
    soft: {
      default: 0.5,
      min: 0,
      max: 1.5,
      about: 'Softness of the cover edge in soft themes, in effect units: 0 is a razor-sharp cut, 1.5 a wide feathered gradient.',
    },
    band: {
      default: 0.62,
      min: 0.1,
      max: 1.1,
      about: 'Width of the accent hot band trailing right behind the cutting edge, in effect units.',
    },
    edge: {
      default: 0.08,
      min: 0.03,
      max: 0.18,
      about: 'Width of the bright plasma line riding the cutting edge, in effect units.',
    },
    sparks: {
      default: 380,
      min: 120,
      max: 600,
      about: 'Sparks thrown off the sweeping edge per second while the cut crosses the middle of the screen.',
    },
    speed: {
      default: 4.6,
      min: 2.2,
      max: 6.8,
      about: 'Launch speed of the sparks in effect units per second.',
    },
    life: {
      default: 0.3,
      min: 0.14,
      max: 0.42,
      about: 'Seconds each spark stays alight before it cools out.',
    },
    jag: {
      default: 0.12,
      min: 0,
      max: 0.32,
      about: 'Raggedness of the cutting edge in effect units: 0 is a perfectly straight cut, 0.32 a torn flickering edge.',
    },
    hold: {
      default: 0.17,
      min: 0.06,
      max: 0.4,
      about: 'Share of the transition the screen stays fully covered while the game swaps scenes.',
    },
    closing: {
      default: 0.5,
      min: 0.3,
      max: 0.7,
      about: 'Share of the moving time spent covering the screen rather than revealing the new scene.',
    },
  },
  variants: {
    cinder: {
      about: 'A warm ember wipe in charred brown and orange with a slow, crowded shower of sparks.',
      colors: ['#ff8a1a', '#2c1008', '#ffe066'],
      params: { angle: 33, speed: 5.4, life: 0.34, sparks: 320, band: 0.78, edge: 0.085, jag: 0.16, hold: 0.2 },
      speed: 0.88,
      pitch: 0.92,
    },
    quick: {
      about: 'A snappy, minimal spark slash with a quick cut, short hold and fewer sparks for fast room swaps.',
      params: { hold: 0.08, closing: 0.44, sparks: 200, life: 0.2, jag: 0.05, soft: 0.18, band: 0.42, edge: 0.055 },
      speed: 1.55,
      pitch: 1.2,
    },
    blade: {
      about: 'A razor-thin ice-blue diagonal cut that sweeps steeply with sparse, fast glinting sparks.',
      colors: ['#c8fbff', '#156b85', '#ffffff'],
      params: { angle: 56, soft: 0.02, edge: 0.05, band: 0.26, jag: 0, hold: 0.12, closing: 0.42, sparks: 140, speed: 6, life: 0.2 },
      pitch: 1.15,
    },
    storm: {
      about: 'A wide ragged diagonal weld with a long hold and a dense storm of flying sparks.',
      params: { angle: 24, soft: 0.28, band: 0.98, edge: 0.1, jag: 0.28, hold: 0.32, closing: 0.55, sparks: 420, speed: 6.2, life: 0.38 },
      speed: 0.82,
      pitch: 0.86,
    },
  },
  build(fx) {
    buildSweep(fx, false);
  },
  reduced(fx) {
    buildSweep(fx, true);
  },
});

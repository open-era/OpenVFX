import { bump, clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { dialFace, dialNeedle, dialTicks } from '../../shapes/vehicle-dial.ts';

type Param =
  | 'sweepRange' | 'needleCount' | 'settleTime' | 'dialSize' | 'dialArc' | 'tickCount' | 'swingSpeed' | 'backlight';

/** Seconds the whole play lasts. */
const DUR = 3.6;
/** Seconds the dials take to come up at the start. */
const WAKE = 0.18;
/** Seconds before the first needle moves. */
const START = 0.3;
/** Seconds the dials take to shut off at the end. */
const LEAVE = 0.25;
/** A dial's quad is this much bigger than the dial, so its glow is never cut off. */
const ROOM = 1.25;
/** Each dial's glass is tinted by the next of these, and its lit ticks take the next of those, so a list of colours shows. */
const FACE = ['primary', 'secondary', 'accent'] as const;
const LIT = ['accent', 'core', 'primary'] as const;

/**
 * One builder for both versions. `calm` is the reduced-motion one: the needles still sweep and park, but they do not
 * overshoot at the top or bounce on the pin, and nothing pings.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const n = Math.max(1, Math.round(fx.p.needleCount));
  const speed = fx.p.swingSpeed;
  const peak = fx.p.sweepRange;
  const settle = fx.p.settleTime;
  const sweep = (fx.p.dialArc * Math.PI) / 180;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  // A cluster of more than three dials gets smaller dials, so it stays about as wide.
  const R = fx.p.dialSize * Math.min(1, 3 / n);
  const Q = R * ROOM;
  const gap = 2.08 * R;
  const rimW = 0.07 * (0.8 + 0.2 * chunk);

  // Timing, in seconds: the needles swing up one after another across a fixed span, hold, then fall back across a
  // second span, each landing on the pin and settling.
  const upDur = 0.5 / speed;
  const upWave = 0.45 / speed;
  const hold = 0.18;
  const fallDur = 0.42 / speed;
  const dnWave = 0.7 / speed;
  const dn0 = START + upWave + upDur + hold;
  const tUp = (i: number): number => START + (n > 1 ? (i / (n - 1)) * upWave : 0);
  const tDn = (i: number): number => dn0 + (n > 1 ? (i / (n - 1)) * dnWave : 0);
  const tPark = (i: number): number => tDn(i) + fallDur;

  // The needle: up with a touch of overshoot, held, down, then bouncing on the pin before it is parked at zero.
  const upEase = (x: number): number => ease.outCubic(x) + (calm ? 0 : 0.06 * Math.sin(Math.PI * x) ** 2);
  const value = (i: number, t: number): number => {
    if (t < tDn(i)) return peak * upEase(clamp01((t - tUp(i)) / upDur));
    const x = clamp01((t - tDn(i)) / fallDur);
    const tau = t - tPark(i);
    if (tau <= 0) return peak * (1 - ease.inOut(x));
    if (calm || tau >= settle) return 0;
    return 0.06 * peak * Math.exp((-3.5 * tau) / settle) * Math.abs(Math.sin((tau * Math.PI * 3) / settle));
  };
  const scale = (t: number): number => (0.5 + 0.5 * ease.outBack(clamp01(t / WAKE))) * (1 - ease.in(clamp01((t - (DUR - LEAVE)) / (LEAVE * 0.8))));

  const shared = { radius: 1 / ROOM, bloom: fx.p.backlight };
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * gap;
    const size = (u: number): number => Q * scale(u * DUR);
    const v = (u: number): number => value(i, u * DUR);
    fx.shape(dialFace, {
      name: 'dials', dur: DUR, loop: false, pos: [x, 0], size, color: 'core', color2: 'primary', color3: FACE[i % 3] ?? 'secondary', glow: 0.3,
      p: { ...shared, width: rimW },
    });
    fx.shape(dialTicks, {
      name: 'ticks', dur: DUR, loop: false, pos: [x, 0], size, color: 'secondary', color2: LIT[i % 3] ?? 'accent', color3: 'core', glow: 0.7,
      p: {
        ...shared, radius: 0.68, sweep, count: Math.round(fx.p.tickCount), minor: 2,
        len: 0.15 * (0.85 + 0.15 * chunk), tick: 0.026 * (0.7 + 0.3 * chunk), lit: v,
        flash: (u) => {
          const t = u * DUR;
          const top = clamp01(1 - Math.abs(t - (tUp(i) + upDur)) / 0.25);
          return calm ? 0 : top;
        },
      },
    });
    fx.shape(dialNeedle, {
      name: 'needles', dur: DUR, loop: false, pos: [x, 0], size, color: 'core', color2: 'secondary', color3: 'accent', glow: 0.8,
      p: { ...shared, radius: 0.7, sweep, value: v, width: 0.05 * (0.8 + 0.2 * chunk), hub: 0.085 * (0.8 + 0.2 * chunk) },
    });

    // A ring runs out from the dial's rim as its needle lands on the pin.
    if (!calm) {
      fx.shape(ring, {
        name: 'ping', at: tPark(i), dur: 0.3, loop: false, pos: [x, 0], size: Q * 1.5 * k, color: 'accent', color2: 'core', glow: 0.6,
        alpha: fall(0.3, ease.out), p: { radius: ramp(0.55, 0.88, ease.outCubic), width: ramp(0.09, 0.015, ease.out), bloom: 0.7 },
      });
      // And a few sparks fly from the tip as the needle reaches the top.
      const a = Math.PI / 2 + sweep / 2 - peak * sweep;
      const tip = 0.7 * 0.92 * Q;
      fx.sprites({
        name: 'sparks', at: tUp(i) + upDur * 0.85, sprite: 'spark', count: Math.max(2, Math.round(5 * k)), emit: 0.04, life: [0.2, 0.4],
        from: { shape: 'disc', r: 0.04 * R, at: [x + Math.cos(a) * tip, Math.sin(a) * tip] }, dir: a, spread: 1.6, speed: [0.8 * R, 2.2 * R], drag: 4,
        size: [0.04, 0.07], aspect: [2, 3.5], sizeOver: fall(0.3), color: ['core', 'accent'], glow: 1,
      });
    }
  }

  // ---- The backlight: a soft warm wash behind the cluster in themes that have light, and a light for hosts that do.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'backlight', dur: DUR, loop: false, size: [(u) => (n * gap * 0.5 + R) * scale(u * DUR), (u) => 1.6 * R * scale(u * DUR)],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u) => 0.35 * Math.min(1, fx.p.backlight) * fx.look.edge * bump(0.5)(clamp01(u * 1.2)), p: { power: 1.6 },
    });
  }
  fx.light({ name: 'backlight', dur: DUR, color: 'primary', radius: 3.5 * R * n, intensity: bump(0.4) });

  fx.sound('sweep', { at: START, volume: 0.5, pitch: 1.3 });
  fx.sound('sparkle', { at: START + upWave + upDur, volume: 0.4, pitch: 1.2 });
  fx.sound('sweep', { at: dn0, volume: 0.4, pitch: 0.8 });
  fx.sound('pop', { at: tPark(n - 1), volume: 0.45, pitch: 1.4 });
}

export default defineEffect({
  id: 'vehicle.car-cabin',
  title: 'Dashboard needle sweep',
  category: 'vehicle',
  kind: 'hud',
  objects: ['dials'],
  use: 'A vehicle powers up and its dashboard runs its self-test: every needle swings to the top of its dial and falls back to rest, one after another. Play it at the middle of the instrument cluster.',
  find: {
    en: ['dashboard', 'gauge', 'needle sweep', 'speedometer', 'instrument cluster', 'car dashboard', 'self test', 'dial', 'startup', 'power on', 'cockpit', 'tachometer'],
    zh: ['仪表盘', '指针', '自检', '车速表', '转速表', '仪表', '车内', '启动'],
  },
  events: ['ui.ready', 'level.start', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 3,
  extentMax: 4.4,
  params: {
    sweepRange: { default: 1, min: 0.4, max: 1, about: 'How far round the dial the needles swing at the top: 1 is the whole dial, 0.4 under half of it.' },
    needleCount: { default: 3, min: 1, max: 4, about: 'How many dials are in the cluster, rounded to a whole number; each has its own needle.' },
    settleTime: { default: 0.5, min: 0.2, max: 0.7, about: 'Seconds a needle bounces on the pin after it falls back: short is a crisp stop, long a springy one.' },
    dialSize: { default: 0.8, min: 0.5, max: 1.2, about: 'Radius of each dial in units; more than three dials shrink to keep the cluster as wide.' },
    dialArc: { default: 270, min: 200, max: 300, about: 'How many degrees the dial covers from its zero to its end: 200 a half-moon, 300 almost a full circle.' },
    tickCount: { default: 9, min: 6, max: 13, about: 'How many major ticks the scale has, with a minor tick between each pair; rounded to a whole number.' },
    swingSpeed: { default: 1, min: 0.9, max: 1.8, about: 'How fast the needles swing up and fall back: 0.9 a stately test, 1.8 a quick flick.' },
    backlight: { default: 1, min: 0, max: 2, about: 'How brightly the dials, ticks and needles glow and light the dash behind them; 0 for none.' },
  },
  variants: {
    sport: {
      about: 'A quick red-orange racing cluster: four small dials flicked up and down fast with a sharp bounce.',
      colors: { primary: '#ff3b1f', secondary: '#7a0f0a', accent: '#ffb02e', core: '#fff1d6' },
      params: { needleCount: 4, swingSpeed: 1.7, settleTime: 0.3, tickCount: 11 },
    },
    classic: {
      about: 'A single large amber dial with a slow, springy needle, like an old car coming to life.',
      colors: ['#ffb347', '#7a3a00', '#ffe6b0'], params: { needleCount: 1, dialSize: 1.15, swingSpeed: 0.9, settleTime: 0.7, tickCount: 12, dialArc: 250 },
    },
    cold: {
      about: 'A cool blue electric-car cluster with short sweeps and a clean, quiet stop.',
      colors: ['#5cc8ff', '#1b4b9a', '#c8f1ff'], params: { sweepRange: 0.7, settleTime: 0.2, backlight: 1.5, dialArc: 240 },
    },
    quiet: {
      about: 'A plain test with no rings or sparks and a dim backlight, for a background dashboard.',
      params: { backlight: 0.3 }, parts: { ping: { off: true }, sparks: { off: true }, backlight: { off: true } }, volume: 0.5, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

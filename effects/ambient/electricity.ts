import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'gap' | 'branches' | 'flash' | 'jag' | 'width' | 'glow' | 'sparks' | 'charge';

/** Seconds after the thread dies that the two lit points take to fade out. */
const AFTER = 0.2;
/** The thread is drawn as pieces with a kink between each; this many kinks inside one thread. */
const KINKS = 9;
/** The longest the effect runs: the slowest charge, the longest flash and the afterglow. */
const TOTAL = 0.9;

/** Random kink offsets, -1..1, one set for each drawing the thread is redrawn in, with both ends pinned to 0. */
function kinkSets(fx: Fx<Param>, sets: number, calm: boolean): number[][] {
  const out: number[][] = [];
  const count = calm ? 1 : sets;
  for (let i = 0; i < count; i += 1) {
    const row = [0];
    for (let k = 0; k < KINKS; k += 1) row.push(fx.rand.range(-1, 1));
    row.push(0);
    out.push(row);
  }
  return out;
}

/** The kink at place s (0..1) along a thread, straight lines between the set's random values. */
function kinkAt(row: readonly number[], s: number): number {
  const x = Math.min(0.9999, Math.max(0, s)) * (KINKS + 1);
  const i = Math.floor(x);
  const a = row[i] ?? 0;
  const b = row[i + 1] ?? 0;
  return a + (b - a) * (x - i);
}

/**
 * One static spark. The origin is the middle of the gap, which lies along x: the fingertip on the left, the knob on
 * the right. The glow of both ends builds, the thread jumps, forks flicker off it and the two ends stay lit a moment.
 * `calm` is the reduced-motion version: one steady thread, no star, no ring and no flicker.
 */
function spark(fx: Fx<Param>, calm: boolean): void {
  const g = fx.p.gap;
  const half = g / 2;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const charge = fx.p.charge;
  const flash = fx.p.flash;
  const thread = charge + flash;
  const total = thread + AFTER;
  const tt = (sec: number): number => sec / total;
  const A: Vec2 = [-half, 0];
  const B: Vec2 = [half, 0];

  // The thread is redrawn about 40 times a second: each drawing has its own kinks, so it crackles.
  const frames = Math.max(3, Math.round(flash * 40));
  const frameOf = (u: number): number => (calm ? 0 : Math.min(frames - 1, Math.max(0, Math.floor(u * frames))));
  const sets = kinkSets(fx, frames, calm);
  // How far a kink swings sideways: more for a longer gap, never nothing, scaled by the jag parameter.
  const swing = fx.p.jag * (0.06 * g + 0.035) * (1 + 0.5 * fx.look.jitter);
  const mainPoint = (s: number, u: number): Vec2 => {
    const off = kinkAt(sets[frameOf(u)] ?? [], s) * swing;
    // The thread is pulled slightly into the gap's middle, so both ends meet the points squarely.
    return [A[0] + (B[0] - A[0]) * s, off * Math.sin(Math.PI * Math.min(1, s * 1.05))];
  };

  const w = fx.p.width * (fx.look.solid > 0 ? 1 + 0.35 * (fx.look.chunk - 1) : 1) * k;
  const taper = (s: number): number => 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
  const jump = ramp(0, 1, ease.outCubic);
  // The head crosses the gap in the first fifth of the flash; the thread then holds and thins away.
  const head = (u: number): number => Math.min(1, jump(Math.min(1, u / 0.22)));
  const body = keys([0, 1], [0.3, 0.9], [0.7, 0.65], [1, 0]);

  // The wide, lit-from-within envelope round the thread, then the white-hot core of it.
  // Flat styles have no soft light to carry that envelope, so there the core alone is drawn, in their ink outline.
  if (fx.look.solid <= 0) {
    fx.ribbon({
      name: 'thread', at: charge, dur: flash, path: mainPoint, head, tail: 0, taper, segments: (KINKS + 1) * 2,
      width: (u) => (fx.look.solid > 0 ? 1.9 : 2.6) * w * body(u), color: ['primary', 'secondary'], glow: 1, alpha: 1,
    });
  }
  fx.ribbon({
    name: 'thread', at: charge, dur: flash, path: mainPoint, head, tail: 0, taper, segments: (KINKS + 1) * 2,
    width: (u) => w * body(u), color: ['core', 'primary'], glow: 1, alpha: 1,
  });

  // Forks: short crooked threads that jump off the main one and die away, the number set by `branches`.
  const forks = calm ? 0 : Math.round(fx.p.branches);
  for (let i = 0; i < forks; i += 1) {
    const root = 0.2 + 0.6 * ((i + fx.rand.range(0.1, 0.9)) / forks);
    // A fork leaves up or down in turn, slanted toward the knob or the fingertip.
    const side = i % 2 === 0 ? 1 : -1;
    const len = (0.28 + 0.28 * g) * fx.rand.range(0.8, 1.25);
    const own = kinkSets(fx, frames, false);
    const lean = fx.rand.range(-0.7, 0.7);
    const norm = Math.hypot(lean, 1);
    const ux = lean / norm;
    const uy = side / norm;
    fx.ribbon({
      name: 'branches', at: charge, dur: flash,
      path: (s, u) => {
        const r = mainPoint(root, u);
        const off = kinkAt(own[frameOf(u)] ?? [], s) * swing * 1.1 * Math.sin(Math.PI * Math.min(1, s * 1.1));
        return [r[0] + ux * len * s - uy * off, r[1] + uy * len * s + ux * off];
      },
      head: (u) => Math.min(1, ease.outCubic(Math.min(1, Math.max(0, (u - 0.08) / 0.3)))),
      tail: (u) => (u < 0.6 ? 0 : ease.in(Math.min(1, (u - 0.6) / 0.4)) * 0.9),
      width: (u) => 0.75 * w * keys([0, 1], [0.6, 0.8], [1, 0])(u), taper: (s) => 1 - 0.7 * s, segments: 8,
      color: ['accent', 'primary'], glow: 1, alpha: 1,
    });
  }

  // The two lit points, the fingertip and the knob: each swells while the charge builds, flares as the thread
  // lands and dies away after it. The rest of the hand and the knob are lit from these.
  const lit = calm
    ? keys([0, 0], [tt(charge), 0.8], [tt(thread), 0.8], [1, 0])
    : keys([0, 0], [tt(charge), 0.5], [tt(charge) + 0.012, 1], [tt(thread), 0.65], [1, 0]);
  const swell = keys([0, 0.6], [tt(charge), 0.85], [tt(charge) + 0.012, 1.2], [1, 0.8]);
  const size = fx.p.glow * (0.8 + 0.2 * Math.min(1.4, g)) * k;
  const ends: readonly [Vec2, 'accent' | 'primary'][] = [[A, 'accent'], [B, 'primary']];
  for (const [at, c] of ends) {
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'glow', dur: total, pos: at, size: (u) => size * swell(u), color: c, color2: 'secondary', alpha: lit, glow: 1, p: { power: 1.4 },
      });
    } else {
      fx.shape(disc, {
        name: 'glow', dur: total, pos: at, size: (u) => size * 0.42 * swell(u), color: c, color2: 'secondary',
        alpha: (u) => 0.55 * lit(u), glow: 0.6, p: { radius: 0.8, bloom: 0 },
      });
    }
  }

  if (!calm) {
    // The instant it lands: a small star at the middle of the thread and a ring that jumps outward.
    fx.shape(burst, {
      name: 'flash', at: charge, dur: 0.1, size: ramp(0.22 * (0.6 + 0.4 * g), 0.45 * (0.6 + 0.4 * g) * k, ease.outExpo), rot: fx.rand.angle(),
      color: 'primary', color2: fx.recoloured('flash') ? 'primary' : 'core', alpha: fall(0.2), glow: 0.9,
      p: { spikes: 8, sharp: 3.2, inner: ramp(0.3, 0.12), jitter: 0.6 },
    });
    fx.shape(ring, {
      name: 'ring', at: charge + 0.02, dur: 0.2, size: (0.6 + 0.4 * g) * k, color: 'accent', color2: 'primary', alpha: fall(0.15, ease.out), glow: 0.8,
      p: { radius: ramp(0.2, 0.95, ease.outCubic), width: ramp(0.06, 0.015, ease.out) },
    });
    // Tiny bright sparks flung off the path of the thread.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: charge, count: fx.p.sparks * n, emit: 0.03, life: [0.12, 0.34],
      from: { shape: 'line', from: A, to: B }, dir: Math.PI / 2, spread: 3.1, speed: [1.5, 5], drag: 4.5, gravity: 7,
      size: [0.045, 0.08], aspect: [2.5, 4.5], sizeOver: fall(0.3), color: ['core', 'primary', 'accent', 'secondary'], glow: 1,
    });
  }

  // The air close to the fingertip crawls with a few faint motes while the charge builds.
  if (!calm) {
    fx.sprites({
      name: 'sparks', sprite: 'mote', count: Math.max(2, Math.round(fx.p.sparks * 0.25)) * n, emit: Math.max(0.05, charge * 0.8), life: [0.1, 0.22],
      from: { shape: 'disc', r: 0.3, at: A }, dir: 0, spread: 2.6, speed: [0.4, 1.2], drag: 3, size: [0.07, 0.12],
      sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]), color: ['accent', 'primary'], glow: 1,
    });
  }

  fx.light({ name: 'light', at: 0, dur: total, color: 'primary', intensity: (u) => 1.8 * lit(u), radius: 3 + g, pos: [0, 0] });
  fx.sound('zap', { at: charge, volume: 0.6, pitch: 1.5 });
}

export default defineEffect({
  id: 'ambient.electricity',
  title: 'Static spark',
  category: 'ambient',
  kind: 'branch',
  objects: [],
  use: 'A static shock: a thin blue thread of electricity jumps a small gap between two things, such as a fingertip and a doorknob, a switch, a rail or a sparking cable. Play it at the middle of the gap, lying along x.',
  find: {
    en: ['static spark', 'static shock', 'electric arc', 'doorknob spark', 'electricity', 'zap', 'short circuit', 'arc between two points', 'crackle'],
    zh: ['静电', '电火花', '电弧', '电击', '放电', '门把手静电'],
  },
  events: ['player.hurt', 'spell.lightning'],
  source: 'electricity/doorknob-crackle',
  timing: 'once',
  duration: TOTAL,
  extent: 1.6,
  // The gap at its widest plus the lit points at their biggest, with a fork leaving a long thread.
  extentMax: 3.7,
  params: {
    gap: { default: 1.4, min: 0.5, max: 3.2, about: 'How far the thread jumps, in units: 0.5 a fingertip and a knob, 3 a long arc.' },
    branches: { default: 3, min: 0, max: 6, about: 'Short forks that jump off the thread; 0 for none. Rounded to a whole number.' },
    flash: { default: 0.14, min: 0.05, max: 0.3, about: 'How long the thread stays lit, in seconds: 0.05 a snap, 0.3 a long crackle.' },
    jag: { default: 1, min: 0.2, max: 2, about: 'How crooked the thread is: 0.2 nearly straight, 2 sharply kinked.' },
    width: { default: 0.1, min: 0.05, max: 0.22, about: 'Thickness of the white-hot core of the thread, in units; the glow round it is wider.' },
    glow: { default: 0.75, min: 0.35, max: 1.4, about: 'Size of the lit points at the fingertip and the knob, in units.' },
    sparks: { default: 14, min: 0, max: 40, about: 'Tiny sparks flung off the thread; 0 for none, with only a few faint motes left as it charges.' },
    charge: { default: 0.14, min: 0.05, max: 0.4, about: 'How long the two points glow up before the thread jumps, in seconds.' },
  },
  variants: {
    violent: {
      about: 'A hard discharge across a wide gap: a long, sharply kinked arc with many forks and a shower of sparks.',
      colors: ['#b58cff', '#6a3cff', '#ffd1ff'],
      params: { gap: 2.6, branches: 6, jag: 1.7, width: 0.16, sparks: 34, flash: 0.22, glow: 1.1 },
    },
    faint: {
      about: 'A tiny nip of static: a thin straight thread with no forks and almost no sparks.',
      params: { gap: 0.9, branches: 0, jag: 0.35, width: 0.08, sparks: 6, flash: 0.12, glow: 0.85, charge: 0.22 },
    },
    slowBuild: {
      about: 'A long, nervous charge: both points glow for a while, then a long thread crackles and settles.',
      colors: ['#ffb44a', '#ff6a1a', '#fff0b0'],
      params: { charge: 0.38, flash: 0.28, glow: 1.1, branches: 2, sparks: 8 },
    },
    toxic: {
      about: 'A sickly green arc with a lot of crooked forks, for a leaking cable or a poisoned machine.',
      colors: ['#7cff6b', '#1f9e3a', '#e6ff8a'],
      params: { branches: 5, jag: 1.5, sparks: 22 },
    },
    drumPulse: {
      about: 'A pulse of sparks jumping between two drums: both ends flare wide and bright and a dense shower of embers crosses the gap.',
      colors: ['#ff5a2a', '#b3120a', '#fff0b8'],
      params: { gap: 2, branches: 4, jag: 1.3, width: 0.13, sparks: 32, flash: 0.2, glow: 1.4, charge: 0.2 },
    },
  },
  build(fx) {
    spark(fx, false);
  },
  reduced(fx) {
    spark(fx, true);
  },
});

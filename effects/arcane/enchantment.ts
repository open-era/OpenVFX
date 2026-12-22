import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Pen, SimIo } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

/** One slow sway of the fingers. 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
/** Seconds the fingers take to close before the first bun lifts. */
const OPEN = 0.28;
/** Seconds between one bun leaving the tray and the next, at the default lag. */
const STAGGER = 0.07;
/** How hard a loosed bun falls, in units per second squared, at the game's gravity of 1. */
const FALL = 18;
/** The ending, in seconds after stop(): the threads snap by SNAP, buns land by about 0.4, everything is gone by GONE. */
const SNAP = 0.1;
const GONE = 0.56;
const RELEASE = 0.7;
/** The sim's step, in seconds: a drawing between two steps moves each bun on by the part of a step since the last one. */
const STEP = 1 / 60;
/** Segments a thread is drawn in. */
const SEGS = 7;

interface Bun {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Fixed random number of this bun. */
  r: number;
  /** Place in the line, -(n-1)/2 .. (n-1)/2. */
  c: number;
  /** Length of its thread, in units. */
  len: number;
  /** Seconds after the stop that it first touched the tray; -1 while it has not. */
  landed: number;
  /** Seconds after the stop that it last touched the tray. */
  touch: number;
}
interface State { buns: Bun[]; px: number; py: number; pz: number; pvx: number; pvy: number; pvz: number; ph: number; t: number }

export default defineEffect({
  id: 'arcane.enchantment',
  title: 'Baker\'s pinch',
  category: 'arcane',
  use: 'A baker-mage pinches the air above a tray and a line of buns rises on fine threads of flour. Play it on the tray while the spell is held, and stop it when the fingers part.',
  find: {
    en: ['baker\'s pinch', 'levitate food', 'floating buns', 'enchanted dough', 'pinch spell', 'kitchen magic', 'puppet strings', 'hanging threads', 'cooking spell'],
    zh: ['面包师的捏合', '悬浮面包', '魔法厨房', '面粉丝线', '提线魔法'],
  },
  events: ['charge.gather', 'buff.luck'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  center: [0, 1.5],
  extentMax: 6,
  params: {
    buns: { default: 5, min: 2, max: 7, about: 'Buns in the line. Rounded to a whole number.' },
    pinchHeight: { default: 2.4, min: 1.2, max: 4, about: 'How high above the tray the fingers pinch, in units. The game can also drive it live with handle.set("pinch", 0 to 1), the share of this height.' },
    lag: { default: 0.45, min: 0, max: 1, about: 'How far each bun trails behind the one before and behind the fingers: 0 follows tightly and quickly, 1 sways late and loosely.' },
    threadLength: { default: 1.3, min: 0.6, max: 2.2, about: 'Length of the flour threads the buns hang on, in units.' },
    bunSize: { default: 0.34, min: 0.2, max: 0.5, about: 'Radius of a bun, in units.' },
    fan: { default: 1, min: 0.6, max: 1.3, about: 'How far apart the buns hang: 0.6 bunches them under the fingers, 1.3 spreads them wide.' },
    sway: { default: 0.5, min: 0, max: 1.2, about: 'How far the fingers swing from side to side, in units; 0 holds them still.' },
    flour: { default: 14, min: 2, max: 40, about: 'Flour specks shaken loose per second.' },
    flourDrift: { default: 1, min: 0, max: 2.5, about: 'How far the falling flour wanders sideways: 0 drops it straight down.' },
  },
  variants: {
    toxic: {
      about: 'Green, sour dough: a long, loose line of slime-coloured buns on slack threads.',
      colors: ['#9be22a', '#3f7d14', '#e6ff6b'], params: { lag: 0.85, threadLength: 1.7, flourDrift: 1.6 },
    },
    mini: {
      about: 'A tiny batch: many small buns bunched close under quick, tight fingers.',
      params: { buns: 7, bunSize: 0.22, fan: 0.7, lag: 0.1, pinchHeight: 1.6, threadLength: 0.9, flour: 8 },
    },
    banquet: {
      about: 'A feast: big golden buns spread wide and high, with a fine cloud of flour.',
      colors: ['#ffb347', '#c2571a', '#fff0b3'], params: { buns: 6, bunSize: 0.45, fan: 1.25, pinchHeight: 3.2, flour: 32 },
    },
    still: {
      about: 'Steady hands: the fingers hold perfectly still and drop no flour, so only the buns and threads show.',
      params: { sway: 0, flour: 2, flourDrift: 0 }, parts: { flour: { off: true } },
    },
  },
  source: 'enchantment/the-bakers-pinch',
  build(fx) {
    const { pinchHeight: H, lag, threadLength, bunSize: R, fan, sway } = fx.p;
    const n = Math.max(2, Math.round(fx.p.buns));
    const soft = fx.look.edge > 0.2;
    // The core draws every mark `chunk` times larger in the flat styles; a bun's radius is in units, so it is divided back.
    const ch = fx.look.chunk;
    const pixel = fx.look.theme.pixel > 0;
    const spacing = R * 3.1 * fan;
    const seed = fx.rand.int(0x7fffffff);

    // ---- the simulation. Fingers, threads, buns and the flour they shed when they land are four parts, so four sims
    // run this same simulation from the same seed and each draws its own part.
    //
    // The fingers pinch at (px, py) and sway slowly. Each bun is on a spring to where its thread would hang it under
    // the fingers; the spring is softer and later the more `lag` and the further down the line, so the line ripples
    // behind the fingers. Forces: the game's gravity pulls the buns down on their threads (0 floats them a little
    // higher, a negative one higher still) and its wind pushes them along x. When the effect stops the fingers part, the
    // threads snap and the buns fall under the game's gravity onto the tray (or the game's floor), puff flour where
    // they land, and are gone.
    const depthOf = (c: number, r: number): number => {
      const half = Math.max(1, (n - 1) / 2);
      const arch = 1 - (c / half) * (c / half);
      return (arch - 0.35) * Math.min(0.7, spacing * 0.65) + (r - 0.5) * R * 0.9;
    };
    const init = (): State => {
      const buns: Bun[] = [];
      for (let i = 0; i < n; i += 1) {
        const c = i - (n - 1) / 2;
        const r = ((Math.imul(seed ^ (i * 0x9e3779b1), 0x85ebca6b) >>> 8) & 0xffff) / 0xffff;
        buns.push({ x: c * R * 2.6, y: R, z: (r - 0.5) * R * 0.6, vx: 0, vy: 0, vz: 0, r, c, len: threadLength * (0.72 + 0.28 * r), landed: -1, touch: -1 });
      }
      return { buns, px: 0, py: H, pz: 0, pvx: 0, pvy: 0, pvz: 0, ph: 1, t: 0 };
    };
    const step = (s: State, dt: number, t: number, io: SimIo): void => {
      s.t = t + dt;
      const base = io.floor ? io.floor.y : 0;
      const stopped = io.stopped;
      if (!stopped) {
        const want = Math.max(0, Math.min(1, io.input('pinch', 1)));
        s.ph += (want - s.ph) * (1 - Math.exp(-8 * dt));
        const k = Math.max(0, Math.min(1, (t - 0.1) / 0.5));
        const nx = sway * 0.5 * ease.inOut(k) * Math.sin((2 * Math.PI * t) / PERIOD);
        const ny = base + H * s.ph + 0.05 * sway * Math.sin((4 * Math.PI * t) / PERIOD) * k;
        const nz = sway * 0.28 * ease.inOut(k) * Math.cos((2 * Math.PI * t) / PERIOD);
        s.pvx = (nx - s.px) / dt;
        s.pvy = (ny - s.py) / dt;
        s.pvz = (nz - s.pz) / dt;
        s.px = nx;
        s.py = ny;
        s.pz = nz;
      }
      for (const b of s.buns) {
        const rest = base + R;
        if (!stopped) {
          const idx = b.c + (n - 1) / 2;
          const up = t >= OPEN + idx * STAGGER * (0.4 + lag);
          const w = (2 * Math.PI) / (0.32 + lag * (0.5 + 0.12 * idx));
          const sag = up ? 3 / (w * w) : 0;
          const tx = up ? s.px + b.c * spacing : b.c * R * 2.6;
          const ty = up ? Math.max(rest, s.py - b.len + sag) : rest;
          const tz = up ? s.pz + depthOf(b.c, b.r) : (b.r - 0.5) * R * 0.6;
          const ax = w * w * (tx - b.x) - 0.8 * w * b.vx + io.wind;
          const ay = w * w * (ty - b.y) - 0.8 * w * b.vy - (up ? 3 * io.gravity : 0);
          const az = w * w * (tz - b.z) - 0.8 * w * b.vz;
          b.vx += ax * dt;
          b.vy += ay * dt;
          b.vz += az * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          if (b.y < rest) {
            b.y = rest;
            if (b.vy < 0) b.vy = 0;
          }
        } else {
          b.vy -= FALL * io.gravity * dt;
          b.vx += io.wind * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          if (b.y <= rest && b.vy < 0) {
            b.y = rest;
            const bounce = io.floor ? io.floor.bounce : 0.25;
            b.vy = -b.vy * bounce;
            b.vx *= 0.4;
            b.vz *= 0.4;
            b.touch = io.sinceStop;
            if (b.landed < 0) b.landed = io.sinceStop;
          }
        }
      }
    };

    /** Between the sim's steps a drawing moves a bun on by the part of a step since the last one. */
    const since = (s: State, lt: number): number => Math.max(0, Math.min(STEP, lt - s.t));
    /** How much of a bun is left: 1 until it lands, then it shrinks away (every bun by GONE). */
    const left = (b: Bun, io: SimIo): number => {
      if (!io.stopped) return 1;
      const all = Math.max(0, Math.min(1, (GONE - io.sinceStop) / 0.12));
      if (b.landed < 0) return all;
      return Math.min(all, Math.max(0, Math.min(1, 1 - (io.sinceStop - b.landed - 0.07) / 0.1)));
    };

    const drawBuns = (s: State, pen: Pen, lt: number, io: SimIo): void => {
      const dt = since(s, lt);
      for (const b of s.buns) {
        const k = left(b, io);
        const x = b.x + b.vx * dt;
        const y = b.y + b.vy * dt;
        const z = b.z + b.vz * dt;
        // A bun stretches along its fall and squashes flat where it lands.
        const lands = b.touch >= 0 ? Math.max(0, 1 - (io.sinceStop - b.touch) / 0.09) : 0;
        const tall = Math.min(1.3, 1 + Math.abs(b.vy) * 0.03);
        const wide = 1.1 + 0.25 * lands;
        const rot = tall > 1.05 && lands === 0 ? Math.PI / 2 : 0;
        const asp = rot === 0 ? wide : tall;
        const rr = R * k;
        if (soft && io.density >= 0.75) pen.mark({ x, y, z: z - 0.015, size: (rr * 2) / ch, sprite: 'glow', color: 'accent', alpha: 0.16 * k, rand: b.r });
        pen.mark({ x, y: y - 0.1 * rr, z: z - 0.006, size: rr / ch, aspect: asp, rot, sprite: 'disc', color: 'secondary', alpha: 1, glow: 0, rand: b.r });
        pen.mark({ x, y: y + 0.04 * rr, z, size: (rr * 0.9) / ch, aspect: asp, rot, sprite: 'disc', color: 'gold', alpha: 1, glow: 0, rand: b.r });
        pen.mark({ x: x - 0.34 * rr, y: y + 0.36 * rr, z: z + 0.014, size: rr * 0.24, sprite: 'mote', color: 'core', alpha: 0.95, glow: soft ? 1 : 0, rand: b.r });
        // The score of the crust: two short cuts across the top.
        if (rr > 0.16 && io.density >= 0.75) {
          pen.mark({ x: x + 0.12 * rr, y: y + 0.38 * rr, z: z + 0.016, size: rr * 0.07, aspect: 2.6, rot: -0.5, sprite: 'spark', color: 'secondary', alpha: 0.9, glow: 0, rand: b.r });
        }
      }
    };

    const drawThreads = (s: State, pen: Pen, lt: number, io: SimIo): void => {
      const dt = since(s, lt);
      // Fewer, longer segments when the game thins particles (it halves them in reduced motion).
      const segs = Math.max(3, Math.round(SEGS * Math.min(1, io.density)));
      const hold = io.stopped ? Math.max(0, 1 - io.sinceStop / SNAP) : 1;
      if (hold <= 0) return;
      const px = s.px + s.pvx * dt;
      const py = s.py + s.pvy * dt;
      const pz = s.pz + s.pvz * dt;
      const draw = (b: Bun): void => {
        if (s.t < OPEN) return;
        // Free end of the thread: the bun's top. A snapping thread draws itself back up to the fingers.
        const bx = b.x + b.vx * dt;
        const by = b.y + b.vy * dt + R * 0.85;
        const bz = b.z + b.vz * dt;
        const dx = bx - px;
        const dy = by - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.05) return;
        // The thread bows away from the way the bun is being dragged, and sags where it is slack.
        const slack = Math.max(0, b.len - dist);
        const bow = Math.max(-0.3, Math.min(0.3, (b.vx - s.pvx) * -0.05));
        const bowZ = Math.max(-0.25, Math.min(0.25, (b.vz - s.pvz) * -0.05));
        const cx = (px + bx) / 2 + (-dy / dist) * bow;
        const cy = (py + by) / 2 + (dx / dist) * bow - slack * 0.6;
        const cz = (pz + bz) / 2 + bowZ;
        const w = soft ? 0.032 : 0.03;
        let ox = px;
        let oy = py;
        let oz = pz;
        for (let k = 1; k <= segs; k += 1) {
          const u = (k / segs) * hold;
          const ix = (1 - u) * (1 - u) * px + 2 * (1 - u) * u * cx + u * u * bx;
          const iy = (1 - u) * (1 - u) * py + 2 * (1 - u) * u * cy + u * u * by;
          const iz = (1 - u) * (1 - u) * pz + 2 * (1 - u) * u * cz + u * u * bz;
          const len = Math.hypot(ix - ox, iy - oy);
          if (len > 0.01) {
            pen.mark({
              x: (ix + ox) / 2, y: (iy + oy) / 2, z: (iz + oz) / 2, size: w, aspect: Math.max(1, len / 2 / w), rot: Math.atan2(iy - oy, ix - ox),
              sprite: 'spark', color: k % 3 === 0 ? 'core' : 'accent', alpha: soft ? 0.85 : 1, glow: soft ? 0.8 : 0, rand: b.r,
            });
          }
          ox = ix;
          oy = iy;
          oz = iz;
        }
      };
      s.buns.forEach(draw);
    };

    const drawFingers = (s: State, pen: Pen, lt: number, io: SimIo): void => {
      const dt = since(s, lt);
      const px = s.px + s.pvx * dt;
      const py = s.py + s.pvy * dt;
      const pz = s.pz + s.pvz * dt;
      const time = io.stopped ? io.sinceStop : s.t;
      // They close from wide open, hold with a tiny flex, then part wide when the spell is let go and shrink away.
      const gap = io.stopped
        ? 0.04 + 0.5 * ease.out(Math.min(1, time / 0.2))
        : 0.04 + 0.45 * (1 - ease.out(Math.min(1, s.t / OPEN))) + 0.012 * Math.sin(s.t * 9);
      const k = io.stopped ? Math.max(0, Math.min(1, (0.34 - time) / 0.14)) : 1;
      if (k <= 0) return;
      const pinched = io.stopped ? 0 : Math.min(1, s.t / OPEN);
      if (soft) pen.mark({ x: px, y: py, z: pz - 0.015, size: 0.5 * k, sprite: 'glow', color: 'primary', alpha: 0.3 * k, rand: 0.2 });
      for (const side of [-1, 1]) {
        pen.mark({
          x: px + side * (gap / 2 + 0.07), y: py, z: pz, size: (0.1 * k) / Math.sqrt(ch), aspect: 1.7, rot: side * 1.1, sprite: 'disc', color: 'primary', alpha: 1, glow: 0, rand: 0.4,
        });
      }
      pen.mark({ x: px, y: py, z: pz + 0.012, size: (0.06 + 0.05 * pinched) * k, sprite: 'flare', color: 'core', alpha: 0.4 + 0.6 * pinched, glow: 1, rand: 0.7 });
    };

    fx.shape(disc, {
      name: 'tray', facing: 'upright', pos: [0, -0.06, 0], size: [(n - 1) * R * 1.3 + R * 2.2, 0.1], color: 'secondary', color2: 'accent', alpha: soft ? 0.6 : 1, glow: 0.2,
      p: { radius: 0.95, bloom: 0.5 }, close: { size: keys([0, 1], [0.55, 1], [0.8, 0]) },
    });
    fx.sim<State>({ name: 'threads', facing: 'upright', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawThreads(s, pen, lt, io) });
    fx.sim<State>({ name: 'buns', facing: 'upright', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawBuns(s, pen, lt, io) });
    fx.sim<State>({ name: 'fingers', facing: 'upright', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawFingers(s, pen, lt, io) });

    // Flour shaken loose from the threads, drifting down. Its fall is the game's gravity; the drift is a sideways wander.
    const span = (n - 1) * spacing * 0.5 + R;
    fx.sprites({
      name: 'flour', sprite: 'mote', rate: fx.p.flour * fx.intensity, life: [1, PERIOD], at: OPEN + 0.3,
      from: { shape: 'box', w: 2 * span, h: Math.max(0.3, threadLength * 0.9), at: [0, H - threadLength * 0.55] },
      speed: [0, 0.3 * fx.p.flourDrift], gravity: 0.55, drag: 0.6, size: [0.03, 0.07], sizeOver: keys([0, 0.4], [0.15, 1], [0.8, 0.7], [1, 0]),
      alphaOver: pixel ? undefined : fade(0.12, 0.4), wobble: { amp: 0.15 * fx.p.flourDrift, freq: 0.9 },
      depthOffset: (p) => (p.r[3] - 0.5) * span * 0.85,
      color: ['core', 'accent', 'core'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });

    // Where each bun lands it bursts into flour. The sim's buns fall from where their threads hung them, so each puff
    // is timed to its own bun's fall, and fired from above where it lands.
    const base = fx.look.floor ? fx.look.floor.y : 0;
    const g = fx.look.gravity;
    for (let i = 0; i < n; i += 1) {
      const c = i - (n - 1) / 2;
      const r = ((Math.imul(seed ^ (i * 0x9e3779b1), 0x85ebca6b) >>> 8) & 0xffff) / 0xffff;
      const hang = Math.max(0, H - threadLength * (0.72 + 0.28 * r) - R);
      const land = g > 0.05 ? Math.min(0.42, Math.sqrt((2 * hang) / (FALL * g)) + 0.03) : 0.3;
      const bz = depthOf(c, r);
      fx.sprites({
        name: 'puff', when: 'stop', at: land, sprite: 'mote', count: 6 * fx.intensity, emit: 0.05, life: [0.2, 0.34],
        from: { shape: 'box', w: 0.3 + 0.5 * sway, h: 0.1, at: [c * spacing, base + R * 1.2] }, dir: Math.PI / 2, spread: 2.2, speed: [0.8, 2.2], gravity: 3, drag: 2.5,
        depthOffset: (p) => bz + (p.r[3] - 0.5) * 0.4,
        size: [0.04, 0.09], sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]), alphaOver: pixel ? undefined : fade(0.1, 0.5), color: ['core', 'accent', 'core'], glow: 1,
      });
    }

    fx.light({
      name: 'glow', pos: [0, H - threadLength * 0.6, 0], color: 'accent', intensity: (u) => 0.38 + 0.12 * Math.sin(2 * Math.PI * u), radius: span + 2,
    });
    fx.sound('rise', { volume: 0.5 });
    fx.sound('sparkle', { when: 'stop', volume: 0.4 });
    fx.sound('pop', { when: 'stop', at: 0.3, volume: 0.35 });
  },
});

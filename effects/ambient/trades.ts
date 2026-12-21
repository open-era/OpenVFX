import { defineEffect, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { canvasBlanket } from '../../shapes/ambient-trades.ts';

type Params = 'current' | 'spread' | 'spatter' | 'weave' | 'coolTime' | 'roll' | 'beadSize' | 'plate' | 'runTime';

/** Seconds the play takes, and the closing seconds in which everything shrinks away. */
const TOTAL = 3.6;
const LEAVE = 0.5;
/** Height of the plate's top face, of the blanket's near and far edge, and half the blanket's width, in units. */
const PLATE_Y = 0.3;
const BLANKET_TOP = -0.85;
const BLANKET_HALF = 0.45;
const HALF = 3.6;
/** Downward pull on a flying droplet, units per second squared, and the direction the fan is centred on (a little backward of straight up, away from the way the bead runs). */
const GRAVITY = 9;
const FAN = 1.75;
/**
 * The workbench layout lies in ground space: authored (x, y) stays the 2D picture, while the 3D floor view maps
 * screen y to depth on the bench and lifts each layer by its own small height. The layers are kept just above the
 * bench and each other so they never z-fight, and small enough that flat 2D hosts keep drawing every mark.
 */
const CLOTH_H = 0.002;
const PLATE_H = 0.006;
const SEAM_H = 0.010;
const TRAIL_H = 0.014;
const GLOW_H = 0.017;
const DROP_H = 0.020;

interface Drop { x: number; y: number; vx: number; vy: number; age: number; size: number; fy: number; landed: boolean; rot: number; spin: number }
interface State { rng: Rng; drops: Drop[]; owed: number }

/** The role a droplet is painted with at this heat (1 white-hot, 0 cold): core, then the main colour, then the deep one, then a dark speck. */
const roleOf = (heat: number): Role => (heat > 0.66 ? 'core' : heat > 0.36 ? 'primary' : heat > 0.12 ? 'accent' : 'dark');

/** Both versions share one builder; `calm` is the reduced-motion one: a steady arc, no camera shake, no flicker. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const half = fx.p.plate / 2;
  const run = fx.p.runTime;
  const beadSize = fx.p.beadSize * Math.sqrt(fx.p.current);
  const progress = (t: number): number => Math.min(1, Math.max(0, t / run));
  const beadX = (t: number): number => -half + 2 * half * progress(t);
  const beadY = PLATE_Y + 0.17;
  const leave = (t: number): number => Math.min(1, Math.max(0, (TOTAL - t) / LEAVE));
  const appear = (t: number): number => Math.min(1, t / 0.12);
  // The arc wavers by whole beats (so it repeats exactly): a stand-in for current ripple.
  const flicker = (u: number): number => (calm ? 0 : 0.5 * Math.sin(TAU * 37 * u) + 0.5 * Math.sin(TAU * 61 * u + 2));

  // ---- the work: a steel plate, the weld laid behind the bead, and the canvas blanket on the floor below.
  // Plate, seam and bead trail lie across the bench in ground space: (x, y) is the picture, z their height.
  fx.ribbon({
    name: 'plate', space: 'ground',
    path: (s): [number, number, number] => [(s * 2 - 1) * (half + 0.4), PLATE_Y - 0.1, PLATE_H],
    width: (u) => 0.22 * leave(u * TOTAL),
    alpha: (u) => (leave(u * TOTAL) > 0.05 ? 1 : 0), taper: () => 1, color: 'secondary', glow: 0,
  });
  fx.ribbon({
    name: 'seam', space: 'ground',
    path: (s): [number, number, number] => [-half + s * 2 * half, PLATE_Y + 0.02, SEAM_H],
    head: (u) => progress(u * TOTAL), tail: 0,
    width: (u) => 0.09 * leave(u * TOTAL), alpha: (u) => (leave(u * TOTAL) > 0.05 ? 1 : 0), taper: () => 1, color: 'accent', glow: 0.3,
  });
  fx.shape(canvasBlanket, {
    name: 'blanket', space: 'ground',
    size: [(u) => (HALF + 0.15) * leave(u * TOTAL), (u) => (BLANKET_HALF + 0.15) * leave(u * TOTAL)],
    pos: (u): [number, number, number] => [0, BLANKET_TOP - BLANKET_HALF * leave(u * TOTAL), CLOTH_H],
    color: 'accent', color2: 'secondary', color3: 'secondary', glow: 0, p: { cell: 0.2 * fx.p.weave, fold: 1 },
  });

  // ---- the bead: a hot trail laid behind it, the bead itself, and the arc's own star, all riding the plate.
  const trail = 0.9;
  fx.ribbon({
    name: 'bead', space: 'ground',
    path: (s, u) => {
      const t = u * TOTAL;
      const behind = Math.min(trail, beadX(t) + half) * (t > run ? Math.max(0, 1 - (t - run) / 0.35) : 1);
      return [beadX(t) - behind * (1 - s), PLATE_Y + 0.08, TRAIL_H];
    },
    width: (u) => 0.3 * beadSize * appear(u * TOTAL) * leave(u * TOTAL), alpha: (u) => (leave(u * TOTAL) > 0.05 ? 1 : 0), color: ['secondary', 'primary', 'core'], glow: 0.9,
  });
  const lit = (u: number): number => beadSize * appear(u * TOTAL) * leave(u * TOTAL) * (t(u) < run + 0.35 ? 1 : Math.max(0, 1 - (t(u) - run - 0.35) / 0.2));
  const t = (u: number): number => u * TOTAL;
  fx.shape(disc, {
    name: 'bead', space: 'ground', size: (u) => 0.33 * lit(u) * (1 + 0.18 * flicker(u)),
    pos: (u): [number, number, number] => [beadX(t(u)), beadY, GLOW_H],
    color: 'primary', color2: 'core', glow: 1, p: { radius: 0.62, bloom: 1 },
  });
  if (!flat) {
    fx.shape(glow, {
      name: 'arc', space: 'ground', size: (u) => 1.2 * lit(u) * (1 + 0.1 * flicker(u)),
      pos: (u): [number, number, number] => [beadX(t(u)), beadY, GLOW_H], color: 'primary', color2: 'core',
      glow: 1, alpha: 0.7, p: { power: 1.5, radius: 0.85 },
    });
  }
  fx.shape(burst, {
    name: 'arc', space: 'ground', size: (u) => 0.7 * lit(u) * (0.8 + 0.3 * flicker(u)),
    pos: (u): [number, number, number] => [beadX(t(u)), beadY, GLOW_H],
    rot: (u) => (calm ? 0 : (((Math.sin(Math.floor(u * TOTAL * 24) * 12.9898) * 43758.5453) % 1) + 1) * TAU),
    color: 'core', color2: 'primary', glow: 1, p: { radius: 0.9, spikes: 6, sharp: 2.2, inner: 0.12, jitter: 0.5 },
  });

  // ---- the spatter: droplets flicked from the bead in a fan, which fall onto the blanket, bounce once, roll to a stop and
  // cool from white-hot to a dark speck. Two sims run the same droplets from the same seed: one draws them in the air,
  // the other draws the specks they become on the cloth.
  const seed = fx.rand.int(0x7fffffff);
  const cool = fx.p.coolTime;
  const friction = 3.2 / fx.p.roll;
  const init = (): State => ({ rng: new Rng(seed), drops: [], owed: 0 });
  const step = (s: State, dt: number, t0: number, io: SimIo): void => {
    const t1 = t0 + dt;
    const rng = s.rng;
    if (t1 < run) s.owed += fx.p.spatter * fx.p.current * io.intensity * io.density * dt;
    while (s.owed >= 1 && s.drops.length < 500) {
      s.owed -= 1;
      const a = FAN + (rng.next() - 0.5) * fx.p.spread;
      const speed = rng.range(2.4, 5.6) * Math.sqrt(fx.p.current);
      const depth = rng.next();
      const base = BLANKET_TOP - 0.12 - depth * 0.62;
      s.drops.push({
        x: beadX(t1), y: beadY, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, size: rng.range(0.05, 0.09),
        fy: io.floor ? io.floor.y : base, landed: false, rot: rng.angle(), spin: 0,
      });
    }
    const g = GRAVITY * io.gravity;
    const bounce = io.floor ? io.floor.bounce : 0.3;
    const limit = HALF - 0.14;
    for (const d of s.drops) {
      d.age += dt;
      const onGround = d.y <= d.fy + 1e-4 && d.vy <= 0;
      if (!onGround) {
        d.vy -= g * dt;
        d.vx += io.wind * dt;
        d.vx *= 1 - 0.5 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y <= d.fy && d.vy < 0) {
          d.y = d.fy;
          d.landed = true;
          d.vy = -d.vy * bounce;
          if (d.vy < 0.7) d.vy = 0;
        }
      } else {
        d.vx *= Math.exp(-friction * dt);
        if (Math.abs(d.vx) < 0.015) d.vx = 0;
        d.x += d.vx * dt;
        d.spin = d.vx / Math.max(0.04, d.size);
      }
      d.rot += d.spin * dt;
      if (d.x > limit) { d.x = limit; d.vx = -d.vx * 0.3; }
      if (d.x < -limit) { d.x = -limit; d.vx = -d.vx * 0.3; }
    }
  };
  const draw = (landed: boolean) => (s: State, pen: Pen, t0: number): void => {
    const shrink = leave(t0);
    for (const d of s.drops.filter((x) => x.landed === landed)) {
      const heat = Math.max(0, 1 - d.age / cool);
      if (landed) {
        pen.mark({
          x: d.x, y: d.y, z: DROP_H,
          size: d.size * (0.8 + 0.3 * heat) * shrink, sprite: 'mote', color: roleOf(heat), rot: d.rot,
          glow: heat > 0.12 ? heat : 0, rand: d.size * 10,
        });
      } else {
        const speed = Math.hypot(d.vx, d.vy);
        pen.mark({
          x: d.x, y: d.y, z: DROP_H, size: d.size * shrink, sprite: 'spark', color: roleOf(Math.max(heat, 0.4)), rot: Math.atan2(d.vy, d.vx),
          aspect: 1 + Math.min(2, speed * 0.3), glow: 1,
        });
      }
    }
  };
  fx.sim<State>({ name: 'spatter', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: draw(false) });
  fx.sim<State>({ name: 'specks', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: draw(true) });

  fx.sound('zap', { volume: 0.5 });
  fx.sound('sparkle', { at: 0.15, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.trades',
  title: 'Weld spatter on the blanket',
  category: 'ambient',
  kind: 'spray',
  objects: ['plate', 'blanket'],
  use: 'A welder lays a bead along a steel plate: a hot bead runs along it and flicks a fan of sparks that land on the canvas blanket below, roll and go dark. Place it at the middle of the workbench.',
  find: {
    en: ['welding', 'weld', 'spatter', 'sparks', 'welder', 'workshop', 'forge', 'metalwork', 'blacksmith', 'molten metal', 'craft', 'arc'],
    zh: ['焊接', '电焊', '火花', '飞溅', '工坊', '金属加工', '铁匠', '熔融金属'],
  },
  events: ['ui.confirm', 'level.start'],
  timing: 'once',
  duration: TOTAL,
  extent: 3.9,
  extentMax: 4.4,
  params: {
    current: { default: 1, min: 0.5, max: 2, about: 'Arc current: a higher current makes the bead bigger and brighter and flicks more, faster droplets; 0.5 is a gentle arc.' },
    spread: { default: 1.4, min: 0.4, max: 2.6, about: 'Width of the fan the droplets are flicked in, in radians: 0.4 is a narrow jet, 2.6 sprays nearly sideways.' },
    spatter: { default: 55, min: 15, max: 120, about: 'Droplets flicked off each second while the bead runs.' },
    weave: { default: 1, min: 0.5, max: 2, about: 'Size of the canvas weave: 2 is a coarse sailcloth, 0.5 a fine cloth.' },
    coolTime: { default: 1.2, min: 0.5, max: 2.5, about: 'Seconds a droplet takes to cool from white-hot to a dark speck.' },
    roll: { default: 1, min: 0.4, max: 2.5, about: 'How far a landed droplet rolls before it stops: 0.4 stops almost at once, 2.5 rolls a long way.' },
    beadSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the glowing bead and its hot trail.' },
    plate: { default: 2.8, min: 1.6, max: 3.4, about: 'Length of the steel plate the bead runs along, in units.' },
    runTime: { default: 1.5, min: 0.8, max: 2.2, about: 'Seconds the bead takes to run the length of the plate.' },
  },
  variants: {
    tig: {
      about: 'A clean blue-white arc that runs slowly and flicks only a few fine sparks, for careful precision welding.',
      colors: ['#8fd6ff', '#3a6bff', '#f0f8ff'], params: { current: 0.6, spatter: 20, spread: 0.8, runTime: 2 },
    },
    grinder: {
      about: 'A hard, fast burst of sparks thrown wide and rolling far, for an angle grinder or a heavy cut.',
      params: { current: 2, spread: 2.4, spatter: 110, runTime: 1, coolTime: 0.8, roll: 2 },
    },
    slag: {
      about: 'A slow, thick bead with big droplets that stay hot a long time and barely roll, for heavy filler work.',
      params: { beadSize: 1.5, runTime: 2.1, coolTime: 2.4, roll: 0.4, spatter: 35, plate: 3.2 },
    },
    bare: {
      about: 'Only the sparks and the bead: no plate, no seam and no blanket, to lay over a game\'s own bench.',
      parts: { plate: { off: true }, seam: { off: true }, blanket: { off: true } },
    },
    coolingSeam: {
      about: 'A white-hot gleam travels along a metal seam, leaving a cool silver line on the steel.',
      colors: ['#ffb45c', '#384859', '#7892a6'],
      scale: 1.5,
      params: { plate: 3.4, runTime: 1.8, beadSize: 0.78 },
      parts: {
        blanket: { off: true }, spatter: { off: true }, specks: { off: true }, arc: { off: true },
        plate: { size: 1.6, offset: [0, 0.1] },
        seam: { size: 1.55 },
        bead: {
          offset: [0, -0.09],
          colors: [
            { at: 0, color: '#7892a6' },
            { at: 0.3, color: '#dc6037' },
            { at: 0.65, color: '#ffb45c' },
            { at: 1, color: '#fffbe1' },
          ],
        },
      },
    },
    thermalAfterimage: {
      about: 'A glowing infrared heat-print along a weld seam that sweeps hot across the steel plate and lingers as a cooling thermal gradient.',
      colors: ['#ff5a0a', '#24186b', '#d41252'],
      glow: 1.65,
      scale: 1.25,
      params: { current: 0.85, beadSize: 1.35, runTime: 1.9, plate: 3.3 },
      parts: {
        blanket: { off: true },
        spatter: { off: true },
        specks: { off: true },
        arc: { off: true },
        plate: {
          size: 1.35,
          offset: [0, -0.05],
          colors: [
            { at: 0, color: '#1b1459' },
            { at: 0.55, color: '#391573' },
            { at: 1, color: '#63126b' },
          ],
        },
        seam: {
          size: 2.8,
          offset: [0, -0.02],
          brightness: 1.18,
          colors: [
            { at: 0, color: '#450a69' },
            { at: 0.35, color: '#bd1150' },
            { at: 0.7, color: '#ff590a' },
            { at: 1, color: '#ffe866' },
          ],
        },
        bead: {
          size: 0.95,
          offset: [0, -0.05],
          colors: [
            { at: 0, color: '#8f0d4d' },
            { at: 0.5, color: '#ff520a' },
            { at: 1, color: '#fff3a8' },
          ],
        },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

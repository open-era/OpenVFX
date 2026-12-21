import { clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'hang' | 'rewind' | 'sparks' | 'reach' | 'sweep' | 'motes' | 'frozen' | 'seamWidth' | 'ghostWidth' | 'weight' | 'ringSize';

// Seconds the blade's head takes to cross the whole arc.
const SWING = 0.16;
// Seconds after the start when the seam is whole and hangs: the hang is counted from here.
const HUNG = 0.2;
// Seconds a mote or spark lives on once time has started again for it, at most.
const AFTER = 0.44;
// The blade's own width, in units, at the middle of the swing.
const BLADE = 0.46;

/** One mote or spark thrown off the swing: it flies a moment, stops dead beside the seam, then falls on when the seam passes. */
interface Bit {
  /** Place along the arc, 0 where the swing starts and 1 where it ends. */
  s: number;
  x: number; y: number; vx: number; vy: number;
  /** When the blade sheds it, when time stops for it, and when time starts again for it (-1 until then). */
  born: number; stop: number; free: number;
  /** Its frozen heading, for a streak. */
  rot: number;
  size: number; life: number; r: number;
}
interface State { bits: Bit[]; made: boolean }

/** Inverse of ease.outQuint: when the blade's head reaches place s. */
const reachAt = (s: number): number => SWING * (1 - (1 - clamp01(s)) ** 0.2);

function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, sweep, hang, rewind, seamWidth, ghostWidth, weight } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const a0 = sweep / 2;
  const a1 = -a0;
  const k = reach / 1.4;
  const slashZ = fx.rand.range(0.45, 0.68) * fx.rand.sign() * Math.sqrt(k);
  // The moments that set the whole play: the seam starts back at `back` and is closed at `shut`.
  const back = HUNG + hang;
  const shut = back + rewind;

  /** A point on the 3D arc at place s, pushed out to radius `rr`. */
  const arcAt = (s: number, rr = reach): [number, number, number] => {
    const a = lerp(a0, a1, s);
    return [Math.cos(a) * rr, Math.sin(a) * rr, slashZ * Math.cos(s * Math.PI)];
  };
  const path = (s: number): [number, number, number] => arcAt(s);
  /** How far along the arc the seam reaches at time t: out with the blade, held, then drawn back to the start. */
  const seamHead = (t: number): number => {
    if (t < SWING) return ease.outQuint(t / SWING);
    if (t < back) return 1;
    return 1 - ease.smooth(clamp01((t - back) / rewind));
  };
  const start3 = arcAt(0);
  const start: [number, number] = [start3[0], start3[1]];

  // ---- the ghost: a pale, still copy of the blade left in the air, eaten back by the seam as it returns. Sitting
  // slightly behind the cutting edge lets the thin bright seam ride the outer edge and keeps the secondary colour
  // clearly visible beside it in every theme.
  if (ghostWidth > 0) {
    const gAt = 0.06;
    const gDur = shut - gAt;
    const ghostInset = 0.09 * ghostWidth * Math.sqrt(k);
    const ghostPath = (s: number): [number, number, number] => {
      const [x, y, z] = arcAt(s, reach - ghostInset);
      return [x, y, z - 0.08 * ghostWidth * Math.sqrt(k)];
    };
    fx.ribbon({
      name: 'ghost', at: gAt, dur: gDur, path: ghostPath, head: (u) => seamHead(gAt + u * gDur), tail: 0,
      width: (pix ? 1.1 : flat ? 0.8 : 1.1) * ghostWidth * BLADE * Math.sqrt(k), taper: (s) => Math.min(1, 0.18 + s * 3, 0.18 + (1 - s) * 3),
      color: ['secondary', 'secondary', 'primary'], alpha: flat ? 1 : (u) => 0.45 * clamp01((u * gDur) / 0.12), glow: flat ? 0 : 0.5, segments: 36,
    });
  }

  // ---- the blade: the swing itself, a bright crescent that sweeps across and narrows at once into the seam.
  const bladeDur = 0.3;
  fx.ribbon({
    name: 'blade', dur: bladeDur, path, head: (u) => ease.outQuint(clamp01((u * bladeDur) / SWING)), tail: 0,
    width: keys([0, BLADE * Math.sqrt(k)], [0.35, BLADE * 0.85 * Math.sqrt(k)], [1, 0]),
    color: ['secondary', 'primary', 'core'], alpha: flat ? 1 : fall(0.4), glow: flat ? 0 : 0.8, segments: 36,
  });

  // ---- the seam: a thin bright cut hanging where the blade went, then drawn back along itself to the start.
  const seamTaper = (s: number): number => Math.min(1, 0.3 + s * 6, 0.3 + (1 - s) * 6);
  const seamH = (u: number): number => seamHead(u * shut);
  // Soft themes: a faint halo of the main colour round a hot core line. Flat ones: a narrow band of the main colour
  // with the hot line on it. Pixel art: a single line one art pixel wide or more, in the hot colour.
  const sw = seamWidth;
  if (!pix) {
    fx.ribbon({
      name: 'seam', dur: shut, path, head: seamH, tail: 0, width: (soft ? 0.17 : 0.085) * sw, taper: seamTaper,
      color: 'primary', alpha: soft ? 0.55 : 1, glow: flat ? 0 : 1, segments: 36,
    });
  }
  fx.ribbon({
    name: 'seam', dur: shut, path, head: seamH, tail: 0, taper: seamTaper,
    width: (u) => (pix ? 0.085 * chunk : flat ? 0.04 : 0.05) * sw * (soft ? 1 + 0.12 * Math.sin(u * shut * 47) : 1),
    color: 'core', alpha: 1, glow: flat ? 0 : 1, segments: 36,
  });
  // The bead: the seam's bright end, riding it back to the start.
  fx.shape(disc, {
    name: 'seam', facing: 'upright', at: back, dur: rewind, pos: (u) => arcAt(seamHead(back + u * rewind)),
    size: (u) => 0.16 * Math.sqrt(seamWidth) * keys([0, 0.5], [0.2, 1], [0.85, 1], [1, 0.55])(u),
    color: 'primary', color2: 'core', glow: flat ? 0 : 1, p: { radius: 0.62, bloom: soft ? 1 : 0 },
  });
  fx.light({ name: 'seam', dur: shut, color: 'primary', intensity: (u) => (u * shut < 0.1 ? 1.4 : 0.7), radius: reach * 2.2 });

  // ---- what the cut caught: motes and sparks thrown off the swing that stop dead in the air beside the seam, and
  // start again (falling under the game's gravity, pushed by its wind) the moment the returning seam passes them.
  // The sim keeps them still in between, as no particle layer can.
  const bits = (count: number, spark: boolean): void => {
    const name = spark ? 'sparks' : 'motes';
    const init = (): State => ({ bits: [], made: false });
    const step = (st: State, dt: number, t: number, rng: RngLike, io: SimIo): void => {
      if (!st.made) {
        st.made = true;
        const many = Math.round(count * n * io.density);
        for (let i = 0; i < many; i += 1) {
          const s = 0.04 + 0.92 * rng.next();
          const [x, y] = arcAt(s, reach * rng.range(spark ? 0.95 : 0.85, spark ? 1.25 : 1.3));
          const a = lerp(a0, a1, s);
          // Thrown mostly along the swing (the arc turns clockwise) and a little outward.
          const along = spark ? rng.range(0.6, 1) : rng.range(0.1, 0.6);
          const out = 1 - along;
          const speed = (calm ? 0.3 : 1) * k * (spark ? rng.range(3, 6) : rng.range(0.8, 2));
          const vx = (Math.sin(a) * along + Math.cos(a) * out) * speed;
          const vy = (-Math.cos(a) * along + Math.sin(a) * out) * speed;
          const born = reachAt(s);
          st.bits.push({
            s, x, y, vx, vy, born, stop: born + (spark ? rng.range(0.03, 0.07) : rng.range(0.05, 0.12)), free: -1,
            rot: Math.atan2(vy, vx), size: spark ? rng.range(0.05, 0.075) : rng.range(0.055, 0.1),
            life: (spark ? rng.range(0.22, 0.32) : rng.range(0.35, 0.5)) * (AFTER / 0.55), r: rng.next(),
          });
        }
      }
      const head = seamHead(t);
      const floor = io.floor;
      for (const b of st.bits) {
        if (t >= b.born) {
          let active = b.free >= 0;
          if (!active) {
            if (t >= back && head <= b.s) {
              b.free = t;
              active = true;
            }
            // Before the stop it flies, slowing hard over its last moment; then time holds it.
            const run = clamp01((b.stop - t) / 0.04);
            b.x += b.vx * run * dt;
            b.y += b.vy * run * dt;
            if (active) {
              // Time starts again: it carries on more slowly than it was thrown, and falls.
              b.vx *= spark ? 0.7 : 0.35;
              b.vy *= spark ? 0.7 : 0.35;
            }
          }
          if (active) {
            b.vx += io.wind * dt;
            b.vy -= weight * io.gravity * dt;
            b.vx *= 1 - 1.2 * dt;
            b.vy *= 1 - 1.2 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (floor && b.y < floor.y) {
              b.y = floor.y;
              b.vx *= 1 - floor.friction;
              b.vy = b.vy < 0 ? -b.vy * floor.bounce : b.vy;
            }
          }
        }
      }
    };
    const draw = (st: State, pen: Pen, t: number): void => {
      for (const b of st.bits) {
        if (t >= b.born) {
          const grow = clamp01((t - b.born) / 0.05);
          const left = b.free < 0 ? 1 : 1 - (t - b.free) / b.life;
          if (left > 0) {
            // Flat themes cannot fade, so what is falling shrinks away; soft ones fade it and shrink it a little.
            const size = b.size * grow * (soft ? 0.5 + 0.5 * left : Math.sqrt(left));
            const alpha = soft ? Math.min(1, left * 1.6) : 1;
            const rot = b.free < 0 ? b.rot : Math.atan2(b.vy, b.vx);
            if (spark) {
              pen.mark({ x: b.x, y: b.y, size, aspect: pix ? 1 : 3.4, rot, sprite: 'spark', color: 'primary', alpha, glow: flat ? 0 : 1, rand: b.r });
              if (!pix) pen.mark({ x: b.x, y: b.y, size: size * 0.5, aspect: 2.6, rot, sprite: 'spark', color: 'core', alpha, glow: flat ? 0 : 1, rand: b.r });
            } else {
              // A held mote still shimmers a little, in light only: it does not move.
              const shimmer = b.free < 0 ? 0.8 + 0.2 * Math.sin(t * 13 + b.r * 40) : 1;
              if (soft) pen.mark({ x: b.x, y: b.y, size: size * 2.6, sprite: 'glow', color: 'accent', alpha: 0.35 * alpha * shimmer, rand: b.r });
              pen.mark({ x: b.x, y: b.y, size, sprite: 'mote', color: b.r < 0.25 ? 'core' : 'accent', alpha, glow: flat ? 0 : 1, rand: b.r });
            }
          }
        }
      }
    };
    fx.sim<State>({ name, init, step, draw: (st, pen, t) => draw(st, pen, t) });
  };
  if (fx.p.motes > 0) bits(fx.p.motes, false);
  if (fx.p.frozen > 0) bits(fx.p.frozen, true);

  // ---- the close: a small ring where the swing began, then a burst of slash sparks breaking out all along the
  // path at once.
  const rs = 0.6 * fx.p.ringSize * Math.sqrt(k);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', facing: 'upright', at: shut, dur: 0.24, pos: start3, size: rs, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.25, 0.88, ease.outCubic), width: keys([0, 0.42], [0.55, 0.3], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', facing: 'upright', at: shut, dur: 0.28, pos: start3, size: rs * 1.2, color: 'accent', color2: 'core', glow: 1, alpha: fall(0.25, ease.out),
      p: { radius: ramp(0.15, 0.75, ease.outCubic), width: ramp(0.32, 0.02, ease.out) },
    });
    fx.shape(glow, {
      name: 'ring', facing: 'upright', at: shut, dur: 0.14, pos: start3, size: rs * 1.3, color: 'accent', color2: 'core', glow: 1, alpha: ramp(0.9, 0, ease.out),
    });
  }
  fx.light({ name: 'ring', at: shut, dur: 0.3, pos: start, color: 'accent', intensity: ramp(1.6, 0, ease.out), radius: reach * 2.5 });

  fx.sprites({
    name: 'burst', at: shut + 0.04, sprite: 'spark', count: fx.p.sparks * n, emit: 0.03, life: [0.2, 0.36],
    from: { shape: 'arc', r: reach, a0, a1 },
    depthOffset: (p) => slashZ * Math.cos(p.r[3] * Math.PI) + (p.r[2] - 0.5) * 0.75 * k * p.u,
    spread: 0.5, speed: calm ? [0.6 * k, 1.4 * k] : [2.5 * k, 6 * k], drag: 4, gravity: 4,
    size: [0.05 * Math.sqrt(k), 0.085 * Math.sqrt(k)], aspect: [2.5, 4.5], sizeOver: fall(0.3), color: ['core', 'primary', 'secondary'], glow: flat ? 0 : 1,
  });

  fx.feel({ zoom: 0.03 });
  fx.feel({ at: shut + 0.04, shake: 0.35, zoom: 0.04, hitstop: 40 });
  fx.sound('slash');
  fx.sound('sweep', { at: back, volume: 0.5 });
  fx.sound('slash', { at: shut + 0.04, pitch: 1.25, volume: 0.9 });
  fx.sound('pop', { at: shut, volume: 0.5 });
}

export default defineEffect({
  id: 'signature.time-seam',
  title: 'Time-cutting slash',
  category: 'signature',
  kind: 'trace',
  use: 'A heavy sword stroke that cuts time: its path hangs as a thin bright seam that holds sparks and motes still, then runs back to where the swing began and bursts. Place it on the attacker, pointed the way they face.',
  find: {
    en: ['time slash', 'time cut', 'frozen slash', 'delayed slash', 'seam slash', 'chrono blade', 'time stop sword', 'lingering cut'],
    zh: ['时间斩', '斩断时间', '延迟斩击', '冻结斩击', '时空裂痕', '时停剑'],
  },
  events: ['attack.heavy'],
  timing: 'once',
  // The longest play: the seam hung and drawn back at their slowest, then the last motes falling and the burst.
  duration: 1.9,
  extent: 2.4,
  center: [0.6, -0.2],
  extentMax: 3.6,
  elemental: true,
  params: {
    hang: { default: 0.6, min: 0.3, max: 0.85, about: 'Seconds the seam hangs in the air, holding what it caught still, before it starts back.' },
    rewind: { default: 0.3, min: 0.18, max: 0.4, about: 'Seconds the seam takes to run back along its path to where the swing began.' },
    sparks: { default: 22, min: 4, max: 48, about: 'Slash sparks that break out all along the path at once when the seam closes.' },
    reach: { default: 1.4, min: 0.8, max: 2.4, about: 'Radius of the swing in units; the seam, the ghost and the burst follow it.' },
    sweep: { default: 2.6, min: 1.4, max: 4.2, about: 'Angle the swing covers, in radians.' },
    motes: { default: 14, min: 0, max: 36, about: 'Motes caught and held still beside the seam, which fall when it passes back; 0 for none.' },
    frozen: { default: 10, min: 0, max: 28, about: 'Sparks thrown off the swing that freeze mid-flight and fly on when the seam passes back; 0 for none.' },
    seamWidth: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the hanging seam and of the bright bead that runs back along it.' },
    ghostWidth: { default: 0.6, min: 0, max: 1.2, about: 'Width of the pale still ghost of the blade left behind the seam, as a share of the blade; 0 for none.' },
    weight: { default: 7, min: 2, max: 14, about: 'How hard the released motes and sparks fall once time starts again for them, in units per second squared.' },
    ringSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the small ring where the seam closes.' },
  },
  variants: {
    chrono: {
      about: 'A cold time blade: a cyan seam with gold motes that hangs longer, holding a dense cloud still.',
      colors: ['#5ad7ff', '#1b3fae', '#ffd65a'], params: { hang: 0.85, motes: 28, frozen: 16 },
    },
    quick: {
      about: 'A fast cut: a short swing whose seam snaps back almost at once, with a small burst.',
      params: { hang: 0.3, rewind: 0.18, sweep: 1.8, sparks: 12, motes: 6, ringSize: 0.7 },
    },
    crimson: {
      about: 'A brutal red cut: a thick seam, heavy falling sparks and a big burst of slash sparks.',
      colors: ['#ff3355', '#6a0018', '#ffc2cc'], params: { seamWidth: 1.8, sparks: 44, weight: 13, frozen: 22 },
    },
    whirl: {
      about: 'A wide spinning cut: the seam hangs almost all the way round the attacker, with a broad ghost.',
      params: { sweep: 4.2, reach: 1.9, ghostWidth: 1.1, sparks: 34 },
    },
    clean: {
      about: 'Only the cut: the seam, its ghost, the ring and the burst, with nothing caught in it.',
      parts: { motes: { off: true }, sparks: { off: true } },
    },
  },
  source: 'weapon-impacts/sword-that-cuts-time',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
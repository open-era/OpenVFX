import { defineEffect, ease, fade, keys, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'reach' | 'beamWidth' | 'dust' | 'lensCurve' | 'flare' | 'afterglow' | 'drift' | 'haze' | 'spot';

/** One breath of the loop: 2 s is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** Seconds the beam takes to draw itself out from the pointer, and the motes it passes to start flaring. */
const ZIP = 0.18;
/** The dust box reaches this far past the pointer and the spot, and above and below the beam. */
const PAD = 0.4;
const ROOM = 1.2;
/** Gravity the dust settles with, in units per second squared, and the drag that gives it a slow fall. */
const SETTLE = 0.5;
const DRAG = 1.5;
/** Seconds a mote takes to flare up as the beam reaches it. */
const RISE = 0.07;
/** Seconds between two points of a mote's trail. */
const EVERY = 0.04;

interface Mote {
  x: number; y: number;
  /** What carries it on its own: two slow wandering phases and rates. */
  a: number; b: number; fa: number; fb: number;
  /** The extra speed the game's wind and gravity give it. */
  wx: number; wy: number;
  size: number; r: number;
  /** 1 while it is in the beam, then falling to 0 over the afterglow. */
  heat: number;
  /** How far it is from the beam, in units. */
  d: number;
  /** Whether it is in the beam, and when it last came into it. */
  inb: boolean; enter: number;
  last: number;
  tx: number[]; ty: number[]; tt: number[];
}
interface State { motes: Mote[]; t: number }

/** The beam: straight from the pointer, bending to one side as the lens takes it, `lens` units at the far end. */
const bend = (x: number, reach: number, lens: number): number => lens * (x / reach) ** 2;

/**
 * Stepped laser emitter housing in mesh local `[right, away, up]` units pointing along `+X`,
 * with its muzzle aperture seated at `x = 0` (`x` from `-0.82` to `0`, 12 segments, 192 triangles).
 */
function buildEmitterBarrel(): { readonly kind: 'custom'; readonly positions: number[]; readonly indices: number[] } {
  const stations: readonly (readonly [number, number])[] = [
    [-0.82, 0.14],
    [-0.76, 0.21],
    [-0.54, 0.21],
    [-0.48, 0.16],
    [-0.40, 0.25],
    [-0.30, 0.25],
    [-0.18, 0.15],
    [0.00, 0.11],
  ];
  const segs = 12;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x, r] of stations) {
    for (let j = 0; j < segs; j += 1) {
      const a = (j * TAU) / segs;
      positions.push(x, r * Math.cos(a), r * Math.sin(a));
    }
  }
  const ringCount = stations.length;
  for (let i = 0; i < ringCount - 1; i += 1) {
    const r0 = i * segs;
    const r1 = (i + 1) * segs;
    for (let j = 0; j < segs; j += 1) {
      const jn = (j + 1) % segs;
      const a = r0 + j;
      const b = r0 + jn;
      const c = r1 + jn;
      const d = r1 + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  // Rear cap (outward normal -X) and front muzzle cap (outward normal +X).
  const rearCenter = positions.length / 3;
  positions.push(stations[0]![0], 0, 0);
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(rearCenter, jn, j);
  }
  const last = stations.length - 1;
  const lastRow = last * segs;
  const frontCenter = positions.length / 3;
  positions.push(stations[last]![0], 0, 0);
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(frontCenter, lastRow + j, lastRow + jn);
  }
  return { kind: 'custom', positions, indices };
}
const EMITTER_BARREL = buildEmitterBarrel();

function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.reach;
  const lens = fx.p.lensCurve;
  const bw = fx.p.beamWidth;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  // The end of the beam, where it lands on the wall.
  const endY = bend(L, L, lens);

  // ---- the beam: a pale hot line over its main colour, over a wider scatter of haze. It holds steady; it draws out
  // from the pointer when it starts and thins shut when it stops.
  const zBow = lens === 0 ? 0 : Math.sign(lens) * Math.min(0.06, 0.03 + 0.02 * Math.abs(lens));
  const path = (s: number): [number, number, number] => [s * L, bend(s * L, L, lens), 4 * zBow * s * (1 - s)];
  const shut = { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.6, 0]) };
  // A slow shimmer of the scattered light, three swells to the period so the loop closes.
  const shimmer = (u: number, amount: number): number => 1 + (calm ? 0 : amount) * Math.sin(TAU * 3 * u);
  const width = (scale: number) => (): number => bw * scale;
  if (soft) {
    fx.ribbon({
      name: 'haze', space: 'ground', path, head: () => 1, tail: () => 0, width: (u) => (bw * 2.5 + 0.2 * fx.p.haze) * shimmer(u, 0.12), taper: () => 1,
      color: ['secondary', 'accent'], alpha: (u) => 0.2 * fx.p.haze * shimmer(u, 0.2),
      glow: 1, close: shut,
    });
  } else {
    // No see-through paint: the scatter is a slightly wider solid band under the beam.
    fx.ribbon({
      name: 'haze', space: 'ground', path, head: () => 1, tail: () => 0, width: (u) => bw * (1.5 + 0.4 * fx.p.haze) * chunk * shimmer(u, 0.08), taper: () => 1,
      color: ['secondary', 'accent'], alpha: 1, close: shut,
    });
  }
  fx.ribbon({ name: 'beam', space: 'ground', path, head: () => 1, tail: () => 0, width: width(soft ? 1 : chunk), taper: () => 1, color: ['primary', 'primary', 'secondary', 'secondary'], alpha: 1, glow: 0.9, close: shut });
  fx.ribbon({ name: 'beam', space: 'ground', path, head: () => 1, tail: () => 0, width: width(soft ? 0.4 : 0.45 * chunk), taper: () => 1, color: 'core', alpha: 1, glow: 0.6, close: shut });
  // The beam is drawn out from the pointer by a quick bright dash, once, as it starts.
  fx.ribbon({
    name: 'beam', space: 'ground', loop: false, dur: ZIP + 0.1, path, head: ramp(0, 1, ease.out), tail: keys([0, 0], [0.5, 0], [1, 1]),
    width: ramp(bw * 3, bw, ease.out), taper: (s) => 0.4 + 0.6 * s, color: 'core', alpha: 1, glow: 1,
  });

  // ---- the pointer's lens and the spot where the beam lands
  const spot = fx.p.spot;
  const pulse = (u: number): number => 1 + 0.1 * Math.sin(TAU * 3 * u);
  fx.mesh({
    name: 'emitter',
    pos: [0, 0, 0],
    geometry: EMITTER_BARREL,
    size: 0.58 * spot,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    emissive: flat ? 0.12 : 0.26,
    rim: flat ? 0.5 : 0.9,
    close: shut,
    fallback: 'none',
  });
  fx.shape(ring, {
    name: 'emitter',
    pos: [0.015 * spot, 0, 0],
    facing: [1, 0, 0],
    size: (u) => 0.34 * spot * (calm ? 1 : 0.96 + 0.06 * Math.sin(TAU * 3 * u)),
    color: 'accent',
    color2: 'core',
    glow: 0.9,
    alpha: soft ? 0.85 : 1,
    close: shut,
    p: { radius: 0.48, width: 0.14, bloom: 0.65 },
  });
  if (soft) {
    fx.shape(glow, { name: 'emitter', space: 'ground', facing: 'camera', pos: [0, 0, 0.03 * spot], size: 0.34 * spot, color: 'primary', color2: 'core', glow: 1, alpha: 0.8, close: shut, p: { power: 1.4 } });
  }
  fx.shape(disc, { name: 'emitter', space: 'ground', facing: 'camera', pos: [0, 0, 0.02 * spot], size: 0.2 * spot * chunk, color: 'primary', color2: 'core', glow: 0.8, close: shut, p: { radius: 0.5, hole: -0.1, bloom: 0.5 } });
  if (soft) {
    fx.shape(glow, {
      name: 'spot', space: 'ground', facing: 'camera', pos: [L, endY, 0], size: (u) => 0.5 * spot * pulse(u), color: 'accent', color2: 'core', glow: 1, alpha: 0.85, close: shut,
      p: { power: 1.3 },
    });
  }
  fx.shape(disc, {
    name: 'spot', space: 'ground', facing: 'camera', pos: [L, endY, 0], size: (u) => 0.25 * spot * chunk * (calm ? 1 : pulse(u)), color: 'primary', color2: 'core', glow: 0.8, close: shut,
    p: { radius: 0.5, hole: -0.1, bloom: 0.5 },
  });
  fx.light({ name: 'spot', space: 'ground', pos: [L, endY], color: 'primary', intensity: fade(0.1, 0.3), radius: 1.5 * spot, close: shut });

  // ---- the dust: slow motes drifting through a box round the beam. A mote the beam crosses flares, and keeps a glow
  // that fades over the afterglow, leaving a short trail of where it went. The motes and their glints are two parts,
  // so two sims run this same simulation from the same seed.
  const xlo = -PAD;
  const xhi = L + PAD;
  const ylo = Math.min(0, endY) - ROOM;
  const yhi = Math.max(0, endY) + ROOM;
  const count = Math.max(1, Math.round(fx.p.dust * L));
  const seed = fx.rand.int(0x7fffffff);
  const wander = (calm ? 0.35 : 1) * fx.p.drift;
  const glowFor = fx.p.afterglow;
  const band = bw / 2 + 0.09;

  const init = (): State => {
    const rng = new Rng(seed);
    const motes: Mote[] = [];
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: rng.range(xlo, xhi), y: rng.range(ylo, yhi), a: rng.angle(), b: rng.angle(), fa: rng.range(0.4, 1), fb: rng.range(0.3, 0.8),
        wx: 0, wy: 0, size: rng.range(0.028, 0.05), r: rng.next(), heat: 0, d: 9, inb: false, enter: -9, last: -1, tx: [], ty: [], tt: [],
      });
    }
    return { motes, t: 0 };
  };

  // 1 while the beam stands; fading to 0 over the release, as it thins shut.
  const strength = (io: SimIo): number => (io.stopped ? Math.max(0, 1 - io.sinceStop / RELEASE) : 1);

  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    s.t = t;
    const on = strength(io);
    const reachNow = L * ease.out(Math.min(1, t / ZIP));
    const settle = SETTLE * io.gravity;
    for (const m of s.motes) {
      // Wandering: a slow flow of its own, plus the game's wind and gravity (terminal speed = force / drag).
      const vx = wander * 0.5 * Math.sin(m.a + t * m.fa);
      const vy = wander * 0.34 * Math.cos(m.b + t * m.fb);
      m.wx += (io.wind - DRAG * m.wx) * dt;
      m.wy += (-settle - DRAG * m.wy) * dt;
      m.x += (vx + m.wx) * dt;
      m.y += (vy + m.wy) * dt;
      if (io.floor && m.y < io.floor.y) {
        m.y = io.floor.y;
        m.wy = Math.abs(m.wy) * io.floor.bounce;
      }
      // Round the box, so the room is always dusty and a wind never empties it.
      if (m.x < xlo) m.x += xhi - xlo;
      else if (m.x > xhi) m.x -= xhi - xlo;
      if (m.y < ylo && !io.floor) m.y += yhi - ylo;
      else if (m.y > yhi) m.y -= yhi - ylo;
      // In the beam: the mote flares and its glow is full again.
      const slope = (2 * lens * m.x) / (L * L);
      const dist = Math.abs(m.y - bend(m.x, L, lens)) / Math.sqrt(1 + slope * slope);
      m.d = dist;
      if (on > 0 && m.x >= 0 && m.x <= reachNow && dist < band * on) {
        if (!m.inb) m.enter = t;
        m.inb = true;
        m.heat = Math.min(1, m.heat + dt / RISE);
      } else {
        m.inb = false;
        m.heat = Math.max(0, m.heat - dt / glowFor);
      }
      if (m.heat > 0.03) {
        if (t - m.last >= EVERY) {
          m.last = t;
          m.tx.push(m.x);
          m.ty.push(m.y);
          m.tt.push(t);
        }
      }
      while (m.tt.length > 0 && t - m.tt[0]! > glowFor) {
        m.tx.shift();
        m.ty.shift();
        m.tt.shift();
      }
    }
  };

  /** How many motes are drawn: the game's density thins the room, the same motes every time. */
  const shown = (io: SimIo): number => Math.min(count, Math.round(count * Math.min(1, io.density)));
  /** A mote near the edge of the box is drawn fainter or smaller, so the wrap at the edge is never seen. */
  const inside = (m: Mote): number => {
    const e = Math.min(m.x - xlo, xhi - m.x, m.y - ylo, yhi - m.y) / 0.35;
    return e <= 0 ? 0 : e >= 1 ? 1 : e * e * (3 - 2 * e);
  };

  const drawDust = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    const n = shown(io);
    // Dust shows only where the beam lights it: brightest at the beam, gone a unit away, and not at all before the
    // beam is out or after it is off.
    const lit = strength(io) * ease.out(Math.min(1, s.t / ZIP));
    for (let i = 0; i < n; i += 1) {
      const m = s.motes[i]!;
      const e = inside(m) * lit * Math.max(0, 1 - m.d / 1.1) ** 1.5;
      // Flat themes cannot draw a faint mark, only a small solid one: nothing under a third, so the room is empty at the end.
      const twinkle = 0.75 + 0.25 * Math.sin(s.t * 1.7 * m.fa + m.a);
      if (soft && e > 0.02) {
        pen.mark({ x: m.x, y: m.y, size: m.size, sprite: 'mote', color: 'secondary', alpha: 0.7 * e * twinkle, glow: 0.6, rand: m.r });
      } else if (!soft && e > 0.3) {
        // Flat themes have no see-through paint: a dim mote is a smaller solid one.
        pen.mark({ x: m.x, y: m.y, size: m.size * (pixel ? 0.45 : 0.7) * Math.min(1, e * 1.6) * twinkle, sprite: 'mote', color: 'secondary', alpha: 1, glow: 0, rand: m.r });
      }
    }
  };

  const drawGlints = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const n = shown(io);
    const f = fx.p.flare * k;
    const on = strength(io);
    if (on <= (soft ? 0 : 0.45)) return;
    for (let i = 0; i < n; i += 1) {
      const m = s.motes[i]!;
      const e = inside(m) * on * (m.heat > 0.02 ? 1 : 0);
      const h = m.heat;
      // A mote flares as the beam first reaches it: bigger and brighter for a moment, then it settles.
      const lag = (t - m.enter) / RISE;
      const pop = 1 + 1.3 * Math.min(1, lag * Math.exp(1 - lag)) * (m.inb ? 1 : 0.4);
      // The trail: where the mote has been, a bead for every sample, smaller and fainter the older it is.
      for (let j = 0; j < m.tt.length; j += 1) {
        const age = Math.min(1, Math.max(0, (t - m.tt[j]!) / glowFor));
        const q = (1 - age) * e;
        if (q <= 0.04) {
          // too faint to draw
        } else if (soft) {
          pen.mark({ x: m.tx[j]!, y: m.ty[j]!, size: (0.025 + 0.03 * q) * Math.sqrt(f), sprite: 'mote', color: 'accent', alpha: 0.9 * q, glow: 1, rand: m.r });
        } else {
          pen.mark({ x: m.tx[j]!, y: m.ty[j]!, size: (pixel ? 0.03 : 0.028) * Math.sqrt(f) * (0.4 + 0.6 * q), sprite: 'mote', color: 'accent', alpha: 1, glow: 0, rand: m.r });
        }
      }
      if (e <= 0) {
        // not lit
      } else if (soft) {
        pen.mark({ x: m.x, y: m.y, size: 0.3 * f * pop * (0.3 + 0.7 * h), sprite: 'glow', color: 'primary', alpha: 0.6 * h * e, rand: m.r });
        pen.mark({ x: m.x, y: m.y, size: 0.09 * f * Math.sqrt(pop) * (0.5 + 0.5 * h), sprite: 'flare', color: 'core', alpha: Math.min(1, h * 1.2) * e, glow: 1, rand: m.r, rot: m.a });
      } else {
        pen.mark({ x: m.x, y: m.y, size: 0.07 * f * Math.sqrt(pop) * (0.5 + 0.5 * h) * e, sprite: 'mote', color: 'primary', alpha: 1, glow: 0, rand: m.r });
        pen.mark({ x: m.x, y: m.y, size: 0.038 * f * h * e, sprite: 'mote', color: 'core', alpha: 1, glow: 0, rand: m.r });
      }
    }
  };

  fx.sim<State>({ name: 'dust', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: drawDust });
  fx.sim<State>({ name: 'glints', space: 'ground', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: drawGlints });

  fx.sound('charge', { loop: true, volume: 0.35 });
  fx.sound('zap', { volume: 0.3 });
  fx.sound('pop', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'energy.energy-weapons',
  title: 'Dusty laser line',
  category: 'energy',
  kind: 'lightcast',
  objects: ['emitter'],
  use: 'A thin laser beam held steady from a pointer or sight across a dusty room: motes the beam crosses flare and leave a faint glowing trail. Play it at the emitter and stop it when the beam goes off.',
  find: {
    en: ['laser pointer', 'laser sight', 'dusty beam', 'laser beam', 'red laser line', 'tripwire laser', 'beam through dust', 'aiming laser', 'scanner beam'],
    zh: ['激光笔', '激光瞄准线', '尘埃中的光束', '激光束', '红外线', '瞄准激光'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 3.5,
  center: [3, 0.2],
  // At reach 8 the dust box and the spot reach 8.4 units, and a bend of 2 lifts the far end and its dust box.
  extentMax: 5.6,
  source: 'energy-weapons/dusty-pointer-line',
  params: {
    reach: { default: 6, min: 2.5, max: 8, about: 'Length of the beam from the pointer to the spot where it lands, in units.' },
    beamWidth: { default: 0.07, min: 0.03, max: 0.3, about: 'Width of the bright line, in units; wider beams also catch more dust.' },
    dust: { default: 10, min: 2, max: 18, about: 'Motes of dust drifting in the room for each unit of beam length.' },
    lensCurve: { default: 0.4, min: -2, max: 2, about: 'How far a lens bends the beam to one side at its far end, in units; 0 is dead straight, negative bends it down.' },
    flare: { default: 1, min: 0.4, max: 2.2, about: 'Size and brightness of the flare a mote gives as the beam crosses it.' },
    afterglow: { default: 0.6, min: 0.2, max: 1.6, about: 'Seconds a flared mote keeps glowing, and so how long its trail is.' },
    drift: { default: 1, min: 0.2, max: 3, about: 'How fast the dust wanders on its own; 3 is a stirred-up room.' },
    haze: { default: 1, min: 0.3, max: 2.5, about: 'How much of the beam scatters into the air around it: 0.3 is a clean line, 2.5 a bright shaft.' },
    spot: { default: 1, min: 0.4, max: 2.5, about: 'Size of the glint at the pointer and the spot where the beam lands.' },
  },
  variants: {
    pointer: {
      about: 'A thin red pointer, the classic presentation laser, with a small dot and little haze.',
      colors: ['#ff2a1f', '#b3000c', '#ff8a6b'], params: { beamWidth: 0.05, haze: 0.8, spot: 0.9 },
    },
    smoky: {
      about: 'A room thick with smoke or dust: a bright broad shaft with a crowd of flaring motes and long glowing trails.',
      colors: ['#6bd6ff', '#2a7cff', '#d9f7ff'], params: { dust: 16, haze: 2.2, afterglow: 1.3, drift: 1.6, beamWidth: 0.1 },
    },
    lensed: {
      about: 'A green beam bent hard by a lens, with a big landing spot, for a prism or refraction puzzle.',
      colors: ['#3dff7a', '#0b9c3f', '#d6ffe4'], params: { lensCurve: 1.8, spot: 1.8, flare: 1.3 },
    },
    cannon: {
      about: 'A heavy, wide beam of white-hot energy that scatters through the dust and lights the room.',
      colors: ['#ffa21f', '#ff4a00', '#fff1b8'], params: { beamWidth: 0.25, haze: 2, flare: 1.6, spot: 2 }, glow: 1.3,
    },
    skyScan: {
      about: 'Green laser dots light up from left to right along a rising arc in the sky.',
      colors: ['#00b85a', '#008b78', '#30ff92'], speed: 0.32, glow: 0.65,
      params: { reach: 6.2, lensCurve: 1.4, beamWidth: 0.18, dust: 18, drift: 0.35, flare: 1.15, afterglow: 0.24 },
      parts: { beam: { off: true }, haze: { off: true }, emitter: { off: true }, spot: { off: true }, dust: { size: 3 } },
    },
    still: {
      about: 'Still air: a fine clean line through a few motes that barely move, for a quiet, tense scene.',
      params: { dust: 4, drift: 0.2, haze: 0.4, afterglow: 1.2 }, parts: { emitter: { off: true } },
    },
    glassEye: {
      about: 'An icy glass-eye sight throws a dead-straight tracer and marks the aim point with a bright pulsing alignment spot.',
      colors: { primary: '#38c6ff', secondary: '#1250c4', accent: '#a8ecff', core: '#f4fdff' },
      params: { lensCurve: 0, beamWidth: 0.07, haze: 0.55, dust: 6, drift: 0.5, flare: 1.7, afterglow: 0.3, spot: 2.2 },
      parts: { emitter: { size: 1.35 }, spot: { size: 1.8 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

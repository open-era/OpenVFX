import { clamp01, defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo } from '../../core/index.ts';

type Params = 'oarCount' | 'strokeRate' | 'wakeWidth' | 'oarLength' | 'ragged' | 'flash' | 'splash' | 'boatSize' | 'hullWidth';

/** Six seconds: the stroke count is rounded to a whole number in it, so the stepped themes (12 and 15 a second) loop exactly. */
const PERIOD = 6;
const RELEASE = 0.7;
/** Half the hull's length, in units, at boatSize 1. */
const HALF = 1.5;
/** How far the oars swing from straight out, in radians: forward at the catch, back at the finish. */
const SWING = 0.85;
/** How long the lit wake runs astern, in units at boatSize 1. */
const WAKE = 2.2;
/** The hull's narrowing towards bow and stern: a long, pointed boat. */
const hullTaper = (s: number): number => Math.max(0.0, Math.sin(Math.PI * clamp01(s))) ** 0.45;

/**
 * How far the crew has fallen out of time at moment u of the period (0 in time, 1 at the worst). The rowing is in
 * perfect unison to begin with; from 55% of the period one crew drifts, then the whole line breaks up, and by the end of
 * the period the crew has pulled itself back, so the loop closes on the unison it began with.
 */
const disorder = keys([0, 0], [0.55, 0], [0.7, 1], [0.84, 1], [1, 0]);
/** How wide the wake has opened: it widens with the pulls and narrows as the crew regains its time. */
const widen = keys([0, 0], [0.62, 1], [0.84, 1.1], [1, 0]);

/** A number from 0 to 1 that depends only on the oar and the play, so every oar keeps its own slight timing. */
function hash(i: number, side: number, seed: number): number {
  const x = Math.sin(i * 12.9898 + side * 78.233 + seed * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { boatSize: Z, hullWidth, strokeRate, oarCount, oarLength, ragged, wakeWidth, splash, flash } = fx.p as Record<Params, number>;
  const half = HALF * Z;
  const beam = hullWidth * Z;
  const strokes = Math.max(1, Math.round(strokeRate * PERIOD));
  const oars = Math.max(2, Math.round(oarCount));
  const reach = oarLength * Z;
  const seed = fx.rand.next();
  const k = Math.sqrt(fx.intensity);
  const shaft = fx.look.solid > 0 ? 0.032 : 0.05;
  const shut = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.6, 0]) };

  // Where oar i of N is on the hull, 0 at the stern and 1 at the bow, kept off the very ends.
  const along = (i: number): number => 0.1 + (0.8 * (i + 0.5)) / oars;
  const pivotX = (i: number): number => -half + 2 * half * along(i);
  const pivotY = (i: number, side: number): number => side * beam * hullTaper(along(i)) * 0.85;
  // Where in its stroke oar i of the given side is at moment u: 0 is the catch, with the blade forward and dipping in.
  // The crew pulls as one; a section of it (the middle third, forward of the stern) falls further out of time.
  const phase = (i: number, side: number, u: number): number => {
    const a = along(i);
    const section = clamp01(1 - Math.abs(a - 0.45) / 0.18);
    const off = ragged * disorder(u) * (0.65 * section + 0.35 * (hash(i, side, seed) * 2 - 1));
    return strokes * u + off;
  };

  // A tapered keel and flared sides under the two original deck ribbons.
  const deck = 0.62 * beam;
  const yaw = (u: number): number => (calm ? 0.4 : 1) * 0.035 * Z * Math.sin(TAU * strokes * u);
  const positions: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 20; i++) {
    const s = i / 20;
    const x = half * (2 * s - 1);
    const w = beam * Math.max(0.025, hullTaper(s));
    const top = deck * (0.85 + 0.15 * (2 * s - 1) ** 2);
    positions.push(x, -0.46 * w, 0, x, 0.46 * w, 0, x, w, top, x, -w, top);
    for (let j = 0; i < 20 && j < 4; j++) {
      const a = 4 * i + j, b = 4 * i + (j + 1) % 4;
      indices.push(a, b, b + 4, a, b + 4, a + 4);
    }
  }
  indices.push(0, 2, 1, 0, 3, 2, 80, 81, 82, 80, 82, 83);
  fx.mesh({
    name: 'hull', geometry: { kind: 'custom', positions, indices }, size: 1,
    rot: u => Math.atan2(yaw(u), half), color: 'secondary', color2: 'accent', color3: 'secondary',
    rim: 0.3, emissive: 0.18, fallback: 'none', close: shut,
  });
  const hull = (name: string, width: number, color: 'secondary' | 'accent'): void => {
    fx.ribbon({
      name, close: shut, space: 'ground',
      path: (s, u) => [-half + 2 * half * s, yaw(u) * (2 * s - 1), deck * (0.87 + 0.15 * (2 * s - 1) ** 2)],
      width: (u) => width * (1 + 0.06 * Math.cos(TAU * strokes * u)),
      taper: hullTaper, color, glow: 0.2, segments: 24,
    });
  };
  hull('hull', 2 * beam, 'secondary');
  hull('hull', 0.7 * beam, 'accent');

  // ---- The wake: two arms and a middle trail, running astern from the stern. It opens with every pull and breaks into
  // ripples when the crew falls out of time.
  const stern = -half;
  const spread = (u: number): number => wakeWidth * (0.65 + 0.55 * widen(u) + (calm ? 0 : 0.1 * (0.5 - 0.5 * Math.cos(TAU * strokes * u))));
  for (const side of [1, -1, 0]) {
    fx.ribbon({
      name: 'wake', close: shut, space: 'ground',
      path: (s, u) => {
        const x = stern - WAKE * Z * (1 - s);
        const out = stern - x;
        const wobble = calm ? 0 : ragged * disorder(u) * 0.22 * Z * Math.sin(TAU * (2 * s + u + side * 0.25));
        const crest = Z * (0.018 + 0.012 * Math.sin(TAU * (2 * s + strokes * u)));
        return [x, side * (beam * 0.6 + spread(u) * out) + wobble * (side === 0 ? 0.6 : 1) * (1 - s), crest];
      },
      width: (u) => (side === 0 ? 0.3 : 0.2) * Z * (0.75 + 0.35 * widen(u)),
      alpha: side === 0 ? 0.6 : 0.85,
      color: ['accent', 'primary', 'core'], glow: 0.8, segments: 24,
    });
  }

  // ---- Splashes where the blades bite, a burst along each side at every catch.
  const bite = Math.sin(SWING) * reach;
  const row = (side: number): { from: [number, number]; to: [number, number] } => ({
    from: [pivotX(0) + bite, pivotY(0, side) + side * Math.cos(SWING) * reach],
    to: [pivotX(oars - 1) + bite, pivotY(oars - 1, side) + side * Math.cos(SWING) * reach],
  });
  for (let n = 0; n < strokes; n += 1) {
    const at = (n / strokes) * PERIOD;
    const loose = 1 - 0.5 * disorder(n / strokes);
    for (const side of [1, -1]) {
      fx.sprites({
        name: 'splash', space: 'ground', at, emit: 0.08, sprite: 'mote', count: splash * 0.5 * (oars / 10) * loose * k, life: [0.3, 0.6],
        depthOffset: p => Z * (0.08 + p.r[3]! * 0.18) * 4 * p.u * Math.max(0, 1 - fx.look.gravity * p.u),
        from: { shape: 'line', ...row(side) }, dir: (side * Math.PI) / 2, spread: 1.3, speed: [0.4, 1.4], drag: 3,
        size: [0.05, 0.1], sizeOver: fall(0.3), alphaOver: fall(0.3), color: ['core', 'accent'], glow: 0.8,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }
  }

  // ---- The oars: a shaft and a blade for each, drawn as marks placed by the stroke, and the flash of the blade at the
  // top of its arc. Two parts of one sim shape: `oars` draws the shafts and blades, `flash` the white at the catch.
  const place = (i: number, side: number, t: number): { x0: number; y0: number; dx: number; dy: number; ph: number } => {
    const u = (((t / PERIOD) % 1) + 1) % 1;
    const ph = phase(i, side, u);
    const theta = SWING * Math.cos(TAU * ph);
    return { x0: pivotX(i), y0: pivotY(i, side), dx: Math.sin(theta), dy: side * Math.cos(theta), ph };
  };
  const thin = (io: SimIo, i: number, side: number): boolean => hash(i + 31, side, seed) > io.density;
  fx.sim<Record<string, never>>({
    name: 'oars', space: 'ground', init: () => ({}), step: () => undefined,
    draw: (_s, pen: Pen, t, io) => {
      for (const side of [1, -1]) {
        for (let i = 0; i < oars; i += 1) {
          if (!thin(io, i, side)) {
          const o = place(i, side, t);
          const rot = Math.atan2(o.dy, o.dx);
          // The blade is lifted clear on the recovery and dips on the drive: smaller then, larger in the water.
          const lift = 0.78 + 0.22 * Math.sin(TAU * o.ph);
          pen.mark({
            x: o.x0 + (o.dx * reach) / 2, y: o.y0 + (o.dy * reach) / 2, size: shaft * Z, aspect: reach / 2 / (shaft * Z), rot, sprite: 'spark', color: 'primary', glow: 0.5,
          });
          pen.mark({
            x: o.x0 + o.dx * (reach - 0.06 * Z), y: o.y0 + o.dy * (reach - 0.06 * Z), size: 0.09 * Z * lift, aspect: 1.5, rot, sprite: 'spark', color: 'accent', glow: 0.7,
          });
          }
        }
      }
    },
  });
  fx.sim<Record<string, never>>({
    name: 'flash', space: 'ground', init: () => ({}), step: () => undefined,
    draw: (_s, pen: Pen, t, io) => {
      for (const side of [1, -1]) {
        for (let i = 0; i < oars; i += 1) {
          const o = place(i, side, t);
          const f = Math.max(0, Math.cos(TAU * o.ph)) ** 14;
          if (!thin(io, i, side) && f >= 0.02) {
            pen.mark({
              x: o.x0 + o.dx * reach, y: o.y0 + o.dy * reach, size: 0.16 * Z * (0.5 + 0.5 * f), sprite: 'flare', color: 'core',
              alpha: Math.min(1, f * flash), glow: 1, rot: calm ? 0 : o.ph * 0.5,
            });
          }
        }
      }
    },
  });

  fx.sound('whoosh', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.kerala',
  title: 'Oars in unison',
  category: 'ambient',
  kind: 'wave',
  use: 'A long boat rowed by a whole crew, seen from above: oars lift and dip together, each blade flashing at the top of its stroke, while the wake widens until one crew loses the time. Play it at the boat’s middle, pointing along +x.',
  find: {
    en: ['rowing', 'oars', 'snake boat', 'boat race', 'rowers in unison', 'regatta', 'backwaters', 'canoe paddles', 'crew rowing', 'wake'],
    zh: ['划船', '龙舟', '船桨', '赛艇', '齐划', '船尾波'],
  },
  events: ['slide'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.7,
  center: [-1.1, 0],
  extentMax: 4.8,
  source: 'kerala/oars-in-unison',
  params: {
    oarCount: { default: 10, min: 4, max: 20, about: 'Oars on each side of the boat. Rounded to a whole number.' },
    strokeRate: { default: 1.33, min: 0.8, max: 2, about: 'Strokes per second; rounded to a whole number of strokes in each six-second round.' },
    wakeWidth: { default: 0.28, min: 0.1, max: 0.5, about: 'How wide the V of the wake opens behind the stern; it also widens with each pull.' },
    oarLength: { default: 0.8, min: 0.5, max: 1.2, about: 'Length of each oar from the hull, in units.' },
    ragged: { default: 0.5, min: 0, max: 1, about: 'How badly the crew loses time before it recovers: 0 keeps the whole crew in perfect unison all through.' },
    flash: { default: 1, min: 0.3, max: 1.5, about: 'Strength of the white flash on each blade at the top of its stroke.' },
    splash: { default: 6, min: 0, max: 14, about: 'Spray thrown up by each stroke on each side; 0 for none.' },
    boatSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the whole boat, its oars and its wake.' },
    hullWidth: { default: 0.2, min: 0.1, max: 0.32, about: 'Width of the hull from the middle line to its side, in units.' },
  },
  variants: {
    race: {
      about: 'A racing crew: more oars at a fast, even rate with a wide, hard wake and no loss of time.',
      params: { oarCount: 16, strokeRate: 2, ragged: 0, wakeWidth: 0.42, flash: 1.3 },
    },
    festival: {
      about: 'A slow, golden ceremonial row with bold flashes on every blade.',
      colors: ['#ffc247', '#b8531a', '#fff3c4'], params: { strokeRate: 0.83, flash: 1.5, splash: 10, ragged: 0.2 },
    },
    scatter: {
      about: 'A crew that falls apart: ragged timing, a broad broken wake and spray everywhere.',
      params: { ragged: 1, wakeWidth: 0.5, splash: 14, strokeRate: 1.8 },
    },
    skiff: {
      about: 'A small boat with four oars a side and a narrow wake, for a single family or a pond.',
      params: { oarCount: 4, boatSize: 0.65, wakeWidth: 0.2, splash: 3 }, volume: 0.7,
    },
    moonlit: {
      about: 'A quiet cold-blue row at night: no spray, calm timing and dim flashes.',
      colors: ['#5ab8ff', '#1f4fd6', '#d8f0ff'], params: { splash: 0, ragged: 0.2, flash: 0.5 }, parts: { splash: { off: true } }, volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

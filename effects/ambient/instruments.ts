import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stringBlur } from '../../shapes/ambient-string-blur.ts';

type Params =
  | 'pluckDepth' | 'swingWidth' | 'fadeTime' | 'length' | 'thickness' | 'shimmer' | 'harmonic' | 'glints' | 'fingerSize';

// Seconds the whole play takes. The string waits, is pulled, is let go and rings out inside it.
const DUR = 2.4;
// The string rests until T0, is pulled sideways until T1 and let go there.
const T0 = 0.06;
const T1 = 0.26;
// Room round the string's quad so the soft edge is never cut into a visible box.
const ROOM = 1.12;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Both versions share one builder; `calm` is the reduced-motion one: the string stays still in its blur. */
function make(fx: Fx<Params>, calm: boolean): void {
  const A = fx.p.pluckDepth;
  const L = fx.p.length;
  const n = Math.round(fx.p.harmonic);
  const swing = fx.p.swingWidth;
  const tau = fx.p.fadeTime;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const pix = fx.look.theme.pixel > 0;
  const f = fx.p.shimmer * n;
  const thick = fx.p.thickness * Math.max(1, chunk * 0.7);

  // How far the string swings after it is let go, `r` seconds ago: it dies away and is gone before the end.
  const swung = (t: number): number => (t < T1 ? 0 : A * Math.exp(-(t - T1) / tau) * (1 - smooth(0.7, 1, t / DUR)));
  // The place along the string where the finger holds it: the middle of the first half-wave.
  const hold = 1 / (2 * n);
  const tri = (s: number): number => (s < hold ? s / hold : (1 - s) / (1 - hold));
  const mode = (s: number): number => Math.sin(Math.PI * n * s);

  /** The string's height at place s along it (0 to 1), at time t. */
  const bend = (s: number, t: number): number => {
    if (t < T0) return 0;
    if (t < T1) return A * ease.out((t - T0) / (T1 - T0)) * tri(s);
    const r = t - T1;
    // It starts as the plucked triangle and relaxes into a smooth wave; the whole thing swings and dies away.
    const w = Math.exp(-r * 14);
    const shape = w * tri(s) + (1 - w) * mode(s);
    return swung(t) * shape * (calm ? 0.5 : Math.cos(TAU * f * r));
  };
  const finger = (t: number): number => A * ease.out(Math.min(1, Math.max(0, (t - T0) / (T1 - T0))));

  // ---- the string: a bright line, pulled sideways and let go; it thins away over the end
  fx.ribbon({
    name: 'string', dur: DUR, color: ['secondary', 'core', 'secondary'], glow: 0.8, segments: 64,
    path: (s, u) => [(s - 0.5) * L, bend(s, u * DUR)],
    taper: () => 1,
    // The string draws in over the last moments: its tail closes up on its head.
    tail: (u) => smooth(0.86, 0.99, u),
    width: (u) => thick * 0.085 * (1 - smooth(0.78, 0.98, u)) * (1 - 0.35 * smooth(0.28, 0.9, u)),
  });

  // ---- the smear: the double edge of the space it swings through, growing as it snaps and thinning slowly
  const halfH = A * Math.max(1, swing) * 1.1 + 0.15;
  const edge = 0.02 * chunk;
  fx.shape(stringBlur, {
    name: 'blur', dur: DUR, size: [(u) => (L / 2) * ROOM * (1 - smooth(0.9, 0.99, u)), halfH],
    color: 'primary', color2: 'accent', glow: 0.7,
    p: {
      amp: (u) => (swung(u * DUR) * swing * smooth(0, 0.14, u * DUR - T1)) / halfH,
      len: 1 / ROOM, edge: edge / halfH, soft: 0.4, modes: n,
    },
  });

  // ---- the fingertip: pulls the string out, lets go and draws back
  const tip = 0.14 * fx.p.fingerSize;
  fx.shape(disc, {
    name: 'finger', dur: DUR, pos: (u) => {
      const t = u * DUR;
      const away = t < T1 ? 0 : 0.5 * ease.outCubic(Math.min(1, (t - T1) / 0.35));
      return [(hold - 0.5) * L, finger(t) + away];
    },
    size: (u) => {
      const t = u * DUR;
      return t < T0 ? tip * 0.01 : tip * Math.max(0, 1 - smooth(T1, T1 + 0.4, t)) * ease.out(Math.min(1, (t - T0) / 0.05));
    },
    color: 'core', color2: 'primary', glow: 0.3, p: { radius: 0.7, hole: 0, bloom: 0 },
  });

  // ---- the two ends of the string, which stay put while it swings
  for (const side of [-1, 1] as const) {
    fx.shape(disc, {
      name: 'pegs', dur: DUR, pos: [side * (L / 2 + 0.05), 0], size: (u) => 0.075 * Math.sqrt(thick) * (1 - smooth(0.9, 0.99, u)),
      color: 'secondary', color2: 'core', glow: 0.3, p: { radius: 0.7, hole: 0, bloom: 0 },
    });
  }

  // ---- bright glints thrown off the line as it snaps back
  fx.sprites({
    name: 'glints', at: T1, sprite: 'flare', count: fx.p.glints * k, emit: 0.2, life: [0.35, 0.7],
    from: { shape: 'line', from: [-L / 2, 0], to: [L / 2, 0] }, dir: Math.PI / 2, spread: 2.6, speed: [0.1, 0.45], drag: 1.5,
    size: [0.05, 0.1], sizeOver: bump(0.3), alphaOver: pix ? undefined : fade(0.1, 0.45), color: ['core', 'accent', 'secondary'], glow: 1,
    spin: [-2, 2],
  });

  fx.sound('sparkle', { at: T1, volume: 0.5, pitch: 1.6 });
  fx.sound('pop', { at: T0, volume: 0.25, pitch: 1.8 });
}

export default defineEffect({
  id: 'ambient.instruments',
  title: 'Plucked string',
  category: 'ambient',
  kind: 'cord',
  objects: ['finger', 'pegs'],
  use: 'A string is plucked in a music scene: a close-up of a guitar, harp or zither string. Play it where the string crosses the screen, centred on its middle.',
  find: {
    en: ['plucked string', 'string pluck', 'guitar string', 'harp string', 'string vibration', 'music', 'instrument', 'twang', 'note ringing'],
    zh: ['拨弦', '琴弦', '吉他弦', '弦振动', '乐器', '音符'],
  },
  events: ['ui.confirm'],
  source: 'instruments/pluck-smear-line',
  timing: 'once',
  duration: DUR,
  extent: 1.6,
  extentMax: 3,
  params: {
    pluckDepth: { default: 0.6, min: 0.15, max: 1.2, about: 'How far the finger pulls the string sideways before letting go, in units.' },
    swingWidth: { default: 0.9, min: 0.4, max: 1.5, about: 'How wide the soft double edge swings, as a share of how far the string really swings.' },
    fadeTime: { default: 0.7, min: 0.25, max: 1.6, about: 'Seconds the ringing takes to die to a third; longer keeps the blur fat for longer.' },
    length: { default: 2.6, min: 1.2, max: 4.2, about: 'Length of the string in units.' },
    thickness: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of the bright line, as a share of the usual: 0.5 is a fine wire, 2.5 a bass string.' },
    shimmer: { default: 3.5, min: 1.5, max: 8, about: 'How fast the string snaps from side to side, in swings a second.' },
    harmonic: {
      default: 1, min: 1, max: 3,
      about: 'Half-waves the string rings in: 1 swings as a whole, 2 and 3 are overtones with still points along it. Rounded to a whole number.',
    },
    glints: { default: 8, min: 0, max: 24, about: 'Bright glints shaken off the string as it snaps back; 0 for none.' },
    fingerSize: { default: 1, min: 0.4, max: 2, about: 'Size of the fingertip that pulls the string.' },
  },
  variants: {
    bass: {
      about: 'A thick, slow bass string that swings wide and rings out long.',
      params: { thickness: 2.2, shimmer: 1.8, pluckDepth: 0.95, fadeTime: 1.3, glints: 3 },
    },
    harp: {
      about: 'A long golden harp string with a shower of glints, for a magical or fairy-tale scene.',
      colors: ['#ffd25a', '#ff9d3a', '#fff3c4'], params: { length: 3.8, glints: 22, thickness: 0.7, fadeTime: 1.2 },
    },
    octave: {
      about: 'A fine string ringing in its first overtone, with a still point in the middle.',
      params: { harmonic: 2, shimmer: 3, thickness: 0.6, swingWidth: 1.2 },
    },
    muted: {
      about: 'A damped string that thuds and dies almost at once, with no glints.',
      params: { fadeTime: 0.25, glints: 0, pluckDepth: 0.35, swingWidth: 0.5 }, volume: 0.6,
    },
    steel: {
      about: 'A cold steel wire with a bright blue-white smear, for a sharp electric tone.',
      colors: ['#7fd0ff', '#2b6bff', '#e8f6ff'], params: { thickness: 0.8, swingWidth: 1.3, shimmer: 6 },
    },
    lyre: {
      about: 'A warm amber lyre string that glows brightly and rings out long after each note.',
      colors: ['#ffb347', '#ff6a1a', '#ffe9a8'], glow: 1.85,
      params: { length: 3.1, thickness: 1.5, pluckDepth: 0.85, fadeTime: 1.6, shimmer: 2.6, swingWidth: 1.2, glints: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { bump, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paleLace } from '../../shapes/pale-lace.ts';

const TAU = Math.PI * 2;
type P = 'radius' | 'pieces' | 'points' | 'thread' | 'spread' | 'spin' | 'hold' | 'chips' | 'wisps' | 'motes';

function shatter(fx: Fx<P>, calm: boolean): void {
  const { radius, pieces, points, thread, spread, spin, hold, chips, wisps, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const N = Math.max(3, Math.round(pieces));
  const nPts = Math.max(3, Math.round(points));
  const h = Math.PI / N;
  // Centroid of a circular sector of unit radius, and its furthest point from that centroid.
  const rc = ((2 / 3) * Math.sin(h)) / h;
  const corner = Math.hypot(1 - rc * Math.cos(h), rc * Math.sin(h));
  const sc = Math.max(rc, corner) * 1.04;
  const quad = R * sc;
  const phase = fx.rand.angle();
  const at = fx.duration * hold;
  const prog = (u: number): number => {
    const x = (u - hold) / Math.max(1e-4, 1 - hold);
    return x <= 0 ? 0 : x >= 1 ? 1 : x;
  };

  // The medallion, one wedge fragment per piece: whole at rest, then drifting out, turning and fraying away.
  for (let i = 0; i < N; i += 1) {
    const ai = phase + (i / N) * TAU;
    const cx = rc * Math.cos(ai);
    const cy = rc * Math.sin(ai);
    const reach = spread * fx.rand.range(0.72, 1.18) * (calm ? 0.6 : 1);
    const dirA = ai + fx.rand.range(-0.16, 0.16);
    const swing = fx.rand.sign() * (0.55 + 0.65 * fx.rand.next());
    const turn = spin * swing * (calm ? 0.18 : 1);
    const fray = 2.2 + 0.6 * fx.rand.next();
    fx.shape(paleLace, {
      name: 'lace',
      size: quad,
      pos: (u) => {
        const t = ease.outCubic(prog(u));
        return [R * cx + Math.cos(dirA) * reach * t, R * cy + Math.sin(dirA) * reach * t];
      },
      rot: (u) => turn * ease.outCubic(prog(u)),
      alpha: (u) => 1 - Math.min(1, Math.max(0, (u - 0.82) / 0.18)),
      color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.55,
      p: {
        cx, cy, sc, angle: ai, half: h + 0.006, phase, points: nPts, thread,
        wear: (u) => 1.5 * Math.pow(prog(u), fray),
        flash: (u) => {
          const d = Math.abs(u - hold);
          return d >= 0.075 ? 0 : (1 - d / 0.075) ** 2;
        },
      },
    });
  }

  // Small lace chips thrown outward with the break, falling and tumbling under gravity.
  if (chips > 0) {
    fx.sprites({
      name: 'chips', sprite: 'shard', count: chips * fx.intensity,
      at, emit: 0.12,
      from: { shape: 'ring', r: R * 0.68 },
      speed: [1.5 * k, 3.1 * k], drag: 2.1, gravity: 3.4,
      life: [0.4, 0.62], size: [0.07, 0.12], aspect: [1.1, 2.2],
      rot: [0, TAU], spin: [-7, 7], sizeOver: fall(0.35),
      color: ['core', 'primary', 'accent'], glow: 0.6,
    });
  }

  // Loose thread wisps peeling away, buoyant on the air and curling as they fade.
  if (wisps > 0) {
    fx.sprites({
      name: 'wisps', sprite: 'spark', count: wisps * fx.intensity,
      at, emit: 0.14,
      from: { shape: 'ring', r: R * 0.62 },
      speed: [0.7 * k, 1.9 * k], drag: 1.6, gravity: -0.55,
      life: [0.42, 0.64], size: [0.055, 0.09], aspect: [5, 10],
      rot: [0, TAU], spin: [-3, 3], wobble: { amp: 0.16, freq: 3.2 },
      sizeOver: fall(0.3), alphaOver: fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
  }

  // Pale dust glints drifting up off the broken lace.
  if (motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', count: motes * fx.intensity,
      at: at + 0.02, emit: 0.18,
      from: { shape: 'ring', r: R * 0.5 },
      speed: [0.3 * k, 1.15 * k], drag: 1.1, gravity: -0.28,
      life: [0.4, 0.6], size: [0.05, 0.09], wobble: { amp: 0.12, freq: 2.4 },
      sizeOver: bump(0.22), alphaOver: fade(0.1, 0.4),
      color: ['core', 'primary', 'accent'], glow: 0.95,
    });
  }

  fx.feel({ shake: 0.1 });
  fx.sound('chime', { at, volume: 0.75 });
  fx.sound('shimmer', { at: at + 0.05, volume: 0.35 });
}

export default defineEffect({
  id: 'light.pale-lace-shatter',
  title: 'Pale lace shatter',
  category: 'light',
  use: 'Play on a fragile ward or charm: a pale lace medallion holds for a beat, then cracks into drifting, fraying fragments.',
  find: {
    en: ['pale lace fragments breaking apart', 'lace shattering', 'doily breaking apart', 'delicate lace shatter', 'filigree fragments breaking'],
    zh: ['苍白蕾丝碎裂', '蕾丝碎片散开', '蕾丝花边破碎'],
  },
  events: ['shield.break', 'hit.light'],
  timing: 'once',
  duration: 1.4,
  extent: 3.1,
  extentMax: 4.9,
  elemental: true,
  kind: 'debris',
  objects: [],
  params: {
    radius: { default: 1.35, min: 0.85, max: 1.9, about: 'Radius of the whole lace medallion in units.' },
    pieces: { default: 8, min: 4, max: 12, about: 'How many wedge fragments the lace breaks into.' },
    points: { default: 8, min: 4, max: 16, about: 'How many scalloped motifs repeat around the lace.' },
    thread: { default: 1, min: 0.65, max: 1.45, about: 'Weight of the lace threads: 0.65 hairline, 1.45 bold.' },
    spread: { default: 0.7, min: 0.2, max: 1.5, about: 'How far the fragments drift outward in units.' },
    spin: { default: 0.9, min: 0, max: 2.2, about: 'How far each fragment turns as it drifts away, in radians; 0 slides out without turning.' },
    hold: { default: 0.24, min: 0.12, max: 0.4, about: 'Share of the play the lace stays whole before it breaks apart.' },
    chips: { default: 16, min: 0, max: 36, about: 'How many small lace chips fly off with the break; 0 for none.' },
    wisps: { default: 12, min: 0, max: 28, about: 'How many loose thread wisps peel away; 0 for none.' },
    motes: { default: 18, min: 0, max: 42, about: 'How many pale glints drift off the broken lace; 0 for none.' },
  },
  variants: {
    ivory: {
      about: 'A warm ivory lace that lingers whole before drifting apart slowly with barely any turn.',
      colors: ['#fff4d6', '#d8c39a', '#ffffff'],
      params: { spin: 0.35, spread: 0.45, hold: 0.32 }, speed: 0.85,
    },
    rose: {
      about: 'A dusty rose lace bursting into many small turning fragments with a heavy scatter of chips.',
      colors: ['#ffd6e2', '#c46a86', '#fff1f5'],
      params: { pieces: 10, points: 10, spin: 1.6, spread: 1.05, chips: 28, motes: 24 }, speed: 1.1,
    },
    frost: {
      about: 'An ice-pale lace that snaps quickly into a dozen fast-spinning shards and a cold dust of glints.',
      colors: ['#d8f4ff', '#6fb6d8', '#ffffff'],
      params: { pieces: 12, spin: 2, spread: 0.9, hold: 0.15, thread: 0.8, chips: 22 }, speed: 1.15,
    },
    tiny: {
      about: 'A miniature lace medallion that crumbles nearly in place into a few soft turning pieces.',
      scale: 0.62,
      params: { pieces: 5, points: 6, spread: 0.3, spin: 0.4, chips: 8, wisps: 6, motes: 8 }, speed: 0.85,
    },
  },
  build(fx) { shatter(fx, false); },
  reduced(fx) { shatter(fx, true); },
});

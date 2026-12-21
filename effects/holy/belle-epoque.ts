import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Seconds the whole flourish lasts. */
const DURATION = 1.6;
/** Seconds the tendrils take to draw themselves out, curled, before they start to unwind. */
const GROW = 0.18;
/** A pause once the unwinding is done, then the tendrils draw back in. */
const HOLD = 0.08;
/** Where the draw-back ends, as a share of the effect (it must be empty a little before the end). */
const GONE = 0.97;
/** Steps used to follow a tendril along its length; the coil at its tip turns fast, so there are plenty. */
const STEPS = 64;
/** The most tendrils the parameter allows. */
const MOST = 8;
/** The share of each tendril, from its tip back, that curls; the rest is a straight stem. */
const CURL = 0.72;

export default defineEffect({
  id: 'holy.belle-epoque',
  title: 'Tendril flourish',
  category: 'holy',
  use: 'A blessing, level-up or revival drawn as ornamental ironwork: wrought tendrils curled tight at a point unwind into long sweeping lines while a glint runs along them. Play it at the character or the spot being blessed.',
  find: {
    en: ['tendril', 'art nouveau', 'whiplash curve', 'ironwork', 'flourish', 'scroll', 'unfurl', 'blessing ornament', 'level up flourish', 'filigree', 'belle epoque'],
    zh: ['卷须', '新艺术', '鞭线', '铁艺', '花饰', '展开', '祝福', '螺旋展开'],
  },
  events: ['levelup', 'respawn', 'pickup.powerup'],
  source: 'belle-epoque/tendril-uncurl',
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  // The tendrils are as long as the length parameter, from the centre outward.
  extentMax: 5.4,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    tendrils: { default: 4, min: 1, max: MOST, about: 'How many tendrils grow from the centre, spread evenly round it; an even number mirrors each pair. Rounded to a whole number.' },
    coils: { default: 1.6, min: 0.8, max: 3, about: 'Turns in the tight coil each tendril starts as; more is a tighter scroll.' },
    length: { default: 2.6, min: 1.5, max: 5, about: 'Length of each tendril once straightened, in units.' },
    unwind: { default: 0.8, min: 0.4, max: 1.1, about: 'Seconds the curl takes to straighten.' },
    sheen: { default: 0.2, min: 0.08, max: 0.5, about: 'Length of the glint that runs along each tendril, as a share of its length.' },
    width: { default: 0.26, min: 0.1, max: 0.45, about: 'Thickness of the tendril at its base, in units; it tapers to a point.' },
    sweep: { default: 0.12, min: 0, max: 0.5, about: 'How much of its curve a straightened tendril keeps, as a share of the coil: 0 ends dead straight, 0.5 a long lazy hook.' },
    bud: { default: 0.14, min: 0.06, max: 0.35, about: 'Radius of the bead at each tendril\'s tip, in units.' },
    motes: { default: 14, min: 0, max: 40, about: 'Motes of light rising round the flourish; 0 for none.' },
  },
  variants: {
    gilded: {
      about: 'Heavy gilded scrollwork: a tighter, thicker gold coil with a big bead at each tip and a shower of motes.',
      colors: ['#ffc93c', '#b87a14', '#fff0a8', '#ffffff'],
      params: { coils: 2.6, width: 0.38, bud: 0.26, motes: 32 },
    },
    lash: {
      about: 'A single long whiplash: one slim tendril that snaps out and keeps a lazy hook.',
      params: { tendrils: 1, length: 4.5, coils: 1, width: 0.3, bud: 0.24, sweep: 0.35, unwind: 0.6, sheen: 0.32 },
    },
    briar: {
      about: 'A ring of thin green briars, six of them, curled tight and unwinding slowly with no bead or motes.',
      colors: ['#6bd44a', '#2a7a2a', '#d4ff9a'],
      params: { tendrils: 6, coils: 1.3, width: 0.14, unwind: 1.1 },
      parts: { bud: { off: true }, motes: { off: true } },
    },
    twin: {
      about: 'A mirrored pair of wide, long-glinting tendrils, for a clean symmetrical badge.',
      params: { tendrils: 2, coils: 1.2, length: 3.2, sheen: 0.45, width: 0.34 },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.tendrils);
    const L = fx.p.length;
    const coils = fx.p.coils;
    const unwind = fx.p.unwind;
    const sweep = fx.p.sweep;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    // Times are written in seconds and turned into shares of the effect once.
    const u0 = GROW / DURATION;
    const u1 = (GROW + unwind) / DURATION;
    const u2 = Math.min(0.8, (GROW + unwind + HOLD) / DURATION);
    /** How far the curl has straightened at u: 0 tight, 1 as far as it goes. */
    const open = (u: number): number => ease.smooth(clamp01((u - u0) / (u1 - u0)));
    /** How far along the tendril the drawing has reached (it draws itself out curled, first). */
    const head = (u: number): number => ease.outCubic(clamp01(u / u0));
    /** Where its base has drawn back to at the end. */
    const tail = (u: number): number => ease.inCubic(clamp01((u - u2) / (GONE - u2)));
    // The path of the tendril: its heading turns as the square of the distance along it (an Euler spiral), so the
    // curl tightens toward the tip into a scroll, and as the curl opens the whole thing straightens into a line.
    // The coil's strength is set by the number of turns the whole length makes.
    const tendril = (a: number, dir: number, idx: number) => (s: number, u: number): Vec3 => {
      const t = s * L;
      const o = open(u);
      const k = (dir * (TAU * coils) / (CURL * L * CURL * L)) * (sweep + (1 - sweep) * (1 - o));
      const steps = Math.max(2, Math.ceil(STEPS * s));
      const h = t / steps;
      let x = 0;
      let y = 0;
      for (let i = 0; i < steps; i += 1) {
        // The first part is a straight stem; only the rest turns.
        const m = Math.max(0, (i + 0.5) * h - (1 - CURL) * L);
        const phi = a + k * m * m;
        x += Math.cos(phi) * h;
        y += Math.sin(phi) * h;
      }
      // Arch alternating tendrils forward and back in depth as they uncoil, keeping the spiral scroll twisted in 3D.
      const sign = idx % 2 === 0 ? 1 : -1;
      const z = Math.sin(s * Math.PI * 0.65) * 0.30 * L * (0.45 + 0.55 * o) * sign
        + Math.sin(s * Math.PI * 1.6) * 0.12 * L * (1 - o) * dir;
      return [x, y, z];
    };
    // Where each tendril points when it is straight: evenly round the centre, the first one up. Pairs curl opposite
    // ways, so an even number is mirrored; an odd number all curl the same way and turn round the centre together.
    const aim = (i: number): number => Math.PI / 2 + (i * TAU) / n;
    const way = (i: number): number => (n % 2 === 0 && i % 2 === 1 ? -1 : 1);
    // Pixel art breaks a line under about two art pixels into dashes.
    const base = Math.max(fx.p.width, pixel ? 0.16 : 0);
    const bead = Math.max(fx.p.bud, pixel ? 0.12 : 0);
    // The glint's sweep along the tendril, with its length behind it, over the unwinding.
    const pass = (u: number): number => ((u - u0) / (u1 - u0)) * (1 + fx.p.sheen);
    const sheen = fx.p.sheen;

    // A soft light behind the flourish, in soft themes only (flat ones have no soft light).
    if (soft) {
      fx.shape(glow, {
        name: 'halo', facing: 'upright', pos: [0, 0, -0.02], size: L * 0.9 + 0.6, color: 'primary', color2: 'accent', glow: 1, alpha: keys([0, 0], [0.2, 0.3], [0.6, 0.22], [0.97, 0]), p: { power: 1.8 },
      });
    }
    fx.light({ name: 'halo', color: 'primary', intensity: keys([0, 0], [0.2, 0.9], [0.7, 0.6], [1, 0]), radius: L + 1.5 });

    // The mount the tendrils grow from: a small ring that opens with them and closes after.
    const mount = keys([0, 0.2], [0.1, 1], [0.8, 1], [GONE, 0]);
    if (flat) {
      fx.shape(solidRing, {
        name: 'base', facing: 'upright', pos: [0, 0, 0], size: (u) => 0.55 * mount(u), color: 'accent', color2: 'core', glow: 0.6, p: { radius: 0.62, width: Math.max(0.2, pixel ? 0.3 : 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'base', facing: 'upright', pos: [0, 0, 0], size: (u) => 0.55 * mount(u), color: 'accent', color2: 'core', glow: 0.9, p: { radius: 0.62, width: 0.22 },
      });
    }

    // Ribbons are drawn in one run each (all the metal, then all the glints), then the beads, so they batch.
    const paths = Array.from({ length: n }, (_, i) => tendril(aim(i), way(i), i));
    // A tendril and a glint are each a strip of 12 vertices a segment; the segments shrink as tendrils are added so the
    // whole flourish stays within the vertex budget at any number of them.
    const segs = Math.max(24, Math.min(72, Math.floor(5600 / (12 * 2 * n)) - 4));
    for (const path of paths) {
      // The wrought metal: thick at the foot and fine at the tip, from the foot's colour to the tip's.
      fx.ribbon({
        name: 'tendril', path, head, tail, width: base, taper: (q) => 1 - 0.8 * q, segments: segs,
        color: ['secondary', 'primary', 'accent'], glow: 0.8,
      });
    }
    for (const path of paths) {
      // The glint: a short bright lens that runs from the foot to the tip as the curl straightens.
      fx.ribbon({
        name: 'glint', path, head: (u) => clamp01(pass(u)), tail: (u) => clamp01(pass(u) - sheen), width: base * 0.5, segments: segs,
        color: 'core', glow: 1,
      });
    }
    for (const path of paths) {
      // The bead on the tip rides the end of the line: a shape, so the game's wind never leaves it behind.
      fx.shape(disc, {
        name: 'bud', pos: (u) => path(head(u), u), size: (u) => bead * 2 * (u < GONE ? 1 : 0) * (1 - ease.inCubic(clamp01((u - 0.88) / (GONE - 0.88)))),
        color: 'accent', color2: 'core', glow: 1, p: { radius: 0.5 },
      });
    }

    // Motes of light drifting up round the flourish while it unwinds. Buoyant: the game's gravity scales how they rise.
    fx.sprites({
      name: 'motes', sprite: 'mote', count: fx.p.motes * fx.intensity, emit: unwind, at: GROW * 0.5, life: [0.5, 0.9],
      from: { shape: 'disc', r: L * 0.7 }, depthOffset: (p) => (p.r[3] - 0.5) * L * 1.1, speed: [0.1, 0.5], gravity: -0.5, drag: 0.8, size: [0.05, 0.1], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    fx.sound('sweep', { at: GROW * 0.5, volume: 0.5 });
    fx.sound('sparkle', { at: GROW + unwind * 0.55, volume: 0.6 });
  },
});

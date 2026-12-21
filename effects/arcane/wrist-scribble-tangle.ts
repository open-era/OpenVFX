import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { scribbleWrap, wristArm, wristFist } from '../../shapes/arcane-wrist-scribble-tangle.ts';

type Params =
  | 'count'
  | 'tails'
  | 'width'
  | 'tangle'
  | 'band'
  | 'girth'
  | 'spin'
  | 'drawTime'
  | 'flecks'
  | 'glints';

/** Seconds the whole play runs. */
const DURATION = 1.9;
/** Half-size of the scribble quad at intensity 1 and default arm girth, in effect units. */
const QUAD = 1.85;

/**
 * Shared builder for the normal and reduced-motion plays.
 * Designed in 3D around an upright forearm column: the arm is an `fx.mesh` column, the tangled ink strokes are
 * curves in the unrolled cylinder surface wrapped front and back (drawn behind the arm and over it), and the ink
 * flecks are a `from3d` field filling the volume around the wrist.
 */
function scribble(fx: Fx<Params>, calm: boolean): void {
  const { count, tails, width, tangle, band, girth, spin, drawTime, flecks, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const recol = fx.recoloured() || own('wrist');
  const armLit: Role = recol ? 'primary' : 'gold';

  const loops = Math.max(2, Math.round(count));
  const spiral = Math.max(1, Math.round(tails));
  const seed = fx.rand.next();
  const seedPhase = fx.rand.angle() / TAU;
  const spinTurns = calm ? spin * 0.35 : spin;
  const drawSpan = calm ? Math.min(drawTime * 1.25, 0.86) : drawTime;
  const S = QUAD * k;

  // ---- Timing envelopes: draw on, hold, then collapse cleanly to nothing before the end.
  const collapseU = 0.83;
  // The arm and the scribbles share one collapse curve, so they shrink shut together toward the elbow.
  const show = keys([0, 1], [collapseU, 1], [0.955, 0], [1, 0]);
  const collapse = (u: number): number => clamp01((u - collapseU) / (0.955 - collapseU));
  const reveal = (u: number): number => ease.outCubic(clamp01((u * fx.duration - 0.04) / Math.max(0.12, drawSpan)));
  const phase = (u: number): number => seedPhase + spinTurns * u + 0.55 * ease.in(collapse(u));
  const fadeOut = keys([0, 1], [collapseU, 1], [0.98, 0], [1, 0]);
  const softAlpha = flat ? 1 : fadeOut;
  const glow = soft ? (fx.look.backdrop !== 'light' ? 0.55 : 0.08) : 0.1;

  const Hc = (girth * k) / 0.22;
  const armHalfW = 0.22 * Hc;
  const armHalfH = 0.543 * Hc;
  const centerY = (u: number): number => -0.433 * Hc * (1 - show(u));
  const Rc = 1.2 * girth * k;
  const bandW = band * k;
  const stroke = {
    rc: (1.2 * girth) / QUAD,
    band: band / QUAD,
    thick: width * 0.5 / QUAD,
    tangle,
    loops,
    tails: spiral,
    phase,
    draw: reveal,
    seed,
  };
  const common = {
    dur: DURATION, size: (u: number): number => S * show(u),
    pos: (u: number): [number, number] => [0, centerY(u)], alpha: softAlpha, glow,
  };

  // 1. Far half of the wrapped scribbles, behind the arm.
  fx.shape(scribbleWrap, {
    ...common, name: 'scribbles', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...stroke, back: 1 },
  });

  // 2. The 3D wrist column: a real upright cylinder in 3D hosts, a forearm silhouette fallback in 2D canvas hosts.
  fx.mesh({
    name: 'wrist', geometry: 'column', dur: DURATION,
    pos: [0, 0, -Hc / 2], size: (u: number): number => Hc * show(u),
    color: armLit, color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.06,
    alpha: flat ? 1 : keys([0, 1], [collapseU, 1], [0.97, 0], [1, 0]),
    fallback: {
      shape: wristArm,
      spec: {
        name: 'wrist', dur: DURATION,
        pos: (u: number): [number, number] => [0, centerY(u)],
        size: [(u: number): number => (armHalfW / 0.87) * show(u), (u: number): number => (armHalfH / 0.9) * show(u)],
        color: armLit, color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0,
        alpha: flat ? 1 : keys([0, 1], [collapseU, 1], [0.97, 0], [1, 0]),
      },
    },
  });
  // The fist riding the top of the column, drawn over the arm so the silhouette reads as an arm and wrist.
  fx.shape(wristFist, {
    dur: DURATION, size: (u: number): number => S * show(u),
    pos: (u: number): [number, number] => [0, centerY(u)],
    name: 'wrist', color: armLit, color2: 'secondary', color3: 'accent',
    alpha: softAlpha, glow: soft ? 0.05 : 0.04,
    p: { top: (2.468 * girth) / QUAD, ar: girth / QUAD },
  });

  // 3. Near half of the wrapped scribbles, over the arm.
  fx.shape(scribbleWrap, {
    ...common, name: 'scribbles', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...stroke, back: 0 },
  });

  // 4. Ink flecks flicked off the strokes, filling a 3D box volume around the wrist and curling in depth.
  if (flecks > 0) {
    fx.field({
      name: 'inkFlecks', sprite: 'mote',
      at: 0.06, emit: Math.max(0.2, drawSpan * 0.95),
      count: Math.round(flecks * n),
      life: [0.38, 0.78],
      from3d: { shape: 'box', w: 2.0 * Rc, h: 1.8 * bandW, d: 2.0 * Rc },
      speed: [0.18 * k, 0.65 * k], gravity: 1.1, drag: 2.2,
      flow: { strength: 0.32 * k, scale: 0.42 * k, scroll: calm ? 0.4 : 1.4, z: 0.38 * k },
      tilt: 0.55, gravityZ: -0.35,
      size: [0.034 * k, 0.078 * k],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.78, 0.82], [1, 0]),
      alphaOver: fade(0.06, 0.32),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.75 : 0.15,
    });
  }

  // 5. Tiny ink glints popping off the scribbled lines as they draw on.
  if (glints > 0) {
    fx.sprites({
      name: 'inkGlints', sprite: 'flare',
      at: 0.05, emit: Math.max(0.18, drawSpan * 0.9),
      count: Math.round(glints * n),
      life: [0.28, 0.54],
      from: { shape: 'box', w: 2.05 * Rc, h: 1.8 * bandW },
      dir: 0, spread: TAU, speed: [0.12 * k, 0.55 * k], drag: 2.4,
      size: [0.032 * k, 0.075 * k],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.7, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.07, 0.3),
      rot: [0, TAU], spin: calm ? [-0.8, 0.8] : [-2.6, 2.6],
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // 6. Soft arcane light off the wrist as the tangle forms, and the sounds of the scrawl.
  fx.light({
    name: 'scribbles', color: 'accent',
    intensity: keys([0, 0], [0.07, 0.85], [collapseU, 0.6], [0.97, 0], [1, 0]),
    radius: (1.9 + 4.2 * girth) * k,
  });
  const drawnSec = 0.04 + drawSpan;
  fx.sound('shimmer', { at: 0.02, volume: 0.34, pitch: 1.05 + 0.2 * (drawSpan / 0.9) });
  fx.sound('sparkle', { at: Math.min(drawnSec, 0.95), volume: 0.3, pitch: 1.2 });
}

export default defineEffect({
  id: 'arcane.wrist-scribble-tangle',
  title: 'Tangled scribbled lines around wrist',
  category: 'arcane',
  use: 'Place on a character wrist when an ink scrawl or binding mark winds itself around the arm and tangles there.',
  find: {
    en: ['tangled scribbled lines around wrist', 'ink scribble wrap', 'scribbled wrist mark', 'scrawl around arm', 'arcane wrist doodle'],
    zh: ['手腕缠绕涂鸦线', '腕上乱线缠结', '墨迹涂鸦绕腕', '手腕乱画线条'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.9,
  elemental: true,
  kind: 'trace',
  objects: ['wrist'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of closed scribbled loops wound around the wrist; rounded to a whole number.' },
    tails: { default: 2, min: 1, max: 3, about: 'Number of open spiral strokes winding diagonally across the loops; rounded to a whole number.' },
    width: { default: 0.11, min: 0.06, max: 0.17, about: 'Thickness of the ink strokes in effect units.' },
    tangle: { default: 0.8, min: 0.3, max: 1.15, about: 'How wildly the loops wobble and cross one another.' },
    band: { default: 0.5, min: 0.30, max: 0.62, about: 'Half-height of the scribble band along the wrist in effect units.' },
    girth: { default: 0.32, min: 0.28, max: 0.42, about: 'Radius of the forearm the scribbles wrap around, in effect units.' },
    spin: { default: 0.8, min: 0, max: 2, about: 'Turns the tangled scribble drifts around the wrist during the play.' },
    drawTime: { default: 0.6, min: 0.26, max: 0.9, about: 'Seconds the scribbling takes to wind fully around the wrist.' },
    flecks: { default: 28, min: 0, max: 60, about: 'Ink flecks flicked off the strokes; 0 for none.' },
    glints: { default: 12, min: 0, max: 24, about: 'Tiny ink glints popping off the lines as they draw; 0 for none.' },
  },
  variants: {
    boldInk: {
      about: 'Thick heavy ink loops scribbled slowly with a shower of dark drop flecks.',
      colors: ['#1d2a6b', '#3b2a7a', '#6d5bff'],
      params: { width: 0.118, tangle: 0.95, spin: 0.35, drawTime: 0.82, flecks: 50, count: 4 },
    },
    quickScrawl: {
      about: 'A fast, fine, many-looped scrawl that whirls round the wrist with few flecks and many glints.',
      colors: ['#9ff5ff', '#2b6cff', '#fff3a8'],
      params: { width: 0.062, count: 5, tangle: 1.05, spin: 1.8, drawTime: 0.3, flecks: 8, glints: 22 },
    },
    bareWrist: {
      about: 'Bare glowing scribbles with no arm drawn, for playing over a character that brings its own wrist.',
      colors: ['#7dff8a', '#0e5a63', '#fff59a'],
      parts: { wrist: { off: true } },
      params: { count: 4, tails: 3, spin: 1.1, tangle: 0.85 },
    },
    feverDoodle: {
      about: 'A tight hot red scribble pulsing quickly around a slim wrist.',
      colors: ['#ff5a3c', '#7a1230', '#ffd24a'],
      speed: 1.15,
      params: { girth: 0.35, band: 0.46, count: 2, tails: 3, width: 0.064, spin: 1.5, drawTime: 0.42, flecks: 16, glints: 20 },
    },
  },
  build(fx) { scribble(fx, false); },
  reduced(fx) { scribble(fx, true); },
});

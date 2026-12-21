import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Pen, Role, SimIo } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { barMagnet } from '../../shapes/ambient-magnet.ts';

/** One period, in seconds. The magnets slide together and apart a whole number of times in it. */
const DURATION = 3;
const RELEASE = 0.5;
/** Seconds the grains take to shrink away after stop(). */
const GONE = 0.3;
/** The highest line of the field: the tight bundle between the two poles (the axis itself is 2). */
const PSI_MAX = 1.9;
/** Step for the numeric gradient of the flux function, in units. */
const H = 0.015;
const TAU = Math.PI * 2;

interface Grain { x: number; y: number; side: number; ang: number; s: number; q: number; r: number; w: number }
interface State { grains: Grain[]; stopped: boolean }

/**
 * Flux function of two opposite poles at (-a, 0) and (a, 0). Its level lines are the field lines of two magnets facing
 * each other: loops that leave one pole, bow out and come home to the other. The tight ones hug the gap, the wide ones
 * bow far out (a line of level psi bows to a height of a * sqrt((2 / psi)^2 - 1) over the middle).
 */
function psi(x: number, y: number, a: number): number {
  const r1 = Math.max(0.04, Math.hypot(x + a, y));
  const r2 = Math.max(0.04, Math.hypot(x - a, y));
  return (x + a) / r1 - (x - a) / r2;
}

export default defineEffect({
  id: 'ambient.discovery',
  title: 'Iron whiskers',
  kind: 'grains',
  category: 'ambient',
  use: 'Iron filings over two magnets gather into curved whiskers that stretch as the poles move apart: for a science scene or a field puzzle; set the gap live.',
  find: {
    en: ['iron filings', 'magnetic field', 'magnet', 'field lines', 'whiskers', 'two poles', 'physics demo', 'science visualization', 'dipole'],
    zh: ['铁屑', '磁场', '磁铁', '磁力线', '两极', '物理演示', '科学可视化'],
  },
  events: ['charge.gather', 'objective'],
  timing: 'reactive',
  duration: DURATION,
  release: RELEASE,
  extent: 3.6,
  extentMax: 4.7,
    params: {
    gap: { default: 1.8, min: 0.8, max: 2.8, about: 'Distance between the two poles, in units. The game can drive this live with handle.set("gap", n); the whiskers follow, a little late.' },
    reach: { default: 1.1, min: 0.6, max: 1.2, about: 'How far the outermost whiskers bow out: low keeps them close round the poles, high swings wide loops.' },
    grains: { default: 340, min: 80, max: 600, about: 'How many iron grains lie on the paper.' },
    grainLength: { default: 0.17, min: 0.08, max: 0.4, about: 'Half the length of a grain, in units: short filings or long needles.' },
    lines: { default: 11, min: 4, max: 16, about: 'How many whiskers (field lines) the grains gather into. Rounded to a whole number.' },
    fuzz: { default: 0.35, min: 0, max: 1, about: 'How thick each whisker is: 0 packs the grains into one crisp line, 1 smears neighbouring whiskers together.' },
    turnLag: { default: 0.3, min: 0.03, max: 1.5, about: 'Seconds a grain takes to swing round to the field: low snaps at once, high turns lazily.' },
    gather: { default: 4, min: 0.6, max: 6, about: 'How fast grains slide onto their whisker, in units per second: low drifts in, high snaps into place.' },
    slide: { default: 0.45, min: 0, max: 0.8, about: 'How far the magnets slide together and back, as a share of the gap: 0 holds them still.' },
    slideRate: { default: 1, min: 1, max: 3, about: 'How many times the magnets slide together and apart every three seconds. Rounded to a whole number.' },
    magnet: { default: 0.6, min: 0.3, max: 1, about: 'Half the length of each bar magnet, in units.' },
    tremble: { default: 0.5, min: 0, max: 1, about: 'How much the grains shiver as the field moves: 0 holds them dead still.' },
    dust: { default: 6, min: 0, max: 20, about: 'Loose iron dust shaken off per second, falling under the game\'s gravity and wind: 0 for none.' },
  },
  variants: {
    filings: {
      about: 'Fine filings: hundreds of short grains packed into thick, dense whiskers.',
      params: { grains: 560, grainLength: 0.09, lines: 14, fuzz: 0.85 },
    },
    needles: {
      about: 'A compass demo: a few long needles in crisp, widely spaced whiskers that turn lazily.',
      params: { grains: 100, grainLength: 0.36, lines: 5, fuzz: 0, turnLag: 0.9 },
    },
    rust: {
      about: 'Rusty filings: red-brown grains on a dull orange field.',
      colors: ['#c4552b', '#7a2a12', '#ffb27a'],
    },
    tug: {
      about: 'A tug of war: wide-set magnets that slide far apart and back, three times as often, with wide loops.',
      params: { gap: 2.7, reach: 1.15, slide: 0.75, slideRate: 3, gather: 4 },
    },
    still: {
      about: 'A held picture: magnets that do not slide, no shivering and no loose dust, only the settled whiskers.',
      params: { slide: 0, tremble: 0, dust: 0 }, parts: { dust: { off: true } },
    },
  },
  source: 'discovery/iron-whiskers',
  build(fx) {
    const P = fx.p;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const lines = Math.round(P.lines);
    const beats = Math.round(P.slideRate);
    const psiMin = 0.6 / P.reach;
    const delta = (PSI_MAX - psiMin) / lines;
    const L = P.magnet;
    const T = 0.45;
    // Flat themes draw every grain as a bold block, so they get fewer of them.
    const count = (io: SimIo): number => Math.round(P.grains * io.intensity * io.density * (pix ? 0.4 : flat ? 0.6 : 1));

    /** Half the pole gap at sim time t: the magnets slide together by up to `slide` of the gap and back each beat. */
    const halfGap = (gap: number, t: number): number => 0.5 * gap * (1 - P.slide * 0.5 * (1 - Math.cos((TAU * beats * t) / DURATION)));

    // ---- the poles' halos: soft light where the field is strongest. Flat themes have no soft light, so they skip it.
    if (soft) {
      for (const side of [-1, 1] as const) {
        fx.shape(glow, {
          name: 'halo', space: 'ground', facing: 'floor',
          pos: (u) => [side * halfGap(fx.input('gap', P.gap), u * DURATION), 0, 0.01], size: 1.5,
          color: side < 0 ? 'primary' : 'secondary', color2: 'core', glow: 1, alpha: 0.4, p: { power: 1.7 },
        });
      }
    }

    // ---- the magnets under the paper: stacked floor-lying slabs give the rounded bars thickness while sliding live.
    const magSlices = soft ? [0, 0.04, 0.08, 0.12, 0.16] : [0, 0.16];
    const magAlpha = soft ? 0.17 : 0.6;
    for (const side of [-1, 1] as const) {
      for (const z of magSlices) {
        fx.shape(barMagnet, {
          name: 'magnets', space: 'ground', facing: 'floor',
          pos: (u) => [side * (halfGap(fx.input('gap', P.gap), u * DURATION) + L), 0, z], size: [L + 0.2, T * 0.5 + 0.2],
          color: side < 0 ? 'primary' : 'secondary', color2: 'core', color3: 'accent', glow: 0, alpha: magAlpha,
          p: { halfLong: L, halfThick: T * 0.5, tip: 0.3 * L + 0.1, face: -side, round: 0.09 },
        });
      }
    }

    // ---- the grains: a small simulation. Every grain has a whisker (a level line of the flux function) it belongs to; it
    // slides across the field toward it, at `gather` units a second, and turns to lie along the field there, lagging by
    // `turnLag`. The magnets slide on, so the whiskers stretch and the grains trail after them.
    const init = (): State => ({ grains: [], stopped: false });
    const target = (g: Grain): number => {
      const j = Math.min(lines - 1, Math.max(0, Math.floor((g.s - psiMin) / delta)));
      return psiMin + (j + 0.5 + (g.q - 0.5) * P.fuzz * 1.3) * delta;
    };
    const step = (s: State, dt: number, t: number, rng: { next(): number; range(a: number, b: number): number; sign(): number }, io: SimIo): void => {
      const a = halfGap(io.input('gap', P.gap), t);
      const want = count(io);
      if (io.stopped) s.stopped = true;
      while (!s.stopped && s.grains.length < want) {
        // Scattered over the paper, any way round. Whiskers favour the long lines, so more grains start for them: density
        // 1 / psi, drawn from a uniform number by inverting its cumulative.
        const sp = psiMin * (PSI_MAX / psiMin) ** (rng.next() ** 1.3);
        s.grains.push({
          x: rng.range(-3.6, 3.6), y: rng.range(-2.7, 2.7), side: rng.sign(), ang: rng.range(0, Math.PI), s: sp, q: rng.next(), r: rng.next(),
          w: rng.range(0.8, 1.25),
        });
      }
      const turn = 1 - Math.exp(-dt / Math.max(0.01, P.turnLag));
      const pull = 1 - Math.exp(-dt * 7);
      const reach = P.gather * dt;
      for (let i = 0; i < s.grains.length && i < want; i += 1) {
        const g = s.grains[i]!;
        if (Math.abs(g.y) < 0.03) g.y = g.side * 0.03;
        const here = psi(g.x, g.y, a);
        const gx = (psi(g.x + H, g.y, a) - psi(g.x - H, g.y, a)) / (2 * H);
        const gy = (psi(g.x, g.y + H, a) - psi(g.x, g.y - H, a)) / (2 * H);
        const g2 = gx * gx + gy * gy + 1e-5;
        const err = here - target(g);
        let mx = (-err * gx * pull) / g2;
        let my = (-err * gy * pull) / g2;
        const len = Math.hypot(mx, my);
        if (len > reach) { mx *= reach / len; my *= reach / len; }
        // A slow shiver along the whisker, so the grains look alive as the field moves.
        const gl = Math.sqrt(g2);
        const creep = 0.12 * P.tremble * Math.sin(t * 1.7 + g.r * TAU) * dt;
        g.x += mx - (gy / gl) * creep;
        g.y += my + (gx / gl) * creep;
        if (g.y * g.side < 0.02) g.y = g.side * 0.02;
        // Turn to lie along the field: the level line's direction, free modulo a half turn.
        const aim = Math.atan2(gx, -gy);
        let d = (aim - g.ang) % Math.PI;
        if (d > Math.PI / 2) d -= Math.PI;
        if (d < -Math.PI / 2) d += Math.PI;
        g.ang += d * turn;
      }
    };

    const grainRole = (frac: number, r: number): Role => {
      if (r > 0.7) return 'accent';
      return frac < 0.3 ? 'secondary' : frac < 0.72 ? 'primary' : 'core';
    };
    const draw = (s: State, pen: Pen, t: number, io: SimIo): void => {
      const gone = io.stopped ? Math.max(0, 1 - io.sinceStop / GONE) : 1;
      if (gone <= 0) return;
      const want = count(io);
      const floorY = io.floor ? io.floor.y : -Infinity;
      const open = Math.min(1, t / 0.25);
      const thick = pix ? 0.03 : flat ? 0.06 : 0.045;
      for (let i = 0; i < s.grains.length && i < want; i += 1) {
        const g = s.grains[i]!;
        const shake = 0.014 * P.tremble;
        const x = g.x + shake * Math.sin(t * 23 + g.r * 41);
        const y = Math.max(floorY, g.y + shake * Math.sin(t * 19 + g.r * 29));
        const w = thick * g.w * open * gone;
        const frac = (g.s - psiMin) / (PSI_MAX - psiMin);
        pen.mark({
          x, y, size: w, aspect: Math.max(1.5, (P.grainLength * (0.75 + 0.5 * g.r)) / Math.max(0.001, thick * g.w)), rot: g.ang, sprite: 'spark',
          color: grainRole(frac, g.r), alpha: soft ? 0.92 : 1, glow: soft ? 1 : 0, rand: g.r,
        });
      }
    };
    fx.sim<State>({ name: 'grains', space: 'ground', init, step: (s, dt, t, rng, io) => step(s, dt, t, rng, io), draw });

    // ---- loose dust shaken off the paper: it falls under the game's gravity and drifts with its wind.
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: P.dust * n, life: [0.5, 1],
      from: { shape: 'box', w: 2.2 + P.gap, h: 1.8 * P.reach }, dir: fx.rand.angle(), spread: Math.PI, speed: [0.1, 0.5], gravity: 0.7, drag: 1.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * p.u,
      size: [0.03 * Math.sqrt(chunk), 0.055 * Math.sqrt(chunk)], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : keys([0, 1], [0.8, 0.8], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.15, 0.4), color: ['secondary', 'accent', 'primary'], glow: soft ? 1 : 0,
    });

    fx.light({ name: 'light', pos: [0, 0], color: 'primary', intensity: (u) => 0.3 + 0.15 * (1 - Math.cos(TAU * beats * u)), radius: 5 });
    fx.sound('charge', { loop: true, volume: 0.25 });
  },
});

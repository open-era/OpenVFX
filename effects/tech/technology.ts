import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { balanceWheel, escapeWheel, palletFork, rubyStones } from '../../shapes/tech-escapement.ts';

type Params = 'teeth' | 'ticks' | 'swing' | 'snap' | 'glint' | 'sparks' | 'coils' | 'jump';
type Vec = readonly [number, number];

/** The loop: 2 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon), and holds 2, 4, 6 or 8 even ticks. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** Half the square every part is drawn in, in units; the shapes' own square (-1..1) maps onto it. */
const HALF = 2;

// The movement, in the shapes' square (y up). The escape wheel sits low, the pallet fork pivots above it with its
// two ruby stones at the rim, and its tail reaches up into the balance wheel.
const WHEEL: Vec = [0, -0.4];
const TIPS = 0.5;
const PIVOT: Vec = [0, 0.28];
const BALANCE: Vec = [0, 0.68];
/** How far the fork turns each way about its pivot, in radians. */
const ALPHA = 0.22;
/** The stone's centre sits this far past the tooth tips, and its face is this many radians ahead of the tooth it holds. */
const SEAT = 0;
const GAP = 0.11;

const rotate = (v: Vec, a: number): Vec => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
const at = (angle: number, radius: number): Vec => [WHEEL[0] + radius * Math.cos(angle), WHEEL[1] + radius * Math.sin(angle)];

interface Layout {
  /** The wheel's angle when the left stone holds a tooth. */
  rest: number;
  /** The arm ends in the fork's own frame. */
  left: Vec;
  right: Vec;
  /** Where the stones sit when each holds a tooth, as angles round the wheel. */
  psiLeft: number;
  psiRight: number;
  pitch: number;
}

/**
 * Fit the fork to a wheel of `teeth` teeth: the stones sit half a tooth apart (plus whole teeth), so each tick the wheel
 * moves half a tooth and the other stone catches the next one, and the fork's turn lifts one stone clear of the rim as
 * it drops the other onto it.
 */
function fit(teeth: number): Layout {
  const pitch = (2 * Math.PI) / teeth;
  const whole = Math.max(1, Math.round(0.75 / pitch - 0.5));
  const half = ((whole + 0.5) * pitch) / 2;
  const psiLeft = Math.PI / 2 + half;
  const psiRight = Math.PI / 2 - half;
  const held = at(psiLeft, TIPS + SEAT);
  const left = rotate([held[0] - PIVOT[0], held[1] - PIVOT[1]], -ALPHA);
  return { rest: psiLeft + GAP + 0.3 * pitch, left, right: [-left[0], left[1]], psiLeft, psiRight, pitch };
}

/** 0 to 1 over the first `jump` of a tick, then a small shiver that dies away: the snap of a pallet landing. */
function settle(f: number, jump: number, tickSec: number, shiver: number): number {
  if (f <= 0) return 0;
  if (f < jump) return 1 - (1 - f / jump) ** 3;
  const s = (f - jump) * tickSec;
  return 1 + shiver * Math.exp(-s * 14) * Math.sin(s * 60);
}

function body(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const teeth = 2 * Math.round(fx.p.teeth / 2);
  const ticks = calm ? 2 : 2 * Math.round(fx.p.ticks / 2);
  const tickSec = PERIOD / ticks;
  const jump = fx.p.jump;
  const snap = fx.p.snap;
  const swing = calm ? Math.min(0.6, fx.p.swing) : fx.p.swing;
  const lay = fit(teeth);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  /** The tick a moment of the loop is in, and how far through it. */
  const clock = (u: number): { i: number; f: number; k: number } => {
    const k = Math.min(u, 1) * ticks;
    const i = Math.floor(k);
    return { i, f: k - i, k };
  };
  /** The fork's turn: +ALPHA while the left stone holds, -ALPHA while the right one does. */
  const fork = (u: number): number => {
    const { i, f } = clock(u);
    const sign = i % 2 === 0 ? 1 : -1;
    return sign * ALPHA * (2 * settle(f, jump, tickSec, 0.12 * snap) - 1);
  };
  const wheel = (u: number): number => {
    const { i, f } = clock(u);
    return lay.rest - (i + settle(f - 0.15 * jump, jump * 1.25, tickSec, 0.2 * snap)) * (lay.pitch / 2);
  };
  const balance = (u: number): number => swing * Math.sin(Math.PI * clock(u).k);
  /** A glint on one stone: it flares as it catches a tooth and dims over the next beat. */
  const glint = (side: 0 | 1) => (u: number): number => {
    const { i, f } = clock(u);
    const mine = i % 2 === 0 ? 0 : 1;
    const since = (mine === side ? 0 : 1) + f - jump;
    const flare = since < 0 ? 0 : Math.exp(-since * tickSec * 9);
    return fx.p.glint * (flare > 0 ? 0.12 + flare : 0.12);
  };
  const stones = (u: number): Record<string, number> => {
    const phi = fork(u);
    const l = rotate([lay.left[0], lay.left[1]], phi);
    const r = rotate([lay.right[0], lay.right[1]], phi);
    return { lx: PIVOT[0] + l[0], ly: PIVOT[1] + l[1], rx: PIVOT[0] + r[0], ry: PIVOT[1] + r[1] };
  };
  const place = (key: 'lx' | 'ly' | 'rx' | 'ry') => (u: number): number => stones(u)[key] ?? 0;

  const closeAll = { size: (e: number): number => 1 - ease.in(e) };

  // A soft pool of light behind the movement; flat styles have no see-through paint, so they go without.
  if (soft) {
    fx.shape(glow, {
      name: 'sheen', size: HALF * 0.95, color: 'secondary', color2: 'accent', glow: 1,
      alpha: (u) => 0.18 + 0.12 * bump(0.5)(u), p: { power: 1.7 }, close: closeAll,
    });
  }

  fx.shape(escapeWheel, {
    name: 'wheel', size: HALF, color: 'primary', color2: 'core', color3: 'accent', glow: 0.5,
    p: { angle: wheel, teeth, cx: WHEEL[0], cy: WHEEL[1], radius: TIPS }, close: closeAll,
  });
  fx.shape(palletFork, {
    name: 'fork', size: HALF, color: 'secondary', color2: 'core', color3: 'primary', glow: 0.5,
    p: { phi: fork, px: PIVOT[0], py: PIVOT[1], alx: lay.left[0], aly: lay.left[1], arx: lay.right[0], ary: lay.right[1], tail: BALANCE[1] - PIVOT[1] }, close: closeAll,
  });
  fx.shape(balanceWheel, {
    name: 'balance', size: HALF, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
    p: { angle: balance, cx: BALANCE[0], cy: BALANCE[1], radius: 0.27, coils: fx.p.coils }, close: closeAll,
  });
  fx.shape(rubyStones, {
    name: 'jewels', size: HALF, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.8,
    p: {
      lx: place('lx'), ly: place('ly'), rx: place('rx'), ry: place('ry'),
      la: (u) => lay.psiLeft + fork(u) - ALPHA, ra: (u) => lay.psiRight + fork(u) + ALPHA,
      gl: glint(0), gr: glint(1),
    },
    close: closeAll,
  });

  // Brass dust thrown off where a tooth lands on a stone: left stone on the even ticks, right on the odd ones.
  const dust = (name: string, side: 0 | 1): void => {
    const psi = side === 0 ? lay.psiLeft : lay.psiRight;
    const hit = at(psi + GAP, TIPS);
    fx.sprites({
      name, sprite: 'spark', count: fx.p.sparks * n * (calm ? 0 : 1), emit: 0.02, at: (side + jump) * tickSec, dur: 2 * tickSec, life: [0.12, Math.min(0.32, tickSec * 0.9)],
      from: { shape: 'point', at: [hit[0] * HALF, hit[1] * HALF] }, dir: psi, spread: 1.1, speed: [1.5, 4], gravity: 7, drag: 1.5,
      size: [0.05, 0.09], aspect: [2, 4], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  };
  dust('sparks', 0);
  dust('sparks', 1);

  fx.light({
    name: 'lamp', color: 'accent', radius: 3.5, pos: [0, 0],
    intensity: (u) => {
      const { f } = clock(u);
      return 0.35 + 0.5 * Math.exp(-Math.max(0, f - jump) * tickSec * 9) * (f < jump ? 0 : 1);
    },
  });

  // A small click on every beat of the first loop.
  for (let i = 0; i < ticks; i += 1) {
    fx.sound('pop', { at: (i + jump) * tickSec, volume: 0.35, pitch: i % 2 === 0 ? 1.35 : 1.1 });
  }
}

export default defineEffect({
  id: 'tech.technology',
  title: 'Balance wheel escapement',
  category: 'tech',
  kind: 'orbit',
  objects: ['wheel', 'fork', 'balance', 'jewels', 'lamp'],
  source: 'technology/one-tooth-at-midnight',
  use: 'A clockwork or machine prop that must read as running: play it on a workshop bench, a gadget screen or a boss machine and stop it when the machine stops.',
  find: {
    en: ['escapement', 'clockwork', 'watch movement', 'ticking gears', 'pallet fork', 'balance wheel', 'mechanism', 'machine running', 'gear', 'ruby jewel'],
    zh: ['擒纵机构', '发条', '钟表机芯', '齿轮', '摆轮', '机械运转', '嘀嗒'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: HALF,
  params: {
    teeth: { default: 12, min: 8, max: 20, about: 'Teeth on the escape wheel: 8 a few heavy ones, 20 many fine ones. Rounded to an even number.' },
    ticks: { default: 4, min: 2, max: 8, about: 'Beats in each 2 second loop, so the spacing between ticks: 2 slow and heavy, 8 quick. Rounded to an even number.' },
    swing: { default: 1, min: 0.4, max: 1.6, about: 'How far the balance wheel swings each way, in radians: 0.4 a nudge, 1.6 a wide sweep.' },
    snap: { default: 1, min: 0.3, max: 2.5, about: 'How hard each tick lands: the shiver of the fork and wheel as a stone catches a tooth.' },
    glint: { default: 1, min: 0, max: 2, about: 'How brightly the ruby stones flare when they catch a tooth; 0 for none.' },
    sparks: { default: 6, min: 0, max: 16, about: 'Brass sparks thrown off at every tick; 0 for none.' },
    coils: { default: 3, min: 2, max: 5, about: 'Turns in the hairspring inside the balance wheel.' },
    jump: { default: 0.22, min: 0.1, max: 0.45, about: 'Share of a beat the wheel takes to jump a notch: 0.1 an instant snap, 0.45 a lazy step.' },
  },
  variants: {
    quartz: {
      about: 'A fine silver watch movement: many small teeth ticking quickly with a short, quiet swing and no sparks.',
      colors: ['#cfe6ff', '#8fb2d6', '#3d7fbf', '#ffffff'], params: { teeth: 20, ticks: 8, swing: 0.5, snap: 0.4, coils: 5, sparks: 0 },
    },
    grandfather: {
      about: 'A slow tower-clock movement: eight heavy brass teeth, a wide swing, a hard clunk and a shower of sparks each beat.',
      colors: ['#d9a441', '#8a5a1a', '#c8301c', '#fff0b0'], params: { teeth: 8, ticks: 2, swing: 1.4, snap: 2.2, sparks: 14, jump: 0.4 },
    },
    rusty: {
      about: 'A seized old mechanism: rust-brown, lazy to jump, dull stones and barely any spark.',
      colors: ['#b5651d', '#5c3317', '#7a8a3a', '#e0b080'], params: { snap: 0.3, glint: 0, sparks: 2, jump: 0.45, swing: 0.6 }, speed: 0.7,
    },
    overdrive: {
      about: 'A machine run too hot: fast ticks, a wild swing, blazing stones and a storm of sparks.',
      colors: ['#ff7a1a', '#ff2d55', '#ffe14a', '#ffffff'], params: { ticks: 8, swing: 1.6, snap: 2.5, glint: 2, sparks: 16, jump: 0.12 }, glow: 1.6,
    },
  },
  build(fx) {
    body(fx, false);
  },
  reduced(fx) {
    body(fx, true);
  },
});

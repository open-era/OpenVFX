import { bump, clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow as glowPool } from '../../shapes/basic.ts';

type Params = 'rows' | 'cols' | 'cell' | 'arms' | 'atomSize' | 'bondWidth' | 'flash' | 'haze' | 'sparks' | 'dust';

// One print cycle, in seconds: a multiple of 1/3 s, so the stepped themes close the loop exactly.
const PERIOD = 4;
// The cycle: the arms start at START, the rows are printed one after the other until PRINT_END, the finished sheet
// holds, then it comes undone from the top row down between UNDO and the end of the cycle.
const START = 0.25;
const PRINT_END = 3.05;
const UNDO = 3.4;
const UNDO_SPAN = 0.34;
// Seconds an atom takes to snap in, and a row's lock flash to run.
const SNAP = 0.16;
const UNDO_ROW = 0.14;
const LOCK = 0.24;
// Share of a row's time the arms spend placing atoms; the rest is the lock and the move to the next row.
const WORK = 0.88;

const smooth = ease.smooth;

/** Where everything sits, worked out from the parameters alone, so every layer agrees. */
interface Geo {
  rows: number;
  cols: number;
  /** Bond length. */
  a: number;
  /** Half the horizontal distance between neighbouring atoms of a zigzag row. */
  h: number;
  arms: number;
  /** Atoms each arm places in one row. */
  block: number;
  /** Seconds one row takes. */
  trow: number;
  /** Height of the sheet's lowest row. */
  y0: number;
  /** How far above the front the arms hang. */
  elev: number;
}

function geo(fx: Fx<Params>): Geo {
  const rows = Math.max(1, Math.round(fx.p.rows));
  const cols = Math.max(2, Math.round(fx.p.cols));
  const a = fx.p.cell;
  const arms = Math.max(1, Math.min(Math.round(fx.p.arms), cols));
  const height = (rows - 1) * 1.5 * a + a / 2;
  return {
    rows, cols, a, h: (Math.sqrt(3) / 2) * a, arms, block: Math.ceil(cols / arms), trow: (PRINT_END - START) / rows,
    y0: -height / 2, elev: 0.2 + 1.8 * a,
  };
}

/** The atom at column g of zigzag row j. Rows hold atoms of alternating height; the next row up joins by upright bonds. */
function atomAt(g: Geo, j: number, c: number): Vec2 {
  const peak = (c + j) % 2 === 1;
  return [(c - (g.cols - 1) / 2) * g.h, g.y0 + j * 1.5 * g.a + (peak ? g.a / 2 : 0)];
}
const isPeak = (j: number, c: number): boolean => (c + j) % 2 === 1;
/** Height of the middle of row j. */
const rowMid = (g: Geo, j: number): number => g.y0 + j * 1.5 * g.a + g.a / 4;
/** Seconds into the cycle at which the atom (j, c) starts to snap in. */
function snapAt(g: Geo, j: number, c: number): number {
  const s = c % g.block;
  return START + (j + (WORK * (s + 0.15)) / g.block) * g.trow;
}
/** Seconds into the cycle at which row j locks, and at which it comes undone. */
const lockAt = (g: Geo, j: number): number => START + (j + WORK) * g.trow;
const undoAt = (g: Geo, j: number): number => UNDO + ((g.rows - 1 - j) * UNDO_SPAN) / g.rows;

/** The atoms arm k places in a row: from the first to the last column of its block. */
function blockOf(g: Geo, k: number): [number, number] {
  const first = Math.min(g.cols - 1, k * g.block);
  return [first, Math.min(g.cols - 1, (k + 1) * g.block - 1)];
}

/** Where the tip of arm k is at second t of the cycle: snapping along its block, then hopping to the next row. */
function tipAt(g: Geo, k: number, t: number): Vec2 {
  const [first, last] = blockOf(g, k);
  const size = last - first + 1;
  const tau = (t - START) / g.trow;
  if (tau <= 0) return atomAt(g, 0, first);
  const j = Math.min(g.rows - 1, Math.floor(tau));
  const r = tau >= g.rows ? 1 : tau - j;
  if (r < WORK) {
    const f = (r / WORK) * size;
    const s = Math.min(size - 1, Math.floor(f));
    const hop = s < size - 1 ? smooth(clamp01((f - s - 0.55) / 0.45)) : 0;
    const from = atomAt(g, j, first + s);
    const to = atomAt(g, j, first + Math.min(size - 1, s + 1));
    return [lerp(from[0], to[0], hop), lerp(from[1], to[1], hop)];
  }
  const from = atomAt(g, j, last);
  const to = atomAt(g, Math.min(g.rows - 1, j + 1), first);
  const q = smooth(clamp01((r - WORK) / (1 - WORK)));
  return [lerp(from[0], to[0], q), lerp(from[1], to[1], q)];
}

/** Where arm k hangs from: above the front, over the middle of its block. */
function baseAt(g: Geo, k: number, t: number): Vec2 {
  const [first, last] = blockOf(g, k);
  const tau = clamp01((t - START) / (g.trow * g.rows));
  const f = tau * g.rows;
  const j = Math.min(g.rows - 1, Math.floor(f));
  const up = smooth(clamp01((f - j - WORK) / (1 - WORK)));
  const y = lerp(rowMid(g, j), rowMid(g, Math.min(g.rows - 1, j + 1)), up);
  return [(atomAt(g, 0, first)[0] + atomAt(g, 0, last)[0]) / 2, y + g.elev];
}

/** The two-link arm from its base to its tip, as a curve through the elbow, which bends away from the middle. */
function armPath(g: Geo, k: number, s: number, t: number): Vec2 {
  const b = baseAt(g, k, t);
  const [tx, ty] = tipAt(g, k, t);
  // Hold the tip back toward the base before the first row and after the last, so the arms fold up and away.
  const away = smooth(clamp01((t - (PRINT_END - 0.05)) / 0.3));
  const tip: Vec2 = [lerp(tx, b[0], away * 0.85), lerp(ty, b[1] - 0.12, away)];
  const dx = tip[0] - b[0];
  const dy = tip[1] - b[1];
  const d = Math.max(1e-3, Math.hypot(dx, dy));
  const link = d * 0.6;
  const bow = Math.sqrt(Math.max(0, link * link - (d / 2) * (d / 2)));
  let nx = -dy / d;
  let ny = dx / d;
  const outward = Math.abs(b[0]) < 1e-6 ? 1 : Math.sign(b[0]);
  if (nx * outward < 0) { nx = -nx; ny = -ny; }
  const elbow: Vec2 = [(b[0] + tip[0]) / 2 + nx * bow, (b[1] + tip[1]) / 2 + ny * bow];
  // A quadratic curve whose middle passes through the elbow.
  const c: Vec2 = [2 * elbow[0] - (b[0] + tip[0]) / 2, 2 * elbow[1] - (b[1] + tip[1]) / 2];
  const m = 1 - s;
  return [m * m * b[0] + 2 * m * s * c[0] + s * s * tip[0], m * m * b[1] + 2 * m * s * c[1] + s * s * tip[1]];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const g = geo(fx);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // The flat themes draw every mark this much larger; ask for a little less so atoms and bonds keep their gaps.
  const fit = (1 + (chunk - 1) * 0.4) / chunk;
  const atomR = 0.36 * g.a * fx.p.atomSize * fit;
  const bondW = 0.1 * g.a * fx.p.bondWidth;
  const width = (g.cols - 1) * g.h;
  const height = (g.rows - 1) * 1.5 * g.a + g.a / 2;
  const left = -width / 2 - 0.2;
  const right = width / 2 + 0.2;

  // ---- The glow the whole job happens in: a soft haze over the sheet and motes drifting through it.
  // (the haze itself is a pool of light, drawn only where a theme has soft light.)
  if (fx.p.haze > 0 && !flat) {
    // Lit a little more at each lock.
    const pulse = (u: number): number => {
      const t = u * PERIOD;
      let sum = 0;
      for (let j = 0; j < g.rows; j += 1) {
        const d = t - lockAt(g, j);
        if (d >= 0 && d < 0.3) sum += 1 - d / 0.3;
      }
      return Math.min(1, sum);
    };
    fx.shape(glowPool, {
      name: 'haze', size: [width / 2 + 0.6, height / 2 + 0.6 + g.elev * 0.4], pos: [0, g.elev * 0.2],
      color: 'primary', color2: 'core', glow: 1, alpha: (u) => Math.min(1, fx.p.haze * (0.22 + 0.22 * pulse(u))) * keys([0, 0], [0.08, 1], [0.88, 1], [0.98, 0])(u),
      p: { power: 1.6 },
    });
  }
  fx.sprites({
    name: 'haze', sprite: 'mote', rate: (fx.p.haze * 14 * width * k) / 2, life: [0.6, 1], from: { shape: 'box', w: width + 0.5, h: height + 0.4 },
    speed: [0.02, 0.12], gravity: -0.35, size: [0.02, 0.05], sizeOver: bump(0.5), alphaOver: bump(0.5), color: ['primary', 'accent', 'core'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- The sheet: bonds first, atoms over them. One pass of marks each, worked out from the clock.
  const place = (t: number, j: number, c: number): number => clamp01((t - snapAt(g, j, c)) / SNAP);
  const undone = (t: number, j: number): number => 1 - smooth(clamp01((t - undoAt(g, j)) / UNDO_ROW));
  const bonds = (j: number, c: number, j2: number, c2: number, t: number): number =>
    Math.min(ease.out(place(t, j, c)), ease.out(place(t, j2, c2))) * Math.min(undone(t, j), undone(t, j2));
  fx.sim<null>({
    name: 'bonds', init: () => null, step: () => undefined,
    draw(_s, pen, lt) {
      const t = lt % PERIOD;
      const mark = (j: number, c: number, j2: number, c2: number, turn: number): void => {
        const f = bonds(j, c, j2, c2, t);
        if (f <= 0.01) return;
        const p1 = atomAt(g, j, c);
        const p2 = atomAt(g, j2, c2);
        const half = (g.a / 2) * f;
        const w = bondW * fit * (flat ? 2 : 1) * Math.min(1, 0.4 + f);
        pen.mark({
          x: (p1[0] + p2[0]) / 2, y: (p1[1] + p2[1]) / 2, size: w, aspect: Math.max(1.3, half / (w * chunk)), rot: turn,
          sprite: 'square', color: 'accent', glow: 0.3,
        });
      };
      for (let j = 0; j < g.rows; j += 1) {
        for (let c = 0; c < g.cols; c += 1) {
          if (c + 1 < g.cols) {
            const a = atomAt(g, j, c);
            const b = atomAt(g, j, c + 1);
            mark(j, c, j, c + 1, Math.atan2(b[1] - a[1], b[0] - a[0]));
          }
          if (j + 1 < g.rows && isPeak(j, c)) mark(j, c, j + 1, c, Math.PI / 2);
        }
      }
    },
  });
  fx.sim<null>({
    name: 'atoms', init: () => null, step: () => undefined,
    draw(_s, pen, lt) {
      const t = lt % PERIOD;
      // The sheet breathes a little once it stands: whole beats per cycle, so the loop closes.
      const breath = 1 + (calm ? 0 : 0.05 * Math.sin((TAU * t * 3) / PERIOD));
      for (let j = 0; j < g.rows; j += 1) {
        const gone = undone(t, j);
        for (let c = 0; c < g.cols && gone > 0.01; c += 1) {
          const age = t - snapAt(g, j, c);
          const grow = ease.outBack(clamp01(age / SNAP));
          const pos = atomAt(g, j, c);
          if (age >= 0) {
            pen.mark({
              x: pos[0], y: pos[1], size: atomR * grow * gone * breath, sprite: 'mote', color: isPeak(j, c) ? 'secondary' : 'primary', glow: 1,
            });
          }
          // The flash of the snap: a pale flare that shrinks onto the atom.
          if (age >= 0 && age < 0.12) {
            const f = 1 - age / 0.12;
            pen.mark({ x: pos[0], y: pos[1], size: atomR * (1 + 1.4 * f), sprite: 'flare', color: 'core', alpha: flat ? 1 : f, glow: 1 });
          }
        }
      }
    },
  });

  // ---- The arms: two-link limbs hanging over the front of the sheet, each snapping the atoms of its own stretch.
  const reach = fx.p.cell * 0.2 + 0.05;
  for (let a = 0; a < g.arms; a += 1) {
    fx.ribbon({
      name: 'arms', segments: 14, color: ['secondary', 'accent', 'core'], glow: 1,
      path: (s, u) => armPath(g, a, s, u * PERIOD),
      taper: (s) => 1.1 - 0.7 * s,
      width: reach,
      alpha: keys([0, 0], [(START - 0.1) / PERIOD, 0], [START / PERIOD, 1], [(PRINT_END + 0.15) / PERIOD, 1], [(PRINT_END + 0.4) / PERIOD, 0]),
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- Each row locks: a pale flash runs along the finished row, and sparks fly off it.
  for (let j = 0; j < g.rows; j += 1) {
    const y = rowMid(g, j);
    const t0 = lockAt(g, j);
    fx.ribbon({
      name: 'lock', at: t0, segments: 16, color: ['accent', 'core'], glow: 1,
      path: (s) => [lerp(left, right, s), y],
      head: (u) => ease.outCubic(clamp01((u * PERIOD) / 0.12)),
      tail: (u) => ease.in(clamp01((u * PERIOD - 0.05) / (LOCK - 0.05))),
      taper: () => 1,
      alpha: (u) => ((u * PERIOD) / LOCK < 1 ? 1 : 0),
      width: (u) => {
        const s = (u * PERIOD) / LOCK;
        return s >= 1 ? 0 : (0.3 * g.a * fx.p.flash + 0.02) * Math.sin(Math.PI * Math.min(1, s * 1.15)) ** 0.5 * (1 - s * 0.3);
      },
      close: { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.35, 0]) },
    });
    if (fx.p.sparks > 0) {
      fx.sprites({
        name: 'sparks', at: t0, sprite: 'spark', count: Math.max(1, Math.round((fx.p.sparks * k * width) / 2.2)), life: [0.16, 0.34],
        from: { shape: 'line', from: [left + 0.2, y], to: [right - 0.2, y] }, dir: Math.PI / 2, spread: 1.8, speed: [0.4, 1.6], drag: 3, gravity: 2.2,
        size: [0.025, 0.05], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], glow: 1,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }
    fx.sound('sparkle', { at: t0, volume: 0.25, pitch: 0.9 + (0.5 * j) / g.rows });
    if (!calm) fx.feel({ at: t0, shake: 0.012 });
  }

  // ---- The finished sheet comes undone from the top row down, into drifting dust.
  if (fx.p.dust > 0) {
    for (let j = 0; j < g.rows; j += 1) {
      const y = rowMid(g, j);
      fx.sprites({
        name: 'dust', at: undoAt(g, j), sprite: 'mote', count: Math.max(1, Math.round((fx.p.dust * k * width) / 2.2)), life: [0.3, 0.55],
        from: { shape: 'line', from: [left + 0.2, y], to: [right - 0.2, y] }, dir: Math.PI / 2, spread: 2.2, speed: [0.15, 0.7], drag: 2, gravity: -0.5,
        size: [0.025, 0.055], sizeOver: fall(0.25), alphaOver: fall(0.4), color: ['core', 'primary', 'accent'], glow: 1,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }
  }
  // The stop: what is standing is shaken loose at once.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', when: 'stop', sprite: 'mote', count: Math.max(1, Math.round(fx.p.dust * k * g.rows * 0.6)), life: [0.25, 0.45],
      from: { shape: 'box', w: width, h: height }, dir: Math.PI / 2, spread: 3, speed: [0.3, 1], drag: 2, gravity: -0.4,
      size: [0.03, 0.06], sizeOver: fall(0.2), alphaOver: fall(0.4), color: ['core', 'primary', 'accent'], glow: 1,
    });
  }

  fx.light({
    name: 'haze', color: 'primary', radius: width / 2 + 1,
    intensity: (u) => 0.5 * keys([0, 0], [0.1, 1], [0.88, 1], [0.98, 0])(u),
  });
  fx.sound('charge', { volume: 0.3 });
  fx.sound('pop', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'tech.nanotech',
  title: 'Nanotech sheet print',
  category: 'tech',
  kind: 'growth',
  objects: [],
  use: 'A nano-scale machine builds a hexagonal sheet row by row, each finished row locking with a flash; play it over a fabricator or upgrading machine and stop it when done.',
  find: {
    en: ['nanotech', 'nanotechnology', 'nano printer', '3d print', 'atom lattice', 'graphene', 'molecular assembly', 'fabricator', 'crafting', 'smart matter', 'build sheet'],
    zh: ['纳米技术', '纳米打印', '原子晶格', '石墨烯', '分子组装', '制造', '合成', '智能物质'],
  },
  events: ['charge.gather', 'buff.defense', 'buff.regen'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: 0.3,
  extent: 1.5,
  extentMax: 2.6,
  params: {
    rows: { default: 6, min: 3, max: 8, about: 'Rows of atoms in the sheet, each printed and locked in turn. Rounded to a whole number.' },
    cols: { default: 15, min: 7, max: 23, about: 'Atoms across each row: the width of the sheet. Rounded to a whole number.' },
    cell: { default: 0.16, min: 0.1, max: 0.22, about: 'Bond length in units: the height of each printed layer and the size of the whole lattice.' },
    arms: { default: 3, min: 1, max: 5, about: 'Arms working on a row at once, each on its own stretch of it; more arms place atoms side by side. Rounded to a whole number.' },
    atomSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the atoms: 0.5 pin points, 1.8 fat beads.' },
    bondWidth: { default: 1, min: 0.4, max: 2.5, about: 'Thickness of the bonds between atoms.' },
    flash: { default: 1, min: 0.3, max: 2.5, about: 'Width of the pale flash that locks each finished row.' },
    haze: { default: 1, min: 0, max: 2, about: 'Brightness of the glowing haze and the motes drifting in it; 0 for none.' },
    sparks: { default: 10, min: 0, max: 30, about: 'Sparks thrown off each row as it locks; 0 for none.' },
    dust: { default: 12, min: 0, max: 30, about: 'Dust each row sheds as the finished sheet comes undone; 0 for none.' },
  },
  variants: {
    toxic: {
      about: 'A sickly green sheet of fine, dense lattice printed by many arms, for a poison or a bio lab.',
      colors: ['#7dff3a', '#c6ff6b', '#f3ffd0'], params: { cell: 0.11, cols: 21, arms: 5, haze: 1.5 },
    },
    mini: {
      about: 'A small quick sheet of few big rows, for a tiny gadget or a lightweight pickup.',
      params: { rows: 4, cols: 9, cell: 0.13, sparks: 5, dust: 6 }, volume: 0.7, shake: 0.5,
    },
    heavy: {
      about: 'A coarse slab of fat atoms and thick bonds, locked with broad flashes, for a heavy armour plate.',
      colors: ['#ff9a3c', '#ffd27a', '#fff2d0'], params: { rows: 4, cell: 0.22, atomSize: 1.5, bondWidth: 2, flash: 2, arms: 2, cols: 11 }, shake: 2, pitch: 0.8,
    },
    swarm: {
      about: 'Five arms scrambling over a wide hazy sheet that throws off a storm of sparks and dust.',
      colors: ['#ff4fd8', '#8a5bff', '#ffe56b'], params: { arms: 5, cols: 21, haze: 2, sparks: 24, dust: 26 },
    },
    quiet: {
      about: 'A plain lattice printing in silence: no haze, sparks, dust or lock flashes, for a passive upgrade.',
      params: { haze: 0, sparks: 0, dust: 0, flash: 0.3 }, parts: { lock: { off: true } }, volume: 0.4, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

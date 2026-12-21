// A bar magnet on the right with a dish of loose cells to its left. As the field turns on, the cells swing round,
// curve in one after another and snap into a neat row behind the pole, joined by a bright thread; when the pull ends
// the line breaks up and everything shrinks away.
import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { barMagnet, magnetCell, magnetField, magnetThread } from '../../shapes/magnet-cell-lineup.ts';

type Param = 'cells' | 'cellSize' | 'spacing' | 'spread' | 'pull' | 'field' | 'motes' | 'nucleus';

/** Seconds in all: the magnet pops in, the cells arrive in a cascade, the line holds, then everything disperses. */
const TOTAL = 2.6;
/** Seconds the lineup starts to break up. */
const OUT_AT = 1.94;
/** Seconds everything has shrunk away, before the end. */
const OUT_END = 2.52;
/** Half-size of the bar magnet in units. */
const MAG_HALF: readonly [number, number] = [0.5, 0.32];
/** Where the magnet's left pole face sits in effect units. */
const POLE_X = -0.48;
/** Gap between the pole face and the first cell, in units. */
const GAP = 0.12;
/** Seconds the cells take to cross the dish at pull 1. */
const TRAVEL = 0.42;
/** Seconds before the next cell starts moving. */
const STAGGER = 0.085;

/** A shared record for one scattered cell, fixed once per play from the seed. */
interface CellCfg {
  sx: number;
  sy: number;
  rot0: number;
  tilt: number;
  oval: number;
  nx: number;
  ny: number;
  odd: number;
  rim: number;
  side: number;
  dxOut: number;
  dyOut: number;
  spinOut: number;
}

/** Both versions share one builder; `calm` is the reduced-motion one: cells glide in without overshoot or spin. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { cells, cellSize, spacing, spread, pull, field, motes, nucleus } = fx.p;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const n = Math.max(1, Math.min(8, Math.round(cells)));
  const R = cellSize / 2;
  const step = cellSize * spacing;
  const slotX = (i: number): number => POLE_X - GAP - R - i * step;
  const quadFor = R / 0.76;
  const nucleusUv = Math.max(0.14, Math.min(0.48, nucleus * 0.76));
  const travel = TRAVEL / pull;
  const startT = (i: number): number => 0.16 + i * STAGGER;
  const arriveT = (i: number): number => startT(i) + travel;
  const firstArrive = arriveT(0);
  const lastArrive = arriveT(n - 1);
  const tu = (sec: number): number => sec / TOTAL;
  const back = (t: number): number => clamp01((t - OUT_AT) / (OUT_END - OUT_AT));

  // Where the cells begin: scattered over the dish left of the magnet, above and below the future row.
  const xHi = POLE_X - 0.14 - R;
  const xLo = slotX(n - 1) - R + 0.35;
  const dish = Math.max(0.35, xHi - xLo);
  const cfg: CellCfg[] = [];
  for (let i = 0; i < n; i += 1) {
    const sx = xHi - dish * ((i + fx.rand.next() * 0.85) / n);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const sy = side * spread * (0.3 + 0.7 * fx.rand.next());
    const rot0 = fx.rand.angle();
    const tilt = (fx.rand.next() - 0.5) * 0.16;
    const oval = (fx.rand.next() - 0.5) * 0.16;
    const nang = fx.rand.angle();
    const ndist = 0.13 + 0.08 * fx.rand.next();
    cfg.push({
      sx, sy, rot0, tilt, oval, side,
      nx: Math.cos(nang) * ndist,
      ny: Math.sin(nang) * ndist * 0.85,
      odd: 0.03 + 0.05 * fx.rand.next(),
      rim: 0.24 + 0.08 * fx.rand.next(),
      dxOut: (sx - slotX(i)) * 0.1,
      dyOut: (side > 0 ? 1 : -1) * (0.2 + 0.1 * fx.rand.next()),
      spinOut: (fx.rand.next() - 0.5) * 0.6,
    });
  }

  // ---- the cells: each one waits in the dish, then curves into its slot along the field, overshoots slightly and snaps.
  for (let i = 0; i < n; i += 1) {
    const c = cfg[i]!;
    const tx = slotX(i);
    const dx = tx - c.sx;
    const dy = -c.sy;
    const len = Math.hypot(dx, dy) || 1;
    const perpX = -dy / len;
    const perpY = dx / len;
    const bow = calm ? 0 : 0.11 * len;
    const ts = startT(i);
    const ta = arriveT(i);
    const span = Math.max(0.08, ta - ts);
    const w0 = quadFor * (1 + c.oval * 0.5);
    const h0 = quadFor * (1 - c.oval * 0.5);

    const pos = (u: number): [number, number] => {
      const t = u * TOTAL;
      const q = clamp01((t - ts) / span);
      let e: number;
      if (calm) e = ease.inOut(q);
      else if (t <= ts) e = 0;
      else if (t >= ta) e = 1;
      else {
        const accel = q < 0.72 ? ease.inCubic(q / 0.72) : 1;
        const over = q > 0.72 ? Math.sin(Math.PI * (q - 0.72) / 0.28) ** 2 : 0;
        e = accel + 0.085 * over;
      }
      const arc = Math.sin(Math.PI * q) * bow;
      let x = c.sx + dx * e + perpX * arc;
      let y = c.sy + dy * e + perpY * arc;
      if (t > OUT_AT) {
        const o = ease.inOut(back(t));
        x += c.dxOut * o;
        y += c.dyOut * o;
      }
      return [x, y];
    };
    const rot = (u: number): number => {
      const t = u * TOTAL;
      const q = clamp01((t - ts) / span);
      const al = ease.inOut(q);
      let r = calm ? c.tilt * ease.outCubic(q) : c.rot0 * (1 - al) + c.tilt * al;
      const held = clamp01((t - ta) / 0.3) * (1 - clamp01((t - OUT_AT) / 0.25));
      r += (calm ? 0.015 : 0.045) * held * Math.sin(t * 2.6 + i * 2.1);
      if (t > OUT_AT) r += c.spinOut * ease.inOut(back(t));
      return r;
    };
    const scale = (u: number): number => {
      const t = u * TOTAL;
      let k = 1;
      if (!calm && t > ta) k += 0.12 * Math.sin(Math.PI * clamp01((t - ta) / 0.34));
      const held = clamp01((t - ta) / 0.3) * (1 - clamp01((t - OUT_AT) / 0.2));
      k += (calm ? 0 : 0.018) * held * Math.sin(t * 3.1 + i * 1.7);
      if (t > OUT_AT) k *= 1 - ease.inOut(back(t));
      return k;
    };
    const lit = (u: number): number => {
      const t = u * TOTAL;
      const pre = 0.25 + 0.25 * ease.out(clamp01((t - ts) / span));
      const snap = calm ? 0 : Math.sin(Math.PI * clamp01((t - ta) / 0.4));
      const held = clamp01((t - ta) / 0.35) * (1 - clamp01((t - OUT_AT) / 0.3));
      return clamp01(pre * 0.55 + 0.55 * snap + 0.4 * held);
    };
    fx.shape(magnetCell, {
      name: 'cells', pos, rot, glow: soft ? 0.4 : 0.1,
      size: [(u: number): number => w0 * scale(u), (u: number): number => h0 * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u: number): number => 1 - clamp01((u * TOTAL - (OUT_END - 0.24)) / 0.22),
      p: { nuc: nucleusUv, nx: c.nx, ny: c.ny, odd: c.odd, rim: c.rim, lit, glint: 0.8 },
    });
  }

  // ---- the magnet: pops in with a small turn and settles, its left pole brightening as the field comes on; at the
  // end it lifts away and shrinks shut.
  const pop = (t: number): number => {
    const q = clamp01(t / 0.34);
    return calm ? ease.outCubic(q) : ease.outBack(q);
  };
  const leave = (t: number): number => clamp01((t - (OUT_AT + 0.1)) / (OUT_END - (OUT_AT + 0.1)));
  const magK = (t: number): number => (0.12 + 0.88 * pop(t)) * (1 - ease.inOut(leave(t)));
  fx.shape(barMagnet, {
    name: 'magnet',
    pos: (u: number): [number, number] => [0, 0.34 * ease.in(leave(u * TOTAL))],
    size: [(u: number): number => MAG_HALF[0] * magK(u * TOTAL), (u: number): number => MAG_HALF[1] * magK(u * TOTAL)],
    rot: (u: number): number => {
      const t = u * TOTAL;
      const settle = calm ? ease.outCubic(clamp01(t / 0.34)) : ease.outBack(clamp01(t / 0.34));
      return (calm ? 0.05 : 0.24) * (1 - settle);
    },
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5,
    alpha: (u: number): number => 1 - clamp01((u * TOTAL - (OUT_END - 0.22)) / 0.2),
    p: {
      split: 0, round: 0.28, shine: calm ? 0.5 : 0.7,
      pulse: (u: number): number => {
        const t = u * TOTAL;
        const on = 0.75 * Math.sin(Math.PI * clamp01(t / 0.55));
        const hum = (0.5 + 0.5 * Math.sin(t * 6.2)) * clamp01(t / 0.4) * (1 - clamp01((t - OUT_AT) / 0.4));
        return clamp01(on + (calm ? 0 : 0.35 * hum));
      },
    },
  });

  // ---- the field: nested loops around the pole with a soft pole glow, breathing as the cells are pulled in.
  const fieldLeft = slotX(n - 1) - R - 0.08;
  const Lspan = POLE_X - fieldLeft;
  const H = 0.92 + 0.55 * R;
  const grow = (t: number): number => 0.38 + 0.62 * ease.outCubic(clamp01(t / 0.38));
  const fadeOut = (t: number): number => 1 - ease.in(clamp01((t - (OUT_END - 0.34)) / 0.32));
  const fieldK = (t: number): number => grow(t) * fadeOut(t);
  fx.shape(magnetField, {
    name: 'field',
    pos: (u: number): [number, number] => {
      const k = fieldK(u * TOTAL);
      return [POLE_X + (1 - Lspan * k) / 2, 0];
    },
    size: [(u: number): number => (1 + Lspan * fieldK(u * TOTAL)) / 2, (u: number): number => H * fieldK(u * TOTAL)],
    color: 'accent', glow: 0.55,
    alpha: keys([0, 0], [tu(0.14), 1], [tu(OUT_AT), 1], [tu(OUT_END - 0.02), 0]),
    p: {
      arcs: Math.round(field),
      sweep: (u: number): number => (u * TOTAL * 0.55) % 1,
      breath: keys([0, 0.35], [tu(0.16), 1], [tu(firstArrive), 1], [tu(lastArrive + 0.2), 0.45], [tu(OUT_AT), 0.35], [1, 0]),
      glow: 1,
      width: 0.055 * (0.9 + 0.38 * chunk),
      margin: 1,
    },
  });

  // ---- the thread: runs out from the pole behind the cells as each one snaps into place, with a bright tip bead.
  const lastX = slotX(n - 1);
  const span = POLE_X - lastX;
  const tMargin = 0.35;
  const threadFill = (t: number): number => {
    if (t <= firstArrive) return 0;
    if (t <= lastArrive) return lastArrive > firstArrive ? (t - firstArrive) / (lastArrive - firstArrive) : 1;
    if (t <= OUT_AT) return 1;
    return 1 - ease.inOut(clamp01((t - OUT_AT) / (OUT_END - 0.06 - OUT_AT)));
  };
  const threadTip = (t: number): number => {
    const up = clamp01((t - (firstArrive - 0.18)) / 0.18);
    const down = 1 - clamp01((t - (lastArrive + 0.08)) / 0.36);
    return 0.9 * up * down;
  };
  fx.shape(magnetThread, {
    name: 'thread',
    pos: [(POLE_X + lastX) / 2, 0],
    size: [span / 2 + tMargin, 0.32],
    color: 'primary', color2: 'core', glow: 0.6,
    p: {
      fill: (u: number): number => threadFill(u * TOTAL), thick: 0.05, tip: (u: number): number => threadTip(u * TOTAL),
      glow: calm ? 0.7 : 0.95, margin: tMargin, span, tipR: 0.13,
    },
  });

  // ---- drifting specks in the fluid: a short burst over the pull-in, all gone before the end.
  const moteSize: readonly [number, number] = soft ? [0.035, 0.072] : [0.052, 0.098];
  if (motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', count: motes * 1.55 * fx.intensity, emit: 1.55,
      life: [0.5, 0.85], from: { shape: 'disc', r: 1.25, at: [-1.5, 0] },
      speed: [0.05, 0.2], gravity: 0.3, drag: 1.5,
      size: moteSize, sizeOver: ramp(0.25, 1, ease.out), alphaOver: fade(0.22, 0.4),
      color: ['accent', 'core'], glow: 0.9,
    });
  }

  fx.sound('charge', { at: 0.02, volume: 0.45, pitch: 1.15 });
  fx.sound('tick', { at: firstArrive, volume: 0.28, pitch: 1.3 });
  fx.sound('click', { at: lastArrive, volume: 0.32, pitch: 0.95 });
}

export default defineEffect({
  id: 'ambient.magnet-cell-lineup',
  title: 'Magnet cell lineup',
  category: 'ambient',
  use: 'A magnet on a bench draws a dish of scattered cells into a neat row behind its pole: play it where the magnet sits; the cells gather, snap into line one after another, then scatter when the pull ends.',
  find: {
    en: ['cells lining up behind magnet', 'cells line up', 'magnet cell line', 'magnetic cells', 'cells behind magnet', 'magnet attraction', 'cell lineup', 'compass cells', 'cells gather to magnet'],
    zh: ['细胞在磁铁后排队', '磁铁吸引细胞', '细胞排列', '细胞排队', '细胞对齐'],
  },
  events: ['spawn', 'pickup.item'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.5,
  center: [-1.5, 0],
  extentMax: 4.9,
  kind: 'motes',
  objects: ['magnet'],
  source: 'magnetotactic-compass-bacteria/magnet-drag-wake',
  params: {
    cells: { default: 5, min: 3, max: 6, about: 'How many cells line up in a row behind the magnet.' },
    cellSize: { default: 0.6, min: 0.44, max: 0.72, about: 'Diameter of a cell in units.' },
    spacing: { default: 1.1, min: 1, max: 1.3, about: 'Distance between lined-up cells as a share of their diameter: 1 touching, 1.3 with gaps.' },
    spread: { default: 0.95, min: 0.3, max: 1.6, about: 'How far above and below the row the cells start scattered, in units.' },
    pull: { default: 1, min: 0.55, max: 1.55, about: 'How fast the cells are drawn into line: 0.55 a slow drift, 1.55 a quick snap.' },
    field: { default: 4, min: 1, max: 5, about: 'Curved field loops around the pole: 1 a single loop, 5 a full arcade.' },
    motes: { default: 8, min: 0, max: 24, about: 'Drifting specks in the fluid each second; 0 for none.' },
    nucleus: { default: 0.42, min: 0.24, max: 0.58, about: 'Size of the nucleus inside each cell as a share of the cell radius.' },
  },
  variants: {
    crowded: {
      about: 'A tight, fast rush of six small pink cells pulled in under five field loops.',
      colors: ['#ff5d8f', '#b02a6b', '#ffe066'],
      params: { cells: 6, cellSize: 0.5, spacing: 1.02, pull: 1.4, field: 5, motes: 14 },
    },
    slow: {
      about: 'A slow, heavy pull: four big cells drift into line through two wide field loops.',
      params: { cells: 4, cellSize: 0.68, spacing: 1.12, pull: 0.6, field: 2, motes: 4 },
    },
    plain: {
      about: 'Just the magnet and four cells: no field loops, no linking thread and no specks, for a busy scene.',
      parts: { field: { off: true }, thread: { off: true }, motes: { off: true } },
      params: { cells: 4 },
    },
    honey: {
      about: 'A warm honey-gold lineup with large bright nuclei and many drifting specks.',
      colors: ['#ffb347', '#d96a2a', '#ffe9a8'],
      params: { nucleus: 0.5, spread: 1.4, spacing: 1.18, motes: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

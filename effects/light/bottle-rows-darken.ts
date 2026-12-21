import { clamp01, defineEffect, type Fx } from '../../core/index.ts';
import { bottleMotes, bottleRow, rackGlow, rackShelf } from '../../shapes/bottle-rows-darken.ts';

type Param = 'rows' | 'perRow' | 'bottleHeight' | 'spacing' | 'fill' | 'level' | 'sweep' | 'stay' | 'motes';

const DURATION = 3.4;
const LEAD = 0.3;
const SWITCH = 0.16;
const OPEN = 0.15;

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function rack(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const n = Math.round(p.perRow);
  const rowsN = Math.round(p.rows);
  const H = p.bottleHeight;
  const U = H / 2;
  const rowPitch = 1.16 * H;
  const spanX = n * p.spacing / 2 + 1.0;
  const halfW = spanX * U;
  const rowHalfH = 1.45 * U;
  const topExtra = 1.36 * H;
  const bottomExtra = ((rowsN - 1) * 1.16 + 0.065) * H;
  const yTop = (bottomExtra - topExtra) / 2;
  const rowSpan = p.sweep / rowsN;
  const colStep = rowSpan / n;
  const lastDark = LEAD + p.sweep + SWITCH;
  const clearStart = Math.min(DURATION - 0.12, lastDark + p.stay);
  const clearLen = Math.max(0.08, DURATION - clearStart);
  // Every layer opens quickly and clears together at the end (fades in soft styles, shrinks in flat ones).
  const alpha = (u: number) => {
    const t = u * DURATION;
    return smooth(t / OPEN) * (1 - smooth((t - clearStart) / clearLen));
  };

  // Rack coordinates for the full-width layers: qy is measured in half-bottle heights from the top shelf.
  const rackLayer = (yLo: number, yHi: number) => {
    const qHi = (yHi - yTop) / U;
    const qLo = (yLo - yTop) / U;
    return { pos: [0, (yLo + yHi) / 2] as [number, number], size: [halfW, (qHi - qLo) / 2 * U] as [number, number], sy: (qHi - qLo) / 2, qyc: (qHi + qLo) / 2 };
  };
  const yBottom = yTop - (rowsN - 1) * rowPitch;
  const glowQ = rackLayer(yBottom - 0.22 * H, yTop + 1.06 * H);
  const shelfQ = rackLayer(yBottom - 0.12 * H, yTop + 0.05 * H);

  fx.shape(rackGlow, {
    name: 'backlight', pos: glowQ.pos, size: glowQ.size, color: 'accent', color2: 'primary', color3: 'core',
    alpha, glow: 0.12,
    p: {
      rows: rowsN, count: n, spacing: p.spacing, span: spanX, sy: glowQ.sy, qyc: glowQ.qyc, pitch: 2.32,
      t0: LEAD, rowSpan, colStep, switchDur: SWITCH,
    },
  });
  fx.shape(rackShelf, {
    name: 'shelves', pos: shelfQ.pos, size: shelfQ.size, color: 'secondary', color2: 'primary', color3: 'primary',
    alpha, glow: 0,
    p: { rows: rowsN, span: spanX, sy: shelfQ.sy, qyc: shelfQ.qyc, pitch: 2.32, hw: n * p.spacing / 2 + 0.62 },
  });

  const seeds: number[] = [];
  for (let r = 0; r < rowsN; r += 1) {
    const seed = fx.rand.next();
    seeds.push(seed);
    const yShelf = yTop - r * rowPitch;
    const rowCenter = yShelf + 0.92 * U;
    fx.shape(bottleRow, {
      name: 'bottles', pos: [0, rowCenter], size: [halfW, rowHalfH],
      color: 'primary', color2: 'secondary', color3: 'accent', alpha, glow: 0.14,
      p: {
        count: n, spacing: p.spacing, fill: p.fill, level: p.level, span: spanX,
        t0: LEAD + r * rowSpan, step: colStep, switchDur: SWITCH, seed, calm: calm ? 1 : 0,
      },
    });
  }
  const moteCount = Math.round(p.motes);
  for (let r = 0; r < rowsN; r += 1) {
    const yShelf = yTop - r * rowPitch;
    const rowCenter = yShelf + 0.92 * U;
    fx.shape(bottleMotes, {
      name: 'motes', pos: [0, rowCenter + 0.375 * U], size: [halfW, 1.425 * U],
      color: 'accent', color2: 'core', color3: 'primary', alpha, glow: 0.35,
      p: {
        count: n, spacing: p.spacing, span: spanX, t0: LEAD + r * rowSpan, step: colStep,
        switchDur: SWITCH, seed: seeds[r] as number, motes: moteCount, calm: calm ? 1 : 0,
      },
    });
  }

  // One click per bottle as its light dies, falling in pitch while the shelf empties.
  const total = rowsN * n;
  for (let r = 0; r < rowsN; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const order = r * n + c;
      const at = LEAD + r * rowSpan + c * colStep + SWITCH * 0.35;
      fx.sound('tick', { at, volume: 0.3, pitch: 1.35 - 0.55 * (total > 1 ? order / (total - 1) : 0) });
    }
  }
}

export default defineEffect({
  id: 'light.bottle-rows-darken',
  title: 'Bottle rows darkening',
  category: 'light',
  use: 'Centre on a backlit shelf of bottles when a bar closes or a lab shelf loses power, and its rows go dark one after another.',
  find: {
    en: ['bottle rows darkening in sequence', 'bottles going dark row by row', 'backlit bottle shelf going dark', 'row of bottles switching off', 'shelf of bottles dimming'],
    zh: ['瓶排依次变暗', '货架瓶子逐排熄灭', '一排瓶子依次变暗', '酒瓶按顺序熄灭'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.78,
  extentMax: 3.07,
  kind: 'lamprow',
  objects: ['bottles', 'shelves'],
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Number of shelves of bottles in the rack.' },
    perRow: { default: 5, min: 3, max: 7, about: 'Number of bottles on each shelf.' },
    bottleHeight: { default: 0.95, min: 0.72, max: 1.25, about: 'Height of each bottle in units, scaling the whole rack.' },
    spacing: { default: 0.82, min: 0.68, max: 1, about: 'Distance between adjacent bottle centres in bottle heights.' },
    fill: { default: 0.78, min: 0.6, max: 0.92, about: 'How wide each bottle is, as a share of its space.' },
    level: { default: 0.62, min: 0.35, max: 0.85, about: 'How full each bottle is.' },
    sweep: { default: 1.45, min: 0.65, max: 2, about: 'Seconds for the darkening to travel from the first bottle to the last.' },
    stay: { default: 0.4, min: 0.1, max: 0.6, about: 'Seconds the dark rack lingers after the last bottle goes out.' },
    motes: { default: 3, min: 0, max: 5, about: 'Light motes rising from each bottle as it goes dark; 0 for none.' },
  },
  variants: {
    wineCellar: {
      about: 'Two shelves of tall amber bottles dim at a measured pace with a heavy ring of motes.',
      colors: ['#ffc555', '#7a4324', '#fff1b8'],
      params: { rows: 2, perRow: 4, bottleHeight: 1.18, spacing: 0.86, fill: 0.8, level: 0.72, sweep: 1.9, stay: 0.55, motes: 4 },
    },
    frostRow: {
      about: 'Four tightly packed shelves of slim icy bottles go dark in a long, cold sweep.',
      colors: ['#8fe9ff', '#2b4fae', '#f2ffff'],
      params: { rows: 4, perRow: 7, bottleHeight: 0.78, spacing: 0.72, fill: 0.64, level: 0.5, sweep: 1.2, stay: 0.2, motes: 2 },
    },
    lastCall: {
      about: 'Three crowded shelves of rosy bottles empty out quickly with a bright spark at every mouth.',
      colors: ['#ff7d9c', '#7a2350', '#ffe3ea'],
      params: { perRow: 7, spacing: 0.74, fill: 0.86, bottleHeight: 0.88, level: 0.8, sweep: 0.75, stay: 0.15, motes: 5 },
    },
    relight: {
      about: 'The dark shelves grow bright again row by row in reverse, for a shop opening.',
      reverse: true,
      colors: ['#ffd36e', '#6b3a8c', '#fff7d0'],
      params: { sweep: 1.3, stay: 0.3, level: 0.66, motes: 3 },
    },
  },
  build(fx) { rack(fx, false); },
  reduced(fx) { rack(fx, true); },
});

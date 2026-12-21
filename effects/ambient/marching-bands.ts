import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Pen, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bandField } from '../../shapes/ambient-band-field.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'ringRadius' | 'rows' | 'players' | 'gap' | 'foldTime' | 'turns' | 'rowGap' | 'playerSize' | 'slide' | 'tighten' | 'lines';

const DURATION = 5;
// Seconds before the ranks start to bend, and the second the ring has finished tightening and the gap is set.
const START = 0.5;
const SET = 4.3;
// The last seconds, when the players march off by shrinking.
const LEAVE = 0.5;
const TAU = 6.283185307179586;
const ROWS: readonly Role[] = ['primary', 'accent', 'secondary', 'accent'];

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

interface Plan {
  rows: number;
  players: number;
  radius: number;
  gap: number;
  foldEnd: number;
  turns: number;
  spacing: number;
  slide: number;
  tighten: number;
  size: number;
}

/** Where player m of row r stands at time t, and how big it is (0 while it has not arrived or has left). */
function stand(plan: Plan, t: number, r: number, m: number, density: number): { x: number; y: number; k: number } {
  const { rows, players, radius, gap, foldEnd } = plan;
  const open = Math.min(2 * gap, 2.3);
  const theta1 = TAU - open;
  const theta2 = TAU - gap;
  // Bend: from straight rows to an arc closing round the gap-to-be, then the arc closes in on the final gap.
  const fold = ease.smooth(clamp01((t - START) / (foldEnd - START)));
  const set = ease.out(clamp01((t - foldEnd) / (SET - foldEnd)));
  const theta = Math.max(1e-3, theta1 * fold + (theta2 - theta1) * set);
  // A row's length grows as it bends, so the straight rows stay inside the frame.
  const len2 = theta2 * radius;
  const len0 = 2.2 * radius;
  const len = len0 + (len2 - len0) * (theta / theta2);
  const rhoMid = len / theta;
  const dr = (r - (rows - 1) / 2) * plan.spacing * (1 + plan.tighten * 0.9 * (1 - set));
  const rho = rhoMid + dr;
  const a = (m / (players - 1) - 0.5) * theta;
  // The ring turns whole turns, slowing to rest with the gap at the top.
  const spin = TAU * plan.turns * (1 - ease.outCubic(clamp01((t - foldEnd) / (SET - foldEnd))));
  // Rows slide in sideways, each from its own side.
  const sx = (r % 2 === 0 ? 1 : -1) * plan.slide * radius * 0.25 * (1 - fold) ** 2;
  const px = rho * Math.sin(a) + sx;
  const py = rhoMid - rho * Math.cos(a) - radius;
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const x = px * cs - py * sn;
  const y = px * sn + py * cs;
  // Each player steps on in turn, and steps off in the end.
  const arrive = clamp01((t - 0.04 * r - 0.012 * m * (18 / players)) / 0.3);
  const leave = clamp01((DURATION - t) / LEAVE);
  const thin = m % 2 === 1 && density < 0.6 ? 0 : 1;
  return { x, y, k: ease.outBack(arrive) * ease.out(leave) * thin };
}

/** Both versions share one builder; `calm` is reduced motion: the ranks fold but the ring does not turn. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const plan: Plan = {
    rows: Math.round(fx.p.rows), players: Math.round(fx.p.players), radius: R, gap: fx.p.gap,
    foldEnd: START + fx.p.foldTime, turns: calm ? 0 : Math.round(fx.p.turns), spacing: fx.p.rowGap,
    slide: calm ? 0 : fx.p.slide, tighten: fx.p.tighten, size: fx.p.playerSize,
  };
  const wf = R * 1.5 + 0.5;
  const hf = R + 1.6;
  const unit = 0.14 * fx.p.playerSize * Math.sqrt(R / 3) * (soft ? 1.9 : 1);
  const seen = (u: number): number => (u < 0.06 ? ease.out(u / 0.06) : u > 0.93 ? 1 - ease.in((u - 0.93) / 0.07) : 1);

  // The field: mown stripes, yard lines and a centre circle under the ranks.
  fx.shape(bandField, {
    name: 'field', space: 'ground', size: [(u) => wf * seen(u), (u) => hf * seen(u)], color: 'secondary', color2: 'accent', glow: 0.2,
    alpha: flat ? 1 : keys([0, 0], [0.06, 1], [0.93, 1], [1, 0]),
    p: { margin: 0.4, lines: fx.p.lines, border: 0.07, circle: R * 0.5, solid: flat ? 1 : 0 },
  });

  // The marchers stand on the turf: the field, the ranks and the gap pulse all lie in the ground plane, so the
  // ranks fold and turn across the field in the floor view as well as from above.
  const mark = (pen: Pen, x: number, y: number, k: number, role: Role, big: number, sprite: 'mote' | 'flare'): void => {
    if (k <= 0.08) return;
    pen.mark({ x, y, size: unit * big * k, sprite, color: role, alpha: 1, glow: sprite === 'flare' ? 1 : 0.8 });
  };
  const players = plan.players;
  fx.sim<Record<string, never>>({
    name: 'ranks', space: 'ground',
    init: () => ({}),
    step: () => undefined,
    draw: (_s, pen, t, io) => {
      for (let r = 0; r < plan.rows; r += 1) {
        const role = ROWS[r % 4] ?? 'primary';
        for (let m = 0; m < players; m += 1) {
          const s = stand(plan, t, r, m, io.density);
          mark(pen, s.x, s.y, s.k, role, 1, 'mote');
        }
      }
    },
  });
  // Two leaders walk the ends of the middle rank, so the gap is marked by two bright marks as it closes and sets.
  fx.sim<Record<string, never>>({
    name: 'leaders', space: 'ground',
    init: () => ({}),
    step: () => undefined,
    draw: (_s, pen, t) => {
      const r = (plan.rows - 1) / 2;
      for (const m of [0, players - 1]) {
        const s = stand(plan, t, r, m, 1);
        mark(pen, s.x, s.y, s.k, 'core', 1.9, 'flare');
      }
    },
  });

  // As the gap sets, a pulse at the gap: a soft flare on soft themes, a ring thinning to nothing on flat ones.
  const at = SET - 0.1;
  const dur = DURATION - 0.1 - at;
  if (soft) {
    fx.shape(glow, {
      name: 'flare', space: 'ground', at, dur, pos: [0, R], size: R * 0.55, color: 'core', color2: 'accent', glow: 1,
      alpha: keys([0, 0], [0.25, 0.8], [1, 0]),
    });
  } else {
    fx.shape(solidRing, {
      name: 'flare', space: 'ground', at, dur, pos: [0, R], size: R * 0.3, color: 'core', color2: 'accent', glow: 0,
      p: { radius: (u) => 0.25 + 0.6 * ease.outCubic(u), width: fall(0, ease.in) },
    });
  }
  fx.sound('sweep', { at: START, volume: 0.5 });
  fx.sound('sparkle', { at, volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.marching-bands',
  title: 'Ranks fold into a ring',
  category: 'ambient',
  use: 'A formation changes: long ranks of players or units slide and bend into one wide ring that turns and sets with a gap in it. Play it at the middle of the field, for a halftime show, a muster or a level opening.',
  find: {
    en: ['marching band', 'formation', 'ranks', 'ring formation', 'halftime show', 'drill', 'parade', 'crowd ring', 'squad formation'],
    zh: ['军乐队', '队形', '方阵变圆环', '半场表演', '阅兵', '圆环队形'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 5.2,
  // With the ring at its widest, six ranks wide apart and the slide at its largest, the players stand up to 9.7 out.
  extentMax: 9.7,
  params: {
    ringRadius: { default: 3, min: 1.5, max: 4, about: 'Radius of the finished ring, in units; the field and the rows grow with it.' },
    rows: { default: 4, min: 3, max: 6, about: 'Ranks of players, one behind the other. Rounded.' },
    players: { default: 18, min: 10, max: 28, about: 'Players in each rank. Rounded.' },
    gap: { default: 0.7, min: 0.25, max: 1.4, about: 'Width of the gap left in the ring, as an angle in radians; 1.4 is about a quarter of the ring.' },
    foldTime: { default: 2.2, min: 1.2, max: 3.2, about: 'Seconds the ranks take to bend into the ring; smaller is a faster fold.' },
    turns: { default: 1, min: 0, max: 3, about: 'Whole turns the ring makes before the gap sets at the top; 0 for none. Rounded.' },
    rowGap: { default: 0.5, min: 0.3, max: 0.9, about: 'Space between one rank and the next, in units.' },
    playerSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each player; 1.8 draws big round marks, 0.6 small ones.' },
    slide: { default: 0.5, min: 0, max: 1.2, about: 'How far alternate ranks start off to the side before they slide in; 0 starts them in line.' },
    tighten: { default: 0.6, min: 0, max: 1, about: 'How much the ranks start spread apart and close up round the gap at the end; 0 for none.' },
    lines: { default: 6, min: 2, max: 10, about: 'Mown stripes and yard lines across the field.' },
  },
  variants: {
    parade: {
      about: 'A big ring of many players in six ranks with a wide gap, for a full halftime show.',
      params: { ringRadius: 3.8, rows: 6, players: 26, gap: 1, turns: 2, rowGap: 0.4 },
    },
    squad: {
      about: 'A small quick squad: three ranks of a few players folding fast with a narrow gap.',
      params: { ringRadius: 2, rows: 3, players: 12, gap: 0.4, foldTime: 1.4, turns: 0, playerSize: 1.3 }, speed: 1.2,
    },
    torchlight: {
      about: 'Warm orange lights on a dark field, a slow fold and three turns, for a night ceremony.',
      colors: ['#ff9a2b', '#ff4d1f', '#ffe08a'], params: { foldTime: 3, turns: 3, playerSize: 1.4, lines: 2 },
    },
    drill: {
      about: 'Tight, straight ranks that start in line and fold into a closed ring with almost no gap.',
      params: { slide: 0, tighten: 0, gap: 0.25, rowGap: 0.35, players: 24 }, parts: { field: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

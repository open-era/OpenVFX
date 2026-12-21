import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { panelBlock, panelDots } from '../../shapes/slash-panel.ts';

type Param = 'size' | 'weight' | 'wipeTime' | 'depth' | 'density' | 'blocks' | 'tilt' | 'squash' | 'wobble' | 'hold';

const TAU = Math.PI * 2;
const LEAD = 0.02;
/** Seconds the colour and dots take to shrink away, and the keyline to be wiped off, at the end. */
const EXIT = 0.4;
/** The whole play: the slowest wipe and the longest hold fit inside it. */
const TOTAL = 1.8;
/** The share of the keyline's length that is the straight run-in before it circles the hero. */
const RUN = 0.2;
const smooth = ease.smooth;

/**
 * The painted-cover keyline. A thick inked line races in across the panel, circles the hero and closes on itself;
 * halftone dots fill the ring inside it and flat colour blocks drop in behind it; then everything is wiped away.
 * `calm` is the reduced-motion version: the line is laid in a slower, shorter wipe and the blocks fade in place
 * instead of dropping.
 */
function cover(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.size;
  const wipe = fx.p.wipeTime * (calm ? 1.5 : 1);
  const nb = Math.max(1, Math.round(fx.p.blocks));
  const squash = fx.p.squash;
  const weight = fx.p.weight;
  const exitAt = LEAD + wipe + 0.45 + fx.p.hold;
  const life = Math.min(TOTAL, exitAt + EXIT) - LEAD;
  const tilt = fx.p.tilt;
  const phase1 = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const wob = fx.p.wobble;

  // The quad every panel shape lives in, sized so the ellipse sits inside it with room to spare.
  const S = R * 1.15 * Math.max(1, squash);
  const rx = R / S;
  const ry = (R * squash) / S;

  // Where the keyline is at share s of its length: a straight run-in, then the loop round the hero, drawn by hand (its
  // radius wobbles) and a little long so the end overlaps the start.
  const a0 = -Math.PI * 0.75;
  const ellipse = (a: number, k: number): Vec2 => {
    const w = 1 + wob * (Math.sin(3 * a + phase1) + 0.6 * Math.sin(5 * a + phase2));
    return [R * w * k * Math.cos(a), R * squash * w * k * Math.sin(a)];
  };
  const start = ellipse(a0, 1);
  const toward: Vec2 = [-Math.sin(a0) * R, Math.cos(a0) * R * squash];
  const tl = Math.hypot(toward[0], toward[1]) || 1;
  const run: Vec2 = [start[0] - (toward[0] / tl) * 1.3 * R, start[1] - (toward[1] / tl) * 1.3 * R];
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  const path = (s: number): Vec3 => {
    let p: Vec2;
    let z: number;
    if (s < RUN) {
      const k = ease.out(s / RUN);
      p = [run[0] + (start[0] - run[0]) * k, run[1] + (start[1] - run[1]) * k];
      z = -0.38 * R + 0.56 * R * k;
    } else {
      const f = (s - RUN) / (1 - RUN);
      p = ellipse(a0 + TAU * 1.04 * f, 1);
      z = 0.18 * R + 0.28 * R * Math.sin(TAU * 1.04 * f);
    }
    return [c * p[0] - sn * p[1], sn * p[0] + c * p[1], z];
  };

  const reach = (t: number): number => ease.outCubic(clamp01(t / wipe));
  const out = (t: number): number => ease.inOut(clamp01((t - (exitAt - LEAD)) / EXIT));
  const abs = (u: number): number => u * life;
  // What leaves at the end: dots and blocks shrink in place, the line is wiped off from where it began.
  const away = (at: number, over: number) => (u: number): number => 1 - smooth(clamp01((u * life + LEAD - at - over) / EXIT));

  // Painted by role: a game's colours lay primary, secondary and accent on the blocks in turn and the hot core on the
  // dots. Over a light backdrop every theme turns core deep, which makes good halftone dots too.
  const roles: Role[] = ['primary', 'secondary', 'accent'];
  const dotsStart = LEAD + wipe * 0.5;
  const dotLife = Math.min(TOTAL, exitAt + EXIT) - dotsStart;
  const sizeOfDots = Math.max(3, fx.p.density * 2 * S);

  fx.shape(panelDots, {
    name: 'dots', at: dotsStart, dur: dotLife, pos: [0, 0, -0.24 * R], facing: 'upright', size: S, rot: tilt, color: 'core', alpha: 1, glow: 0.4,
    p: {
      rx, ry, cells: sizeOfDots, depth: fx.p.depth, angle: 0.785,
      grow: (u) => {
        const t = u * dotLife;
        return ease.outBack(clamp01(t / 0.3)) * away(dotsStart, dotLife - EXIT)(u);
      },
    },
  });

  for (let i = 0; i < nb; i += 1) {
    const by = ry * 0.8;
    const cy = by * (-1 + (2 * i + 1) / nb);
    const hh = (by / nb) * 0.92;
    const born = LEAD + wipe * 0.55 + i * 0.07;
    const span = Math.min(TOTAL, exitAt + EXIT) - born;
    const role = roles[i % roles.length] ?? 'primary';
    const layerZ = (i - (nb - 1) * 0.5) * 0.16 * R;
    fx.shape(panelBlock, {
      name: 'blocks', at: born, dur: span, pos: [0, 0, layerZ], facing: 'upright', size: S, rot: tilt, color: role, alpha: 1, glow: 0.3,
      p: {
        rx, ry, inset: 0.8, cy, hh, skew: 0.3,
        off: (u) => (calm ? 0 : (1 - ease.outBack(clamp01((u * span) / 0.3))) * 1.6),
        grow: (u) => (calm ? ease.out(clamp01((u * span) / 0.3)) : 1) * away(born, span - EXIT)(u),
      },
    });
  }

  // Soft-light themes have no black to draw an ink line in over a dark scene, so the line there carries a bright rim.
  // The keyline is the theme's black ink until a game colours it (the play, or the part): then it is the deep shade of
  // the colours given, so it never stays behind a recolour.
  const line: Role = fx.recoloured('keyline') ? 'secondary' : 'ink';
  const taperOf = (q: number): number => 0.5 + 0.5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp01(q))));
  if (fx.look.edge > 0.2) {
    fx.ribbon({
      name: 'keyline', at: LEAD, dur: life, path, head: (u) => reach(abs(u)), tail: (u) => out(abs(u)),
      width: (u) => weight * 1.9 * (1 - 0.6 * out(abs(u)) ** 2), taper: taperOf, color: 'core', alpha: 0.7, glow: 1, segments: 90,
    });
  }
  fx.ribbon({
    name: 'keyline', at: LEAD, dur: life, path, head: (u) => reach(abs(u)), tail: (u) => out(abs(u)),
    width: (u) => weight * (1 - 0.6 * out(abs(u)) ** 2), taper: taperOf,
    color: line, alpha: 1, glow: 0, segments: 90,
  });

  if (!calm) {
    // A bright flash of the line's tip as it races.
    fx.ribbon({
      name: 'glint', at: LEAD, dur: wipe + 0.1, path, head: (u) => reach(u * (wipe + 0.1)),
      tail: (u) => Math.max(0, reach(u * (wipe + 0.1)) - 0.12), width: weight * 0.55, color: 'core', alpha: (u) => 1 - smooth(clamp01((u * (wipe + 0.1) - wipe) / 0.1)),
      glow: 1, segments: 24,
    });
    fx.feel({ at: LEAD + wipe, shake: 0.18 });
  }

  fx.light({
    name: 'light', dur: life, color: 'primary', radius: 2 + R * 1.5, pos: [0, 0],
    intensity: (u) => 0.8 * keys([0, 0], [0.3, 1], [0.7, 1], [1, 0])(abs(u) / life),
  });
  fx.sound('slash', { at: LEAD, volume: 0.8 });
  fx.sound('hit', { at: LEAD + wipe, volume: 0.6 });
}

export default defineEffect({
  id: 'slash.sword-and-sorcery',
  title: 'Painted cover keyline',
  category: 'slash',
  kind: 'trace',
  objects: [],
  use: 'A thick inked line races across the screen and closes round a hero while halftone dots and flat colour blocks fill in behind it, like a pulp painted cover: an attack finisher or a hero reveal. Play it on the hero.',
  find: {
    en: ['keyline', 'comic panel', 'halftone', 'pulp cover', 'sword and sorcery', 'ink outline', 'painted cover', 'hero reveal', 'finisher', 'pop art'],
    zh: ['漫画', '网点', '墨线', '描边', '英雄登场', '封面', '必杀'],
  },
  events: ['hit.crit', 'attack.heavy', 'levelup'],
  timing: 'once',
  duration: TOTAL,
  extent: 3,
  extentMax: 5,
  params: {
    size: { default: 1.4, min: 0.9, max: 2.2, about: 'Radius of the loop the keyline draws round the hero, in units.' },
    weight: { default: 0.16, min: 0.07, max: 0.34, about: 'Thickness of the inked keyline in units: a fine pen line to a heavy brush outline.' },
    wipeTime: { default: 0.28, min: 0.12, max: 0.5, about: 'Seconds the keyline takes to race in and close: short is a snap, long a drawn-out sweep.' },
    depth: { default: 0.6, min: 0, max: 1, about: 'How much the halftone dots swell toward the keyline and shrink toward the middle; 0 for even dots.' },
    density: { default: 5, min: 3, max: 9, about: 'Halftone dots per unit: coarse pop-art dots to a fine screen.' },
    blocks: { default: 3, min: 1, max: 4, about: 'How many flat colour blocks drop in behind the outline. Rounded to a whole number.' },
    tilt: { default: 0.3, min: -0.8, max: 0.8, about: 'Angle the loop is turned at in radians; 0 is level, negative leans it the other way.' },
    squash: { default: 0.75, min: 0.5, max: 1.3, about: 'Height of the loop against its width: under 1 a wide ellipse, over 1 a tall one.' },
    wobble: { default: 0.04, min: 0, max: 0.1, about: 'How unsteady the hand drawing the keyline is; 0 for a clean oval.' },
    hold: { default: 0.25, min: 0.1, max: 0.4, about: 'Seconds the finished panel stays before it is wiped away.' },
  },
  variants: {
    noir: {
      about: 'A hard-boiled pulp panel: a heavy keyline, coarse dots and two cold blocks.',
      colors: ['#3b6fd8', '#1a2c6b', '#d8e2ff'], params: { weight: 0.3, density: 4, blocks: 2, depth: 0.9 },
    },
    crimson: {
      about: 'A crimson-and-gold cover: warm blocks, a tall loop and a fine halftone screen.',
      colors: ['#e0262b', '#ffb52e', '#fff1c4'], params: { squash: 1.1, density: 8, blocks: 4 },
    },
    quick: {
      about: 'A fast finisher: a snappy, narrow loop that is gone almost at once.',
      speed: 1.5, params: { wipeTime: 0.14, hold: 0.1, weight: 0.12, squash: 0.55 },
    },
    paintedStripes: {
      about: 'Three bright painted stripes slide into place one after another, then shrink away.',
      colors: ['#ff3265', '#ffb415', '#04bfcf'], speed: 0.85, scale: 1.25, glow: 0, intensity: 2,
      params: { size: 2.2, blocks: 3, squash: 0.82, tilt: -0.1, wipeTime: 0.14, hold: 0.24 },
      parts: { keyline: { off: true }, dots: { off: true }, glint: { off: true }, light: { off: true } },
    },
    bare: {
      about: 'Just the inked outline and flat colour: no halftone dots and no glint.',
      parts: { dots: { off: true }, glint: { off: true } }, params: { weight: 0.22, blocks: 2 },
    },
  },
  source: 'sword-and-sorcery/keyline-wipe',
  build(fx) {
    cover(fx, false);
  },
  reduced(fx) {
    cover(fx, true);
  },
});

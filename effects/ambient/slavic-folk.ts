import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { eggShell } from '../../shapes/ambient-egg.ts';

const DURATION = 2;
const UP = Math.PI / 2;
// The pen is lifted and the work fades over this last stretch of the effect, in seconds.
const END = 0.25;
// Where the work starts, in seconds: the egg is there first.
const START = 0.1;
// A disc of radius 0.42 inside its quad keeps its bloom clear of the quad's edge: a size is scaled by this to draw the radius wanted.
const K = 0.8 / 0.42;
// Egg proportions shared by the 2D outline and the turned 3D shell (stands on y = 0).
const EGG_W = 0.95;
const EGG_H = 1.25;
const EGG_TAPER = 0.16;
const EGG_PROFILE: readonly (readonly [number, number])[] = Array.from({ length: 13 }, (_, i) => {
  const t = -Math.cos((i / 12) * Math.PI);
  const r = i === 0 || i === 12 ? 0 : Math.sqrt(Math.max(0, 1 - t * t)) * EGG_W * (1 - EGG_TAPER * t);
  return [r, (t + 1) * EGG_H] as const;
});
const EGG_SOLID = { kind: 'lathe', profile: EGG_PROFILE, segments: 24 } as const;

export default defineEffect({
  id: 'ambient.slavic-folk',
  title: 'Slavic Folk Traditions',
  category: 'ambient',
  use: 'A craft moment: a wax pen draws a fine line across an egg, glows while the wax is hot and leaves a hard bead. Play it on the egg or object being decorated, when a stroke of the work is made.',
  find: {
    en: ['wax line', 'pysanka', 'egg decorating', 'kistka', 'wax pen', 'folk craft', 'drawing line', 'batik', 'beeswax'],
    zh: ['蜡线', '彩蛋', '写蜡', '手工描线', '复活节彩蛋', '蜂蜡', '民俗工艺'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0, 1.45],
  extentMax: 3,
  params: {
    span: { default: 0.85, min: 0.4, max: 1, about: 'How far the line reaches across the egg, as a share of its width.' },
    waves: { default: 2, min: 1, max: 4, about: 'Waves in the line as it crosses. Rounded to a whole number.' },
    wave: { default: 0.2, min: 0.04, max: 0.4, about: 'How tall the waves stand, as a share of the egg\'s height.' },
    width: { default: 0.11, min: 0.05, max: 0.3, about: 'Width of the wax line in units.' },
    heat: { default: 1, min: 0.4, max: 2, about: 'Pen temperature: how long the wax glows hot behind the nib and how bright the nib burns.' },
    draw: { default: 0.9, min: 0.5, max: 1.2, about: 'Seconds the pen takes to cross the egg.' },
    beads: { default: 4, min: 0, max: 8, about: 'Small beads of hardened wax left along the line, besides the one at its end; 0 for only the end bead. Rounded to a whole number.' },
    wisps: { default: 12, min: 0, max: 30, about: 'Wisps of warm vapour rising from the hot wax; 0 for none.' },
    egg: { default: 1, min: 0.7, max: 1.5, about: 'Size of the egg shell outline, as a share of the usual.' },
  },
  variants: {
    hot: {
      about: 'A very hot pen: a long bright glow behind a blazing nib and plenty of vapour, drawing fast.',
      colors: ['#ff7a1a', '#ff3b30', '#ffd27a', '#fff2cf'], params: { heat: 2, wisps: 28, draw: 0.6, width: 0.14 },
    },
    fine: {
      about: 'Fine lacework: a hair-thin wax line with many small waves and beads, drawn slowly in cool white and blue.',
      colors: ['#3a6fe8', '#8a5cf0', '#e8f0ff', '#ffffff'], params: { width: 0.06, waves: 4, wave: 0.12, beads: 8, draw: 1.2, heat: 0.6, wisps: 4 },
    },
    bold: {
      about: 'A bold folk stroke: one thick swinging line in red and black ink colours with a few big beads.',
      colors: ['#d62828', '#f7ecd2', '#2a2a2a', '#ffffff'], params: { width: 0.28, waves: 1, wave: 0.35, beads: 3, egg: 1.2, wisps: 6 },
    },
    gold: {
      about: 'Golden wax: a warm amber line on a smaller egg, glowing softly as it sets.',
      colors: ['#ffc83a', '#ff9f1c', '#fff0b0'], particleSize: 1.2, params: { heat: 1.4, egg: 0.8, width: 0.15 },
    },
  },
  source: 'slavic-folk/kistka-line-draw',
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const egg = fx.p.egg;
    const halfw = EGG_W * egg;
    const halfh = EGG_H * egg;
    const waves = Math.round(fx.p.waves);
    const nBeads = Math.round(fx.p.beads);
    const draw = fx.p.draw;
    const heat = fx.p.heat;
    const lineW = Math.max(fx.p.width * Math.sqrt(chunk), pix ? 0.13 : 0);
    const room = 0.3;
    const LIVE = DURATION - START - 0.05;
    // The wax line's path across the front curve of the standing egg at s from 0 to 1, in units.
    const pathRel = (s: number): [number, number] => [
      (s - 0.5) * 2 * fx.p.span * halfw * 0.92,
      -0.05 * halfh + fx.p.wave * halfh * Math.sin(waves * Math.PI * 2 * s),
    ];
    const path = (s: number): [number, number] => {
      const [x, yRel] = pathRel(s);
      return [x, halfh + yRel];
    };
    const zOnEgg = (x: number, yRel: number, lift: number): number => {
      const sx = Math.max(halfw * (1 - EGG_TAPER * yRel / halfh), 0.05);
      const ey = yRel / halfh;
      const surfR = sx * Math.sqrt(Math.max(0, 1 - ey * ey));
      return Math.sqrt(Math.max(0, surfR * surfR - x * x)) + lift;
    };
    const path3 = (s: number, lift = 0.045): [number, number, number] => {
      const [x, yRel] = pathRel(s);
      return [x, halfh + yRel, zOnEgg(x, yRel, lift)];
    };
    const zOf = (s: number, lift: number): number => {
      const [x, yRel] = pathRel(s);
      return zOnEgg(x, yRel, lift);
    };
    // Where the pen is after t seconds of drawing: it moves at an even pace.
    const at = (t: number): number => Math.min(1, Math.max(0, t / draw));
    const penPos = (u: number, lift: number): [number, number, number] => path3(at(u * draw), lift);
    // The line holds, then thins away at the end so nothing is left over.
    const ending = (u: number): number => {
      const t = u * LIVE;
      return t > LIVE - END ? Math.max(0, 1 - (t - (LIVE - END)) / END) : 1;
    };
    // The egg: a turned solid in 3D standing on the floor, with the original outline kept for flat views.
    const shellGrow = keys([0, 0], [0.04, 1], [0.9, 1], [0.975, 0]);
    fx.mesh({
      name: 'shell', geometry: EGG_SOLID, size: flat ? (u) => egg * shellGrow(u) : egg, pos: [0, 0, 0],
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.28,
      alpha: flat ? 1 : keys([0, 0], [0.04, 0.45], [0.9, 0.45], [0.975, 0]),
      fallback: {
        shape: eggShell,
        spec: {
          name: 'shell', pos: [0, halfh], size: [halfw + room, halfh + room], color: 'secondary', color2: 'accent', glow: 1,
          alpha: keys([0, 0], [0.04, 1], [0.9, 1], [0.975, 0]),
          p: { halfw, halfh, width: Math.max(0.06 * Math.sqrt(chunk) * (soft ? 2.4 : 1), pix ? 0.11 : 0), taper: EGG_TAPER },
        },
      },
    });
    // Two closed accent rim bands wrapping around the egg to frame the wax stroke.
    const bandPath = (yFrac: number) => {
      const yRel = yFrac * halfh;
      const sx = Math.max(halfw * (1 - EGG_TAPER * yFrac), 0.05);
      const r = sx * Math.sqrt(Math.max(0, 1 - yFrac * yFrac)) + 0.035;
      return (s: number, u: number): [number, number, number] => {
        const k = flat ? shellGrow(u) : 1;
        const ang = s * Math.PI * 2;
        return [r * k * Math.sin(ang), (halfh + yRel) * k, r * k * Math.cos(ang)];
      };
    };
    const bandW = Math.max(0.15 * egg * Math.sqrt(chunk), pix ? 0.15 : 0);
    for (const yFrac of [0.5, -0.58]) {
      fx.ribbon({
        name: 'shell', dur: DURATION, path: bandPath(yFrac), segments: 32,
        width: (u) => bandW * shellGrow(u), taper: () => 1,
        color: 'accent', alpha: flat ? 1 : keys([0, 0], [0.04, 0.85], [0.9, 0.85], [0.975, 0]), glow: 0.7,
      });
    }

    // The wax line, hot and bright where the pen is and cooling to its settled colour behind.
    fx.ribbon({
      name: 'line', at: START, dur: LIVE, path: (s) => path3(s, 0.045), head: (u) => at(u * LIVE), tail: 0, segments: 48,
      width: (u) => lineW * ending(u), taper: (s) => Math.min(1, 0.45 + 2.2 * s),
      color: ['secondary', 'primary', 'core'], glow: 0.8,
    });

    // The glow just behind the nib: the stretch of wax that has not yet cooled. Hotter pens leave a longer one.
    const hotLen = 0.1 * heat;
    fx.ribbon({
      name: 'heat', at: START, dur: draw + 0.2, path: (s) => path3(s, 0.06), head: (u) => at(u * (draw + 0.2)),
      tail: (u) => Math.max(0, at(u * (draw + 0.2)) - hotLen * (1 - Math.max(0, (u * (draw + 0.2) - draw) / 0.2))), segments: 24,
      width: (u) => lineW * (1.5 + 0.4 * heat) * (1 - ease.in(Math.max(0, (u * (draw + 0.2) - draw) / 0.2))),
      taper: (s) => 0.3 + 0.7 * s, color: ['accent', 'core'], glow: 1,
    });

    // The nib: a soft glow where soft light is drawn, always a small bright head.
    if (soft) {
      fx.shape(glow, {
        name: 'nib', at: START, dur: draw, pos: (u) => penPos(u, 0.075), size: 0.32 + 0.18 * heat, color: 'accent', color2: 'core', glow: 1,
        alpha: keys([0, 0.8], [0.9, 0.8], [1, 0]), p: { power: 1.6 },
      });
    }
    fx.shape(disc, {
      name: 'nib', at: START, dur: draw, pos: (u) => penPos(u, 0.085), size: keys([0, 0.1 * K], [0.85, 0.1 * K], [1, 0]), color: 'core', color2: 'accent', glow: 0.8, p: { radius: 0.42, hole: -0.1, bloom: 0.5 },
    });

    // Beads of hardened wax left behind the pen, and a larger one where the line ends.
    const bead = (s: number, size: number, tag: number): void => {
      const born = START + s * draw + 0.04;
      const dur = DURATION - 0.05 - born;
      const jitter = fx.rand.range(0.94, 1.06);
      fx.shape(disc, {
        name: 'beads', at: born, dur, pos: path3(s, 0.07), size: (u) => {
          const t = u * dur;
          const pop = t < 0.15 ? 1 + 0.5 * Math.sin((t / 0.15) * Math.PI) * heat * 0.6 : 1;
          const left = (dur - t) / END;
          const out = left < 1 ? (left < 0.3 ? 0 : (left - 0.3) / 0.7) : 1;
          return K * size * jitter * (t < 0.04 ? t / 0.04 : pop) * out + tag * 0;
        },
        color: 'primary', color2: 'core', glow: 0.6, p: { radius: 0.42, hole: -0.1, bloom: 0.45 },
      });
    };
    for (let i = 0; i < nBeads; i++) bead((i + 1) / (nBeads + 1), (0.07 + 0.01 * (i % 2)) * Math.max(1, lineW / 0.11) * Math.sqrt(chunk), i);
    bead(1, 0.14 * Math.max(1, lineW / 0.11) * Math.sqrt(chunk), 99);

    // Vapour rises from the hot wax at six points along the stroke.
    const WISP_AT = 6;
    const wispRole: Role | readonly Role[] = ['core', 'primary'];
    for (let i = 0; i < WISP_AT; i++) {
      const s = (i + 0.5) / WISP_AT;
      const baseZ = zOf(s, 0.06);
      fx.sprites({
        name: 'wisps', sprite: 'puff', at: START + s * draw, count: (fx.p.wisps * n) / WISP_AT, emit: 0.12, life: [0.5, 0.9],
        from: { shape: 'disc', r: 0.06, at: path(s) }, depthOffset: (p) => baseZ + (p.r[3] - 0.5) * 0.35 * p.u,
        dir: UP, spread: 0.5, speed: [0.3, 0.7], gravity: -0.7, drag: 0.8,
        wobble: { amp: 0.08, freq: 1.4 }, size: flat ? [0.06, 0.1] : [0.07, 0.14],
        sizeOver: flat ? keys([0, 0.5], [0.3, 1], [0.75, 0.8], [0.9, 0]) : ramp(0.5, 1.4, ease.out),
        alpha: 0.55, alphaOver: flat ? undefined : fade(0.2, 0.5), color: wispRole, glow: 0.6,
      });
    }

    // A last glint where the wax sets at the end of the line.
    const endZ = zOf(1, 0.07);
    fx.sprites({
      name: 'glints', sprite: 'flare', at: START + draw, count: 4 * n, emit: 0.05, life: [0.3, 0.5],
      from: { shape: 'disc', r: 0.1, at: path(1) }, depthOffset: (p) => endZ + (p.r[3] - 0.5) * 0.5 * p.u,
      speed: [0.5, 1.4], drag: 3, size: [0.08, 0.14], sizeOver: flat ? keys([0, 0.6], [0.3, 1], [0.8, 0.5], [0.81, 0]) : bump(0.25),
      color: ['core', 'accent'], glow: 1,
    });

    fx.light({ name: 'light', at: START, dur: draw + 0.4, pos: [0, halfh], color: 'accent', intensity: bump(0.4), radius: 2.5 + egg });
    fx.sound('sparkle', { at: START, pitch: 1.3, volume: 0.3 });
    fx.sound('pop', { at: START + draw, pitch: 1.5, volume: 0.35 });
  },
});

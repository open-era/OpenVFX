import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mailEnvelope, mailLetter } from '../../shapes/ambient-mail.ts';

// Seconds in all.
const DUR = 2.8;
// When the envelope appears, when the letter starts to slide in and how long it takes, when the flap starts to close.
const POP = 0.25;
const SLIDE_AT = 0.25;
const SLIDE = 0.7;
const CLOSE_AT = 1.05;
// When the whole thing shrinks away at the end, and how long that takes.
const LEAVE_AT = 2.35;
const LEAVE = 0.4;
// Half-size of the envelope in units at size 1.
const W0 = 0.9;
const H0 = 0.55;

const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));

export default defineEffect({
  id: 'ambient.mail',
  title: 'Posted letter',
  category: 'ambient',
  kind: 'peel',
  use: 'A letter is sent: it slides into an envelope, the flap folds shut and its tab tucks in under a wax seal. Play it where the message is posted, or over a mailbox or inbox icon.',
  find: {
    en: ['letter', 'send mail', 'envelope', 'post a letter', 'mail sent', 'message sent', 'seal envelope', 'parcel post', 'send message'],
    zh: ['寄信', '信封', '发送邮件', '封信', '邮件已发送', '火漆封印'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DUR,
  // The letter starts a full sheet above the envelope's open flap; the envelope itself is 1.8 units wide.
  extent: 1.7,
  center: [0, 0.7],
  extentMax: 2.8,
  params: {
    size: { default: 1, min: 0.7, max: 1.5, about: 'Size of the envelope and its letter; 1 is an envelope 1.8 units wide.' },
    folds: { default: 2, min: 0, max: 3, about: 'Creases across the letter where it was folded; 0 for a flat sheet. Rounded to a whole number.' },
    lines: { default: 4, min: 0, max: 6, about: 'Lines of writing on the letter; 0 for a blank sheet. Rounded to a whole number.' },
    tuck: { default: 1, min: 0.6, max: 2, about: 'How briskly the flap folds down and its tab tucks in: 0.6 is slow and careful, 2 is quick.' },
    paper: { default: 1, min: 0.4, max: 3, about: 'Thickness of the paper edges, as a share of the usual: 0.4 is tissue, 3 is card.' },
    tilt: { default: -4, min: -20, max: 20, about: 'How far the envelope is turned, in degrees; negative leans it to the left.' },
    rustle: { default: 10, min: 0, max: 30, about: 'Specks of paper dust shaken loose as the letter slides in; 0 for none.' },
    glint: { default: 8, min: 0, max: 16, about: 'Sparks that fly when the seal is pressed on; 0 for none.' },
  },
  variants: {
    parcel: {
      about: 'A brown paper parcel: a big, heavy envelope of thick card with a plain letter and no sparks.',
      colors: ['#c89a62', '#6b4520', '#f1e0c0', '#8a3a1a'], params: { size: 1.4, paper: 3, folds: 0, lines: 2, glint: 0, tilt: 0 },
    },
    royal: {
      about: 'A royal dispatch: a deep blue envelope with a gold seal, a densely written letter and a shower of sparks.',
      colors: ['#2a3f9e', '#10195a', '#ffd34a', '#fff4d0'], params: { lines: 6, folds: 3, glint: 16, paper: 1.6 },
    },
    swift: {
      about: 'A quick express post: a small envelope tilted on its side, sealed in an instant.',
      params: { size: 0.8, tuck: 2, tilt: 14, rustle: 18, folds: 1 }, speed: 1.3,
    },
    love: {
      about: 'A love letter: a pink envelope with a red seal, a lightly tilted card and a burst of sparkles.',
      colors: ['#ff7aa8', '#b3205a', '#ff2d55', '#fff0f4'], params: { glint: 14, tilt: 8, lines: 3, folds: 1 },
    },
  },
  build(fx) {
    const k = fx.intensity;
    const S = fx.p.size;
    const W = W0 * S;
    const H = H0 * S;
    const cy = -0.1 * H;
    const LW = 0.7 * S;
    const LH = 0.24 * S;
    const th = (fx.p.tilt * Math.PI) / 180;
    // Turns a point about the envelope's middle by the tilt.
    const turn = (x: number, y: number): Vec2 => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
    const closeDur = 0.5 / fx.p.tuck;
    const closeEnd = CLOSE_AT + closeDur;
    const tuckEnd = closeEnd + 0.25 / fx.p.tuck;
    const sealAt = tuckEnd - 0.05;
    const paper = 0.035 * fx.p.paper * S * Math.sqrt(fx.look.chunk);

    // The whole thing pops in with a little overshoot and shrinks away at the end: every size below is scaled by it, so
    // the drawing keeps its proportions.
    const grow: Curve = (u) => {
      const t = u * DUR;
      return Math.max(0.002, (0.2 + 0.8 * ease.outBack(clamp(t / POP))) * (1 - ease.in(clamp((t - LEAVE_AT) / LEAVE))));
    };
    const fold: Curve = (u) => ease.inOut(clamp((u * DUR - CLOSE_AT) / closeDur));
    const tuck: Curve = (u) => ease.out(clamp((u * DUR - closeEnd) / (tuckEnd - closeEnd)));
    // An envelope part's quad reaches from the bottom edge to a full pocket height over the open flap's tip.
    const oy = 0.62 * H;
    const thick = (0.056 + 0.012 * fx.p.paper) * S;
    const flapOuter = thick + 0.054 * S;
    const sealTip = thick + 0.114 * S;
    const part = (n: number, name: string, z: number, trim: number, extra: Record<string, Curve>): void => {
      fx.shape(mailEnvelope, {
        name, facing: 'upright',
        pos: (u) => { const g = grow(u); const [px, py] = turn(0, oy * g); return [px, py, z * g]; },
        rot: th, size: [(u) => 1.2 * W * grow(u), (u) => 1.8 * H * grow(u)],
        color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
        p: { part: n, w: (u) => W * grow(u), h: (u) => H * grow(u), oy: (u) => oy * grow(u), paper: (u) => paper * grow(u), trim, ...extra },
      });
    };

    // From the back to the front: a thick envelope back wall, the open flap hinged behind the slot, the cardstock
    // letter sliding down inside the hollow cavity, a thick front pocket, and the closed flap lying proud over it.
    part(0, 'envelope', -thick, 1, {});
    part(0, 'envelope', -0.5 * thick, 0, {});
    part(2, 'flap', -0.82 * thick, 1, { fold });
    part(2, 'flap', -0.48 * thick, 0, { fold });
    // The letter slides down into the pocket from above.
    const y0 = H + 0.15 + LH;
    const y1 = cy - LH + 0.01 * S;
    const slide: Curve = (u) => y0 + (y1 - y0) * ease.inOut(clamp((u * DUR - SLIDE_AT) / SLIDE));
    for (const [lz, trim] of [[-0.012 * S, 1], [0.012 * S, 0]] as const) {
      fx.shape(mailLetter, {
        name: 'letter', facing: 'upright',
        pos: (u) => { const g = grow(u); const [px, py] = turn(0, slide(u) * g); return [px, py, lz * g]; },
        rot: th, size: [(u) => (LW + 0.08) * grow(u), (u) => (LH + 0.08) * grow(u)],
        color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
        p: { w: (u) => LW * grow(u), h: (u) => LH * grow(u), lines: Math.round(fx.p.lines), folds: Math.round(fx.p.folds), trim },
      });
    }
    part(1, 'envelope', 0.42 * thick, 1, {});
    part(1, 'envelope', 0.72 * thick, 1, {});
    part(1, 'envelope', thick, 0, {});
    part(3, 'flap', thick + 0.026 * S, 1, { fold, tuck });
    part(3, 'flap', flapOuter, 0, { fold, tuck });

    // The wax seal protrudes out in front of the closed flap as a beveled stamped button.
    const sealPos = turn(0, cy);
    for (const [sz, sc, glow] of [[thick + 0.082 * S, 0.15, 0], [sealTip, 0.128, 0.5]] as const) {
      fx.shape(disc, {
        name: 'seal', facing: 'upright',
        pos: (u) => { const g = grow(u); return [sealPos[0] * g, sealPos[1] * g, sz * g]; },
        size: (u) => sc * S * ease.outBack(clamp((u * DUR - sealAt) / 0.22)) * grow(u),
        color: 'accent', color2: 'core', glow, p: { radius: 0.62, bloom: 0.3 },
      });
    }

    // Paper dust shaken loose along the top edge as the letter slides, and sparks where the seal lands.
    const top = turn(0, H);
    const spread = fx.rand.range(0.85, 1.15);
    fx.sprites({
      name: 'dust', sprite: 'mote', at: SLIDE_AT, count: fx.p.rustle * k, emit: SLIDE, life: [0.5, 0.9],
      depthOffset: (p) => (p.r[3]! - 0.5) * spread * (0.24 + p.u * 0.65),
      from: { shape: 'box', w: 1.5 * W, h: 0.06, at: top }, dir: Math.PI / 2, spread: 1.6, speed: [0.2, 0.8], gravity: 0.8, drag: 0.6,
      size: [0.03, 0.06], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.6,
    });
    fx.sprites({
      name: 'seal', sprite: 'spark', at: sealAt, count: fx.p.glint * k, emit: 0.04, life: [0.25, 0.5],
      depthOffset: (p) => sealTip + (p.r[3]! - 0.15) * spread * (0.14 + p.u * 0.8),
      from: { shape: 'point', at: sealPos }, speed: [1.5, 3.5], drag: 5, size: [0.035, 0.07], aspect: [2, 4], rot: 'velocity',
      sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: ['core', 'accent', 'primary'], glow: 1,
    });
    fx.sound('sweep', { at: SLIDE_AT, volume: 0.45 });
    fx.sound('pop', { at: sealAt, volume: 0.6 });
  },
});

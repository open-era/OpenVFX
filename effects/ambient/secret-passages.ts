import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bookcase } from '../../shapes/ambient-bookcase.ts';

/** Seconds the whole play takes: 1.8 s is a whole number of drawings at 15 fps (toon) and 12 fps (pixel is within a frame). */
const DUR = 1.8;
// Where the case starts to leave, as a share of the play.
const LEAVE_AT = 0.74;
// The bookcase shape fills 0.92 of its quad; quads are this much bigger so the case keeps its stated size.
const PAD = 1 / 0.92;

export default defineEffect({
  id: 'ambient.secret-passages',
  title: 'Pivoting bookcase',
  category: 'ambient',
  kind: 'jolt',
  objects: ['passage', 'shelf'],
  use: 'A hidden door gives way: play it where a bookcase or a panel in a wall swings open on a hidden hinge, seen from above, at the middle of the doorway.',
  find: {
    en: ['secret door', 'hidden passage', 'pivoting bookcase', 'bookshelf door', 'secret room', 'hidden room', 'swinging wall', 'revolving shelf', 'secret entrance'],
    zh: ['暗门', '密道', '旋转书架', '书架暗门', '隐藏房间', '秘密通道', '机关门'],
  },
  events: ['chest.open', 'achievement'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  center: [0.3, 0.8],
  // Case 2 units long on a hinge at its end, swung to 1.4 rad: its far corner reaches about 4.5 up and the dust and draft add to it; everything at its largest together reaches about 5.
  extentMax: 5.2,
  source: 'secret-passages/pivot-shelf',
  params: {
    length: { default: 1.1, min: 0.6, max: 2, about: 'Half the length of the bookcase, in units; 1.1 is a case about two characters wide.' },
    thickness: { default: 0.28, min: 0.14, max: 0.5, about: 'Half the depth of the bookcase, in units.' },
    swing: { default: 0.9, min: 0.3, max: 1.4, about: 'How far it swings open, in radians: 0.3 a crack, 1.4 nearly square to the wall.' },
    hinge: { default: 0, min: 0, max: 0.5, about: 'Where the hinge is along the case: 0 at one end, 0.5 in the middle, so both halves swing.' },
    swingTime: { default: 0.5, min: 0.2, max: 1.1, about: 'Seconds the case takes to swing: 0.2 a snap, 1.1 a slow groan.' },
    books: { default: 9, min: 4, max: 18, about: 'Books along the case. Rounded to a whole number.' },
    dust: { default: 14, min: 0, max: 36, about: 'Dust shaken loose along the old edge; 0 for none.' },
    draft: { default: 9, min: 0, max: 24, about: 'Streaks of cool air spilling out of the opening; 0 for none.' },
    spill: { default: 1, min: 0.5, max: 2, about: 'How far the cool light from the passage spreads, as a share of the usual reach.' },
  },
  variants: {
    cellar: {
      about: 'A cold cellar door: a blue draft and a pool of pale light, with little dust.',
      colors: ['#6fb7e8', '#27547a', '#bfe6ff', '#eef9ff'], params: { draft: 20, spill: 1.6, dust: 4 },
    },
    vault: {
      about: 'A heavy vault door: a wide, slow swing that shakes a thick curtain of dust loose.',
      speed: 0.75, params: { length: 1.8, thickness: 0.45, swing: 0.55, swingTime: 0.9, dust: 32, books: 14 }, shake: 1.5,
    },
    flung: {
      about: 'Flung open: a fast, wide swing that throws a gust of air and stirs up little dust.',
      params: { swingTime: 0.2, swing: 1.3, draft: 22, dust: 8 }, shake: 1.2,
    },
    panel: {
      about: 'A narrow wall panel on a centre hinge: both halves turn at once, with no books.',
      scale: 0.8, params: { length: 0.8, thickness: 0.2, hinge: 0.5, swing: 1.2, books: 4, dust: 6 },
    },
    candle: {
      about: 'A warm passage lit by candles: golden light spilling a long way out of a half-open case.',
      colors: ['#e8a83c', '#6b3b18', '#ffd98a', '#fff1c9'], params: { swing: 0.6, spill: 2, draft: 3 },
    },
  },
  build(fx) {
    const L = fx.p.length;
    const W = fx.p.thickness;
    const n = fx.intensity;
    const swing = fx.p.swing;
    const swingTime = fx.p.swingTime;
    const hinge = fx.p.hinge;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // The hinge sits at px along the case's length; the case's middle is d from it and swings round it.
    const px = -L + 2 * L * hinge;
    const d = -px;
    // The swing, as a share of its full angle, over seconds: it leans in, overshoots a hair and settles.
    const turn = (t: number): number => ease.outBack(Math.min(1, t / swingTime));
    const angle = (u: number): number => swing * turn(u * DUR);
    // The case, and everything with it, leaves at the end: a fade, or in a flat style the core shrinks it.
    const leave = (u: number): number => 1 - ease.inOut(Math.min(1, Math.max(0, (u - LEAVE_AT) / (1 - LEAVE_AT))));
    const lit = keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]);

    // The opening it leaves: a dark slab where the case stood, deeper toward the middle.
    fx.shape(bookcase, {
      name: 'passage', space: 'ground', size: [L * PAD, W * PAD], color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, alpha: leave,
      p: { spines: 0, round: 0.1, shade: 0.9, depth: 0.7 },
    });

    // The cool light spilling out across the floor beside the opening: a soft pool, or in flat styles a plain lit strip.
    if (soft) {
      fx.shape(glow, {
        name: 'spill', space: 'ground', pos: [0.4 * L, 0.3 * L * fx.p.spill + 0.2], size: [1.3 * (0.6 + 0.5 * L) * fx.p.spill, 0.65 * (0.6 + 0.5 * L) * fx.p.spill], color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.5 * leave(u) * lit(u) * Math.min(1, angle(u) / 0.25), p: { power: 1.5 },
      });
    } else {
      fx.shape(bookcase, {
        name: 'spill', space: 'ground', pos: [0.5 * L, W + 0.3 + 0.2 * fx.p.spill], size: [L * (0.2 + 0.3 * fx.p.spill), 0.07 * fx.p.spill + 0.05], color: 'accent', color2: 'accent', color3: 'accent',
        glow: 0, alpha: leave, p: { spines: 0, round: 0.4, shade: 0, depth: 0 },
      });
    }

    // The case: a frame with books along it, turning on its hinge. It shows over the opening from the first frame.
    fx.shape(bookcase, {
      name: 'shelf', space: 'ground', size: [L * PAD, W * PAD], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1, alpha: leave,
      pos: (u) => [px + d * Math.cos(angle(u)), d * Math.sin(angle(u))], rot: angle,
      p: { spines: Math.round(fx.p.books), band: 0.6, round: 0.12 * chunk, shade: 0, depth: 0 },
    });

    // The hinge: a small bright pin the case turns on, drawn only where it can be seen.
    fx.shape(glow, {
      name: 'hinge', space: 'ground', pos: [px, 0], size: [0.18 * chunk + 0.05, 0.18 * chunk + 0.05], color: 'core', color2: 'primary', glow: 1,
      alpha: (u) => leave(u) * (soft ? 0.9 : 1), p: { power: 1 },
    });

    // Dust shaken loose along the old edge, dropping. Gravity is the game's: a top-down game with none leaves it hanging.
    if (fx.p.dust > 0) {
      fx.sprites({
        name: 'dust', sprite: 'mote', at: 0.04, count: fx.p.dust * n, emit: 0.5, life: [0.5, 0.9],
        from: { shape: 'line', from: [-L, W * 0.5], to: [L, W * 0.5] }, speed: [0, 0.35], spread: 6.28, gravity: 1.3, drag: 1.2,
        size: [0.04, 0.09], sizeOver: pix ? keys([0, 0.5], [0.2, 1], [1, 0]) : bump(0.25), alphaOver: pix ? undefined : fade(0.15, 0.5),
        color: ['primary', 'secondary'], glow: 0,
      });
    }

    // A cool draft: thin streaks of air pouring out of the opening and across the floor.
    if (fx.p.draft > 0) {
      fx.sprites({
        name: 'draft', sprite: 'spark', at: swingTime * 0.2, count: fx.p.draft * n, emit: 0.5, life: [0.5, 0.9],
        from: { shape: 'line', from: [-L * 0.8, -0.1], to: [L * 0.8, -0.1] }, dir: 0, spread: 0.25, speed: [1.2, 2.6], drag: 1.6,
        size: [0.05, 0.08], aspect: [4, 8], sizeOver: ramp(1, 0.2), alphaOver: pix ? undefined : fade(0.2, 0.6), color: ['core', 'accent'], glow: 0.8,
      });
    }

    fx.light({ name: 'light', at: swingTime * 0.15, dur: 1.2, pos: [0.4 * L, 0.3], color: 'accent', intensity: keys([0, 0], [0.15, 0.8], [1, 0]), radius: 2.4 * L * fx.p.spill + 0.6 });
    fx.feel({ shake: 0.04 });
    fx.sound('sweep', { pitch: 0.55, volume: 0.7 });
    fx.sound('pop', { at: swingTime, pitch: 0.5, volume: 0.5 });
  },
});

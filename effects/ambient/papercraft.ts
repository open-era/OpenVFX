import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { paperCrane, paperCreases } from '../../shapes/ambient-origami.ts';

// Seconds the whole play takes: the sheet lands, its creases snap, the crane forms, sways and settles, then folds away.
const DURATION = 3.6;
// The sheet pops in over this long.
const POP = 0.3;
// The crane is gone this long before the end, so the last drawings (held for a whole step in flat themes) are empty.
const GONE = 0.1;
// It folds away over this long.
const FOLD_AWAY = 0.35;

export default defineEffect({
  id: 'ambient.papercraft',
  title: 'Paper crane',
  category: 'ambient',
  kind: 'peel',
  objects: ['paper'],
  use: 'A paper world coming to life, or a craft, a message or a charm being made: a flat square folds itself into a crane. Play it where the crane should stand.',
  find: {
    en: ['paper crane', 'origami', 'papercraft', 'folding paper', 'paper bird', 'crane fold', 'paper fold', 'paper world'],
    zh: ['纸鹤', '折纸', '千纸鹤', '纸艺', '折叠', '手工纸'],
  },
  events: ['ui.confirm', 'level.complete'],
  source: 'papercraft/crane-collapse',
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  center: [0, 0.5],
  extentMax: 3.3,
  params: {
    collapseSpeed: { default: 1, min: 0.6, max: 2, about: 'How fast the creases snap and the crane folds: 0.6 slow and careful, 2 quick.' },
    wingSpread: { default: 1, min: 0.3, max: 1.3, about: 'How far the wings reach: 0.3 tucked, 1.3 wide open.' },
    neckLength: { default: 1, min: 0.5, max: 1.5, about: 'Length of the crane\'s neck.' },
    tailLength: { default: 1, min: 0.5, max: 1.5, about: 'Length of the crane\'s tail.' },
    paperSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the sheet and the crane, as a share of the usual size.' },
    creaseGlow: { default: 1, min: 0.2, max: 1.5, about: 'How brightly a crease flashes as it snaps.' },
    sway: { default: 1, min: 0, max: 2, about: 'How much the crane rocks as it settles on its tail; 0 holds it still.' },
    snaps: { default: 8, min: 0, max: 24, about: 'Sparks that pop as each crease snaps; 0 for none.' },
    scraps: { default: 8, min: 0, max: 30, about: 'Paper scraps that flutter off as it folds; 0 for none.' },
  },
  variants: {
    gold: {
      about: 'A foil crane: warm gold paper, bright flashing creases and a shower of sparks.',
      colors: ['#ffcf4a', '#b8860b', '#ffe9a0', '#ffffff'], params: { creaseGlow: 1.5, snaps: 20, scraps: 14 },
    },
    mini: {
      about: 'A tiny, quick crane: a small sheet that folds fast with hardly any scraps.',
      params: { paperSize: 0.6, collapseSpeed: 1.8, scraps: 2, snaps: 3, sway: 0.5 },
    },
    grand: {
      about: 'A great crane: a long neck and tail, wide wings and a slow, deliberate fold.',
      params: { paperSize: 1.6, neckLength: 1.4, tailLength: 1.4, wingSpread: 1.3, collapseSpeed: 0.7, sway: 1.5 },
    },
    tucked: {
      about: 'A shy little crane with its wings held close and a short neck, still as it settles.',
      params: { wingSpread: 0.4, neckLength: 0.6, tailLength: 0.6, sway: 0, scraps: 3 },
    },
    unfold: {
      about: 'A finished crane unfolds its wings, neck and tail back into the flat square sheet, the fold played in reverse.',
      reverse: true,
    },
  },
  build(fx) {
    const Q = 1.2 * fx.p.paperSize;
    const n = fx.intensity;
    const pix = fx.look.theme.pixel > 0;
    const speed = fx.p.collapseSpeed;
    const sway = fx.p.sway;

    // Seconds into the play from a layer's age over the whole play.
    const sec = (u: number): number => u * DURATION;
    // Fold time: the creases and folds run on this clock, which collapseSpeed speeds up or slows down.
    const fold = (u: number): number => sec(u) * speed;
    const stage = (a: number, b: number, e: (x: number) => number = ease.smooth) => (u: number): number =>
      e(Math.min(1, Math.max(0, (fold(u) - a) / (b - a))));

    // The sheet pops in solid and folds away solid: a fade is a ghost in the flat themes.
    const scale = (u: number): number => {
      const t = sec(u);
      if (t < POP) return 0.4 + 0.6 * ease.outBack(Math.max(0, t) / POP);
      const end = DURATION - GONE - FOLD_AWAY;
      if (t > end) return Math.max(0, 1 - ease.in((t - end) / FOLD_AWAY));
      return 1;
    };
    const quad = (u: number): number => Q * scale(u);
    const size = [quad, quad] as const;
    const at: [number, number] = [0, 0.3 * Q];
    // After the wings settle the crane rocks on its tail and comes to rest.
    const tilt = (u: number): number => {
      const s = fold(u) - 1.7;
      return s <= 0 ? 0 : sway * 0.1 * Math.exp(-2.6 * s) * Math.sin(13 * s);
    };
    const shared = {
      fold: stage(0.5, 1.0),
      tilt,
    };

    // ---- a ground shadow under the crane
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, 0], size: [(u) => 0.48 * Q * scale(u), (u) => 0.28 * Q * scale(u)], color: 'secondary', color2: 'secondary', alpha: 0.28,
      p: { radius: 0.7, bloom: 0 },
    });

    // ---- the paper: folded body inflates in depth while the wings flare outward in a V dihedral
    const bodyFold = stage(0.5, 1.0);
    const cy = (u: number): number => (0.3 + 0.3 * (1 - bodyFold(u))) * Q * scale(u);
    const bodyD = (u: number): number => (0.01 + 0.042 * bodyFold(u)) * Q * scale(u);
    const wingAnchor = (u: number): number => bodyD(u) + 0.018 * Q * scale(u);
    const paperP = {
      ...shared,
      neck: stage(0.85, 1.45, ease.outBack),
      tail: stage(0.85, 1.25, ease.out),
      wing: stage(1.2, 1.8, ease.outBack),
      neckLen: fx.p.neckLength, tailLen: fx.p.tailLength, spread: fx.p.wingSpread,
    };
    const drawPaper = (part: number, facing: 'upright' | readonly [number, number, number], z: (u: number) => number, glow: number): void => {
      fx.shape(paperCrane, {
        name: 'paper', facing, pos: (u) => [at[0], cy(u), z(u)], size,
        color: 'primary', color2: 'secondary', color3: 'accent', glow,
        p: { ...paperP, part },
      });
    };
    drawPaper(1, [0, 0.66, 0.75], (u) => -wingAnchor(u), 0);
    drawPaper(5, 'upright', () => 0, 0);
    drawPaper(2, 'upright', (u) => -bodyD(u), 0);
    drawPaper(2, 'upright', () => 0, 0);
    drawPaper(2, 'upright', bodyD, 0.15);
    drawPaper(3, 'upright', () => 0, 0.15);
    drawPaper(4, [0, -0.66, 0.75], wingAnchor, 0.15);

    // ---- the creases, snapping one after another across both body faces
    const creaseP = { ...shared, snap: (u: number) => 4 * Math.min(1, Math.max(0, (fold(u) - 0.25) / 0.75)), glow: fx.p.creaseGlow };
    fx.shape(paperCreases, {
      name: 'creases', facing: 'upright', pos: (u) => [at[0], cy(u), -bodyD(u) - 0.008 * Q * scale(u)], size,
      color: 'core', color2: 'secondary', glow: 0, p: creaseP,
    });
    fx.shape(paperCreases, {
      name: 'creases', facing: 'upright', pos: (u) => [at[0], cy(u), bodyD(u) + 0.008 * Q * scale(u)], size,
      color: 'core', color2: 'secondary', glow: 0.5, p: creaseP,
    });

    // ---- a spark as each crease snaps, and paper scraps shaken loose as the wings open
    const puffSpread = fx.rand.range(0.85, 1.15);
    for (let i = 0; i < 4; i++) {
      fx.sprites({
        name: 'snaps', sprite: 'spark', at: (0.25 + 0.1875 * (i + 0.5)) / speed, count: (fx.p.snaps / 4) * n, emit: 0.03, life: [0.2, 0.4],
        depthOffset: (p) => (p.r[3]! - 0.5) * puffSpread * (0.35 + p.u * 1.1),
        from: { shape: 'disc', r: 0.3 * Q, at: [0, 0.3 * Q] }, speed: [1.2, 2.8], drag: 3, size: [0.03, 0.06], aspect: [1.5, 3],
        sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.4), color: ['core', 'primary'], glow: 1,
      });
    }
    fx.sprites({
      name: 'scraps', sprite: 'shard', at: 1.2 / speed, count: fx.p.scraps * n, emit: 0.5 / speed, life: [0.9, 1.5],
      depthOffset: (p) => (p.r[3]! - 0.5) * puffSpread * (0.5 + p.u * 1.4),
      from: { shape: 'disc', r: 0.5 * Q, at: [0, 0.35 * Q] }, speed: [0.5, 1.6], gravity: 1.4, drag: 1.2, spin: [-3, 3], rot: [0, 6],
      size: [0.05, 0.09], sizeOver: pix ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 1], [0.7, 0.9], [1, 0.2]), alphaOver: pix ? undefined : fade(0.05, 0.3),
      wobble: { amp: 0.2, freq: 1.5 }, color: 'accent', glow: 0.1,
    });

    fx.sound('sweep', { volume: 0.5 });
    fx.sound('pop', { at: 1.2 / speed, volume: 0.5 });
  },
});

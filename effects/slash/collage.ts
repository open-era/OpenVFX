import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { jawSlabs } from '../../shapes/slash-collage.ts';

type Param = 'reach' | 'seam' | 'shift' | 'tone' | 'rise' | 'height' | 'bow' | 'tear' | 'dots' | 'chips' | 'glue' | 'ooze';

/** When the cut has passed, the second slab starts arriving; the snap is when it lands. All in seconds. */
const PAPER_AT = 0.1;
const PAPER_DUR = 0.74;
/** The share of the paper's life the lower slab takes to slide up into place. */
const ARRIVE = 0.45;
const SNAP_AT = PAPER_AT + PAPER_DUR * ARRIVE;

/**
 * The cut and the pasted slabs. `calm` is the reduced-motion version: the same two slabs and the same stripe, but the
 * second one barely travels, nothing slides sideways, no chips fly and no camera shake.
 */
function collage(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const { reach, seam, height, bow } = fx.p as Record<Param, number>;
  const front = 0.18 * height + seam * 0.35;
  const rise = calm ? fx.p.rise * 0.3 : fx.p.rise;
  const shift = calm ? 0 : fx.p.shift;
  // The quad holds the slabs at full reach, the second slab's whole travel and the slip it makes as it goes.
  const S = Math.max(1.15 * reach, 1.4 * rise + height + 0.35);
  const u = (units: number): number => units / S;
  /** The seam's height at x, in units: the same bow the shape draws. */
  const jaw = (x: number): number => bow * height * ((x / reach) ** 2 - 0.4);

  // The cut: a bright line runs along the jawline, left to right, then closes up behind its head.
  const cutW = Math.max(0.1, 1.6 * seam);
  fx.ribbon({
    name: 'cut', dur: 0.28, path: (s) => [(s * 2 - 1) * reach, jaw((s * 2 - 1) * reach), front + cutW * Math.sin(Math.PI * s)],
    head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.45, 0.1], [1, 1]), width: keys([0, cutW], [0.6, cutW * 0.8], [1, 0]),
    color: ['accent', 'core', 'primary'], alpha: fall(0.5), glow: 1, segments: 24,
  });

  // The two slabs: the upper one stays and is jolted, the lower one slides up from below, the gap tightens, and
  // the pair settle with their torn edges a little out of step and one grey stripe of backing paper between them.
  const slipAt = 0.72;
  const arrive = (t: number): number => clamp01(t / ARRIVE);
  const paper = (sheet: number, depth: (t: number) => number): void => fx.shape(jawSlabs, {
    facing: 'upright', pos: t => [0, 0, depth(t)],
    name: 'paper', at: PAPER_AT, dur: PAPER_DUR, size: S, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.07, 1], [slipAt, 1], [1, 0]), glow: 0,
    p: {
      sheet, reach: u(reach), top: u(height), seam: u(seam), curve: bow, tone: fx.p.tone,
      tear: u(0.14 * fx.p.tear), dots: u(0.16 * fx.p.dots),
      // The lower slab starts rise units down and overshoots the seam a little as it lands.
      drop: (t) => u(rise) * (1 - ease.outBack(arrive(t))) + u(0.35 * rise) * ease.in(clamp01((t - slipAt) / (1 - slipAt))),
      widen: (t) => u(0.35 * rise + 0.08) * (1 - ease.outCubic(arrive(t))),
      slide: (t) => u(shift) * (1 - ease.outCubic(arrive(t))) + 0.3 * u(shift),
      lift: keys([0, 0], [ARRIVE * 0.85, u(0.12 * height + 0.04)], [ARRIVE + 0.1, 0], [1, 0]),
    },
  });

  paper(1, () => -front * 0.4);
  paper(2, t => front * 0.45 + rise * 0.52 * (1 - ease.outBack(arrive(t))) + rise * 0.24 * ease.in(clamp01((t - slipAt) / (1 - slipAt))));
  paper(3, t => front + shift * 0.1 * Math.sin(Math.PI * arrive(t)));

  // The snap where the second slab lands: a small paper-white star on the seam.
  fx.shape(burst, {
    pos: [0, 0, front + 0.04], facing: 'upright',
    name: 'snap', at: SNAP_AT - 0.02, dur: 0.12, size: 0.55 * reach * Math.sqrt(n), rot: fx.rand.angle(),
    color: 'primary', color2: 'core', alpha: fall(0.3), glow: 0.8,
    p: { spikes: 12, sharp: 1.8, inner: ramp(0.35, 0.1), jitter: 0.6, radius: ramp(0.5, 0.95, ease.outExpo) },
  });

  // Paper chips snipped off along the cut as it passes, and a few more thrown up by the snap. They fall.
  if (fx.p.chips >= 1 && !calm) {
    const k = Math.sqrt(reach / 1.2);
    fx.sprites({
      depthOffset: p => front + (p.r[3] - 0.42) * k * p.u,
      name: 'chips', sprite: 'shard', count: fx.p.chips * n, at: 0.03, emit: 0.2, life: [0.25, 0.45],
      from: { shape: 'line', from: [-reach, jaw(-reach)], to: [reach, jaw(reach)] }, dir: Math.PI / 2, spread: 2.4,
      speed: [1.5 * k, 4.5 * k], drag: 2, gravity: 9, size: [0.07, 0.13], sizeOver: fall(0.45), rot: [0, 6.28], spin: [-6, 6],
      color: ['core', 'primary', 'secondary', 'accent'], glow: 0.2,
    });
    fx.sprites({
      depthOffset: p => front + (p.r[3] - 0.42) * k * p.u,
      name: 'chips', sprite: 'shard', count: 0.4 * fx.p.chips * n, at: SNAP_AT, emit: 0.04, life: [0.2, 0.34],
      from: { shape: 'line', from: [-0.7 * reach, jaw(0)], to: [0.7 * reach, jaw(0)] }, dir: Math.PI / 2, spread: 2.8,
      speed: [1, 3 * k], drag: 2, gravity: 9, size: [0.06, 0.11], sizeOver: fall(0.45), rot: [0, 6.28], spin: [-6, 6],
      color: ['accent', 'core', 'primary'], glow: 0.2,
    });
  }

  // Glue squeezed out of the seam as the slabs meet, oozing along it and thinning away.
  if (fx.p.glue >= 1) {
    fx.sprites({
      depthOffset: p => front + seam * p.r[3] * p.u * fx.p.ooze,
      name: 'glue', sprite: 'mote', count: fx.p.glue * n, at: SNAP_AT - 0.02, emit: 0.08, life: [0.2, 0.32],
      from: { shape: 'line', from: [-0.8 * reach, jaw(0)], to: [0.8 * reach, jaw(0)] }, dir: 0, spread: 6.3,
      speed: [0.3 * fx.p.ooze, 1.4 * fx.p.ooze], drag: 3, size: [0.07, 0.13], sizeOver: keys([0, 0.4], [0.4, 1], [1, 0]),
      color: ['accent', 'core', 'secondary'], glow: 0.1,
    });
  }

  if (!calm) fx.feel({ at: SNAP_AT, shake: 0.18 });
  fx.sound('slash');
  fx.sound('pop', { at: SNAP_AT, volume: 0.6 });
}

export default defineEffect({
  id: 'slash.collage',
  title: 'Collage cut',
  category: 'slash',
  kind: 'peel',
  use: 'A blade cuts a picture along a seam and a second picture slides up into the gap. Place it on what is being cut or swapped, such as a portrait, a disguise or a mask; it lies along +x.',
  find: {
    en: ['collage cut', 'paper cut', 'cutout', 'photo swap', 'face swap', 'seam', 'torn paper', 'scissors slash', 'jaw swap', 'mixed media'],
    zh: ['拼贴切割', '剪纸', '剪贴', '换脸', '撕纸', '拼接'],
  },
  events: ['attack.slash', 'attack.melee'],
  timing: 'once',
  duration: 0.9,
  extent: 2,
  extentMax: 4.6,
  elemental: true,
  params: {
    reach: { default: 1.2, min: 0.6, max: 2.6, about: 'Half the length of the cut, in units: how wide the two paper slabs are.' },
    seam: { default: 0.05, min: 0.03, max: 0.3, about: 'Half the width of the grey backing-paper stripe left between the two slabs, in units; the bright cut line follows it.' },
    shift: { default: 0.45, min: 0, max: 1, about: 'How far the upper slab is shoved sideways along the seam before it settles; a third of it stays as a mismatch between the torn edges. 0 slides nothing.' },
    tone: { default: 0.8, min: 0, max: 1, about: 'How different the arriving face\'s skin is from the first: 0 the same colour, 1 the second colour.' },
    rise: { default: 0.8, min: 0.3, max: 2, about: 'How far below the seam the second slab starts, in units: how far it slides up.' },
    height: { default: 0.5, min: 0.3, max: 1, about: 'Thickness of each paper slab, in units.' },
    bow: { default: 0.25, min: -0.5, max: 0.5, about: 'Curve of the seam like a jawline: positive bends it into a chin, negative into a brow, 0 is straight.' },
    tear: { default: 0.5, min: 0, max: 1, about: 'How ragged the torn paper edges are; 0 is a clean scissor cut.' },
    dots: { default: 1, min: 0.5, max: 2.5, about: 'Size of the printed halftone dots on the paper.' },
    chips: { default: 12, min: 0, max: 30, about: 'Paper chips snipped off by the cut, at the default reach; 0 for none.' },
    glue: { default: 8, min: 0, max: 24, about: 'Blobs of glue squeezed out of the seam where the slabs meet; 0 for none.' },
    ooze: { default: 1, min: 0.3, max: 2.5, about: 'How far the glue spreads along the seam.' },
  },
  variants: {
    newsprint: {
      about: 'A grey newspaper clipping: big coarse halftone dots and a torn, mismatched seam.',
      colors: ['#d8d3c4', '#7d786b', '#3a3833'], params: { dots: 2.2, tear: 0.9, tone: 0.5 },
    },
    ransom: {
      about: 'A ransom-note cut: clashing red, yellow and blue paper, wildly torn, flinging chips everywhere.',
      colors: ['#ff3b3b', '#2b6cff', '#ffe14d'], params: { tone: 1, shift: 0.9, tear: 1, chips: 26 },
    },
    neat: {
      about: 'A clean scissor cut: straight edges, a thin stripe, no chips and no glue.',
      params: { tear: 0, shift: 0.1, seam: 0.04, bow: 0 }, parts: { chips: { off: true }, glue: { off: true } },
    },
    gluey: {
      about: 'A sticky paste-up: a thick stripe and a lot of glue oozing far along the seam.',
      colors: ['#ffd7a8', '#e0865a', '#fff4d6'], params: { glue: 22, ooze: 2.2, seam: 0.2 },
    },
    mini: {
      about: 'A small quick cut for a thumbnail or a badge: short, thin and with few chips.',
      scale: 0.6, speed: 1.3, params: { chips: 5, glue: 3, rise: 0.5 },
    },
  },
  source: 'collage/jaw-seam-swap',
  build(fx) {
    collage(fx, false);
  },
  reduced(fx) {
    collage(fx, true);
  },
});

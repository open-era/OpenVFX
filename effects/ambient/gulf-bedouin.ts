import { clamp01, defineEffect, ease, fade, fall, keys, lerp, pulse } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { saduBeater, saduCloth, saduFrame } from '../../shapes/ambient-sadu.ts';

type Params = 'beatSpeed' | 'weftWidth' | 'bandHeight' | 'rowHeight' | 'threads' | 'warp' | 'motif' | 'tap' | 'fluff' | 'lamp';

/** One cycle: 3 s is a whole number of frames at 12 and 15 fps. Beats come in whole numbers per cycle. */
const PERIOD = 3;
/** Where the fell (the line the weft rows are beaten against) sits, in units above the origin. */
const FELL = 0.4;
/** The quad of the loom reaches this far past what it draws, so no edge is cut. */
const ROOM = 1.12;
/** Beater: half-height of its bar and the length of its teeth below it, in units. */
const BAR = 0.16;
const REACH = 0.38;

const smooth = (x: number): number => ease.smooth(clamp01(x));

/** How high the beater stands over the fell through one beat, 1 raised and 0 at the tap: a quick fall, a rebound, a rest. */
function lift(ph: number): number {
  if (ph < 0.5) return 1 - ease.in(ph / 0.5);
  return ease.out(clamp01((ph - 0.5) / 0.3));
}

/** Both versions share one builder; `calm` is the reduced-motion one: a gentler tap and fewer fibres. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.round(fx.p.beatSpeed);
  const Tb = PERIOD / n;
  const hw = fx.p.weftWidth / 2;
  const band = fx.p.bandHeight;
  const chunk = fx.look.chunk;
  const rowH = fx.p.rowHeight * (1 + 0.5 * (chunk - 1));
  const warp = fx.p.warp;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const tap = fx.p.tap * (calm ? 0.5 : 1);
  const thick = 1 + 0.5 * (chunk - 1);

  // The loom: warp threads hang from the top beam to the fell; the finished band lies below it down to the roller.
  const top = FELL + BAR + REACH + tap + warp;
  const bottom = FELL - band - 0.25;
  const cy = (top + bottom) / 2;
  const HH = ((top - bottom) / 2) * ROOM;
  const HW = (hw + 0.7) * ROOM;
  const rel = 1 / HH;
  const loomPos: Vec2 = [0, cy];
  const at = (y: number): number => (y - cy) * rel;
  const shut = { size: keys([0, 1], [0.7, 0.2], [1, 0]) };

  // One row of weft is laid every beat and the band slides down a row after each tap, in steps that run 0 to n rows
  // every cycle (the cloth's pattern repeats every n rows, so the cycle joins up).
  const slid = (u: number): number => {
    const x = clamp01(u) * n;
    const b = Math.min(n - 1, Math.floor(x));
    return b + smooth((x - b - 0.6) / 0.35);
  };

  // The loose glow of the lamp the weaver works by, set just behind the loom frame.
  const lampZ = -0.32;
  if (soft) {
    fx.shape(glow, {
      name: 'glow', size: [(hw + 0.6) * 1.5, (top - bottom) * 0.5], pos: [0, cy, lampZ], facing: 'upright', color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => clamp01(0.06 + 0.08 * fx.p.lamp * (0.7 + 0.3 * pulse(n)(u))), p: { power: 1.6 }, close: { alpha: (e) => 1 - e },
    });
  }
  fx.light({ name: 'light', pos: [0, FELL], color: 'primary', radius: 2.5 + hw, intensity: (u) => fx.p.lamp * (0.3 + 0.15 * pulse(n)(u)) });

  // The frame: front and rear upright planes for thickness, plus 3D rear A-frame braces, floor skids and stretcher.
  const over = 0.35;
  const px = hw + over * 0.6;
  const postW = 0.05 * thick;
  const footY = bottom + postW * 0.9;
  const braceY = lerp(bottom, top, 0.72);
  const rearZ = -0.62;
  const frontZ = 0.24;
  const threadCount = Math.round(fx.p.threads * (fx.look.theme.pixel > 0 ? 0.4 : 1));
  const frameP = {
    halfw: hw * rel, fell: at(FELL), top: at(top), bottom: at(bottom), threads: threadCount,
    beam: 0.07 * thick * rel, post: postW * rel, thread: 0.014 * thick * rel, over: over * rel,
  };
  const beamClose = { size: shut.size, alpha: keys([0, 1], [0.5, 0]) };
  fx.shape(saduFrame, {
    name: 'frame', size: [HW, HH], pos: [0, cy, -0.045], facing: 'upright', color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0.12, close: shut, p: frameP,
  });
  fx.shape(saduFrame, {
    name: 'frame', size: [HW, HH], pos: [0, cy, 0.045], facing: 'upright', color: 'primary', color2: 'core', color3: 'accent',
    glow: 0.2, close: shut, p: frameP,
  });
  for (const side of [-1, 1] as const) {
    const sx = side * px;
    fx.ribbon({
      name: 'frame', segments: 2, head: 1, tail: 0, width: postW * 1.7, taper: () => 1,
      path: (s): Vec3 => [sx, lerp(footY, braceY, s), lerp(rearZ, -0.045, s)],
      color: ['secondary', 'primary'], glow: 0.15, close: beamClose,
    });
    fx.ribbon({
      name: 'frame', segments: 2, head: 1, tail: 0, width: postW * 2, taper: () => 1,
      path: (s): Vec3 => [sx, footY, lerp(rearZ - 0.06, frontZ, s)],
      color: ['secondary', 'primary'], glow: 0.15, close: beamClose,
    });
  }
  fx.ribbon({
    name: 'frame', segments: 2, head: 1, tail: 0, width: postW * 1.7, taper: () => 1,
    path: (s): Vec3 => [lerp(-px, px, s), footY, rearZ],
    color: ['secondary', 'accent'], glow: 0.15, close: beamClose,
  });

  // The woven band: patterned front and back upright faces giving the hanging cloth real depth.
  const clothP = { halfw: hw * rel, fell: at(FELL), band: band * rel, row: rowH * rel, scroll: slid, cycle: n, motif: fx.p.motif, cell: rowH * rel };
  fx.shape(saduCloth, {
    name: 'cloth', size: [HW, HH], pos: [0, cy, -0.036], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.1, close: shut, p: clothP,
  });
  fx.shape(saduCloth, {
    name: 'cloth', size: [HW, HH], pos: [0, cy, 0.036], facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.2, close: shut, p: clothP,
  });

  // The weft: a thread is shot across the warp in 3D, bowing forward through the shed before being beaten flat.
  const weftJitter = (fx.rand.next() - 0.5) * 0.015;
  fx.ribbon({
    name: 'weft', dur: Tb,
    path: (s, u): Vec3 => {
      const slack = 1 - smooth((u - 0.3) / 0.2);
      const bow = Math.sin(Math.PI * s);
      return [lerp(-hw - 0.1, hw + 0.1, s), FELL + 0.07 + 0.09 * slack * bow, 0.055 + (0.09 + weftJitter) * slack * bow];
    },
    head: (u) => smooth((u - 0.05) / 0.3), tail: (u) => smooth((u - 0.5) / 0.12), width: 0.06 * thick, taper: () => 1, color: ['core', 'accent'],
    close: { size: shut.size, alpha: keys([0, 1], [0.5, 0]) },
  });

  // The beater swings down onto the new row once a beat, built from stacked upright slats for real thickness.
  const HB = (BAR + REACH) * 1.1;
  const relB = 1 / HB;
  const beaterP = { halfw: (hw + 0.3) * relB, bar: BAR * relB, teeth: Math.round(fx.p.weftWidth * 6), tooth: 0.025 * thick * relB, reach: REACH * relB };
  const beaterZs = [-0.065, 0, 0.065];
  for (let i = 0; i < beaterZs.length; i += 1) {
    const zOff = beaterZs[i]!;
    const frontFace = i === beaterZs.length - 1;
    fx.shape(saduBeater, {
      name: 'beater', dur: Tb, size: [(hw + 0.3) * ROOM, HB],
      color: frontFace ? 'accent' : 'primary', color2: frontFace ? 'core' : 'accent', glow: frontFace ? 0.2 : 0.1, close: shut,
      pos: (u): Vec3 => [0, FELL + BAR + REACH + tap * lift(u), zOff],
      facing: 'upright', p: beaterP,
    });
  }

  // Fibre and dust shaken off at each tap, fanning forward and back through space.
  fx.sprites({
    name: 'fluff', at: 0.5 * Tb, dur: Tb, sprite: 'mote', count: fx.p.fluff * k, emit: 0.06 * Tb, life: [0.2, Math.min(0.5, 0.9 * Tb)],
    from: { shape: 'line', from: [-hw, FELL + 0.05], to: [hw, FELL + 0.05] }, dir: Math.PI / 2, spread: 1.6, speed: [0.3, 1], drag: 2,
    gravity: -0.4, size: [0.035, 0.07], sizeOver: fall(0.4), ...(flat ? {} : { alphaOver: fade(0.1, 0.6) }), color: ['core', 'accent'], glow: 0.4,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * (0.25 + 0.75 * p.u),
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  for (let i = 0; i < n; i += 1) fx.sound('hit', { at: (i + 0.5) * Tb, volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.gulf-bedouin',
  title: 'Weaving loom',
  category: 'ambient',
  use: 'A ground loom at work: a wooden beater taps every new weft row flat and the finished striped band slides down. Loop it as workshop or camp scenery, or on a crafting station.',
  find: {
    en: ['weaving', 'loom', 'weaver', 'textile', 'cloth', 'crafting', 'tailor', 'sadu', 'workshop', 'beater'],
    zh: ['织布', '织机', '编织', '纺织', '手工', '工坊'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.8,
  attack: 0.3,
  extent: 2.4,
  center: [0, 0],
  extentMax: 3.4,
  source: 'gulf-bedouin/comb-beats-the-weft',
  params: {
    beatSpeed: { default: 4, min: 2, max: 6, about: 'Beats of the beater every 3 seconds: 2 is slow and heavy, 6 quick. Rounded to a whole number.' },
    weftWidth: { default: 2.2, min: 1.2, max: 3.4, about: 'Width of the cloth and of each weft row, in units.' },
    bandHeight: { default: 1.8, min: 1, max: 3, about: 'Height of the finished band that slides down below the weaving line, in units.' },
    rowHeight: { default: 0.22, min: 0.14, max: 0.34, about: 'Height of one woven row, in units: bigger rows make bolder stripes and diamonds.' },
    threads: { default: 12, min: 6, max: 20, about: 'Loose warp threads strung above the weaving line. Rounded to a whole number.' },
    warp: { default: 0.6, min: 0.3, max: 1.2, about: 'Length of loose warp left above the beater when it is raised, in units.' },
    motif: { default: 1, min: 0, max: 1, about: 'Strength of the diamonds woven into the band; 0 for plain stripes.' },
    tap: { default: 0.4, min: 0.2, max: 0.8, about: 'How high the beater lifts between beats, in units.' },
    fluff: { default: 10, min: 0, max: 24, about: 'Specks of fibre shaken up at each tap; 0 for none.' },
    lamp: { default: 1, min: 0.4, max: 2, about: 'Strength of the warm light the weaver works by.' },
  },
  variants: {
    crimson: {
      about: 'A deep red band with dark stripes and cream diamonds, the colours of a classic woven tent strip.',
      colors: ['#a3201c', '#2a1a14', '#f0c777', '#fff1d4'],
    },
    quick: {
      about: 'A fast weaver: six light, quick beats a cycle and a lot of flying fibre.',
      params: { beatSpeed: 6, tap: 0.3, fluff: 20 }, speed: 1.1,
    },
    strip: {
      about: 'A narrow ribbon of cloth with bold plain stripes sliding a long way down.',
      params: { weftWidth: 1.2, bandHeight: 3, rowHeight: 0.3, motif: 0, threads: 7 },
    },
    carpet: {
      about: 'A wide, low carpet with fine rows and many threads, beaten slowly and heavily.',
      params: { weftWidth: 3.4, bandHeight: 1.2, rowHeight: 0.15, threads: 20, beatSpeed: 2, tap: 0.8 }, shake: 0.5, pitch: 0.7,
    },
    bare: {
      about: 'Only the cloth and the beater: no frame, no fibre and no lamp, for a loom drawn into the scenery.',
      parts: { frame: { off: true }, fluff: { off: true }, glow: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

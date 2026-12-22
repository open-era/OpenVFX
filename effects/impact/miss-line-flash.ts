import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { missCut } from '../../shapes/miss-cut.ts';

type Params = 'length' | 'thickness' | 'gap' | 'slant' | 'flashSize' | 'flashDur' | 'dust' | 'dustSpeed' | 'dustLife' | 'ringSize';

/** Whole play, in seconds. */
const DURATION = 0.62;
/** Height of the miss line's centre above the floor. */
const LINE_Y = 0.62;
/** How far the line slants back to front through the scene, in units. */
const DEPTH = 0.95;
/** Share of the quad the miss-cut flash body fills, so size is the visible half-height. */
const FLASH_FIT = 0.72;

function paint(fx: Fx<Params>, calm: boolean): void {
  const { length, thickness, gap, slant, flashSize, flashDur, dust, dustSpeed, dustLife, ringSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = DURATION;
  const lineLen = length * k;
  const thick = thickness * k;
  // Seeded lean and depth direction, so no two plays are the same picture.
  const lean = slant + fx.rand.range(-0.05, 0.05);
  const dirZ = fx.rand.next() < 0.5 ? 1 : -1;
  const y0 = LINE_Y * (1 + fx.rand.range(-0.05, 0.05));
  const tilt = Math.atan(lean) + fx.rand.range(-0.1, 0.1);

  // The line splits open at the centre as it misses: a hairline at first, widening to `gap`.
  const open = (u: number): number => ease.outCubic(clamp01(u / 0.72));
  const halfGap = (u: number): number => (0.02 + gap * open(u)) * k;
  // Draw the line outward from the gap quickly, then thin it away to nothing before the end.
  const head = (u: number): number => ease.outCubic(clamp01(u / (calm ? 0.55 : 0.45)));
  const lineBody = (u: number): number => {
    if (u < 0.06) return (u / 0.06) * 0.85 + 0.15;
    return Math.pow(clamp01(1 - (u - 0.06) / 0.94), calm ? 1.1 : 1.5);
  };

  // A diagonal band through space: right, height and depth in the host's floor view, so the 0 and 45 degree
  // views show the same line at clearly different angles.
  const pathOf = (side: number) => (s: number, u: number): Vec3 => {
    const g = halfGap(u);
    const x = side * (g + s * Math.max(0.02, lineLen - g));
    const y = y0 + lean * x;
    const z = dirZ * DEPTH * (x / Math.max(0.4, lineLen));
    return [x, y, z];
  };
  const taper = (s: number): number => 0.32 + 0.68 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.55);

  // The two halves of the miss line, each a soft outer band and a hot inner core. Width and alpha both fall to
  // zero before the end, so no ghost is left in any theme.
  const lineFade = keys([0, 0.92], [0.62, 0.88], [1, 0]);
  for (const side of [-1, 1]) {
    const path = pathOf(side);
    fx.ribbon({
      name: 'line', path, segments: 18, head, tail: 0, taper,
      width: (u) => thick * 3.6 * lineBody(u), color: ['primary', 'secondary'], alpha: lineFade, glow: 0.35,
    });
    fx.ribbon({
      name: 'line', path, segments: 18, head, tail: 0, taper,
      width: (u) => thick * 1.35 * lineBody(u), color: ['core', 'primary'], alpha: lineFade, glow: 0.9,
    });
  }

  // The grey flash at the gap, cut in two by the empty middle where the blow missed.
  // Flat themes ink and enlarge shapes, so the flash is kept a little smaller there.
  const flatK = fx.look.solid > 0 ? 0.86 : 1;
  fx.shape(missCut, {
    name: 'flash', at: 0.01, dur: flashDur, pos: [0, y0, 0], rot: tilt,
    size: (u) => (flashSize * k * flatK * (0.35 + 0.65 * ease.outExpo(u))) / FLASH_FIT,
    color: 'primary', color2: 'core',
    alpha: calm ? keys([0, 0], [0.14, 0.95], [0.55, 0.6], [1, 0]) : keys([0, 0], [0.08, 1], [0.42, 0.72], [1, 0]),
    glow: 0.6, p: { gap: 0.22, span: 0.8, core: 1.15, bloom: 1 },
  });

  // Grey motes pushed off the empty air by the whiff, spreading in depth.
  if (dust >= 1) {
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(dust * fx.intensity)),
      emit: 0.07, at: 0,
      life: [Math.max(0.15, dustLife * 0.55), Math.min(dustLife, dur - 0.12)],
      from3d: { shape: 'box', at: [0, y0, 0], w: Math.max(0.5, lineLen * 1.45), h: 0.22, d: DEPTH * 1.35 },
      speed: calm ? [0.12, 0.4] : [0.35, dustSpeed],
      drag: 3.4, gravity: 0.7, gravityZ: 0.3,
      size: [0.055, 0.1], sizeOver: fall(0.35),
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.72], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.45,
      flow: { strength: calm ? 0.08 : 0.28, scale: 0.6, scroll: 0.9, z: 0.16 },
    });
  }

  // A contact mark on the floor where the whiff's air skimmed the ground: a thinning elliptical dust ripple.
  fx.shape(ring, {
    name: 'groundDust', space: 'ground', dur: dur * 0.92,
    size: [(u) => ringSize * k * (0.55 + 0.45 * ease.outCubic(u)),
      (u) => ringSize * k * 0.32 * (0.55 + 0.45 * ease.outCubic(u))],
    color: 'secondary', color2: 'primary',
    alpha: keys([0, 0], [0.12, 0.7], [0.5, 0.4], [1, 0]), glow: 0.15,
    p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.15, 0.02, ease.out) },
  });

  fx.feel({ shake: calm ? 0 : 0.05 });
  fx.sound('whoosh', { volume: calm ? 0.6 : 0.8, pitch: 1.12 });
}

export default defineEffect<Params>({
  id: 'impact.miss-line-flash',
  title: 'Miss line flash',
  category: 'impact',
  use: 'An attack whiffs: a neutral grey miss line opens up through empty air with a cut flash and a puff of dust; play it where the blow missed.',
  find: {
    en: ['grey hit line miss flash', 'miss line flash', 'grey miss flash', 'miss cue', 'attack missed', 'whiff flash', 'dodge flash', 'evade cue'],
    zh: ['灰色闪线未命中闪光', '未命中闪光', '闪避提示', '闪线', '落空闪光'],
  },
  events: ['hit.miss'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.5,
  kind: 'trace',
  objects: [],
  params: {
    length: { default: 1.65, min: 1, max: 2.4, about: 'Half-length of the miss line, in units.' },
    thickness: { default: 0.11, min: 0.06, max: 0.22, about: 'Half-width of the line core in units.' },
    gap: { default: 0.2, min: 0.04, max: 0.5, about: 'Half-width the line opens at its centre as it misses, in units.' },
    slant: { default: 0.1, min: -0.22, max: 0.22, about: 'Slope of the line in the picture: positive rises to the right.' },
    flashSize: { default: 0.62, min: 0.3, max: 1.2, about: 'Half-height of the cut flash at its widest, in units.' },
    flashDur: { default: 0.2, min: 0.12, max: 0.34, about: 'Seconds the cut flash lasts.' },
    dust: { default: 28, min: 0, max: 60, about: 'How many grey motes puff off the empty air; 0 for none.' },
    dustSpeed: { default: 2.6, min: 0.5, max: 4.4, about: 'Fastest dust mote in units per second.' },
    dustLife: { default: 0.42, min: 0.2, max: 0.5, about: 'Seconds the dust motes drift before they are gone.' },
    ringSize: { default: 1.8, min: 0.8, max: 2.6, about: 'Reach of the dust ripple on the floor, in units.' },
  },
  variants: {
    ash: {
      about: 'A cold grey whiff: an ash-pale line, a dim flash and a heavy cloud of drifting dust.',
      colors: ['#d6d6d6', '#7c7c7c', '#b0b0b0', '#f6f6f6'],
      params: { gap: 0.3, dust: 46, dustSpeed: 2, dustLife: 0.5, flashSize: 0.9 },
    },
    quick: {
      about: 'A short sharp flick: a thin quick line that parts barely and leaves no dust behind.',
      speed: 1.4, params: { length: 1.15, thickness: 0.07, gap: 0.1, flashSize: 0.5, flashDur: 0.12, dust: 0 },
    },
    wide: {
      about: 'A broad sweeping miss: a long thick line that parts wide with a large tilted flash and a wide floor ripple.',
      params: { length: 2.3, thickness: 0.18, gap: 0.42, slant: 0.2, flashSize: 1.15, ringSize: 2.4, dust: 36 },
    },
    heavy: {
      about: 'A heavy slow swing: a big lingering flash, thick core and a dense slow dust cloud.',
      speed: 0.8, params: { thickness: 0.17, gap: 0.32, flashSize: 1.1, flashDur: 0.32, dust: 52, dustSpeed: 1.6, dustLife: 0.5 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});

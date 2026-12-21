import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { bindingStitch, openTome, tomeAura } from '../../shapes/book-stitches-unravel.ts';

type Params = 'width' | 'height' | 'stitches' | 'stitchSize' | 'unravel' | 'reach' | 'curl' | 'motes' | 'radiance';

const DURATION = 2.6;
const SNAP_START = 0.22;

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function bookStitchesUnravel(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const rows = Math.max(4, Math.round(p.stitches));
  const seed = fx.rand.next();
  const sideStart = fx.rand.int(2);
  const lean = calm ? 0 : fx.rand.range(-0.055, 0.055);
  const pulsePhase = fx.rand.next() * TAU;
  const snapEnd = Math.min(DURATION - 0.95, SNAP_START + p.unravel);
  const snapSpan = Math.max(0.2, snapEnd - SNAP_START);
  const bookDur = 2.28;
  const seamHalf = 0.98 * p.height * k;

  const flare = (u: number): number => smooth((u - 0.56) / 0.20) * (1 - smooth((u - 0.84) / 0.16));
  const shine = (u: number): number => (0.32 + 0.58 * smooth(u / 0.72)) * (0.55 + 0.45 * p.radiance) + 0.25 * flare(u);
  const auraHeat = (u: number): number => 0.40 + 0.60 * smooth(u / 0.72) + 0.14 * Math.sin(u * TAU * 1.5 + pulsePhase) * (calm ? 0.25 : 1);
  const breath = (u: number): number => {
    const t = 0.55 + 0.45 * Math.sin(u * TAU * 3 + pulsePhase);
    return calm ? 0.55 + 0.25 * t : t;
  };
  const unravelCurve = (u: number): number => Math.min(1, Math.max(0, (u * bookDur - SNAP_START) / snapSpan));
  const spread = keys([0, 0.02], [0.14, 1], [0.84, 1], [1, 0.36]);
  const bookFade = keys([0, 0], [0.08, 1], [0.80, 1], [1, 0]);

  fx.shape(tomeAura, {
    name: 'aura', dur: bookDur,
    size: [(p.width + 0.14 + 0.20 * p.radiance) * k, (p.height + 0.12 + 0.18 * p.radiance) * k],
    color: 'secondary', color2: 'accent',
    alpha: keys([0, 0], [0.10, 1], [0.80, 1], [1, 0]),
    glow: 0.55,
    p: { fit: p.width / (p.width + 0.14 + 0.20 * p.radiance), heat: auraHeat, flare },
  });

  fx.shape(openTome, {
    name: 'book', dur: bookDur,
    size: [p.width * k, p.height * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: bookFade, glow: 0.22,
    p: { spread, rows, seed, lean, shine, flare },
  });

  fx.shape(bindingStitch, {
    name: 'stitches', dur: bookDur,
    size: [0.52 * p.stitchSize * k, seamHalf],
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.86, 1], [1, 0]),
    glow: 0.78,
    p: {
      aspect: (0.52 * p.stitchSize) / (0.98 * p.height),
      rows, unravel: unravelCurve, scale: p.stitchSize, seed, pulse: breath,
    },
  });

  const sway = calm ? 0.25 : 1;
  for (let i = 0; i < rows; i += 1) {
    const side = (i + sideStart) % 2 === 0 ? 1 : -1;
    const rowT = i / Math.max(1, rows - 1);
    const anchorY = (-0.72 + 1.44 * rowT) * seamHalf;
    const anchorX = side * (0.04 + 0.34 * p.stitchSize * p.height) * k;
    const ry = fx.rand.range(0.82, 1.12);
    const phase = fx.rand.next() * TAU;
    const at = SNAP_START + snapSpan * (i + 0.35) / (rows + 0.18);
    const dur = Math.max(0.42, Math.min(1.02, bookDur - 0.16 - at));
    const spanX = (0.34 + 0.30 * p.curl) * p.reach * k * ry;
    const liftY = (0.52 + 0.28 * p.curl) * p.reach * k * ry;
    const threadWidth = 0.096 * k * (0.84 + 0.26 * ry) * (0.85 + 0.15 * p.stitchSize);
    const tipOut = 0.84 + 0.16 * Math.cos(phase);
    const tipLift = 0.94 + 0.10 * Math.sin(phase);

    const point = (s: number, u: number): Vec2 => {
      const it = 1 - s;
      const b1 = 3 * it * it * s;
      const b2 = 3 * it * s * s;
      const b3 = s * s * s;
      const px = b1 * side * 0.26 * spanX + b2 * side * 0.84 * spanX + b3 * side * tipOut * spanX;
      const py = b1 * 0.44 * liftY + b2 * 0.86 * liftY + b3 * tipLift * liftY;
      const wave = side * 0.090 * spanX * p.curl * sway * Math.sin(Math.PI * s) * Math.sin(s * Math.PI * (1.30 + 0.35 * p.curl) + phase);
      const drift = s * s * u;
      return [
        anchorX + px + wave + side * drift * 0.06 * p.reach * k * sway,
        anchorY + py + drift * 0.16 * p.reach * k * (calm ? 0.35 : 1),
      ];
    };

    fx.ribbon({
      name: 'threads', at, dur, segments: 18, path: point,
      head: (u: number) => ease.outCubic(Math.min(1, u / 0.56)),
      tail: (u: number) => ease.in(Math.min(1, Math.max(0, (u - 0.72) / 0.28))),
      width: (u: number) => threadWidth * keys([0, 0], [0.12, 1], [0.66, 0.85], [0.88, 0.36], [1, 0])(u),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * s)), 0.6),
      color: ['core', 'primary', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: SNAP_START, emit: snapEnd - SNAP_START,
    count: Math.round(p.motes) * fx.intensity,
    from: { shape: 'line', from: [-0.05 * k, -0.68 * p.height * k], to: [0.05 * k, 0.68 * p.height * k] },
    dir: Math.PI / 2, spread: calm ? 0.35 : 0.95,
    speed: calm ? [0.25, 0.62] : [0.45, 1.45],
    gravity: calm ? -0.35 : -0.95, drag: 0.9,
    wobble: calm ? undefined : { amp: 0.10, freq: 2.4 },
    life: [0.50, 0.84],
    size: fx.look.theme.pixel > 0 ? [0.065, 0.125] : [0.052, 0.10],
    sizeOver: keys([0, 0.15], [0.14, 1], [0.70, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 1], [0.66, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('hum', { at: 0.02, pitch: 0.82, volume: 0.30 });
  fx.sound('tick', { at: SNAP_START + snapSpan * 0.42, pitch: 1.15, volume: 0.24 });
  fx.sound('chime', { at: snapEnd, pitch: 1.08, volume: 0.34 });
}

export default defineEffect({
  id: 'arcane.book-stitches-unravel',
  title: 'Book stitches unraveling',
  category: 'arcane',
  use: 'Play over a spellbook when its glowing binding stitches snap and unravel into loose threads and rising motes.',
  find: {
    en: ['glowing book stitches unraveling', 'unraveling spellbook binding', 'glowing stitches snap', 'magic book threads come loose', 'book binding unravel'],
    zh: ['发光书本缝线崩开', '书页缝线散开发光', '魔法书线脚松脱', '发光装订线散开'],
  },
  events: ['spell.cast', 'chest.open'],
  timing: 'once', duration: DURATION,
  extent: 1.45, extentMax: 2.1, center: [0, 0.3],
  kind: 'cord', objects: ['book'], elemental: true,
  params: {
    width: { default: 0.86, min: 0.70, max: 1.02, about: 'Half-width of the open book in units.' },
    height: { default: 0.70, min: 0.56, max: 0.82, about: 'Half-height of the open book in units.' },
    stitches: { default: 7, min: 5, max: 8, about: 'Binding stitches crossing the spine, rounded to a whole number.' },
    stitchSize: { default: 1.0, min: 0.65, max: 1.35, about: 'Reach and weight of each cross-stitch across the gutter.' },
    unravel: { default: 1.05, min: 0.55, max: 1.45, about: 'Seconds the stitches take to snap from foot to head.' },
    reach: { default: 1.0, min: 0.65, max: 1.35, about: 'How far the loose glowing threads are thrown and lifted.' },
    curl: { default: 0.85, min: 0.35, max: 1.35, about: 'Curl and wavering of the loose threads.' },
    motes: { default: 18, min: 8, max: 28, about: 'How many glowing motes rise from the snapping stitches.' },
    radiance: { default: 0.9, min: 0.4, max: 1.35, about: 'Size and brightness of the halo behind the book.' },
  },
  variants: {
    tome: {
      about: 'A heavy crimson-and-gold grimoire whose broad stitches snap slowly into thick curling threads.',
      colors: ['#f2c04d', '#5d1a2b', '#ff6f3d', '#fff3cf'],
      params: { stitches: 8, stitchSize: 1.22, reach: 1.22, curl: 1.15, motes: 22, radiance: 1.05, height: 0.78 },
      speed: 0.82, glow: 2,
    },
    quickSnap: {
      about: 'A brisk cyan snap: small tight stitches break at once into short wisps and a thin shower of sparks.',
      colors: ['#7be8ff', '#1b4a94', '#d8fff6', '#ffffff'],
      params: { stitches: 6, stitchSize: 0.76, unravel: 0.55, reach: 0.78, curl: 0.45, motes: 8, radiance: 0.72 },
      speed: 1.25,
    },
    verdigris: {
      about: 'A worn green-blue library volume with a dense row of fine stitches and slender wavering threads.',
      colors: ['#8be0c4', '#20544f', '#f3d47c', '#f7fff0'],
      params: { stitches: 8, stitchSize: 0.68, reach: 1.12, curl: 1.3, motes: 18, width: 0.95, height: 0.66 },
      speed: 0.92,
    },
    frayed: {
      about: 'Only the glowing stitches and loose threads remain, with the book and halo gone for a game with its own tome.',
      colors: ['#ff9bd2', '#6b2485', '#ffe58a', '#fff8ff'],
      parts: { book: { off: true }, aura: { off: true } },
      params: { stitchSize: 1.1, reach: 1.28, curl: 1.25, motes: 20, radiance: 1.0 },
    },
    clothCase: {
      about: 'Broad linen and indigo cloth bands unwind from a hidden manuscript case, with the open book and halo switched off.',
      colors: ['#f0c987', '#233a63', '#c95b3f', '#fff1d6'],
      parts: {
        book: { off: true }, aura: { off: true },
        threads: { size: 1.7, colors: ['#3d5490', '#e8c26b', '#fff0cf', '#ffffff'] },
        stitches: { colors: ['#c95b3f', '#f0c987', '#f4dcae', '#fff1d6'] },
      },
      params: { stitches: 6, stitchSize: 1.25, unravel: 1.25, reach: 1.3, curl: 1.3, motes: 12, radiance: 0.8, height: 0.74 },
      speed: 0.88, glow: 1.2,
    },
  },
  build(fx) { bookStitchesUnravel(fx, false); },
  reduced(fx) { bookStitchesUnravel(fx, true); },
});

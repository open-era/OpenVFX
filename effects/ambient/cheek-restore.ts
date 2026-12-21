import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cheekRestore } from '../../shapes/cheek-restore.ts';

type Control = 'radius' | 'brush' | 'bow' | 'slant' | 'pace' | 'rough' | 'motes' | 'gloss';

const DURATION = 1.9;
/** Share of the play before the brush touches the cheek. */
const START = 0.05;
/** Thickness of the loaded brush band along its path, as a share of the path. */
const SPAN = 0.28;

function sweep(fx: Fx<Control>, calm: boolean): void {
  const { radius, brush, bow, slant, pace, rough, motes, gloss } = fx.p as Record<Control, number>;
  const k = fx.intensity;
  const S = radius;
  const rx = S * 1.22;
  const seed = fx.rand.range(-1, 1);
  const arch = (bow + seed * 0.06) * S * 0.34;
  const rise = (slant + seed * 0.04) * S * 0.45;
  const pathAt = (s: number): [number, number] => [lerp(-rx, rx, s), arch * Math.sin(Math.PI * s) ** 2 + rise * (2 * s - 1)];
  const slopeAt = (s: number): number => (arch * Math.PI * Math.sin(2 * Math.PI * s) + 2 * rise) / (2 * rx);
  const start = calm ? 0.08 : START;
  const paceEnd = calm ? Math.max(0.55, pace) : pace;
  const sweepU = (u: number): number => {
    const t = clamp01((u - start) / Math.max(0.08, paceEnd - start));
    return calm ? ease.smooth(t) : ease.inOut(t);
  };
  const head = sweepU;
  const tail = (u: number): number => {
    const h = sweepU(u);
    const wipe = ease.inOut(clamp01((u - paceEnd) / 0.16));
    return Math.max(Math.max(0, h - SPAN), wipe);
  };
  const frontAt = (u: number): number => {
    const s = sweepU(u);
    const [x, y] = pathAt(s);
    return (x - slopeAt(s) * y) / S;
  };
  const slantAt = (u: number): number => -slopeAt(sweepU(u));
  const fadeStart = Math.min(0.82, paceEnd + 0.14);

  const cheekSize = keys([0, 0.58], [0.07, 1], [fadeStart, 1], [1, 0]);
  const fade = keys([0, 1], [fadeStart, 1], [1, 0]);

  // The cheek: a dull, faded patch that stays underneath the restored colour.
  fx.shape(cheekRestore, {
    name: 'cheek', dur: DURATION, size: (u) => S * cheekSize(u), alpha: fade,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { pass: 0, front: 6, slant: 0, rough, gloss: 0 },
  });
  // The vivid pigment swept back in behind the brush front, and its wet gloss.
  fx.shape(cheekRestore, {
    name: 'blush', dur: DURATION, size: (u) => S * fade(u), alpha: fade,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.26,
    p: { pass: 1, front: frontAt, slant: slantAt, rough, gloss: 0 },
  });
  fx.shape(cheekRestore, {
    name: 'gloss', dur: DURATION, size: (u) => S * fade(u), alpha: fade,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.4,
    p: { pass: 2, front: frontAt, slant: slantAt, rough, gloss },
  });

  // The loaded brush sweeping across: a broad wet band, a bright ridge near its top and a darker underside.
  const bandH = 1.24 * S * brush;
  const bandEnv = keys([0, 0.3], [start, 1], [0.96, 1], [1, 0]);
  const taper = (s: number): number => Math.min(1, Math.sqrt(clamp01(s / 0.06)), Math.sqrt(clamp01((1 - s) / 0.06)));
  const streakPath = (offset: number) => (s: number): [number, number] => {
    const [x, y] = pathAt(s);
    return [x, y + offset * bandH * taper(s)];
  };
  fx.ribbon({
    name: 'stroke', dur: DURATION, path: (s) => pathAt(s), head, tail,
    width: (u) => bandH * bandEnv(u), taper, color: ['secondary', 'primary', 'accent'],
    alpha: 1, glow: 0.35, segments: 28,
  });
  fx.ribbon({
    name: 'stroke', dur: DURATION, path: streakPath(0.34), head, tail,
    width: (u) => bandH * 0.085 * bandEnv(u), taper, color: 'core', alpha: 1, glow: 0.5, segments: 28,
  });
  fx.ribbon({
    name: 'stroke', dur: DURATION, path: streakPath(-0.34), head, tail,
    width: (u) => bandH * 0.11 * bandEnv(u), taper, color: 'secondary', alpha: 1, glow: 0.2, segments: 28,
  });

  // Sparkles lifted off the restored paint as the brush passes.
  const emitStart = start + 0.02;
  const emitLen = Math.max(0.05, Math.min(paceEnd - emitStart, 0.55));
  fx.sprites({
    name: 'motes', sprite: 'mote', count: motes * k,
    at: DURATION * emitStart, emit: DURATION * emitLen, life: [0.42, calm ? 0.55 : 0.64],
    from: { shape: 'box', w: 1.04 * S, h: 0.78 * S }, dir: Math.PI / 2, spread: 1.25,
    speed: calm ? [0.1, 0.35] : [0.22, 0.8], gravity: calm ? -0.35 : -0.8, drag: 0.8,
    size: [0.045, 0.09], sizeOver: keys([0, 0.5], [0.14, 1], [0.62, 0.92], [1, 0]),
    color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.9], [1, 0]), glow: 0.85,
  });

  fx.sound('sweep', { at: DURATION * start, pitch: calm ? 0.95 : 1.2, volume: 0.5 });
  fx.sound('sparkle', { at: DURATION * Math.min(0.7, start + (paceEnd - start) * 0.82), pitch: 1.35, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.cheek-restore',
  title: 'Paint sweep restoring a cheek',
  category: 'ambient',
  use: 'Place on a pale or faded cheek when a brush sweep paints its rosy colour back, for a portrait restored, a makeup or beauty step, or a healing touch.',
  find: {
    en: ['paint sweep restoring cheek', 'brush sweep restores cheek colour', 'painted face colour returns', 'rosy cheek restored', 'makeup brush blush sweep', 'restore faded paint'],
    zh: ['画笔扫过恢复脸颊', '恢复脸颊色彩', '腮红刷扫', '颜料扫过脸颊', '脸颊恢复红润'],
  },
  events: ['debuff.clear', 'levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 2.15,
  kind: 'sweep',
  objects: ['cheek'],
  params: {
    radius: { default: 1.2, min: 0.9, max: 1.55, about: 'Half-size of the cheek patch in world units.' },
    brush: { default: 1, min: 0.55, max: 1.3, about: 'Height of the loaded brush band across the cheek.' },
    bow: { default: 0.3, min: -0.55, max: 0.55, about: 'How far the brush path arcs upward in the middle; negative arcs downward.' },
    slant: { default: 0.28, min: -0.6, max: 0.6, about: 'Diagonal lean of the brush sweep: positive rises to the right.' },
    pace: { default: 0.5, min: 0.3, max: 0.72, about: 'Share of the play the brush takes to cross the cheek.' },
    rough: { default: 0.12, min: 0.02, max: 0.3, about: 'Raggedness of the brush edge and the bristle streaks.' },
    motes: { default: 10, min: 0, max: 24, about: 'Rising sparkles lifted from the restored paint; 0 for none.' },
    gloss: { default: 0.7, min: 0.15, max: 1.2, about: 'Thickness of the wet gloss highlights on the restored cheek.' },
  },
  variants: {
    roseTint: {
      about: 'A soft rose blush with a narrower brush and only a few slow sparkles.',
      colors: ['#ff8fb1', '#c9447a', '#ffd6e6', '#fff3f8'], speed: 0.9,
      params: { brush: 0.78, rough: 0.07, motes: 5, bow: 0.18, gloss: 0.85 },
    },
    broadStroke: {
      about: 'A broad loaded brush sweeps a wide, ragged stripe across a large cheek.',
      scale: 1.08,
      params: { radius: 1.42, brush: 1.28, rough: 0.22, motes: 16, pace: 0.6, bow: 0.42, gloss: 0.5 },
    },
    quickDab: {
      about: 'A quick short sweep that snaps the colour back with only a few flecks.',
      speed: 1.35,
      params: { pace: 0.32, radius: 1.04, motes: 4, brush: 0.86, bow: -0.22, slant: -0.32 },
    },
    slowRitual: {
      about: 'A slow ceremonial sweep in warm gold with many lingering sparkles.',
      colors: ['#e6c45c', '#a9752c', '#ffe9a8', '#fffbe9'], speed: 0.75,
      params: { pace: 0.68, bow: 0.5, motes: 18, gloss: 1.0, slant: 0.34 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});

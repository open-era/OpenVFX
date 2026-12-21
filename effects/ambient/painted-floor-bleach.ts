import { defineEffect, ease, keys } from '../../core/index.ts';
import { bleachFilm, bleachFront, paintedFloor } from '../../shapes/ambient-painted-floor-bleach.ts';

const D = 3.05;
const START = 0.16;
const QUAD_TO_CORNER = 0.93 * Math.SQRT2;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'ambient.painted-floor-bleach',
  title: 'Painted floor bleaching inward',
  category: 'ambient',
  use: 'Play at the centre of a painted tile floor when a bleach wash creeps in from its edges and fades the paint to pale chalk.',
  find: {
    en: [
      'painted floor bleaching inward',
      'bleach creeping across painted tiles',
      'floor paint fading pale',
      'chalky bleached floor panel',
      'wash eating paint from the edges',
    ],
    zh: ['彩绘地板向内褪色漂白', '地板油漆漂白褪色', '地面彩绘被漂白', '褪色地板向内扩散', '粉白漂洗地面'],
  },
  events: ['scene.change', 'level.start', 'checkpoint', 'level.complete'],
  timing: 'once',
  duration: D,
  extent: 2.05,
  extentMax: 2.5,
  kind: 'creep',
  objects: ['floor'],
  params: {
    radius: { default: 1.85, min: 1.3, max: 2.25, about: 'Reach from the centre of the painted floor patch to its corner.' },
    tiles: { default: 6, min: 4, max: 9, about: 'Painted tile columns across the floor pattern.' },
    border: { default: 0.2, min: 0.1, max: 0.3, about: 'Width of the painted border band as a share of the panel.' },
    frontWidth: { default: 0.15, min: 0.06, max: 0.26, about: 'Thickness of the bright bubbling bleach front.' },
    bleachTime: { default: 1.8, min: 1.2, max: 2.1, about: 'Seconds the bleach front takes to creep from the rim to the centre.' },
    mottle: { default: 0.55, min: 0.2, max: 1, about: 'Raggedness and blotchiness of the bleach edge and film.' },
    ghost: { default: 0.5, min: 0.15, max: 0.9, about: 'How strongly the old painted pattern shows through the bleach.' },
    fizz: { default: 72, min: 18, max: 110, about: 'Pale bubbling specks lifting off the advancing front.' },
    haze: { default: 18, min: 6, max: 26, about: 'Soft pale fume puffs drifting over the bleached floor.' },
  },
  variants: {
    chalkWash: {
      about: 'A cold chalk-white wash blooms heavily over pale blue-grey tiles with thick bubbling froth.',
      colors: ['#9fb6c6', '#5f788a', '#d3e4ee', '#f4fafd'],
      params: { frontWidth: 0.24, mottle: 0.7, ghost: 0.7, fizz: 96, haze: 18, tiles: 5 },
    },
    sunBleach: {
      about: 'Warm sun-faded plaster tiles bleach slowly under a wide, gentle front and heavy fume.',
      colors: ['#d9b784', '#9c7a4a', '#f0dcae', '#fff6dc'],
      speed: 0.85,
      params: { bleachTime: 2, frontWidth: 0.26, mottle: 0.32, ghost: 0.32, haze: 24, fizz: 40, tiles: 4 },
    },
    stainLift: {
      about: 'A quick, strongly ragged stain lift races inward over dense purple tiles with a thin bright front.',
      colors: ['#b48bd0', '#5f3a86', '#e6d2f7', '#fff5ff'],
      scale: 0.9,
      params: { bleachTime: 1.25, mottle: 0.92, frontWidth: 0.07, ghost: 0.65, tiles: 8, fizz: 105, haze: 8, radius: 1.55 },
    },
    fumeOnly: {
      about: 'The bright front is hidden and only a green chalk film and thick fume creep across the floor.',
      colors: ['#9fc6a8', '#4f7d5c', '#d3f2dc', '#f2fff5'],
      parts: { front: { off: true } },
      params: { haze: 26, fizz: 28, mottle: 0.45, ghost: 0.4 },
    },
    radialReversal: {
      about: 'A reversed play with a high-contrast negative palette sweeps from the centre outward, flipping the dark bleached tiles back into bright chequered paint.',
      colors: ['#f2ead8', '#2a3142', '#e0563a', '#1a2030'],
      reverse: true,
      params: { bleachTime: 2.1, mottle: 0.3, frontWidth: 0.22, ghost: 0.85, fizz: 80, haze: 12 },
    },
  },
  build(fx) {
    const { radius, tiles, border, frontWidth, bleachTime, mottle, ghost, fizz, haze } = fx.p as Record<
      'radius' | 'tiles' | 'border' | 'frontWidth' | 'bleachTime' | 'mottle' | 'ghost' | 'fizz' | 'haze', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const spin = fx.rand.range(-0.05, 0.05);
    const calm = fx.reduced === true;
    const half = (radius * k) / QUAD_TO_CORNER;
    const eraseStart = Math.max(START + bleachTime + 0.1, 2.22);
    const eraseDur = 0.6;

    // The bleach boundary in panel uv: starts beyond the corners, settles just past the centre.
    const bleachAt = (t: number): number => 1.62 - 2.05 * ease.smooth(clamp01((t - START) / bleachTime));
    const eraseAt = (t: number): number => clamp01((t - eraseStart) / eraseDur);
    // The alpha curves only start after the shader has already erased the panels, so flat themes stay clean.
    const uFloor = (eraseStart + eraseDur + 0.02) / D;
    const uClean = keys([0, 1], [uFloor, 1], [Math.min(0.998, uFloor + 0.02), 0], [1, 0]);
    const uFrontGone = Math.min(0.9, (bleachTime + 0.12) / (D - START));
    const uFront = keys([0, 1], [uFrontGone, 1], [Math.min(0.998, uFrontGone + 0.03), 0], [1, 0]);

    fx.shape(paintedFloor, {
      name: 'floor', space: 'ground', dur: D, size: [half, half], rot: spin,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: uClean,
      p: {
        tiles, border, phase, brush: 0.6,
        erase: u => eraseAt(u * D),
        mottle,
      },
    });

    fx.shape(bleachFilm, {
      name: 'bleach', space: 'ground', dur: D, size: [half, half], rot: spin,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0, alpha: uClean,
      p: {
        front: u => bleachAt(u * D),
        edge: frontWidth, mottle, ghost, tiles, border, phase,
        erase: u => eraseAt(u * D),
      },
    });

    fx.shape(bleachFront, {
      name: 'front', space: 'ground', at: START, dur: D - START, size: [half, half], rot: spin,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.45, alpha: uFront,
      p: {
        front: u => bleachAt(START + u * (D - START)),
        width: frontWidth * 0.5, mottle, phase,
      },
    });

    // Pale fizz lifts off the advancing front in a few rings that follow it inward.
    const fizzTotal = Math.round(fizz * fx.intensity);
    const fizzT0 = START + 0.12;
    const fizzT1 = Math.max(fizzT0 + 0.05, Math.min(START + bleachTime - 0.22, eraseStart - 0.2));
    const fizzRings = 8;
    const scale = 0.85 + 0.15 * k;
    for (let i = 0; i < fizzRings; i += 1) {
      const f = (i + 0.5) / fizzRings;
      const t = fizzT0 + (fizzT1 - fizzT0) * f;
      const fr = Math.max(0.24, Math.min(0.9, bleachAt(t)));
      const rr = half * fr;
      fx.sprites({
        name: 'fizz', space: 'ground', sprite: 'mote', at: t, count: fizzTotal / fizzRings,
        from: { shape: 'ring', r: rr },
        speed: calm ? [0.04 * k, 0.16 * k] : [0.28 * k, 0.9 * k], drag: 2,
        life: [0.3, 0.62], size: [0.028 * scale, 0.062 * scale],
        sizeOver: u => 1 - u * u, alphaOver: u => Math.min(1, u / 0.1) * (1 - u),
        color: ['core', 'accent', 'primary'], glow: 0.55,
      });
    }

    // Soft chalk fume drifts outward over the freshly bleached patch.
    const hazeTotal = Math.round(haze * fx.intensity);
    const hazeT0 = START + 0.2;
    const hazeT1 = Math.max(hazeT0 + 0.05, Math.min(START + bleachTime - 0.45, eraseStart - 0.4));
    const hazeRings = 5;
    for (let i = 0; i < hazeRings; i += 1) {
      const f = (i + 0.5) / hazeRings;
      const t = hazeT0 + (hazeT1 - hazeT0) * f;
      const fr = Math.max(0.32, Math.min(0.88, bleachAt(t)));
      const rr = half * fr;
      fx.sprites({
        name: 'haze', space: 'ground', sprite: 'puff', at: t, count: hazeTotal / hazeRings,
        from: { shape: 'ring', r: rr },
        speed: calm ? [0.02 * k, 0.1 * k] : [0.08 * k, 0.34 * k], drag: 1.8,
        life: [0.5, 0.85], size: [0.1 * scale, 0.22 * scale],
        sizeOver: u => 0.6 + 0.9 * u, alphaOver: u => Math.min(1, u / 0.12) * (1 - u),
        color: ['core', 'primary', 'accent'], glow: 0.2,
      });
    }

    fx.sound('hiss', { at: START, volume: 0.16, pitch: 1.12 });
    fx.sound('bubble', { at: START + bleachTime * 0.5, volume: 0.1, pitch: 1.3 });
    fx.sound('shimmer', { at: eraseStart, volume: 0.08, pitch: 0.9 });
  },
});

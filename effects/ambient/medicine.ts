import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { filmSheet, ribCage } from '../../shapes/ambient-film.ts';

type Params =
  | 'exposureTime' | 'fadeSpeed' | 'grainSize' | 'grain' | 'filmWidth' | 'filmHeight' | 'ribCount' | 'ribDelay'
  | 'contrast' | 'beam';

/** Seconds the whole effect lasts: the film develops, hangs on the light, then fades. */
const DURATION = 3;
/** The beam starts a moment in. */
const START = 0.08;
/** Seconds the ribs take to come in once they start. */
const RIBS = 1;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

function make(fx: Fx<Params>): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const hw = fx.p.filmWidth / 2;
  const hh = fx.p.filmHeight / 2;
  const E = fx.p.exposureTime;
  const ribs = Math.round(fx.p.ribCount);
  const fade = fx.p.fadeSpeed;
  const S = Math.max(hw, hh) + 0.2;
  const tFade = DURATION - fade;
  const ribStart = START + fx.p.ribDelay;
  const secs = (u: number): number => u * DURATION;
  /** 1 while the film hangs, then 0 at the very end. */
  const hang = (u: number): number => 1 - ease.in(clamp01((secs(u) - tFade) / fade));

  const beamBow = 0.03 + fx.rand.next() * 0.03;
  const ribLift = 0.08 + fx.rand.next() * 0.03;

  // ---- A light box glowing behind the film (soft themes only: a glow is a patch in a flat one).
  if (soft) {
    fx.shape(glow, {
      name: 'lightbox', facing: 'upright', pos: [0, 0, -0.22 * k],
      size: Math.max(hw, hh) * 1.55, color: 'secondary', color2: 'accent', glow: 1,
      alpha: (u) => 0.55 * clamp01(secs(u) / 0.3) * hang(u), p: { radius: 1, power: 1.6 },
    });
  }

  // ---- The film: stacked upright slices give the cassette real thickness while darkening in from its edges.
  for (const zf of [-0.11, -0.055, 0]) {
    fx.shape(filmSheet, {
      name: 'film', facing: 'upright', pos: [0, 0, zf * k],
      size: (u) => (flat ? S * hang(u) : S), color: 'secondary', color2: 'primary', color3: 'accent',
      ...(soft ? { alpha: hang } : {}),
      p: {
        halfW: hw / S, halfH: hh / S, round: 0.07 / S, border: 0.05 / S, contrast: fx.p.contrast, grain: 0.05,
        dark: (u) => clamp01((secs(u) - START) / E),
        tone: (u) => ease.smooth(clamp01((secs(u) - START - E * 0.55) / (E * 0.7 + 0.3))),
      },
    });
  }

  // ---- The unseen beam, sweeping down in front of the film and ribs on a bowed 3D scan path.
  if (fx.p.beam > 0) {
    fx.ribbon({
      name: 'beam', segments: 12, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => [
        -hw + 2 * hw * s,
        hh - 2 * hh * ease.inOut(clamp01((secs(u) - START) / E)),
        (0.16 + beamBow * Math.sin(Math.PI * s)) * k,
      ],
      width: (u) => (0.07 * fx.p.beam) * keys([0, 0], [START / DURATION, 0], [(START + 0.08) / DURATION, 1], [(START + E) / DURATION, 1], [(START + E + 0.1) / DURATION, 0])(u),
      alpha: (u) => keys([0, 0], [START / DURATION, 0], [(START + 0.08) / DURATION, 1], [(START + E) / DURATION, 1], [(START + E + 0.1) / DURATION, 0])(u),
      color: ['accent', 'core', 'accent'], glow: 0.9,
    });
  }

  // ---- Grain: tiny specks distributed in depth between the lightbox and scan beam while exposed.
  fx.sprites({
    name: 'grain', at: START + 0.05, sprite: 'mote', count: fx.p.grain * k, emit: E, life: [0.25, 0.6],
    from: { shape: 'box', w: hw * 1.9, h: hh * 1.9 }, speed: 0, size: [0.025 * fx.p.grainSize, 0.05 * fx.p.grainSize],
    depthOffset: (p) => (p.r[3] - 0.35) * 0.36 * k,
    sizeOver: bump(0.35), ...(soft ? { alphaOver: bump(0.4) } : {}), color: ['core', 'primary'], glow: 0.5,
  });

  // ---- The ribs: collarbones, vertebrae and ribs hovering slightly proud of the film face for crisp parallax.
  fx.shape(ribCage, {
    name: 'ribs', facing: 'upright', pos: [0, 0, ribLift * k],
    size: (u) => (flat ? S * hang(u) : S), color: 'core', color2: 'primary',
    ...(soft ? { alpha: hang } : {}),
    p: {
      count: ribs, top: (0.5 * hh) / S, gap: hh / ribs / S, reach: (0.72 * hw) / S, slope: 0.2, curve: 0.9,
      width: 0.07 / S, reveal: (u) => clamp01((secs(u) - ribStart) / RIBS),
    },
  });

  fx.sound('charge', { volume: 0.5 });
  fx.sound('pop', { at: START + E, volume: 0.4, pitch: 0.8 });
  fx.sound('sparkle', { at: ribStart + RIBS * 0.5, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.medicine',
  title: 'Chest film develops',
  category: 'ambient',
  kind: 'creep',
  objects: ['film'],
  use: 'A blank film sheet darkens from its edges inward and a ribcage slowly appears on it; play it over a scan screen or a medical menu.',
  find: {
    en: ['x-ray', 'chest film', 'radiograph', 'film develops', 'medical scan', 'xray reveal', 'ribs', 'scan result'],
    zh: ['X光片', '胸片', '显影', '医学影像', '肋骨', '扫描结果'],
  },
  events: ['reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2,
  source: 'medicine/chest-film-develops',
  params: {
    exposureTime: { default: 1.2, min: 0.6, max: 1.8, about: 'Seconds the film takes to darken from its edges to its middle.' },
    fadeSpeed: { default: 0.4, min: 0.2, max: 0.9, about: 'Seconds the film takes to fade away at the end; 0.2 is a quick cut, 0.9 a slow dissolve.' },
    grainSize: { default: 1, min: 0.5, max: 2, about: 'Size of the grain specks that crackle over the film; 2 is twice as coarse.' },
    grain: { default: 24, min: 0, max: 60, about: 'How many grain specks crackle while the film is exposed; 0 for none.' },
    filmWidth: { default: 2, min: 1.4, max: 2.6, about: 'Width of the film sheet, in units.' },
    filmHeight: { default: 2.5, min: 1.8, max: 3.2, about: 'Height of the film sheet, in units.' },
    ribCount: { default: 7, min: 4, max: 9, about: 'Pairs of ribs drawn on the film. Rounded to a whole number.' },
    ribDelay: { default: 0.5, min: 0, max: 0.8, about: 'Seconds after the exposure starts before the ribs begin to appear; 0 starts them at once.' },
    contrast: { default: 0.8, min: 0.4, max: 1, about: 'How dark the finished film is; 1 is almost black with deep lungs, 0.4 a pale grey film.' },
    beam: { default: 1, min: 0, max: 2, about: 'Strength of the faint scan line that sweeps down the film as it is exposed; 0 for none.' },
  },
  variants: {
    scan: {
      about: 'A cool green monitor look with a bright scan line and coarse grain, for a hospital terminal or a scanner readout.',
      colors: ['#3dff9a', '#0b6b44', '#d8ffe9'], params: { beam: 2, grainSize: 1.6, grain: 40, contrast: 1 },
    },
    quick: {
      about: 'A fast develop with a short fade and the ribs starting at once, for a result that should not hold the player up.',
      params: { exposureTime: 0.6, ribDelay: 0, fadeSpeed: 0.25, grain: 12 }, speed: 1.3,
    },
    ghost: {
      about: 'A pale, low-contrast film with fine grain and a slow dissolve, for a faint memory or a worn old scan.',
      params: { contrast: 0.45, grainSize: 0.6, fadeSpeed: 0.9, beam: 0.4 }, colors: ['#e8d9b0', '#7a6a48', '#fff4d0'],
    },
    full: {
      about: 'A tall film showing every rib, taking its time to develop, for a full examination screen.',
      params: { filmHeight: 3.2, filmWidth: 2.4, ribCount: 9, exposureTime: 1.8, ribDelay: 0.8 },
    },
    scanLine: {
      about: 'A clean glowing horizontal scan line sweeping down with no film or ribs, for highlighting a match, row or scanned object.',
      colors: ['#26d8ff', '#0b63b8', '#4ee8ff'],
      speed: 1.6,
      glow: 1.4,
      params: { beam: 2, filmWidth: 2.6, filmHeight: 1.8, exposureTime: 1.8, grain: 0 },
      parts: {
        film: { off: true },
        ribs: { off: true },
        lightbox: { off: true },
        grain: { off: true },
        beam: { speed: 0.7 },
      },
    },
  },
  build(fx) {
    make(fx);
  },
});

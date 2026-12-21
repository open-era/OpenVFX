import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { spectrumComb, spectrumFlash, spectrumWash } from '../../shapes/binary-spectrum.ts';

type Params = 'lines' | 'span' | 'height' | 'lineWidth' | 'split' | 'drift' | 'mergeAt' | 'halo' | 'flash';

const DURATION = 2.4;
// The spectral display stands upright in space as a light panel reclined toward the raised camera of a lit floor
// view, so the 0 degree view shows the design face-on and turning the scene shows its depth. The wash boards at
// the back, the merge flash swells forward from behind, the line combs ride the panel face and the fixed scale
// rail bows out in front of it. Flat hosts ignore z and facing, so the 2D sheet is unchanged.
const FACE: Vec3 = [0, 0.47, 1];
const WASH_Z = -0.9;
const FLASH_Z = -0.34;
const RAIL_Z = 0.62;
const RAIL_BOW = 0.28;
/** A panel layer at depth z on the display's face, centred on the play origin. */
const plane = (z: number): Vec3 => [0, 0, z];

/** Both the full play and the reduced-motion play share one builder; `calm` stills the sideways drift and softens the flash. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { lines, span, height, lineWidth, split, drift, mergeAt, halo, flash } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next() * 13.7 + 1.9;

  // Layout in effect units. The quad holds every line at every drift, split and height so the halo never clips.
  const n = Math.max(4, Math.round(lines));
  const lw = lineWidth * k;
  const spacing = (2 * span) / n;
  const wiMax = 1.3 * lw;
  const haloR = 0.1 + 2.2 * wiMax;
  const spreadX = span * (1 - 1 / n) + 0.14 * spacing + 0.5 * split * spacing + 0.5 * drift;
  const halfW = spreadX + wiMax + haloR;
  const halfH = height + haloR;
  const sepStart = 0.5 * split * spacing;

  // Timing: the two sets start apart, drift together across the band, then close and overlap at mergeAt.
  const m = Math.min(0.7, Math.max(0.36, mergeAt));
  const meet = (u: number): number => ease.inOut(clamp01((u - 0.1) / Math.max(0.08, m - 0.1)));
  const driftK = calm ? 0.16 : 1;
  const shift = (u: number): number => drift * driftK * (ease.inOut(clamp01((u - 0.04) / 0.8)) - 0.5);
  const grow = keys([0, 0], [0.07, 1], [0.78, 1], [0.93, 0.12], [1, 0]);
  const bandAlpha = keys([0, 0], [0.05, 1], [0.8, 1], [0.95, 0], [1, 0]);

  // ---- 1. Wash behind the band: a soft pool in soft styles, an oval frame outline in flat styles.
  const glowCurve = keys([0, 0], [0.03, 0], [0.07, 0.62], [m - 0.05, 0.64], [m, 0.86], [m + 0.14, 0.58], [0.93, 0], [1, 0]);
  fx.shape(spectrumWash, {
    name: 'glow',
    facing: FACE,
    pos: plane(WASH_Z),
    size: [halfW * 0.86 * halo, halfH * 1.05 * halo],
    color: 'secondary',
    alpha: (u) => glowCurve(u) * (calm ? 0.78 : 1),
    glow: 0.4,
    p: { radius: 0.88, power: 2.2, width: 0.075 },
  });

  // ---- 2. Merge flash: a brief bright pool at the band centre, or a flat bar in flat styles, when the sets lock.
  const flashPeak = clamp01(0.58 * flash) * (calm ? 0.6 : 1);
  const flashCurve = (u: number): number => clamp01((u - (m - 0.05)) / 0.05) * (1 - ease.inOut(clamp01((u - m) / 0.28)));
  fx.shape(spectrumFlash, {
    name: 'flash',
    facing: FACE,
    pos: (u) => plane(FLASH_Z + 0.38 * flashCurve(u)),
    size: [halfW * 0.82, halfH * 0.9],
    color: 'secondary', color2: 'core',
    alpha: (u) => flashPeak * flashCurve(u),
    glow: 0.6,
    p: { radius: 0.86, power: 2, width: 0.16 },
  });

  // ---- 3. The two spectral line combs: first set primary, second set accent, overlapping lines blend to core.
  fx.shape(spectrumComb, {
    name: 'spectrum',
    facing: FACE,
    pos: (u) => plane(0.2 * flashCurve(u)),
    size: [halfW, halfH],
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: bandAlpha,
    glow: 0.55,
    p: {
      lines: n, width: lw, field: span, tall: height, seed,
      sep: (u) => sepStart * (1 - meet(u)),
      shift,
      merge: (u) => meet(u),
      grow,
    },
  });

  // ---- 4. A fixed scale rail below the band: it stands still, so the combs' sideways drift reads against it.
  const railEnv = keys([0, 0], [0.07, 1], [0.78, 1], [0.92, 0], [1, 0]);
  fx.ribbon({
    name: 'rail',
    path: (s) => [
      (s - 0.5) * 2 * halfW * 0.9,
      -(height * 1.08 + 0.14),
      RAIL_Z + RAIL_BOW * Math.sin(Math.PI * s),
    ],
    width: (u) => 0.08 * k * railEnv(u),
    taper: (s) => 0.3 + 0.7 * Math.sin(Math.PI * s),
    color: 'secondary',
    alpha: railEnv,
    glow: 0.35,
    segments: 20,
  });

  const mergeT = m * DURATION;
  fx.sound('shimmer', { at: 0.02, volume: 0.42, pitch: calm ? 0.92 : 1.02 });
  fx.sound('chime', { at: mergeT, volume: 0.5, pitch: calm ? 0.86 : 0.94 + 0.06 * flash });
  if (!calm) fx.feel({ at: mergeT, shake: 0.1 + 0.05 * flash });
}

export default defineEffect({
  id: 'cosmic.binary-spectrum-merge',
  title: 'Binary spectrum merge',
  category: 'cosmic',
  use: 'Play over a binary star or a spectrograph when two sets of spectral lines shift together and merge into one bright spectrum.',
  find: {
    en: ['binary star spectrum lines merging', 'binary spectrum merge', 'spectral lines merging', 'binary star spectrograph', 'doppler shifted spectral lines', 'two spectra overlap'],
    zh: ['双星光谱线合并', '双星光谱线重叠', '两套光谱线移动重合', '多普勒谱线合并', '双星光谱'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.6,
  elemental: true,
  kind: 'lamprow',
  objects: [],
  params: {
    lines: { default: 6, min: 4, max: 8, about: 'Number of spectral lines in each of the two sets; rounded to a whole number.' },
    span: { default: 1.9, min: 1.4, max: 2.35, about: 'Half-width of the resting line field in units.' },
    height: { default: 0.82, min: 0.45, max: 1.05, about: 'Half-height of the tallest spectral lines in units.' },
    lineWidth: { default: 0.06, min: 0.028, max: 0.085, about: 'Half-width of a spectral line in units; individual lines vary around it.' },
    split: { default: 0.62, min: 0.22, max: 0.85, about: 'Starting gap between the two sets as a share of the spacing between spectral lines.' },
    drift: { default: 0.5, min: 0, max: 0.9, about: 'Sideways distance the whole pair pattern slides together across the band, in units; 0 keeps it still.' },
    mergeAt: { default: 0.56, min: 0.36, max: 0.72, about: 'When in the play the two sets finish overlapping, as a share of the duration.' },
    halo: { default: 1, min: 0.6, max: 1.25, about: 'Size of the soft glow wash behind the band.' },
    flash: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the bright pool at the moment the sets merge.' },
  },
  variants: {
    warmGiant: {
      about: 'A warm red-gold spectrum with fewer, wider lines that settle into a hot white core.',
      colors: ['#ffb347', '#ff6a3d', '#ff3d8a', '#fff2c8'],
      params: { lines: 5, span: 2.1, height: 0.92, split: 0.8, drift: 0.75, mergeAt: 0.62 },
    },
    blueShift: {
      about: 'A cool blue-violet binary spectrum whose dense lines slide together early and streak into a bright core.',
      colors: ['#7fe6ff', '#4b63e8', '#b489ff', '#f2fbff'],
      params: { lines: 8, span: 2.25, height: 0.66, lineWidth: 0.048, split: 0.7, drift: 0.85, mergeAt: 0.42 },
    },
    wideDoublet: {
      about: 'Two widely split spectra that stay apart almost to the end, then snap together.',
      params: { lines: 5, split: 0.85, drift: 0.2, mergeAt: 0.7, height: 0.95, lineWidth: 0.07 },
    },
    bareLines: {
      about: 'A plain line display with the glow wash and scale rail switched off, leaving the two combs and the merge flash.',
      parts: { glow: { off: true }, rail: { off: true } },
      params: { lines: 7, height: 0.75, flash: 1.3, split: 0.55, drift: 0.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

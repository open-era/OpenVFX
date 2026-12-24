import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ukemiMatGrid, ukemiPressureRing, ukemiSlapDepression } from '../../shapes/impact-breakfall-mat-slap-ripple.ts';

type Params =
  | 'rippleSpread'
  | 'tileCount'
  | 'settleTime'
  | 'tileLift'
  | 'ringWidth'
  | 'dipDepth'
  | 'slapArcs'
  | 'matDust';

const MAX_DURATION = 1.25;
// Footprint radius inside the mat grid quad so tiles and soft glow never clip the quad border.
const GRID_FIT = 0.88;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spread = fx.p.rippleSpread;
  const settle = fx.p.settleTime;
  const k = Math.sqrt(fx.intensity);
  const tiles = Math.round(fx.p.tileCount);
  const lift = (calm ? 0.42 : 1.0) * fx.p.tileLift;
  const dip = (calm ? 0.65 : 1.0) * fx.p.dipDepth;
  const ringW = fx.p.ringWidth;
  const gridQuad = spread / GRID_FIT;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // ---- 1. Interlocking foam tile grid (`matTiles`): nearest tiles dip on impact, then a ring of pressure
  // lifts neighbouring tiles outward across the grid before settling flat.
  fx.shape(ukemiMatGrid, {
    name: 'matTiles', space: 'ground', dur: settle, size: gridQuad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.42 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.08, 1], [0.76, 0.88], [0.96, 0], [1, 0]),
    p: {
      tiles,
      waveR: (u) => 0.14 + 0.72 * ease.outCubic(u),
      waveW: (u) => (0.14 + 0.08 * ringW) * (0.9 + 0.35 * u),
      dip: (u) => dip * keys([0, 0.95], [0.1, 1.2], [0.38, 0.65], [0.7, 0.18], [0.88, 0])(u),
      lift: (u) => lift * keys([0, 0.25], [0.16, 1.15], [0.66, 0.78], [0.9, 0.08], [1, 0])(u),
      fade: keys([0, 0.88], [0.06, 1], [0.58, 1], [0.95, 0], [1, 0]),
    },
  });

  // ---- 2. Open contour depression imprint for back + flanking palm slaps (`impactDip`)
  const dipDur = Math.min(settle * 0.64, MAX_DURATION * 0.64);
  fx.shape(ukemiSlapDepression, {
    name: 'impactDip', space: 'ground', dur: dipDur, size: spread * 0.78,
    color: 'secondary', color2: 'core', color3: 'primary',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.2, 1], [0.72, 0.45], [0.95, 0], [1, 0]),
    p: {
      scale: (u) => (0.35 + 0.15 * dip) * keys([0, 0.76], [0.16, 1.06], [0.5, 0.92], [0.92, 0.12], [1, 0])(u),
      dip: keys([0, 0.95], [0.12, 1], [0.65, 0.52], [0.92, 0], [1, 0]),
      rim: 0.09 * Math.sqrt(ringW),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Outward travelling pressure wave ring (`pressureRing`)
  const ringDur = Math.min(settle * 0.86, MAX_DURATION * 0.86);
  fx.shape(ukemiPressureRing, {
    name: 'pressureRing', space: 'ground', at: 0.03, dur: ringDur, size: spread * 1.12,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.82 : 0.05,
    alpha: flat ? 1 : keys([0, 0.9], [0.15, 0.95], [0.72, 0.45], [1, 0]),
    p: {
      radius: (u) => 0.14 + 0.72 * ease.outCubic(u),
      width: (u) => {
        const base = (0.09 + 0.05 * ringW) * (calm ? 0.75 : 1.0);
        return base * keys([0, 0.65], [0.14, 1], [0.72, 0.42], [0.94, 0], [1, 0])(u);
      },
      echo: calm ? 0 : keys([0, 0], [0.18, 0.65], [0.75, 0.3], [0.92, 0], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Twin flanking open-palm slap air arcs (`slapArcs`): left and right arcs sweeping outward off the slap.
  if (fx.p.slapArcs > 0.01) {
    const arcScale = fx.p.slapArcs * (calm ? 0.45 : 1.0);
    const arcDur = Math.min(settle * 0.58, MAX_DURATION * 0.58);
    const halfAng = 0.42 + 0.24 * Math.min(arcScale, 1.8);
    for (const side of [-1, 1] as const) {
      const baseAng = side > 0 ? 0 : Math.PI;
      fx.ribbon({
        name: 'slapArcs', space: 'ground', at: 0.02, dur: arcDur, segments: 18,
        path: (s, u) => {
          const r = spread * (0.34 + 0.52 * ease.outCubic(u)) * (0.92 + 0.08 * Math.sin(s * Math.PI));
          const a = baseAng + (s - 0.5) * 2 * halfAng;
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
        width: (u) => spread * (0.065 + 0.055 * arcScale) * (flat ? 0.85 : 1.0) * keys([0, 0.5], [0.15, 1], [0.7, 0.35], [0.94, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['primary', 'accent', 'core'],
        alpha: flat ? keys([0, 0.95], [0.72, 0.92], [0.92, 0], [1, 0]) : keys([0, 0.8], [0.2, 0.85], [0.75, 0.32], [1, 0]),
        glow: soft ? 0.78 : 0.08,
      });
    }
  }

  // ---- 5. Chalk and foam dust puffs lifted off the mat seams (`matDust`) — real gravity/wind/floor bounce!
  const dustCount = fx.p.matDust * k;
  const maxLife = Math.min(settle * 0.82, MAX_DURATION - 0.08);
  const minLife = Math.max(0.24, maxLife * 0.55);
  const dustSizeOver = pix ? keys([0, 0.55], [0.16, 1], [0.72, 0.75], [1, 0]) : bump(0.22);
  const dustAlphaOver = pix ? undefined : fade(0.08, 0.42);

  // Soft puffs lifting upward from the slapped seams and falling back to settle under real gravity.
  fx.sprites({
    name: 'matDust', at: 0.02, sprite: 'puff', count: dustCount * 0.55, emit: 0.07,
    life: [minLife, maxLife],
    from: { shape: 'ring', r: spread * 0.48 },
    dir: Math.PI / 2, spread: 1.55,
    speed: [0.95 + 0.25 * spread, 1.75 + 0.42 * spread],
    gravity: 4.8, drag: 2.1,
    size: [0.10, 0.19], sizeOver: dustSizeOver, alphaOver: dustAlphaOver,
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.55 : 0.05,
  });

  // Fine bright chalk specks popped along the outward pressure ring.
  fx.sprites({
    name: 'matDust', at: 0.05, sprite: 'mote', count: dustCount * 0.45, emit: 0.09,
    life: [minLife * 0.9, maxLife * 0.95],
    from: { shape: 'ring', r: spread * 0.62 },
    dir: Math.PI / 2, spread: 1.9,
    speed: [1.1 + 0.3 * spread, 2.0 + 0.48 * spread],
    gravity: 5.4, drag: 1.9,
    size: [0.055, 0.095], sizeOver: dustSizeOver, alphaOver: dustAlphaOver,
    color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.1,
  });

  // ---- 6. Dynamic impact light & tactile dojo feel + sounds
  fx.light({
    name: 'light', dur: Math.min(settle * 0.65, MAX_DURATION * 0.65),
    color: 'accent', intensity: fall(0.08, ease.out), radius: spread * 2.4,
  });
  fx.feel({ at: 0, shake: 0.22, hitstop: 35, zoom: 0.025 });
  fx.sound('heavy', { at: 0, volume: 0.72, pitch: 0.86 });
  fx.sound('whoosh', { at: 0.04, volume: 0.48, pitch: 1.12 });
}

export default defineEffect({
  id: 'impact.breakfall-mat-slap-ripple',
  title: 'Breakfall Mat Slap Ripple',
  category: 'impact',
  kind: 'wave',
  objects: ['matTiles'],
  use: 'A practitioner slaps a padded dojo foam mat on landing, dipping the nearest tiles and sending a lifting pressure ring outward until the surface settles flat.',
  find: {
    en: ['breakfall mat', 'ukemi ripple', 'foam tile impact', 'dojo mat slap', 'padded floor ripple', 'judo landing', 'mat shockwave'],
    zh: ['受身垫波纹', '道场软垫冲击', '摔法拍垫', '泡沫地垫起伏', '落地缓冲波'],
  },
  events: ['land.heavy', 'land', 'hit.blocked'],
  timing: 'once',
  duration: MAX_DURATION,
  extent: 2.3,
  // At rippleSpread 3.1 with max ringWidth, slapArcs and matDust, furthest reach is ~3.55 units.
  extentMax: 3.9,
  elemental: false,
  params: {
    rippleSpread: {
      default: 1.85, min: 1.0, max: 3.1,
      about: 'Outer radius in units that the pressure ripple reaches across the foam tile grid.',
    },
    tileCount: {
      default: 7, min: 4, max: 12,
      about: 'Foam tiles across the impact diameter; 4 is large crash mats, 12 is fine interlocking tiles.',
    },
    settleTime: {
      default: 1.12, min: 0.55, max: 1.24,
      about: 'Seconds until the disturbed tiles finish rebounding and settle flat.',
    },
    tileLift: {
      default: 1.0, min: 0.35, max: 1.8,
      about: 'How high each neighbouring tile lifts and highlights as the pressure wave travels beneath it.',
    },
    ringWidth: {
      default: 1.0, min: 0.45, max: 1.9,
      about: 'Thickness of the travelling pressure ring across the foam grid.',
    },
    dipDepth: {
      default: 1.0, min: 0.35, max: 1.8,
      about: 'How deeply the central tiles compress under the practitioner\'s back and palms.',
    },
    slapArcs: {
      default: 1.0, min: 0, max: 1.8,
      about: 'Span and weight of the twin flanking open-palm slap air arcs; 0 for none.',
    },
    matDust: {
      default: 14, min: 0, max: 32,
      about: 'Chalk and foam dust puffs lifted off the mat seams by the slap; 0 for none.',
    },
  },
  variants: {
    tatamiHard: {
      about: 'A stiff woven tatami landing: fine eleven-tile grid, brisk rebound, straw-gold edge and light chalk dust.',
      colors: ['#d8c47a', '#4a5a3a', '#fff0a8'],
      params: { tileCount: 11, settleTime: 0.65, tileLift: 0.7, ringWidth: 0.7, matDust: 6 },
    },
    crashPad: {
      about: 'A deep soft gym crash-mat fall: broad four-tile foam blocks, heavy dip, slow cushioned settle and thick chalk puff.',
      colors: ['#4a8fff', '#1b2b59', '#9be2ff'],
      params: { rippleSpread: 2.5, tileCount: 4, settleTime: 1.22, dipDepth: 1.7, tileLift: 1.6, matDust: 28 },
    },
    thunderSlap: {
      about: 'A fierce open-palm breakfall: wide amber pressure wave, bold flanking palm arcs and sharp ground shake.',
      colors: ['#ff8c2b', '#4d1b10', '#ffe45c'],
      params: { rippleSpread: 2.6, ringWidth: 1.65, slapArcs: 1.75, tileLift: 1.5, matDust: 20 },
      shake: 1.8,
    },
    quietRoll: {
      about: 'A silent cushioned ukemi roll: compact tile ripple with no flanking slap arcs or dust cloud.',
      params: { rippleSpread: 1.25, tileCount: 8, settleTime: 0.75, slapArcs: 0, matDust: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

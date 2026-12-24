import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { smtCarrierStrip, smtReelHub } from '../../shapes/tech-smt-reel-tape-peel.ts';

type Params =
  | 'peelAngle'
  | 'tapeWidth'
  | 'zipSpeed'
  | 'stripLength'
  | 'pockets'
  | 'reelSize'
  | 'sparks'
  | 'beads';

const UP = Math.PI / 2;
const DURATION = 1.45;

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: the reel turns gently, the cover tape lifts smoothly without flutter ripples,
 * seam zip glints hold upright, and sounds remain intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.stripLength;
  const halfL = L * 0.5;
  const tapeW = fx.p.tapeWidth;
  const angle = fx.p.peelAngle;
  const zipSpeed = fx.p.zipSpeed;
  const pockets = Math.round(fx.p.pockets);
  const reelR = fx.p.reelSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';
  const seed = fx.rand.next();

  // Peel progress timing: guaranteed to complete across all pockets and settle cleanly inside DURATION over [0.55, 1.8].
  const peelStart = 0.1;
  const peelDur = Math.min(0.92, 0.68 / zipSpeed);
  const peelEnd = peelStart + peelDur;
  const commonEnd = 1.32;

  const peelAt = (tSec: number): number => {
    if (tSec <= peelStart) return 0;
    if (tSec >= peelEnd) return 1;
    return ease.inOut((tSec - peelStart) / peelDur);
  };

  // Periodic tug pulse as each pocket heat-seal releases
  const tugPulseAt = (tSec: number): number => {
    if (tSec < peelStart || tSec > peelEnd) return 0;
    const p = peelAt(tSec);
    return Math.pow(0.5 - 0.5 * Math.cos(p * pockets * TAU), 2);
  };

  const stripQuadW = halfL * 1.24;
  const stripQuadH = Math.max(0.64, 0.72 * tapeW);
  const stripTopY = stripQuadH * 0.42;
  const stripOffsetX = reelR * 0.56;

  // ---- 1. Rotating Component Reel Flange (`reelSpool`): turns smoothly at the left feed end as the strip feeds off its rim.
  const reelX = stripOffsetX - halfL - reelR * 0.72;
  const reelY = stripQuadH * 0.16;
  fx.shape(smtReelHub, {
    name: 'reelSpool',
    at: 0,
    dur: commonEnd,
    pos: [reelX, reelY],
    size: reelR * 1.32,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.96], [0.78, 0.92], [1, 0]),
    p: {
      spin: calm
        ? (u) => -0.6 * peelAt(u * commonEnd)
        : (u) => seed * 0.4 - (2.4 + 0.8 * zipSpeed) * peelAt(u * commonEnd),
      scale: (u) => {
        const open = u < 0.1 ? 0.45 + 0.55 * ease.outBack(u / 0.1) : 1;
        const close = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.22) : 1;
        return open * (flat ? (close < 0.22 ? 0 : close) : 0.84 + 0.16 * close);
      },
    },
  });

  // ---- 2. Embossed SMT Carrier Strip (`carrierStrip`): plastic strip with sprocket holes & component pockets unsealing.
  fx.shape(smtCarrierStrip, {
    name: 'carrierStrip',
    at: 0,
    dur: commonEnd,
    pos: [stripOffsetX, 0],
    size: [stripQuadW, stripQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.5 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.96], [0.78, 0.92], [1, 0]),
    p: {
      pockets,
      peel: (u) => -1.04 + 2.08 * peelAt(u * commonEnd),
      tug: (u) => tugPulseAt(u * commonEnd),
      scale: (u) => {
        const open = u < 0.1 ? 0.48 + 0.52 * ease.outCubic(u / 0.1) : 1;
        const close = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.22) : 1;
        return open * (flat ? (close < 0.22 ? 0 : close) : 0.85 + 0.15 * close);
      },
    },
  });

  // ---- 3. Lifted Cover Tape (`coverTape`): sleek curling clear lid film peeling back and landing flat again.
  const coverDur = Math.min(commonEnd - 0.12, peelDur + 0.26);
  const coverBaseW = 0.21 * tapeW * (flat ? Math.sqrt(chunk) : 1);
  // Effective lift angle eases cleanly back down near the end so the tape lands flat again
  const liftEnv = (u: number): number => keys([0, 0.45], [0.18, 1], [0.72, 1], [0.95, 0.18], [1, 0.08])(u);
  // Main lifted cover tape ribbon
  fx.ribbon({
    name: 'coverTape',
    at: peelStart * 0.8,
    dur: coverDur,
    segments: 24,
    path: (s, u) => {
      const tSec = peelStart * 0.8 + u * coverDur;
      const p = peelAt(tSec);
      const hingeX = stripOffsetX + (-0.9 + 1.8 * p) * halfL;
      const liftLen = L * (0.2 + 0.54 * p);
      const env = liftEnv(u);
      // Peel lifts upward at `peelAngle * env` with a sleek S-curl film bow
      const bow = (calm ? 0.16 : 0.22 + 0.06 * Math.sin(s * Math.PI + u * TAU)) * s * s * env;
      const effAngle = angle * env + bow;
      const dx = -Math.cos(effAngle) * s * liftLen;
      const dy = Math.sin(effAngle) * s * liftLen;
      return [hingeX + dx, stripTopY + dy];
    },
    head: keys([0, 0.18], [0.22, 1], [1, 1]),
    tail: 0,
    width: (u) => coverBaseW * keys([0, 0], [0.12, 1], [0.74, 0.9], [1, 0])(u),
    taper: (s) => 0.76 + 0.24 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: [hot, 'accent', 'primary'],
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.88], [0.74, 0.78], [1, 0]),
    glow: soft ? 0.84 : 0,
  });

  // Bright specular film edge highlight tracing the top margin of the lifted cover tape
  fx.ribbon({
    name: 'coverTape',
    at: peelStart * 0.8,
    dur: coverDur,
    segments: 24,
    path: (s, u) => {
      const tSec = peelStart * 0.8 + u * coverDur;
      const p = peelAt(tSec);
      const hingeX = stripOffsetX + (-0.9 + 1.8 * p) * halfL;
      const liftLen = L * (0.2 + 0.54 * p);
      const env = liftEnv(u);
      const bow = (calm ? 0.16 : 0.22 + 0.06 * Math.sin(s * Math.PI + u * TAU)) * s * s * env;
      const effAngle = angle * env + bow;
      const dx = -Math.cos(effAngle) * s * liftLen;
      const dy = Math.sin(effAngle) * s * liftLen + 0.075 * tapeW * env;
      return [hingeX + dx, stripTopY + dy];
    },
    head: keys([0, 0.18], [0.22, 1], [1, 1]),
    tail: 0,
    width: (u) => coverBaseW * 0.4 * keys([0, 0], [0.12, 1], [0.72, 0.82], [1, 0])(u),
    taper: (s) => 0.5 + 0.5 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: ['accent', hot, 'secondary'],
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.92], [0.72, 0.8], [1, 0]),
    glow: soft ? 0.94 : 0,
  });

  // ---- 4. Luminous Peel Seam & Zip Flash (`seamZip`): bright seam ribbon along the unsealed edge + zip flare at hinge.
  const seamDur = commonEnd - peelStart - 0.08;
  const seamW = (0.055 + 0.03 * tapeW) * (flat ? Math.sqrt(chunk) : 1);
  fx.ribbon({
    name: 'seamZip',
    at: peelStart,
    dur: seamDur,
    segments: 20,
    path: (s) => [stripOffsetX + (-0.88 + 1.76 * s) * halfL, stripTopY - 0.04 * tapeW],
    head: (u) => peelAt(peelStart + u * seamDur),
    tail: keys([0, 0], [0.66, 0], [1, 0.98]),
    width: (u) => seamW * keys([0, 0], [0.1, 1], [0.7, 0.85], [1, 0])(u),
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: ['primary', hot, 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.94], [0.7, 0.82], [1, 0]),
    glow: soft ? 0.94 : 0,
  });

  // Moving zip-of-light star flare pulsing at the active peel hinge on every pocket tug
  const zipStarSize = (0.28 + 0.1 * tapeW) * k * (flat ? Math.sqrt(chunk) : 1);
  fx.shape(burst, {
    name: 'seamZip',
    at: peelStart,
    dur: Math.min(seamDur, peelDur + 0.14),
    pos: (u) => {
      const tSec = peelStart + u * Math.min(seamDur, peelDur + 0.14);
      const p = peelAt(tSec);
      return [stripOffsetX + (-0.9 + 1.8 * p) * halfL, stripTopY];
    },
    size: (u) => {
      const tSec = peelStart + u * Math.min(seamDur, peelDur + 0.14);
      const tug = calm ? 0.5 : tugPulseAt(tSec);
      const env = keys([0, 0.2], [0.12, 1], [0.78, 0.9], [1, 0])(u);
      const s = zipStarSize * (0.62 + 0.52 * tug) * env;
      return flat && s < zipStarSize * 0.2 ? 0 : s;
    },
    rot: calm ? Math.PI / 4 : (u) => Math.PI / 4 + u * 1.4,
    color: 'accent',
    color2: hot,
    glow: soft ? 0.96 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.78, 0.82], [1, 0]),
    p: {
      radius: 0.84,
      spikes: 4,
      sharp: 2.6,
      inner: 0.18,
      jitter: 0.1,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'seamZip',
      at: peelStart,
      dur: seamDur,
      pos: (u) => [stripOffsetX + (-0.88 + 1.76 * peelAt(peelStart + u * seamDur)) * halfL, stripTopY],
      size: [halfL * 0.44, stripQuadH * 0.88],
      color: 'accent',
      color2: hot,
      glow: 0.92,
      alpha: keys([0, 0], [0.14, 0.44], [0.74, 0.3], [1, 0]),
      p: { power: 1.75 },
    });
  }

  fx.light({
    name: 'seamZip',
    at: peelStart,
    dur: seamDur,
    pos: [stripOffsetX, stripTopY],
    color: 'primary',
    intensity: keys([0, 0], [0.18, 1.0], [0.72, 0.65], [1, 0]),
    radius: L * 1.4 + 1,
  });

  // ---- 5. Static Zip Sparks (`staticSparks`): crisp static discharge sparks snapping off the peeling heat-seal seam.
  const sparkCount = Math.round(fx.p.sparks * k);
  if (sparkCount >= 1) {
    const sparkEmit = Math.min(0.48, peelDur * 0.8);
    const sparkMaxLife = Math.min(0.52, Math.max(0.3, commonEnd - 0.16 - peelStart - sparkEmit));
    fx.sprites({
      name: 'staticSparks',
      at: peelStart + 0.02,
      sprite: 'spark',
      count: sparkCount,
      emit: sparkEmit,
      life: [sparkMaxLife * 0.6, sparkMaxLife],
      from: {
        shape: 'line',
        from: [stripOffsetX - halfL * 0.84, stripTopY],
        to: [stripOffsetX + halfL * 0.84, stripTopY],
      },
      dir: UP - 0.25,
      spread: 1.15,
      speed: [0.55, 1.35],
      // Real negative gravity lifts charged static sparks off the strip; gravity: 0 noticeably lowers them.
      gravity: -2.4,
      drag: 2.2,
      size: [0.055, 0.095],
      aspect: [2.1, 3.5],
      sizeOver: keys([0, 0.4], [0.18, 1], [0.72, 0.8], [1, 0]),
      color: [hot, 'accent', 'primary'],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      glow: 0.95,
    });
  }

  // ---- 6. Adhesive Stringer Beads (`adhesiveBeads`): fine static dust & adhesive beads lifting off the peeling lid.
  const beadCount = Math.round(fx.p.beads * fx.intensity);
  if (beadCount >= 1) {
    const beadEmit = Math.min(0.5, peelDur * 0.82);
    const beadMaxLife = Math.min(0.54, Math.max(0.32, commonEnd - 0.16 - peelStart - beadEmit));
    fx.sprites({
      name: 'adhesiveBeads',
      at: peelStart + 0.04,
      sprite: 'mote',
      count: beadCount,
      emit: beadEmit,
      life: [beadMaxLife * 0.64, beadMaxLife],
      from: {
        shape: 'line',
        from: [stripOffsetX - halfL * 0.8, stripTopY + 0.04],
        to: [stripOffsetX + halfL * 0.8, stripTopY + 0.04],
      },
      dir: UP + 0.2,
      spread: 0.85,
      speed: [0.35, 0.95],
      gravity: -2.6,
      drag: 1.85,
      wobble: calm ? undefined : { amp: 0.09, freq: 2.0 },
      size: [0.055, 0.095],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.82], [1, 0]),
      color: ['secondary', 'accent', hot],
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      glow: 0.9,
    });
  }

  // Tactile peel-zip audio and light snap feel
  fx.feel({ at: peelStart + peelDur * 0.5, zoom: 0.02, shake: 0.025 });
  fx.sound('sweep', { at: peelStart, volume: 0.62 });
  fx.sound('zap', { at: Math.min(commonEnd - 0.22, peelStart + peelDur * 0.65), volume: 0.42, pitch: 1.35 });
}

export default defineEffect({
  id: 'tech.smt-reel-tape-peel',
  title: 'Component Reel Tape Peel',
  category: 'tech',
  kind: 'peel',
  objects: ['reelSpool', 'carrierStrip', 'coverTape'],
  use: 'Clear cover tape peels off an embossed SMT component reel strip with zip sparks; play on a workbench, feeder or tech craft.',
  find: {
    en: [
      'smt reel',
      'tape peel',
      'component reel',
      'carrier tape',
      'cover tape lift',
      'electronics feeder',
      'circuit craft',
      'static zip',
    ],
    zh: ['料盘撕膜', '元件编带', '载带剥离', '电子制造', '贴片料带', '静电闪光'],
  },
  events: ['ui.confirm', 'ui.ready', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  attack: 0.15,
  extent: 2.35,
  center: [0, 0.45],
  // At stripLength 3.2, reelSize 1.15, peelAngle 1.35, tapeWidth 1.6, sparks 34, beads 30: lifted tape & reel stay inside 3.6 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    peelAngle: {
      default: 0.78,
      min: 0.3,
      max: 1.35,
      about: 'Lift angle of the peeling cover tape above the embossed plastic carrier strip, in radians.',
    },
    tapeWidth: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'Vertical width of the plastic carrier strip and lifted cover tape, as a share of default width.',
    },
    zipSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How rapidly the peel seam zips across the component pockets and turns the reel.',
    },
    stripLength: {
      default: 2.2,
      min: 1.4,
      max: 3.2,
      about: 'Horizontal length of the embossed SMT carrier tape strip, in units.',
    },
    pockets: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of embossed component pockets along the carrier strip; rounded to a whole number.',
    },
    reelSize: {
      default: 0.78,
      min: 0.45,
      max: 1.15,
      about: 'Radius of the rotating component reel flange at the feed end, in units.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Static zip sparks snapping off the heat-seal seam as pockets open; 0 for none.',
    },
    beads: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Fine adhesive beads and static dust motes lifting off the peeled tape; 0 for none.',
    },
  },
  variants: {
    highSpeedFeeder: {
      about: 'A rapid cyan-white pick-and-place feeder pull with ten dense pockets, steep peel angle and abundant static sparks.',
      colors: ['#3fd8ff', '#1c3b6e', '#d6f8ff'],
      speed: 1.3,
      params: { zipSpeed: 1.65, pockets: 10, peelAngle: 1.2, sparks: 28, tapeWidth: 0.85 },
    },
    amberPolyimide: {
      about: 'A warm amber-gold heat-resistant carrier strip peeling slowly at a shallow angle with wide tape and drifting adhesive beads.',
      colors: ['#ffb833', '#6b3a12', '#ffe899'],
      speed: 0.78,
      params: { peelAngle: 0.4, tapeWidth: 1.45, zipSpeed: 0.65, beads: 26, sparks: 8 },
    },
    esdSafe: {
      about: 'A deep violet-and-mint anti-static reel pull with a large spoked flange, steady zip and no loose adhesive beads.',
      colors: ['#c95cff', '#2d1a59', '#6effd8'],
      params: { reelSize: 0.98, stripLength: 2.8, pockets: 8, beads: 0, sparks: 20 },
    },
    microStrip: {
      about: 'A compact four-pocket cut-tape strip for small SMD parts: short length, slim tape and minimal static.',
      params: { stripLength: 1.45, pockets: 4, tapeWidth: 0.68, reelSize: 0.45, sparks: 6, beads: 6 },
    },
  },
  source: 'smt-reel-tape-peel/smt-reel-cover-tape-lift',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

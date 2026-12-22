import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chipDie, pasteBead, syringeNozzle } from '../../shapes/liquid-thermal-paste-spread.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'beadSize'
  | 'dripSpeed'
  | 'spreadRatio'
  | 'chipSize'
  | 'sheen'
  | 'viscosity'
  | 'droplets';

/** Duration of the syringe drip, bead rounding, and settling spread in seconds. */
const DURATION = 1.04;
/** Quad margins so glow halos and organic viscous creep never touch quad borders. */
const CHIP_ROOM = 1.24;
const BEAD_ROOM = 1.38;
const RING_ROOM = 1.22;

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const beadR = fx.p.beadSize;
  const speed = fx.p.dripSpeed;
  const spread = fx.p.spreadRatio;
  const chipHalf = fx.p.chipSize;
  const sheen = fx.p.sheen;
  const visc = fx.p.viscosity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');

  // Key choreography timings scaled smoothly by dripSpeed while staying cleanly inside DURATION.
  const landAt = Math.max(0.08, Math.min(0.22, 0.14 / Math.sqrt(speed)));
  const snapAt = Math.max(landAt + 0.12, Math.min(0.42, 0.3 / Math.sqrt(speed)));
  const nozzleEnd = Math.min(0.56, snapAt + 0.14);
  const settleAt = Math.min(0.6, snapAt + 0.05);
  const endAll = DURATION * 0.94;

  // ---- 1. Small square processor chip sitting under the drop point (0.00s - 0.96s)
  // On flat themes, chip and bead shrink away cleanly together so neither floats alone or leaves a last-frame pixel speck.
  const chipQuad = chipHalf * CHIP_ROOM * k;
  const chipScale = flat
    ? keys([0, 0.85], [0.08, 1], [0.81, 1], [0.88, 0])
    : keys([0, 0.9], [0.1, 1], [0.85, 1], [1, 0.96]);
  fx.shape(chipDie, {
    name: 'chip',
    dur: endAll,
    pos: [0, -0.08],
    size: (u) => chipQuad * chipScale(u),
    color: own('chip') ? 'primary' : 'secondary',
    color2: own('chip') ? 'secondary' : 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.09, 0.96], [0.8, 0.96], [1, 0]),
    glow: 0.3,
    p: {
      half: 0.72 / (CHIP_ROOM / 1.18),
      bevel: 0.08,
      rim: 0.055 * (flat ? Math.min(1.4, chunk) : 1),
    },
  });

  // ---- 2. Thin plastic syringe tip angled naturally from upper-right, lowering, squeezing, then retracting (0.00s - nozzleEnd)
  const nozzleQuad = (0.58 + 0.28 * beadR) * k;
  const nozzleAngle = calm ? -0.14 : -0.24 + fx.rand.range(-0.1, 0.1);
  const tipStartY = 0.56 + 0.42 * chipHalf;
  const tipLowY = 0.22 + 0.26 * beadR;
  const tipOffX = Math.sin(-nozzleAngle) * nozzleQuad * 0.7;
  const tipOffY = Math.cos(-nozzleAngle) * nozzleQuad * 0.7;
  const tipY = (u: number): number => {
    if (calm) return tipLowY + 0.14;
    if (u < 0.32) return tipStartY + (tipLowY - tipStartY) * ease.outCubic(u / 0.32);
    if (u < 0.68) return tipLowY + 0.05 * ((u - 0.32) / 0.36);
    return tipLowY + 0.05 + (tipStartY + 0.24 - tipLowY) * ease.in((u - 0.68) / 0.32);
  };
  const nozzleSize = flat
    ? (u: number) => nozzleQuad * keys([0, 0.55], [0.12, 1], [0.8, 1], [0.92, 0])(u)
    : nozzleQuad;
  fx.shape(syringeNozzle, {
    name: 'nozzle',
    dur: nozzleEnd,
    pos: (u) => [tipOffX, tipY(u) + tipOffY],
    rot: nozzleAngle,
    size: nozzleSize,
    color: 'primary',
    color2: 'secondary',
    color3: own('nozzle') ? 'primary' : 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.98], [0.76, 0.95], [1, 0]),
    glow: 0.45,
    p: {
      tipWidth: 0.105 * (0.85 + 0.3 * beadR),
      topWidth: 0.28,
      drip: keys([0, 0.2], [0.35, 1], [0.68, 0.85], [0.84, 0], [1, 0]),
    },
  });

  // ---- 3. Viscous paste filament bridging nozzle exit to chip centre before snapping cleanly (0.05s - snapAt)
  const threadDur = Math.max(0.18, snapAt - 0.05);
  const threadW = Math.max((0.1 + 0.1 * visc) * (0.7 + 0.45 * beadR), pix ? 0.11 : 0);
  const threadWidth = keys([0, threadW * 0.45], [0.38, threadW], [0.75, threadW * 0.55], [0.92, 0]);
  fx.ribbon({
    name: 'dripThread',
    at: 0.05,
    dur: threadDur,
    path: (s, u): Vec2 => {
      const topY = tipLowY + 0.06 * ease.out(u);
      const botY = -0.06;
      const y = botY + (topY - botY) * s;
      const sway = calm ? 0 : Math.sin(s * Math.PI) * Math.sin(u * 9) * 0.025 * visc;
      return [sway, y];
    },
    head: ramp(0.25, 1, ease.outCubic),
    tail: keys([0, 0], [0.58, 0], [0.95, 0.92], [1, 1]),
    width: threadWidth,
    taper: (s) => 0.45 + 0.55 * (1 - Math.abs(s - 0.45) * 1.1),
    color: flat ? 'primary' : ['secondary', 'primary', hot('dripThread')],
    alpha: flat ? 1 : fall(0.74),
    glow: 0.5,
    segments: 14,
  });

  // ---- 4. Hero viscous paste bead: extrudes, rounds up with curved dome shine, then settles flat (landAt - endAll)
  const beadDur = Math.max(0.45, endAll - landAt);
  const maxSpreadR = beadR * spread;
  const beadQuad = maxSpreadR * BEAD_ROOM * k;
  const rStart = (beadR * 0.34) / (maxSpreadR * BEAD_ROOM);
  const rRound = beadR / (maxSpreadR * BEAD_ROOM);
  const rFlat = 1 / BEAD_ROOM;

  const beadRadius = (u: number): number => {
    if (u < 0.24) return rStart + (rRound - rStart) * ease.outCubic(u / 0.24);
    if (u < 0.44) return rRound * (1 + 0.04 * Math.sin(((u - 0.24) / 0.2) * Math.PI));
    if (u < 0.8) return rRound + (rFlat - rRound) * ease.inOut((u - 0.44) / 0.36);
    return rFlat;
  };
  // Align flat-theme shrink-out with chip so the bead shrinks cleanly inside the chip with zero late floating dot.
  const shrinkStart = Math.max(0.7, (endAll * 0.8 - landAt) / beadDur);
  const shrinkEnd = Math.min(0.89, (endAll * 0.86 - landAt) / beadDur);
  const beadScale = flat ? keys([0, 1], [shrinkStart, 1], [shrinkEnd, 0]) : 1;

  fx.shape(pasteBead, {
    name: 'bead',
    at: landAt,
    dur: beadDur,
    pos: [0, -0.07],
    size: (u) => beadQuad * (typeof beadScale === 'number' ? beadScale : beadScale(u)),
    color: 'primary',
    color2: 'secondary',
    color3: own('bead') ? 'primary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.2], [0.08, 1], [0.8, 0.98], [1, 0]),
    glow: 0.55,
    p: {
      radius: beadRadius,
      stretch: calm ? 0 : keys([0, 0.85], [0.22, 0.12], [0.36, 0], [1, 0]),
      creep: (0.008 + 0.025 * visc) / BEAD_ROOM,
      sheen,
      flatness: keys([0, 0], [0.42, 0.05], [0.78, 1], [1, 1]),
      bloom: 0.65,
    },
  });

  // ---- 5. Viscous settling meniscus ripple spreading softly as the bead flattens (settleAt - settleAt+0.42s)
  const ringDur = Math.min(endAll - settleAt - 0.04, 0.42 / Math.pow(speed, 0.15));
  const ringQuad = maxSpreadR * 1.18 * RING_ROOM * k;
  const baseRingW = Math.max((0.1 * (flat ? chunk * 0.9 : 1)) / RING_ROOM, pix ? 0.125 / Math.max(0.45, ringQuad) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'spreadRing',
      at: settleAt,
      dur: ringDur,
      pos: [0, -0.07],
      size: ringQuad,
      color: 'accent',
      color2: own('spreadRing') ? 'secondary' : 'primary',
      glow: 0,
      p: {
        radius: ramp((0.55 / spread) / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: keys([0, baseRingW], [0.45, baseRingW * 0.78], [0.76, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'spreadRing',
      at: settleAt,
      dur: ringDur,
      pos: [0, -0.07],
      size: ringQuad,
      color: 'accent',
      color2: hot('spreadRing'),
      alpha: keys([0, 0], [0.18, 0.75], [0.75, 0.3], [1, 0]),
      glow: 0.75,
      p: {
        radius: ramp((0.55 / spread) / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: ramp(baseRingW, baseRingW * 0.22, ease.out),
        bloom: 0.85,
      },
    });
  }

  // ---- 6. Micro-droplets & specular sheen flecks released as the paste snaps and settles (0.14s - 0.82s)
  if (fx.p.droplets >= 1) {
    const dropSize: [number, number] = flat ? [0.055, 0.088] : [0.058, 0.098];
    const dropSizeOver = pix
      ? keys([0, 0.5], [0.16, 1], [0.7, 0.75], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.74, 0.75], [1, 0.1]);
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: landAt + 0.04,
      emit: 0.14,
      count: fx.p.droplets * n,
      life: pix ? [0.26, 0.44] : [0.32, 0.54],
      from: { shape: 'ring', r: beadR * 0.45, at: [0, 0] },
      spread: 0.9,
      speed: [0.8 * speed, 2.2 * speed],
      drag: 2.8,
      gravity: 4.8,
      size: dropSize,
      sizeOver: dropSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: own('droplets') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
      glow: 0.75,
    });
  }

  // ---- Subtle workbench lamp bounce, micro landing nudge, and tactile drop sounds
  fx.light({
    name: 'light',
    at: landAt,
    dur: 0.58,
    pos: [0, 0.02],
    color: 'accent',
    intensity: keys([0, 0.5], [0.3, 1.15 * Math.min(1.3, sheen)], [1, 0]),
    radius: (1.6 + chipHalf) * k,
  });
  fx.feel({ at: landAt, shake: 0.03 });
  fx.sound('whoosh', { at: 0.02, volume: 0.35, pitch: 0.72 });
  fx.sound('pop', { at: landAt + 0.04, volume: 0.52, pitch: 0.85 });
  fx.sound('sparkle', { at: settleAt, volume: 0.3, pitch: 1.18 });
}

export default defineEffect({
  id: 'liquid.thermal-paste-spread',
  title: 'Thermal Paste Spread',
  category: 'liquid',
  kind: 'liquid',
  objects: ['chip', 'nozzle'],
  use: 'A thin plastic syringe tip squeezes a viscous bead of thermal paste onto the centre of a small square processor chip; the bead rounds up with a soft dome shine and settles flat under its own weight. Place it at the chip centre.',
  find: {
    en: [
      'thermal paste',
      'syringe drip',
      'paste bead',
      'processor chip',
      'cpu paste',
      'viscous drop',
      'paste spread',
      'heatsink compound',
    ],
    zh: ['导热硅脂', '涂硅脂', '注射器滴落', '芯片硅脂', '膏体摊平', '粘稠液滴'],
  },
  events: ['item.drop', 'ui.confirm', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0, 0.25],
  extentMax: 3.6,
  elemental: true,
  source: 'thermal-paste-spread/grey-paste-syringe-nozzle-drip',
  params: {
    beadSize: {
      default: 0.58,
      min: 0.3,
      max: 0.92,
      about: 'Radius of the extruded thermal paste bead as it rounds up on the chip, in units.',
    },
    dripSpeed: {
      default: 1,
      min: 0.5,
      max: 1.85,
      about: 'How briskly the syringe lowers, squeezes out the bead, snaps the thread and settles flat.',
    },
    spreadRatio: {
      default: 1.45,
      min: 1.05,
      max: 1.95,
      about: 'How wide the paste bead spreads as it settles flat under its own weight, relative to its initial bead size.',
    },
    chipSize: {
      default: 1.2,
      min: 0.75,
      max: 1.75,
      about: 'Half-width of the small square processor chip under the paste bead, in units.',
    },
    sheen: {
      default: 0.85,
      min: 0.15,
      max: 1.5,
      about: 'Brightness and crispness of the soft dome highlight across the rounding paste bead.',
    },
    viscosity: {
      default: 0.55,
      min: 0.1,
      max: 1,
      about: 'Thickness of the stretching paste filament and organic viscous creep as the compound settles.',
    },
    droplets: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Tiny micro-beads and specular flecks shaken loose when the paste thread snaps; 0 for none.',
    },
  },
  variants: {
    silverGrey: {
      about: 'Classic dull silver-grey silicone thermal compound on a steel heat-spreader with a soft matte sheen.',
      colors: ['#9da6b0', '#505863', '#e2ebf2'],
      params: { sheen: 0.6, viscosity: 0.75, spreadRatio: 1.35, droplets: 4 },
    },
    liquidMetal: {
      about: 'High-gloss gallium liquid metal: fast, runny chrome-cyan bead with mirror-bright specular sheen and extra micro-droplets.',
      colors: ['#b8f2ff', '#406880', '#ffffff'],
      speed: 1.25,
      params: { dripSpeed: 1.65, sheen: 1.45, viscosity: 0.18, spreadRatio: 1.65, droplets: 18 },
    },
    copperPaste: {
      about: 'Heavy copper-infused thermal grease: warm bronze-orange compound squeezed slowly into a thick wide mound.',
      colors: ['#e08b4f', '#7a351c', '#ffd38a'],
      speed: 0.78,
      params: { beadSize: 0.82, dripSpeed: 0.62, viscosity: 0.92, spreadRatio: 1.25, droplets: 6 },
    },
    greyPasteStreak: {
      about: 'A short streak of thick grey paste draws together and settles into a flat dab.',
      colors: ['#999b9d', '#696b6e', '#c2c4c5'],
      glow: 0,
      speed: 0.82,
      scale: 2.4,
      intensity: 0.55,
      params: { beadSize: 0.3, dripSpeed: 0.5, spreadRatio: 1.55, sheen: 0.36, viscosity: 0.82, droplets: 0 },
      parts: {
        chip: { off: true }, nozzle: { off: true }, spreadRing: { off: true }, light: { off: true },
        bead: { size: 0.72 }, dripThread: { size: 1.25 },
      },
    },
    bareBead: {
      about: 'Just the viscous paste bead dropping and settling cleanly in place, with the chip plate and settling ripple hidden.',
      colors: ['#63e6be', '#1c7c6b', '#d3f9d8'],
      params: { beadSize: 0.72, spreadRatio: 1.6, droplets: 10 },
      parts: { chip: { off: true }, spreadRing: { off: true } },
    },
    greenPaste: {
      about: 'Vivid green thermal compound: a glossy bright-green bead spreading wide over the chip with bright green flecks.',
      colors: ['#22dd55', '#0a4a22', '#c4ffd9'],
      params: { sheen: 1.15, viscosity: 0.48, spreadRatio: 1.58, droplets: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

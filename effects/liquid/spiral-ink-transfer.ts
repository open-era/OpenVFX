import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { inkTransferTip, spiralInk, transferSheet } from '../../shapes/spiral-ink-transfer.ts';

type Params = 'sheetSize' | 'reach' | 'turns' | 'arms' | 'stroke' | 'inkBleed' | 'sheen' | 'mist' | 'wobble';

const DURATION = 2.4;
// Layer shares of the play, in u (0..1).
const EXIT_FROM = 0.80;
const EXIT_TO = 0.96;
// Reveal window in seconds: the spiral winds out from the centre while the ink droplets settle onto it.
const REVEAL_FROM = 0.06;
const REVEAL_TO = 1.56;

// The sheet shape draws a near-square note rectangle inside its square quad: |x| <= 0.74, |y| <= 0.64.
const SHEET_H = 0.64;
// The spiral quad carries its outer radius plus a margin for the bleed halo and the wobble.
const INK_PAD = 1.5;
// Share of the usable sheet height the spiral's outer radius may reach at `reach` 1.
const REACH_FACTOR = 0.94;
// Inner start radius of the spiral as a share of its outer radius.
const INNER = 0.08;

/** Shared builder for the normal and reduced-motion plays; calm eases the transfer and thins the droplet mist. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sheetSize, reach, turns, arms, stroke, inkBleed, sheen, mist, wobble } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const calmK = calm ? 0.5 : 1;

  const S = sheetSize; // half-width of the sheet quad in units, at intensity 1
  const paperH = SHEET_H * S;
  const R = reach * paperH * REACH_FACTOR; // outer spiral radius in units at intensity 1
  const inkHalf = R * INK_PAD; // half-size of the spiral quad at intensity 1
  const pReach = 1 / INK_PAD;
  const armCount = Math.max(1, Math.round(arms));
  // Radial pitch between neighbouring coils in units; the stroke never fills more than 86% of it, so coils
  // stay separate at any combination of parameters.
  const spacing = (R * (1 - INNER)) / Math.max(1e-4, turns * armCount);
  const strokeUnits = Math.min(stroke * R, 0.86 * spacing);
  const pWidth = (strokeUnits * 0.5) / inkHalf; // stroke half-width in the spiral quad's uv
  const wob = wobble * (calm ? 0.4 : 1);
  const phase = fx.rand.angle();
  const sheetRot = fx.rand.range(-0.045, 0.045);

  // The ink winds outward from the centre with a brisk start, then drags steadily to the rim.
  const revealAt = (u: number): number => {
    const t = u * DURATION;
    const c = clamp01((t - REVEAL_FROM) / (REVEAL_TO - REVEAL_FROM));
    return calm ? ease.smooth(c) : lerp(c, ease.outCubic(c), 0.55);
  };
  // Clean collapse before the play ends, so no ghost stays in any theme.
  const exitK = (u: number): number => 1 - ease.inCubic(clamp01((u - EXIT_FROM) / (EXIT_TO - EXIT_FROM)));

  // ---- 1. The paper sheet on the table (object part: turns off cleanly with objects: false).
  const sheetOwn = fx.recoloured('sheet', true);
  const sheetAny = fx.recoloured('sheet');
  const paperBody: Role = sheetOwn ? 'primary' : sheetAny ? 'core' : 'light';
  const paperFibre: Role = sheetOwn ? 'secondary' : sheetAny ? 'primary' : 'accent';
  const paperShade: Role = sheetOwn ? 'accent' : sheetAny ? 'secondary' : 'dark';
  const sheetAlpha = keys([0, 0], [0.03, 1], [EXIT_FROM, 1], [0.94, 0]);

  fx.shape(transferSheet, {
    name: 'sheet',
    space: 'ground',
    size: k * S,
    rot: sheetRot,
    color: paperBody,
    color2: paperFibre,
    color3: paperShade,
    alpha: sheetAlpha,
    glow: 0,
    p: {
      open: 1,
      grain: 0.55,
      tintMix: 0.09,
      fold: 0.65,
      stain: (u: number) => 0.6 * revealAt(u),
    },
  });

  // ---- 2. The spiral ink stroke transferred onto the sheet, with its wet soak halo.
  // Default plays use deep carbon ink with a coloured chromatographic soak and a paper-white wet sheen;
  // any game recolour routes the body, the soak and the sheen through primary, secondary and accent.
  const inkRecol = fx.recoloured('ink');
  const inkBody: Role = inkRecol ? 'primary' : 'ink';
  const inkRim: Role = 'secondary';
  const inkSheen: Role = inkRecol ? 'accent' : 'light';

  const spiralP = {
    arms: armCount,
    turns,
    inner: INNER,
    reach: pReach,
    width: pWidth,
    reveal: (u: number) => revealAt(u),
    wobble: wob,
    bleed: inkBleed,
    sheen,
    phase,
  };

  fx.shape(spiralInk, {
    name: 'ink',
    space: 'ground',
    size: (u: number) => k * inkHalf * exitK(u),
    color: inkBody,
    color2: inkRim,
    color3: inkSheen,
    glow: 0.12,
    p: spiralP,
  });

  // ---- 3. The wet transfer bead riding the growing front of each spiral arm.
  const glintEnv = (u: number): number => {
    const rev = revealAt(u);
    const grow = ease.outCubic(clamp01(u / 0.05));
    const done = 1 - ease.outCubic(clamp01((rev - 0.9) / 0.1));
    return grow * done * exitK(u) * clamp01(sheen * 1.1);
  };

  fx.shape(inkTransferTip, {
    name: 'glint',
    space: 'ground',
    size: (u: number) => k * inkHalf * glintEnv(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.45,
    p: {
      arms: armCount,
      turns,
      inner: INNER,
      reach: pReach,
      phase,
      wobble: wob,
      reveal: (u: number) => revealAt(u),
      radius: 0.075,
    },
  });

  // ---- 4. Ink droplets falling from the layer above the sheet onto the fresh spiral (from3d emission).
  // They descend with real gravity and wind, shortening as they settle, so the transfer stays under the game's forces.
  const mistN = Math.max(1, Math.round(mist * fx.intensity * calmK));
  fx.field({
    name: 'mist',
    space: 'ground',
    sprite: 'mote',
    count: mistN,
    emit: 1.0,
    life: [0.44, 0.6],
    from3d: {
      shape: 'box',
      w: 1.2 * S * k,
      h: 1.16 * S * k,
      d: 0.24 * S * k,
      at: [0, 0, 0.85 * S * k],
    },
    tilt: -Math.PI / 2 + 0.18,
    speed: [0.2 * k, 0.7 * k],
    gravityZ: -7 * k,
    drag: 0.35,
    size: [0.045 * k, 0.095 * k],
    aspect: [1.0, 1.4],
    rot: [0, 6.2831853],
    sizeOver: keys([0, 0.18], [0.08, 1], [0.55, 0.85], [0.82, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.55, 0.95], [0.85, 0], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: 0.55,
  });

  fx.sound('sweep', { at: 0.02, volume: 0.42, pitch: 1.12 });
  fx.sound('drip', { at: 0.46, volume: 0.4, pitch: 0.86 });
  fx.sound('shimmer', { at: 1.32, volume: 0.34, pitch: 1.08 });
  if (!calm) fx.feel({ at: 0.04, shake: 0.035 });
}

export default defineEffect({
  id: 'liquid.spiral-ink-transfer',
  title: 'Spiral ink transfer',
  category: 'liquid',
  kind: 'trace',
  objects: ['sheet'],
  use: 'Play on a notice, document or card when a spiral of ink is transferred onto the sheet, as if pressed from a stamp or bled through from the page above.',
  find: {
    en: [
      'spiral ink transfer',
      'ink spiral on paper',
      'spiral ink on sheet',
      'ink transferred to sheet',
      'spiral print on paper',
      'ink stamp spiral',
      'sumi spiral sheet',
      'spiral ink trace',
      'ink mist onto paper',
    ],
    zh: ['螺旋墨印', '纸上螺旋墨水', '墨迹螺旋转移', '纸面螺旋墨迹', '印章墨螺旋', '螺旋墨迹显影', '墨滴落纸'],
  },
  events: ['item.drop', 'spell.cast', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.44,
  extentMax: 1.82,
  params: {
    sheetSize: { default: 1.36, min: 1.16, max: 1.68, about: 'Half-width of the paper sheet in scene units.' },
    reach: { default: 0.94, min: 0.55, max: 0.97, about: 'Outer radius of the ink spiral as a share of the sheet height.' },
    turns: { default: 1.6, min: 1.1, max: 1.9, about: 'Turns each spiral arm makes from the centre to its outer tip.' },
    arms: { default: 2, min: 1, max: 3, about: 'How many spiral arms are transferred, rounded to a whole number.' },
    stroke: { default: 0.21, min: 0.12, max: 0.26, about: 'Full width of the ink stroke as a share of the spiral outer radius.' },
    inkBleed: { default: 0.55, min: 0, max: 1, about: 'Width and strength of the wet soak halo around the stroke; 0 for a crisp dry edge.' },
    sheen: { default: 0.75, min: 0, max: 1, about: 'Wet highlight on the fresh ink and the transfer bead at its tip; 0 for none.' },
    mist: { default: 34, min: 6, max: 64, about: 'Number of ink droplets falling onto the sheet as the spiral transfers.' },
    wobble: { default: 0.55, min: 0, max: 1, about: 'Organic wobble of the spiral line as it is drawn.' },
  },
  variants: {
    quickPress: {
      about: 'A quick, compact double spiral stamped onto a smaller sheet with only a few droplets.',
      scale: 0.86,
      speed: 1.5,
      params: { sheetSize: 1.24, turns: 1.35, stroke: 0.25, mist: 14, reach: 0.86, sheen: 0.85 },
    },
    grandSpiral: {
      about: 'A large, slow three-arm spiral that fills the whole sheet under a heavy mist of droplets.',
      scale: 1.12,
      speed: 0.85,
      params: { sheetSize: 1.66, turns: 1.85, arms: 3, stroke: 0.17, mist: 58, reach: 0.97, inkBleed: 0.7 },
    },
    drySumi: {
      about: 'One broad matte brush spiral with a generous wet bleed and no sheen, for a quiet sumi ink look.',
      speed: 0.95,
      params: { arms: 1, turns: 1.9, stroke: 0.26, inkBleed: 0.95, sheen: 0, mist: 10, wobble: 0.85, reach: 0.9 },
    },
    wetFountain: {
      about: 'Bright wet turquoise ink with full sheen and a thick shower of glowing droplets.',
      colors: ['#22e6c8', '#0d7f9c', '#ff7bd0', '#eafffb'],
      speed: 1.15,
      params: { turns: 1.55, stroke: 0.19, sheen: 1, inkBleed: 0.7, mist: 60, reach: 0.95 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

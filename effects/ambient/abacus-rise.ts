import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { abacusBeads, abacusClick, abacusFrame } from '../../shapes/abacus-rise.ts';

const closing = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.86) / 0.115)));

/**
 * Upright plate normal in effect axes: right, height, toward the viewer. The counting frame stands in
 * space as a real upright object: the wooden frame is the rear plate, the beads ride on their rods in
 * front of it and the seating click rings flare in front of the beads. Each plate carries its own
 * depth, and a small mounted lean and turn give the abacus a real angle as the camera orbits. Flat
 * hosts ignore z and facing, so the 2D picture keeps its exact place, size, colour and timing.
 */
const facing = (yaw: number, pitch: number): Vec3 => {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
};

function build(fx: Fx) {
  const { columns, beads, beadSize, spacing, rise, slide, cadence, click } = fx.p as Record<
    'columns' | 'beads' | 'beadSize' | 'spacing' | 'rise' | 'slide' | 'cadence' | 'click', number>;
  const D = fx.duration;
  const calm = fx.reduced === true;
  const cols = Math.max(2, Math.round(columns));
  const rows = Math.max(2, Math.round(beads));
  const r = beadSize * Math.sqrt(fx.intensity);
  const spread = spacing * r;
  const pitch = 2.0 * r;
  const stackH = (rows - 1) * pitch;
  const gap = rise * r * (calm ? 0.28 : 1);
  const L = 2 * stackH + gap;
  const halfCols = (cols - 1) * 0.5;
  const beam = 0.95 * r;
  const outerX = halfCols * spread + 1.08 * r + beam;
  const outerY = L * 0.5 + 1.08 * r + beam;
  const beadX = halfCols * spread + 1.25 * r;
  const beadY = L * 0.5 + 1.25 * r;
  const clickX = halfCols * spread + (click + 0.55) * r;
  const clickY = L * 0.5 + (click + 0.55) * r;

  const n = cols * rows;
  const t0 = 0.035 * D;
  const slideT = slide * D;
  const stepT = n > 1 ? (cadence * D) / (n - 1) : 0;
  const flashT = 0.10 * D;
  const flip = fx.rand.next() < 0.5 ? 1 : 0;
  const gloss = fx.rand.range(0, 1);
  // Depth stages of the counting frame in bead-radius units: the wooden frame sits at the back, the
  // beads ride on the rods a little in front of it and the click rings flare just in front of the beads.
  const frameZ = -0.42 * r;
  const beadZ = 0.09 * r;
  const clickZ = 0.50 * r;
  const plane = facing(0.10, 0.17);

  fx.shape(abacusFrame, {
    name: 'frame', dur: D, pos: [0, 0, frameZ], facing: plane, size: [outerX, outerY], alpha: closing,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { cols, spread, rod: 0.14 * r, beam, gloss },
  });
  fx.shape(abacusBeads, {
    name: 'beads', dur: D, pos: [0, 0, beadZ], facing: plane, size: [beadX, beadY], alpha: closing,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { cols, rows, spread, pitch, r, gap, t0, step: stepT, slide: slideT, flip, gloss },
  });
  for (let row = 0; row < rows; row++) {
    fx.shape(abacusClick, {
      name: 'clicks', dur: D, pos: [0, 0, clickZ], facing: plane, size: [clickX, clickY], alpha: closing,
      color: 'core', color2: 'accent', glow: 0.6,
      p: { cols, rows, spread, pitch, r, gap, t0, step: stepT, slide: slideT, row, flip, click, flash: flashT },
    });
  }

  // One click for every bead, the pitch climbing along the run.
  for (let col = 0; col < cols; col++) {
    const order = flip ? cols - 1 - col : col;
    for (let row = 0; row < rows; row++) {
      const i = order * rows + row;
      const at = t0 + stepT * i + slideT;
      const t = n > 1 ? i / (n - 1) : 0;
      fx.sound('click', { at, pitch: 0.94 + 0.34 * t, volume: 0.2 });
    }
  }
  fx.sound('chime', { at: t0 + stepT * (n - 1) + slideT + 0.04, pitch: 1.35, volume: 0.14 });
}

export default defineEffect({
  id: 'ambient.abacus-rise',
  title: 'Abacus beads sliding up',
  category: 'ambient',
  use: 'Place at a tally board or reward spot when a count adds up bead by bead on a wooden counting frame.',
  find: {
    en: ['abacus beads sliding up', 'abacus counting up', 'beads rising on rods', 'wooden counting frame', 'tally beads climbing'],
    zh: ['算盘珠子依次上滑', '算珠逐颗上升', '拨算盘计数', '木算盘'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once',
  duration: 2.4,
  extent: 1.9,
  extentMax: 3.3,
  kind: 'lamprow',
  objects: ['frame'],
  params: {
    columns: { default: 4, min: 3, max: 5, about: 'Number of vertical rods on the counting frame.' },
    beads: { default: 3, min: 2, max: 4, about: 'Beads stacked on each rod.' },
    beadSize: { default: 0.23, min: 0.17, max: 0.3, about: 'Radius of one bead in scene units.' },
    spacing: { default: 3, min: 2.5, max: 3.8, about: 'Spacing between rods in bead radii.' },
    rise: { default: 3.4, min: 2.2, max: 4.6, about: 'Empty rise between the low and high bead stacks in bead radii.' },
    slide: { default: 0.095, min: 0.055, max: 0.13, about: 'Share of the play each bead takes to slide up.' },
    cadence: { default: 0.5, min: 0.3, max: 0.55, about: 'Share of the play from the first bead seating to the last.' },
    click: { default: 1.5, min: 1, max: 2, about: 'Reach of each seating click ring in bead radii.' },
  },
  variants: {
    quick: {
      about: 'A small fast frame for tallying a quick streak, with few short beads and tight clicks.',
      colors: ['#7cf3ff', '#1a4f6e', '#eaffff'],
      params: { columns: 3, beads: 2, beadSize: 0.18, spacing: 2.7, rise: 2.6, slide: 0.06, cadence: 0.32, click: 1.15 }, speed: 1.35,
    },
    heirloom: {
      about: 'Large warm brass-wood beads with big slow rings for a ceremonial or high-value payout.',
      colors: ['#ffd166', '#7a3b14', '#fff3c4'],
      params: { beads: 2, beadSize: 0.29, spacing: 3.1, rise: 4, slide: 0.11, cadence: 0.42, click: 1.85 }, speed: 0.8,
    },
    jade: {
      about: 'Cool jade beads whose wide rings flash green as each bead snaps to the top.',
      colors: ['#4de3a2', '#0f5f52', '#d6ffea'],
      params: { beadSize: 0.24, rise: 3.6, click: 1.95 },
    },
    ghost: {
      about: 'Moonlit beads rising alone with no wooden frame, for quiet or ghostly scenes.',
      colors: ['#b9d4ff', '#33477f', '#f2f8ff'],
      parts: { frame: { off: true } },
      params: { beadSize: 0.22, spacing: 3.2, rise: 3.8, click: 1.4 },
    },
  },
  build,
  reduced: build,
});

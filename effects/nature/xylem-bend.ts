import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { xylemVessels, xylemRoot } from '../../shapes/xylem-bend.ts';

type Controls = 'cells' | 'stalkHeight' | 'stalkWidth' | 'sway' | 'bands' | 'flow' | 'water' | 'root';
/** One pass of the sway: 3 seconds, a whole number of drawings at 12 and 15 a second, so stepped themes loop whole. */
const PERIOD = 3;
/** Share of the spacing a vessel's radius takes up, leaving a slim gap between neighbours. */
const FILL = 0.9;
/** How far the swing can reach past the sway parameter, including the small second harmonic. */
const SWING = 1.2;
const UP = Math.PI / 2;

/** Both versions share one builder; `calm` is the reduced-motion one, a gentle flex with no bouncy swing. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const cells = Math.max(2, Math.round(fx.p.cells));
  const height = fx.p.stalkHeight;
  const width = fx.p.stalkWidth;
  const bands = Math.round(fx.p.bands);
  const flow = Math.round(fx.p.flow);
  const sway = fx.p.sway * (calm ? 0.26 : 1);
  const rootR = fx.p.root;
  const phase = fx.rand.next() * TAU;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // Bounds of the bundle at this play's parameters; the quad holds the bend room on both sides.
  const spacing = width / cells;
  const rMax = 0.5 * spacing * FILL * 1.02;
  const halfW = 0.5 * width + rMax + sway * SWING + 0.06;
  const bottomPad = 0.03;
  const topPad = 0.1 + 0.02 * height + rMax + 0.04;
  const halfH = (height + bottomPad + topPad) / 2;
  const posY = halfH - bottomPad;
  // Every vessel bends with this same deflection; the seed only picks where in the swing the play opens.
  const bend = (u: number): number => sway * (Math.sin(TAU * u + phase) + 0.12 * Math.sin(2 * TAU * u + phase * 2));
  // Shrink on stop: the quad, the geometry inside it and the root scale down together so nothing is cut off.
  const shrink = keys([0, 1], [0.4, 1], [0.85, 0], [1, 0]);

  // ---- the rooted base on the ground
  fx.shape(xylemRoot, {
    name: 'root', space: 'ground', pos: [0, 0], size: [rootR * 1.12, rootR],
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.25 : 0,
    p: { roots: cells + 2, wiggle: 0.05, time: (u) => u },
    close: { size: shrink },
  });

  // ---- the bundle of xylem vessels bending together
  fx.shape(xylemVessels, {
    name: 'cells', pos: [0, posY], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0,
    p: { n: cells, width, height, bend, flex: 1.65, bands, flow, time: (u) => u, fill: FILL, base: bottomPad },
    close: { size: shrink, p: { width: shrink, height: shrink, bend: shrink, base: shrink } },
  });

  // ---- water drawn up through the vessels, filling the bundle's volume in three dimensions
  const rate = fx.p.water * fx.intensity;
  if (rate > 0) {
    fx.field({
      name: 'water', sprite: 'mote', rate, life: [0.75, 1.5],
      from: { shape: 'box', w: width * 0.8, h: height * 0.86, at: [0, height * 0.47] },
      from3d: { shape: 'box', w: width * 0.8, h: height * 0.86, d: 0.42 + 0.3 * width, at: [0, height * 0.47, 0] },
      dir: UP, spread: 0.26, tilt: 0.1,
      speed: [0.35 * k, 0.75 * k], gravity: -0.25 * k, drag: 0.35,
      size: [0.045 * k, 0.09 * k],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [1, 0]) : keys([0, 0], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: pix ? undefined : keys([0, 0], [0.16, 0.9], [0.72, 0.85], [1, 0]),
      flow: { strength: 0.07 * (calm ? 0.4 : 1), scale: 0.45, scroll: 0.4, z: 0.05 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.12,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.light({ name: 'root', color: 'accent', intensity: (u) => 0.32 + 0.15 * Math.sin(TAU * u + phase), radius: rootR * 2.6 });
  fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.78 });
}

export default defineEffect({
  id: 'nature.xylem-bend',
  title: 'Xylem cells bending in unison',
  category: 'nature',
  use: 'Place the rooted base of a vascular bundle on the soil in a plant or botanical scene to show the xylem vessels bending together as water rises through them.',
  find: {
    en: ['xylem cells bending', 'xylem cells bending in unison', 'vascular bundle swaying', 'plant vessels flexing together', 'water transport cells swaying', 'botany bundle bend'],
    zh: ['木质部细胞齐弯', '导管细胞一起弯曲', '维管束摆动', '植物细胞弯曲', '木质部导管'],
  },
  events: ['ambient.fireflies', 'buff.regen'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.7,
  center: [0, 0.65],
  extent: 1.7,
  extentMax: 2.35,
  kind: 'strips',
  objects: ['cells'],
  params: {
    cells: { default: 5, min: 3, max: 9, about: 'How many xylem vessels stand in the bundle (rounded).' },
    stalkHeight: { default: 2, min: 1.4, max: 2.6, about: 'How tall the bundle stands, in units.' },
    stalkWidth: { default: 1.5, min: 1, max: 2, about: 'How wide the bundle is across, in units.' },
    sway: { default: 0.55, min: 0.15, max: 0.95, about: 'How far the tips bend away from upright at each swing, in units.' },
    bands: { default: 6, min: 2, max: 10, about: 'Helical wall thickenings along each vessel (rounded).' },
    flow: { default: 2, min: 1, max: 4, about: 'Water pulses rising through the vessels per loop (rounded).' },
    water: { default: 16, min: 0, max: 36, about: 'Water motes rising through the bundle each second; 0 for none.' },
    root: { default: 1.05, min: 0.6, max: 1.5, about: 'Radius of the rooted base ring on the ground, in units.' },
  },
  variants: {
    spring: {
      about: 'Young spring vessels: a wide bright-green bundle with many slender cells, a quick bounce and a busy flow of water.',
      colors: ['#7dff6b', '#14664a', '#fff27a', '#ffffff'],
      speed: 1.25,
      params: { cells: 8, stalkHeight: 2.1, stalkWidth: 1.85, sway: 0.72, bands: 4, flow: 3, water: 28, root: 1.15 },
    },
    weathered: {
      about: 'Old weathered wood: fewer, thicker amber-brown vessels with many dark bands, bent slowly and deeply with little water.',
      colors: ['#c98a49', '#4d2b16', '#ffe1a1', '#fff7e3'],
      speed: 0.62,
      params: { cells: 4, stalkHeight: 1.85, stalkWidth: 1.75, sway: 0.34, bands: 10, flow: 1, water: 8, root: 1.3 },
    },
    deepBend: {
      about: 'A tall teal bundle leaning far over in slow unison, with a broad root ring and calm pulses of water.',
      colors: ['#3ad1c4', '#0b4a55', '#ffe27a', '#f4ffff'],
      speed: 0.7,
      params: { cells: 7, stalkHeight: 2.55, stalkWidth: 1.95, sway: 0.94, bands: 8, flow: 1, water: 12, root: 1.45 },
    },
    seedling: {
      about: 'A tiny quick seedling bundle: four short narrow vessels for close-ups or small props.',
      scale: 0.62,
      speed: 1.35,
      params: { cells: 4, stalkHeight: 1.4, stalkWidth: 1.05, sway: 0.42, bands: 3, flow: 3, water: 14, root: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

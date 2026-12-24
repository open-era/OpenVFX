import { bump, defineEffect, ease, fall } from '../../core/index.ts';
import type { Curve, Fx, ShapeSpec } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { doorWedge } from '../../shapes/ambient-door-wedge.ts';

type Params =
  | 'doorGap' | 'openTime' | 'floorReach' | 'fanOut' | 'tileSize' | 'tileLines' | 'motes' | 'moteSize' | 'warmth';

/** The whole play, in seconds. */
const LENGTH = 3;
/** Seconds the door takes to swing shut at the end. */
const SHUT = 0.7;
const WEDGE = 0;
const TILES = 1;
const SLIT = 2;

/** Both versions share one builder; `calm` is the reduced-motion one: the light is fixed and does not slide. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.floorReach;
  const k = Math.sqrt(fx.intensity);
  const open = Math.min(fx.p.openTime, LENGTH - SHUT - 0.4);
  // How open the door is over the play (u is 0..1): it cracks open, holds, then swings shut. Everything on the floor is
  // scaled by it, so the light is gone when the door is.
  const ajar: Curve = (u) => {
    const t = u * LENGTH;
    if (t < open) return calm ? 1 : ease.out(t / open);
    if (t < LENGTH - SHUT) return 1;
    return 1 - ease.in((t - (LENGTH - SHUT)) / SHUT);
  };
  // The wedge slides out across the floor while it opens and withdraws as the door shuts.
  const run: Curve = (u) => {
    const a = ajar(u);
    return R * (calm ? a : 0.15 + 0.85 * a);
  };
  // Full strength until the very end, then out, so nothing is left drawn at the last frame.
  const gone: Curve = (u) => Math.min(1, (1 - u) / 0.04);
  const H = Math.max(1, fx.p.doorGap + R * fx.p.fanOut) * 1.1;
  // The quad starts a little before the door, so the light is never cut by its edge.
  const PAD = 0.3;
  const Q = (R * 1.1 + PAD) / 2;
  const size: [number, number] = [Q, H];
  const pos: [number, number] = [Q - PAD, 0];
  const base = { size, pos, loop: false };
  const common = (name: string, mode: number, color: ShapeSpec['color'], color2: ShapeSpec['color2'], color3: ShapeSpec['color3'], p: Record<string, Curve>): void => {
    fx.shape(doorWedge, {
      ...base, name, color, color2, color3, dur: LENGTH, alpha: gone,
      p: { mode, open: (u) => fx.p.doorGap * ajar(u), slope: fx.p.fanOut, reach: run, tile: fx.p.tileSize, ...p },
    });
  };
  // The lit wedge, hot at the door and cooling to the colour of the far light.
  common('wedge', WEDGE, 'primary', 'core', 'secondary', { pad: PAD, cool: 0.6 });
  // The tiles the light falls on, drawn only inside it.
  if (fx.p.tileLines > 0) common('tiles', TILES, 'accent', 'core', 'core', { pad: PAD, line: fx.p.tileLines * 0.05 });
  else common('tiles', TILES, 'accent', 'core', 'core', { pad: PAD, line: 0.006 });
  // The bright slit of the open door.
  common('doorway', SLIT, 'accent', 'core', 'core', { pad: PAD });

  // Where the light lands at the far end: a warm pool that rises as the wedge arrives and goes with it.
  const arrive: Curve = (u) => Math.max(0, ajar(u) - 0.85) / 0.15;
  fx.shape(disc, {
    name: 'warmth', loop: false, dur: LENGTH, pos: (u) => [run(u) * 0.96 + 0, 0], color: 'accent', color2: 'core', glow: 0.5, rot: 0,
    size: (u) => fx.p.warmth * 0.75 * arrive(u) * k, alpha: gone, p: { radius: 0.62, hole: -1, bloom: 1 },
  });

  // Dust turning in the light.
  fx.sprites({
    name: 'motes', loop: false, at: open * 0.4, dur: LENGTH - SHUT - open * 0.4 - 0.5, sprite: 'mote', rate: fx.p.motes * fx.intensity,
    life: [0.4, 0.7], from: { shape: 'box', w: R * 0.45, h: Math.max(0.3, R * fx.p.fanOut * 0.8), at: [R * 0.55, 0] },
    speed: [0.05, 0.25], drag: 1, gravity: -0.15, size: [0.03 * fx.p.moteSize, 0.07 * fx.p.moteSize], sizeOver: fall(0.3),
    alphaOver: bump(0.4), color: ['core', 'accent', 'primary'], glow: 0.7,
  });

  fx.sound('sweep', { volume: 0.3 });
  fx.sound('whoosh', { at: LENGTH - SHUT, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.small-hours',
  title: 'Door light wedge',
  category: 'ambient',
  kind: 'lightcast',
  objects: ['tiles', 'doorway'],
  use: 'A door cracks open in a dark room and a wedge of light slides across the floor, reaches something at its far end, then the door swings shut. Play it at the doorway, pointing along +x.',
  find: {
    en: ['door light', 'light wedge', 'door ajar', 'light under door', 'night kitchen', 'midnight', 'door opening', 'light across floor', 'sleeper', 'creeping light'],
    zh: ['门缝光', '光楔', '开门', '深夜', '地板光', '夜厨房'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: LENGTH,
  extent: 2.2,
  center: [1.9, 0],
  extentMax: 4.4,
  source: 'small-hours/door-opening-wedge',
  params: {
    doorGap: { default: 0.25, min: 0.1, max: 0.5, about: 'Half the gap of the open door at its widest, in units.' },
    openTime: { default: 1.2, min: 0.5, max: 2, about: 'Seconds the door takes to open and the light to slide out; it holds after that and then shuts.' },
    floorReach: { default: 3.5, min: 2, max: 5, about: 'How far the wedge of light runs across the floor, in units.' },
    fanOut: { default: 0.3, min: 0.15, max: 0.6, about: 'How fast the wedge widens as it runs: 0.15 is a narrow shaft, 0.6 a broad fan.' },
    tileSize: { default: 0.5, min: 0.25, max: 1, about: 'Size of one floor tile in units.' },
    tileLines: { default: 1, min: 0, max: 2, about: 'Thickness of the lines between the tiles, 2 is twice as thick; 0 for hairlines.' },
    motes: { default: 14, min: 0, max: 40, about: 'Specks of dust turning in the light each second; 0 for none.' },
    moteSize: { default: 1, min: 0.5, max: 2, about: 'Size of the dust specks.' },
    warmth: { default: 0.5, min: 0.2, max: 1, about: 'Size of the pool of light where the wedge lands at its far end.' },
  },
  variants: {
    moonlight: {
      about: 'A cold blue wedge, long and thin, for a night window instead of a door.',
      colors: ['#7fa8ff', '#2b3f8a', '#c9dcff', '#ffffff'], params: { fanOut: 0.2, floorReach: 4.2, tileLines: 0.5 },
    },
    emergency: {
      about: 'A wide red wedge that opens fast, for an alarm or a warning light under a door.',
      colors: ['#ff3a2a', '#7a0c0c', '#ff9a4a', '#ffe0d0'], params: { openTime: 0.6, fanOut: 0.5, doorGap: 0.4 },
    },
    candle: {
      about: 'A short, warm, slow wedge with plenty of dust, for a room lit by a candle.',
      colors: ['#ffb347', '#a8501a', '#ffe08a', '#fff4d6'], params: { floorReach: 2.4, openTime: 1.9, motes: 30, warmth: 0.9 },
    },
    crack: {
      about: 'A thin sliver of light with no floor tiles or dust, for a door barely open.',
      params: { doorGap: 0.1, fanOut: 0.15, motes: 0 }, parts: { tiles: { off: true } },
    },
    foldingFlare: {
      about: 'A wedge of amber light fans out, flares gold at its wide end and folds back to a point.',
      colors: ['#ff9328', '#ed4010', '#ffbf42', '#fff6ca'],
      speed: 1.8, intensity: 1.25, glow: 1.3,
      params: { doorGap: 0.1, fanOut: 0.42, floorReach: 3.4, openTime: 1.65, motes: 0, warmth: 0.9 },
      parts: { tiles: { off: true }, doorway: { off: true }, warmth: { stretch: [1, 3.2] } },
    },
    hallwaySlice: {
      about: 'A narrow, cold pale-blue slice of hallway light with no tiles or warm pool that recedes as the door shuts.',
      colors: ['#5e7d9e', '#9cbcd8', '#cfe3f4', '#eef6fc'],
      intensity: 0.8,
      glow: 0.65,
      params: { doorGap: 0.11, fanOut: 0.15, floorReach: 3.7, openTime: 0.5, motes: 0 },
      parts: {
        tiles: { off: true },
        warmth: { off: true },
        wedge: { stretch: [1, 0.55] },
        doorway: { stretch: [1, 0.55] },
      },
    },
    grassSpill: {
      about: 'A broad warm doorway light spills smoothly across grass with no floor tiles, cooling to green and turning up drifting pollen.',
      colors: ['#5f9a3e', '#c9cf62', '#ffe08a', '#fff6cc'],
      glow: 1.15,
      params: { doorGap: 0.3, fanOut: 0.5, floorReach: 3.5, openTime: 1.5, warmth: 0.6, motes: 18, moteSize: 1.2 },
      parts: { tiles: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

import { defineEffect, ease, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { riftCrust, riftLand, riftSeam } from '../../shapes/ambient-rift.ts';

type Params = 'riftWidth' | 'spreadRate' | 'bands' | 'cooling' | 'vents' | 'ruggedness' | 'creep' | 'reach' | 'seamWidth';

const UP = Math.PI / 2;
/** One breath of the coasts. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop(): the coasts close back over the seam, then the map shrinks away.
const RELEASE = 1.2;
// Seconds the rift takes to open from a closed seam (the shapes read it from their own clock).
const GROW = 2.4;
// Land left in view beyond the widest the coasts get, in units.
const MARGIN = 0.9;
// The widest the coasts breathe out to, as a share of the rift's half width, at creep 1.
const BREATH = 0.25;

/**
 * The map's close, as a share of its standing size over the release (0 at stop, 1 at the end): everything holds, then
 * shrinks to nothing, solid all the way, so flat themes show no ghost and pixel themes no checker.
 */
const shrink = (e: number): number => (e < 0.45 ? 1 : 1 - ease.in(Math.min(1, (e - 0.45) / 0.55)));
/** The coasts draw back together over the first part of the release. */
const rejoin = (e: number): number => 1 - ease.out(Math.min(1, e / 0.6));

/** Both versions share one builder; `calm` is the reduced-motion one: the floor creeps, nothing vents. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const R = fx.p.riftWidth;
  const H = fx.p.reach;
  const W = R * (1 + BREATH) + MARGIN;
  const rate = fx.p.spreadRate * (calm ? 0.3 : 1);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const breathe = pulse(1);
  // The coasts' own width never goes under what keeps them readable: a thinner seam than this is a hairline.
  const seamHalf = 0.12 * fx.p.seamWidth * Math.sqrt(fx.look.chunk);
  // Everything that makes up the map shares these, so the coasts, the new floor and the seam line up.
  const map = (hw: number): Record<string, number> => ({
    hw, hh: H, grow: GROW, rugged: fx.p.ruggedness, wander: 0.16,
  });
  const breathing = (u: number): number => R * (1 + BREATH * fx.p.creep * breathe(u));
  const closing = { size: shrink, p: { gap: rejoin } };
  const size: [number, number] = [W, H];
  const coastLift = fx.rand.range(0.09, 0.13);
  const ventLift = fx.rand.range(0.9, 1.25);

  if (soft) {
    // A faint warmth along the crack that breathes, for soft-light themes; flat themes draw the shapes alone.
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.01], size: [0.9 + 0.5 * R, H * 0.95], color: 'accent', color2: 'primary', glow: 1,
      alpha: (u) => 0.2 + 0.16 * breathe(u), p: { power: 1.7 },
      close: { size: shrink },
    });
  }

  // The land either side. It starts as one piece and is pulled apart as the rift opens.
  fx.shape(riftLand, {
    name: 'coasts', space: 'ground', pos: [0, 0, coastLift], size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...map(W), gap: breathing }, close: closing,
  });

  // The new floor between the coasts: bands of crust, hot and light at the seam, darker the farther from it.
  fx.shape(riftCrust, {
    name: 'crust', space: 'ground', pos: [0, 0, 0.02], size, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.4,
    p: { ...map(W), gap: breathing, rate, bands: fx.p.bands, cool: fx.p.cooling }, close: closing,
  });

  // The crack down the middle, dark inside with a hot lip.
  fx.shape(riftSeam, {
    name: 'seam', space: 'ground', pos: [0, 0, 0.045], size: [0.9, H], color: 'core', color2: 'accent', color3: 'secondary', glow: 0.9,
    p: { ...map(0.9), gap: R, width: seamHalf },
    close: { size: shrink, p: { width: (e) => 1 - ease.in(Math.min(1, e / 0.6)) } },
  });

  // Heat rising out of the seam. Buoyant, so a game's gravity scales it; it may be blown about.
  const ventsPerSecond = fx.p.vents * n * (calm ? 0 : 1);
  {
    fx.sprites({
      name: 'vents', space: 'ground', sprite: 'mote', rate: ventsPerSecond, life: [0.9, PERIOD / 2],
      from: { shape: 'line', from: [0, -0.85 * H], to: [0, 0.85 * H] }, dir: UP, spread: 1.6,
      speed: [0.25, 0.8], gravity: -0.35, drag: 0.5,
      depthOffset: (p) => 0.06 + (0.65 + 0.75 * p.r[3]) * ventLift * p.u,
      size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.5], [0.2, 1], [0.8, 0.8], [1, 0.3]),
      alphaOver: pix ? undefined : keys([0, 0], [0.15, 1], [0.7, 0.7], [1, 0]), color: ['core', 'accent', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }
  // The crack tearing open: a puff of heat along its length as it first splits.
  if (!calm) {
    fx.sprites({
      name: 'vents', space: 'ground', loop: false, sprite: 'mote', count: Math.round(0.9 * fx.p.vents) * n, emit: 0.8, life: [0.6, 1.1],
      from: { shape: 'line', from: [0, -0.85 * H], to: [0, 0.85 * H] }, dir: UP, spread: 2, speed: [0.6, 1.8], gravity: -0.3, drag: 1.4,
      depthOffset: (p) => 0.06 + (0.85 + 0.9 * p.r[3]) * ventLift * p.u,
      size: [0.06, 0.12], sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.5], [0.2, 1], [0.8, 0.8], [1, 0.3]),
      alphaOver: pix ? undefined : keys([0, 0], [0.15, 1], [0.7, 0.7], [1, 0]), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.light({ name: 'light', pos: [0, 0], color: 'accent', intensity: (u) => 0.45 + 0.25 * breathe(u), radius: 2.5 + R });

  if (!calm) fx.feel({ shake: 0.08 });
  fx.sound('heavy', { volume: 0.5 });
  fx.sound('rise', { loop: true, volume: 0.3 });
  fx.sound('whoosh', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.geologic-time',
  title: 'Deep Time',
  category: 'ambient',
  kind: 'creep',
  use: 'A map-style view of two coasts drawing apart over a spreading sea floor: a geology lesson, a world-history cutscene, or a living map backdrop. Play it centred on the seam and stop it when the scene moves on.',
  find: {
    en: [
      'continental drift', 'seafloor spreading', 'sea floor spreading', 'rift', 'plate tectonics', 'tectonic plates',
      'atlantic widening', 'mid ocean ridge', 'geologic time', 'continents drifting apart', 'rift valley', 'magnetic stripes',
    ],
    zh: ['大陆漂移', '海底扩张', '板块构造', '洋中脊', '地质年代', '裂谷', '大西洋扩张'],
  },
  events: ['world.quake'],
  source: 'geologic-time/atlantic-widening',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.4,
  // Both coasts breathe out by a quarter at most, and the land margin follows: a wide rift under a tall map is the widest.
  extentMax: 3.7,
  params: {
    riftWidth: { default: 1.2, min: 0.6, max: 2.2, about: 'Half the gap between the two coasts, in units: how far they have drawn apart.' },
    spreadRate: { default: 1, min: 0.25, max: 2.5, about: 'How fast new crust runs out from the seam, in units a second: the pace of the spreading.' },
    bands: { default: 3, min: 1.5, max: 7, about: 'How many bands of new crust fit in a unit: 1.5 a few broad stripes, 7 a fine barcode.' },
    cooling: { default: 1.4, min: 0.4, max: 3, about: 'How far from the seam, in units, the new crust stays hot: low cools it at once, high keeps it glowing out to the coast.' },
    vents: { default: 14, min: 0, max: 40, about: 'Heat motes rising from the seam each second; 0 for none.' },
    ruggedness: { default: 0.5, min: 0, max: 1, about: 'How ragged the coast lines are: 0 straight shores, 1 deep bays and capes.' },
    creep: { default: 0.4, min: 0, max: 1, about: 'How far the coasts draw out and back in each breath; 0 holds them still.' },
    reach: { default: 1.5, min: 0.9, max: 2.2, about: 'Half the length of the rift along the seam, in units: how much of the coast is shown.' },
    seamWidth: { default: 1, min: 0.5, max: 2.5, about: 'Width of the dark crack down the middle, as a share of the usual width.' },
  },
  variants: {
    molten: {
      about: 'Fresh lava crust: a hot orange seam with bands that glow far out and many rising sparks.',
      colors: ['#ff5a1f', '#a31c00', '#ffb02e', '#fff0b0'], params: { cooling: 2.6, vents: 34, spreadRate: 1.6 },
    },
    frozen: {
      about: 'A polar rift: cold blue bands that cool at once, with no rising heat and a slow drift.',
      colors: ['#58b7ff', '#1d4f9e', '#b8ecff', '#ffffff'], params: { cooling: 0.6, vents: 0, spreadRate: 0.45, ruggedness: 0.9 },
    },
    narrow: {
      about: 'An early rift: coasts only just parted, with fine bands and a deeply ragged shore.',
      params: { riftWidth: 0.65, bands: 5.5, ruggedness: 0.9, creep: 0.8 }, scale: 0.9,
    },
    wide: {
      about: 'A mature ocean: coasts far apart under broad slow bands that have cooled long since.',
      params: { riftWidth: 2, bands: 2, cooling: 0.8, spreadRate: 0.5, ruggedness: 0.25, vents: 6 },
    },
    survey: {
      about: 'A bare survey chart: the banded sea floor alone, with no land, no glow and no rising heat.',
      parts: { coasts: { off: true }, glow: { off: true }, vents: { off: true } }, params: { bands: 4.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

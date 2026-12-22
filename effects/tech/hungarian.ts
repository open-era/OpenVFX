import { bump, defineEffect, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { domeShafts, hallPools } from '../../shapes/tech-hungarian.ts';

type Params = 'hall' | 'shafts' | 'steam' | 'width' | 'slant' | 'pool' | 'motes' | 'shimmer' | 'drift';

/** One breath of the hall. 3 s is a whole number of drawings at 12 and 15 a second, and every particle life divides it. */
const PERIOD = 3;
const RELEASE = 0.7;
const ATTACK = 0.4;
/** The hall is this much taller than wide, as a share of its half-width. */
const TALL = 0.68;
/** A hall of this half-width is the size the particle sizes below are written for. */
const BASE = 4.5;

/**
 * Both versions share one builder; `calm` is the reduced-motion one: the shafts hold still and the steam hangs almost
 * motionless, with the same shafts, the same gold light and the same glowing corners.
 */
function hall(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.hall;
  const H = W * TALL;
  const k = W / BASE;
  const s = Math.sqrt(k);
  const steam = fx.p.steam;
  const poolScale = 0.78 + 0.18 * fx.p.pool;
  const flat = fx.look.solid > 0;
  const shimmer = calm ? 0 : fx.p.shimmer;
  const pace = calm ? 0.25 : fx.p.drift;
  // The steam breathes a little over each period, so the shafts soften and sharpen by a few per cent.
  const breath = (u: number): number => Math.min(1, Math.max(0, steam * (1 + (calm ? 0 : 0.16) * Math.sin(TAU * u))));

  // The shafts themselves, falling from small panes in the dome. Thin steam leaves them crisp and white; thick
  // steam spreads each into a wide gold column.
  fx.shape(domeShafts, {
    name: 'shafts', size: [W, H], color: 'gold', color2: 'core', color3: 'secondary', glow: 0.8,
    close: { alpha: fall(0.45), p: { width: keys([0, 1], [0.6, 0]) } },
    p: {
      count: fx.p.shafts, spread: 1, slant: fx.p.slant, width: fx.p.width * k, soft: breath, shimmer, bright: calm ? 0.35 : 1,
    },
  });

  // The lit water in the two lower corners: it glows more as the steam thickens. Flat styles draw it solid, so it
  // ends by shrinking.
  fx.shape(hallPools, {
    name: 'pool', size: [W, H], color: 'accent', color2: 'core', color3: 'secondary', glow: 0.7,
    close: { alpha: fall(0.45), p: { grow: keys([0, 1], [0.65, 0]) } },
    p: {
      inset: 0.6, base: 0.8, rx: 1.55 * poolScale * k, ry: 0.45 * poolScale * k, rings: 3, flow: calm ? 0 : 1, bright: fx.p.pool * (0.55 + 0.4 * steam) * (calm ? 0.35 : 1),
      climb: 0.4 + 0.6 * steam,
    },
  });

  // Steam rising off the pools and hanging in the hall. Fewer, smaller marks in flat styles, where a puff is solid.
  if (steam > 0) {
    fx.sprites({
      name: 'steam', sprite: 'puff', rate: 24 * steam * fx.intensity * (flat ? 0.5 : 1), life: [2, 3],
      from: { shape: 'box', w: 1.35 * W, h: 0.28 * H, at: [0, -0.72 * H] }, dir: Math.PI / 2, spread: 0.45,
      speed: [0.2 * pace * s, 0.55 * pace * s], drag: 0.25, gravity: -0.12 * pace * s,
      size: flat ? [0.42 * s, 0.72 * s] : [0.58 * s, 1.08 * s], sizeOver: ramp(0.75, 1.25), rot: [0, TAU], spin: calm ? 0 : [-0.3, 0.3],
      color: flat ? ['core', 'core', 'core', 'accent'] : ['core', 'core', 'accent', 'secondary'], alpha: 0.3, alphaOver: bump(0.45), glow: 0.35,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // Dust and droplets turning in the light.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [1.5, 3],
      from: { shape: 'box', w: 1.5 * W, h: 1.3 * H, at: [0, 0.05 * H] }, dir: Math.PI / 2, spread: 3,
      speed: [0.03 * pace, 0.2 * pace], drag: 0.2, gravity: -0.04 * pace,
      size: [0.05 * s, 0.1 * s], sizeOver: bump(0.5), alphaOver: bump(0.5),
      wobble: calm ? undefined : { amp: 0.12, freq: 0.5 },
      color: ['core', 'primary', 'accent', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.light({
    name: 'shafts', color: 'gold', radius: 5 * k, pos: [0, 0.2 * H],
    intensity: 0.7 + 0.7 * steam, close: { alpha: fall(0) },
  });
  fx.sound('rain', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'tech.hungarian',
  title: 'Dome light shafts',
  category: 'tech',
  kind: 'lightcast',
  objects: [],
  use: 'The hall of a thermal bath, a glasshouse or a cathedral where sunlight falls through a dome into steam. Play it over the scene and stop it when the hall empties.',
  find: {
    en: ['light shafts', 'god rays', 'sunbeams', 'dome light', 'bath house', 'steam hall', 'volumetric light', 'sun through steam', 'thermal bath'],
    zh: ['光柱', '穹顶光', '丁达尔光', '蒸汽浴场', '阳光穿过水汽', '温泉大厅'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  source: 'hungarian/dome-light-shafts',
  extent: 4.9,
  // A hall of half-width 7 plus rising steam puffs stays inside 7.6 units from the middle.
  extentMax: 7.6,
  params: {
    hall: { default: BASE, min: 3, max: 7, about: 'Half the width of the hall in units; the dome is about two thirds as tall. 4.5 fills a wide game view.' },
    shafts: { default: 5, min: 2, max: 8, about: 'How many shafts of sunlight fall through the dome. Rounded to a whole number.' },
    steam: { default: 0.55, min: 0, max: 1, about: 'How thick the steam is: crisp white beams at the thin end, wide soft gold columns and bright pools at the thick end; 0 for clear air with no steam.' },
    width: { default: 0.4, min: 0.2, max: 1.0, about: 'Width of each shaft at the dome, in units.' },
    slant: { default: 0.3, min: -0.7, max: 0.7, about: 'How far the shafts lean: the sideways travel for each unit of fall; negative leans them the other way, 0 drops them straight.' },
    pool: { default: 1, min: 0.3, max: 1.6, about: 'How brightly the water glows in the two lower corners of the hall.' },
    motes: { default: 14, min: 0, max: 40, about: 'Specks of dust and droplets turning in the light, per second; 0 for none.' },
    shimmer: { default: 0.5, min: 0, max: 1, about: 'How much the shafts breathe and sway: 0 holds them perfectly still.' },
    drift: { default: 1, min: 0.3, max: 2, about: 'How fast the steam and the motes rise.' },
  },
  variants: {
    clear: {
      about: 'A clear winter morning: seven thin, crisp white beams in dry air.',
      params: { steam: 0.05, shafts: 7, width: 0.22, motes: 26, pool: 0.7 },
    },
    humid: {
      about: 'A hall thick with steam: a few wide, soft gold columns and bright pools.',
      params: { steam: 1, shafts: 4, width: 0.6, pool: 1.4, drift: 0.6 },
    },
    dusk: {
      about: 'Low evening sun: long, leaning copper shafts and warm light on the water.',
      colors: ['#ff9a3c', '#b3361f', '#ffb86b', '#ffe2bd'],
      params: { slant: 0.6, steam: 0.7, shafts: 4 },
    },
    moonlit: {
      about: 'A night hall: pale silver-blue shafts falling straight onto still water.',
      colors: ['#9fc4ff', '#3b5bb5', '#6fe8e0', '#eef6ff'],
      params: { slant: 0, shimmer: 0.2, drift: 0.4, motes: 8 },
    },
    morningSteam: {
      about: 'Pale steam drifts slowly over cool blue water in the first light of morning.',
      colors: ['#ffc68c', '#8fc4d6', '#64b6c6', '#fff0d9'],
      params: { hall: 4, steam: 1, drift: 0.85, pool: 0.65, motes: 0 },
      parts: {
        shafts: { off: true },
        steam: { size: 1.65, colors: ['#ffe8c9', '#a0b8c4', '#d3e1e6', '#fff7e9'] },
      },
    },
    furnace: {
      about: 'Furnace firelight through thick rising steam: red-orange beams that flicker and sway quickly over glowing embers.',
      colors: ['#ff641a', '#6e1608', '#ff8f2b', '#ffeec0'],
      params: { steam: 0.95, shafts: 4, width: 0.55, slant: 0, pool: 1.3, motes: 34, shimmer: 1, drift: 1.8 },
      speed: 2.1,
      glow: 1.15,
    },
  },
  build(fx) {
    hall(fx, false);
  },
  reduced(fx) {
    hall(fx, true);
  },
});

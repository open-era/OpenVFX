import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clayField, wetPatches } from '../../shapes/weather-wetfield.ts';

type Param = 'drops' | 'spread' | 'area' | 'pace' | 'grow' | 'darkness' | 'rim' | 'cracks' | 'plate' | 'splash' | 'dust';

const DURATION = 4.2;
/** Seconds before the first drop lands. */
const START = 0.2;
/** The field's height over its width. */
const SQUASH = 0.6;
/** One layer of the wet shape handles this many drops. */
const PER_LAYER = 8;
const MOST = 24;
/** The drying at the end, as shares of the whole play: the wet ground pulls back and the clay lets go. */
const DRY_FROM = 0.88;

/** Where and when drop k lands: the same sums the wet shape does, so a ring and a splash sit on the patch they belong to. */
function dropAt(k: number, total: number, ox: number, oy: number, hw: number, hh: number, win: number): { x: number; y: number; t: number } {
  const frac = (v: number): number => v - Math.floor(v);
  const hx = frac(ox + (k + 1) * 0.7548776662);
  const hy = frac(oy + (k + 1) * 0.5698402910);
  return {
    x: (hx * 2 - 1) * hw * 0.82,
    y: (hy * 2 - 1) * hh * 0.82,
    t: START + win * (k + 0.65 * frac((k + 1) * 0.6180339887)) / total,
  };
}

/**
 * The first monsoon rain on a cracked clay field. Drops land one by one; each opens a dark patch that widens, brightens
 * its wet edge while it spreads, and joins its neighbours until the whole ground is soaked, then the ground dries away.
 * `calm` is the reduced-motion version: the same soaking with no thrown droplets and no kicked-up dust.
 */
function monsoon(fx: Fx<Param>, calm: boolean): void {
  const n = Math.max(3, Math.min(MOST, Math.round(fx.p.drops * Math.sqrt(fx.intensity))));
  const hw = fx.p.area / 2;
  const hh = hw * SQUASH;
  const win = fx.p.pace;
  const grow = fx.p.grow;
  // How far one patch opens: its share of the ground each drop owns, times `spread`. Around 1.1 the patches just join.
  const reach = 0.82 * Math.sqrt((4 * 0.82 * 0.82 * hw * hh) / n) * fx.p.spread;
  const ox = fx.rand.next();
  const oy = fx.rand.next();
  const dur = fx.duration;

  // The dry ground, the whole time.
  fx.shape(clayField, {
    name: 'ground', space: 'ground', size: [hw, hh], color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.99, 1], [1, 0]),
    p: { cell: fx.p.plate, crack: fx.p.cracks, dry: keys([0, 0], [DRY_FROM, 0], [0.985, 1]) },
  });

  // Once the last patch is well open, what is left between them soaks through, but only where `spread` says they join.
  const lastDrop = dropAt(n - 1, n, ox, oy, hw, hh, win).t;
  const f0 = (lastDrop + grow * 0.45) / dur;
  const f1 = (lastDrop + grow * 1.1) / dur;
  const joins = Math.max(0, Math.min(1, (fx.p.spread - 1) / 0.15));
  // The wet: up to eight drops to a layer, all on the same field.
  for (let first = 0; first < n; first += PER_LAYER) {
    fx.shape(wetPatches, {
      name: 'wet', space: 'ground', size: [hw, hh], color: 'secondary', color2: 'accent',
      alpha: keys([0, 1], [0.99, 1], [1, 0]),
      p: {
        first, count: Math.min(PER_LAYER, n - first), total: n, t0: START / dur, win: win / dur, grow: grow / dur, reach,
        dry: keys([0, 0], [DRY_FROM, 0], [0.985, 1]), ox, oy, rim: fx.p.rim, dark: fx.p.darkness, grit: 0.25,
        flood: joins === 0 ? 0 : keys([0, 0], [f0, 0], [f1, joins], [1, joins]),
      },
    });
  }

  // Where each drop lands: a ring of light, a flick of droplets and a puff of dust.
  // Rings last less when the drops come thick, so only a few are drawn at once.
  const ringLife = Math.max(0.12, Math.min(calm ? 0.55 : 0.4, (win / n) * 3));
  const ringR = Math.max(0.3, Math.min(1.3, reach * 0.9));
  for (let k = 0; k < n; k += 1) {
    const d = dropAt(k, n, ox, oy, hw, hh, win);
    fx.shape(ring, {
      name: 'impact', space: 'ground', at: d.t, dur: ringLife, pos: [d.x, d.y], size: ringR, color: 'core', color2: 'primary',
      alpha: keys([0, 0], [0.12, 1], [1, 0]), glow: 0.8,
      p: { radius: ramp(0.1, 0.9, ease.outCubic), width: ramp(0.2, 0.04, ease.out) },
    });
    if (!calm && fx.p.splash >= 1) {
      fx.sprites({
        name: 'splash', space: 'ground', sprite: 'mote', at: d.t, count: fx.p.splash, emit: 0.02, life: [0.28, 0.5], from: { shape: 'point', at: [d.x, d.y] },
        speed: [1, 2.6], drag: 4.5, size: [0.05, 0.1], sizeOver: fall(0.2), alphaOver: fade(0, 0.5), color: ['core', 'primary', 'accent'], glow: 0.9,
      });
    }
    if (!calm && fx.p.dust >= 1) {
      fx.sprites({
        name: 'dust', space: 'ground', sprite: 'puff', at: d.t, count: fx.p.dust, emit: 0.06, life: [0.6, 1.0], from: { shape: 'disc', r: 0.12 },
        speed: [0.15, 0.55], drag: 2.5, size: [0.12, 0.2], sizeOver: ramp(0.5, 1.8, ease.outCubic), rot: [0, 6.28], color: ['primary', 'accent'],
        alpha: 0.55, alphaOver: fade(0.1, 0.9), glow: 0.1,
      });
    }
  }

  fx.sound('rain', { volume: 0.6 });
}

export default defineEffect({
  id: 'weather.monsoon',
  title: 'Monsoon first rain',
  category: 'weather',
  kind: 'creep',
  objects: ['ground'],
  use: 'The first drops of a monsoon strike dry cracked ground: play it centred on the field, where the soil should darken patch by patch until all of it is wet.',
  source: 'monsoon/dust-blooms-dark',
  find: {
    en: ['monsoon', 'first rain', 'dry ground', 'wet ground', 'soak', 'dust darkens', 'cracked clay', 'raindrops on soil', 'petrichor', 'rain on dust'],
    zh: ['季风雨', '第一场雨', '干裂的土地', '雨滴落在泥土', '泥土变湿', '雨水渗入'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.8,
  // At the widest field (12 units across) with the droplets thrown a little past its edge.
  extentMax: 7.2,
  params: {
    drops: { default: 12, min: 4, max: 24, about: 'How many drops land, each opening its own patch; fewer drops mean fewer, larger patches. Rounded to a whole number.' },
    spread: { default: 1.15, min: 0.5, max: 1.6, about: 'How far each patch spreads: below about 0.8 dry gaps stay between them, above 1.1 they all join into one wet field.' },
    area: { default: 6, min: 3, max: 12, about: 'Width of the clay field in units; its height is 0.6 of that.' },
    pace: { default: 1.7, min: 0.8, max: 2.2, about: 'Seconds over which the drops land: short is a sudden burst, long a patient first rain.' },
    grow: { default: 1, min: 0.5, max: 1.5, about: 'Seconds a patch takes to open to its full size.' },
    darkness: { default: 0.85, min: 0.3, max: 1, about: 'How dark the wet ground gets: 0.3 a faint damp stain, 1 soaked almost black.' },
    rim: { default: 1, min: 0, max: 2, about: 'The bright wet edge of a patch while it spreads; 0 for none.' },
    cracks: { default: 1, min: 0, max: 1.5, about: 'How strong the cracks in the dry clay are; 0 for none.' },
    plate: { default: 0.9, min: 0.5, max: 1.6, about: 'Size of the clay plates between the cracks, in units.' },
    splash: { default: 5, min: 0, max: 12, about: 'Droplets flicked out where each drop lands; 0 for none.' },
    dust: { default: 3, min: 0, max: 8, about: 'Puffs of dust kicked up by each drop; 0 for none.' },
  },
  variants: {
    downpour: {
      about: 'A sudden heavy burst: many drops fall fast, each patch small, and the field is soaked in a second.',
      params: { drops: 24, pace: 0.9, grow: 0.6, splash: 8 },
    },
    sprinkle: {
      about: 'A few lone drops that leave small, widely spaced stains and the clay still dry between them.',
      params: { drops: 5, spread: 0.5, pace: 2.2, darkness: 0.6 },
    },
    parched: {
      about: 'A scorched red desert floor with wide dry plates that kick up a lot of dust when the rain hits.',
      colors: ['#c8703a', '#4a1f12', '#ffb86b', '#fff0d0'], params: { plate: 1.5, cracks: 1.5, dust: 8, darkness: 1 },
    },
    toxic: {
      about: 'Green poisonous rain on a dead field: bright edges and heavy droplets.',
      colors: { primary: '#6f8f2a', secondary: '#1d4a1a', accent: '#b6ff3d', core: '#eaffb0' },
      params: { rim: 2, splash: 10 }, glow: 1.4,
    },
    mini: {
      about: 'A small pocket of ground, for a flower bed or a pot, with its own few drops.',
      scale: 0.5, params: { drops: 6, plate: 0.6 },
    },
    powderSoak: {
      about: 'Wet spots slowly darken a bed of pale powder and merge as moisture seeps through the grains.',
      colors: ['#fff4da', '#493522', '#fff8e9', '#fffbef'],
      scale: 0.55,
      params: { drops: 6, area: 12, spread: 0.95, pace: 1.9, grow: 1.5, darkness: 0.98, rim: 0, cracks: 0, plate: 0.5, splash: 0, dust: 0 },
      parts: {
        ground: { colors: ['#fff4da', '#fff4da', '#fff8e9'], brightness: 1.6 },
        impact: { off: true },
      },
    },
    wetTarmac: {
      about: 'Expanding raindrop rings rippling across dark, crack-free wet tarmac with subtle cool sky sheen and fine spray.',
      colors: { primary: '#2d343e', secondary: '#141b24', accent: '#78a5cc', core: '#e6f4ff' },
      params: { drops: 24, spread: 1.35, area: 7, pace: 2.2, grow: 0.55, darkness: 0.72, rim: 0.35, cracks: 0, plate: 0.5, splash: 4, dust: 0 },
      parts: {
        ground: { colors: ['#2d343f', '#252c36', '#36404d'] },
        wet: { colors: ['#121922', '#648cb0'] },
        impact: { colors: ['#edf7ff', '#7aa9d4'], size: 0.65, speed: 0.5 },
        splash: { colors: ['#eef7ff', '#a7cce8', '#688fb5'], size: 0.55 },
      },
      glow: 0.9,
    },
    orchidRoot: {
      about: 'Rain soaks a narrow exposed orchid root, its pale silvery velamen sponge darkening patch by patch into deep green.',
      colors: { primary: '#d6ddc8', secondary: '#55613f', accent: '#b4c2a0', core: '#f4f7ec' },
      stretch: [1.7, 0.42],
      params: { drops: 11, spread: 1.05, area: 3, pace: 1.9, grow: 1.25, darkness: 1, rim: 0.55, cracks: 0.45, plate: 0.5, splash: 6, dust: 0 },
      parts: {
        ground: { colors: ['#d6ddc8', '#6f7a5c', '#b9c5a3'], brightness: 1.05 },
        wet: { colors: ['#3d4a2f', '#9fb27f'] },
        impact: { colors: ['#eef3e2', '#c2ccb0'], size: 1, speed: 1 },
        splash: { colors: ['#f2f6e8', '#cbd5b8', '#8fa074'], size: 1.1 },
      },
    },
    rustSpread: {
      about: 'Drops land on a weathered cracked grey rock slab and each opens a spreading orange rust stain that creeps along the cracks until the whole surface blooms with oxide.',
      colors: { primary: '#8b8172', secondary: '#b84a1a', accent: '#e88a35', core: '#ffe2b0' },
      params: { drops: 14, spread: 1.15, area: 6, pace: 1.8, grow: 1.15, darkness: 0.58, rim: 1.3, cracks: 1.4, plate: 1.35, splash: 4, dust: 2 },
      parts: {
        ground: { colors: ['#8b8172', '#3f362c', '#a89d8b'] },
        wet: { colors: ['#b84a1a', '#e88a35'] },
        impact: { colors: ['#ffd08a', '#f5933a'], size: 0.7 },
        splash: { colors: ['#ffcf8a', '#e88a35', '#a84317'], size: 0.9 },
        dust: { colors: ['#b0a28c', '#8a7a66'] },
      },
    },
  },
  build(fx) {
    monsoon(fx, false);
  },
  reduced(fx) {
    monsoon(fx, true);
  },
});

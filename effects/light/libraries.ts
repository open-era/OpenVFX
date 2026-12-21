import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampBand, lampBeams, lampPages, lampPools, lampRow } from '../../shapes/light-libraries.ts';

type Params = 'lamps' | 'poolRadius' | 'apart' | 'lampHeight' | 'shadeSize' | 'brightness' | 'band' | 'bandDrift' | 'dust' | 'beams';

// The row is one picture: the quad spans the lamps, their pools and the shades above them. The table's centre line
// is y = 0 and the pools lie flat on it, squashed by this share of their width (a table seen from a little above).
const FLAT = 0.45;

function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(1, Math.min(6, Math.round(fx.p.lamps)));
  const R = fx.p.poolRadius * Math.sqrt(fx.intensity);
  const spacing = R * fx.p.apart;
  const shade = fx.p.shadeSize * Math.sqrt(fx.intensity);
  const height = fx.p.lampHeight * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // The quad: from the bottom of the pools to the top of the shades, and across the whole row with a little room.
  const half = ((n - 1) * spacing) / 2 + R * 1.15;
  const bottom = R * FLAT * 1.2;
  const top = height + shade * 0.4 + 0.1;
  const yc = (top - bottom) / 2;
  const size: [number, number] = [half, (top + bottom) / 2];
  const base = { n, spacing, radius: R, flat: FLAT, yc, solid: flat ? 1 : 0, life: 1 };
  // Breathing: the lamps hold at full strength and dim by a few percent, twice a period.
  const breathe = calm ? 1 : (u: number): number => 1 + 0.05 * Math.sin(TAU * 2 * u);
  const bright = (u: number): number => fx.p.brightness * (typeof breathe === 'number' ? breathe : breathe(u));
  // A lamp that goes out is smaller then gone: flat themes shrink, soft ones fade.
  const close = { alpha: keys([0, 1], [0.5, 0.6], [1, 0]), p: { life: keys([0, 1], [0.6, 0.35], [1, 0]) } };

  // The pools of light the shades throw on the open pages: pale where two meet.
  fx.shape(lampPools, {
    name: 'pools', pos: [0, yc], size, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.9, close,
    p: { ...base, strength: bright, overlap: 1 },
  });

  // The open books lying in the pools.
  fx.shape(lampPages, {
    name: 'pages', pos: [0, yc], size, color: 'core', color2: 'secondary', glow: 0.4, close,
    p: { ...base, size: 1 },
  });

  // The cones of light between shade and pool.
  if (fx.p.beams > 0) {
    fx.shape(lampBeams, {
      name: 'beams', pos: [0, yc], size, color: 'accent', color2: 'core', glow: 0.7, close,
      p: { ...base, height, shade, strength: fx.p.beams },
    });
  }

  // The pale band where neighbouring pools meet, drifting slowly toward the far wall.
  if (fx.p.band > 0) {
    fx.shape(lampBand, {
      name: 'band', pos: [0, yc], size, color: 'core', color2: 'accent', glow: 0.8, close,
      p: { ...base, strength: fx.p.band, drift: calm ? 0 : Math.max(0, fx.p.bandDrift) },
    });
  }

  // The lamps: thin stems, domed shades, a bulb under each.
  fx.shape(lampRow, {
    name: 'lamps', pos: [0, yc], size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.5, close,
    p: { ...base, height, shade, glowing: 1 },
  });

  // Dust turning in the light, settling very slowly. Lives are at most half the period so the loop closes.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: fx.p.dust * fx.intensity, life: [1, 2],
      from: { shape: 'box', w: half * 0.9, h: height * 0.5 }, speed: [0.02, 0.14], gravity: 0.12, drag: 1,
      size: [0.05, 0.08], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.5]), alphaOver: keys([0, 0], [0.3, 1], [0.7, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.6, wobble: { amp: 0.04, freq: 1.2 },
      close: { size: fall(0) },
    });
  }

  fx.light({ name: 'light', color: 'primary', radius: R * 2.5, intensity: keys([0, 0.9], [0.5, 1.1], [1, 0.9]) });
  fx.sound('sparkle', { volume: 0.25 });
}

export default defineEffect({
  id: 'light.libraries',
  title: 'Green lamp pools',
  category: 'light',
  kind: 'glow',
  objects: ['lamps', 'pages'],
  use: 'A reading room or archive at night: green-shaded lamps stand along a long table and throw pools of light that blend where they meet. Play it at the middle of the table.',
  find: {
    en: ['green lamp', 'library', 'reading room', 'banker lamp', 'lamp light', 'study', 'archive', 'desk lamp', 'pool of light'],
    zh: ['绿灯罩', '图书馆', '阅览室', '台灯', '灯光', '书桌', '档案馆'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: 4,
  attack: 0.5,
  release: 0.6,
  source: 'libraries/green-lamp-pool',
  extent: 3,
  extentMax: 6.2,
  params: {
    lamps: { default: 3, min: 1, max: 5, about: 'How many lamps stand along the table, each with its own pool. Rounded to a whole number.' },
    poolRadius: { default: 1.1, min: 0.6, max: 1.4, about: 'Radius of each pool of light along the table, in units.' },
    apart: { default: 1.25, min: 0.9, max: 1.6, about: 'Distance between lamps as a share of the pool radius: 1 piles the pools onto each other, 1.6 barely lets them touch.' },
    lampHeight: { default: 1.4, min: 0.8, max: 2.2, about: 'How high the shades hang above the table, in units.' },
    shadeSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the lamp shades; 1.6 is a broad, heavy shade.' },
    brightness: { default: 1, min: 0.5, max: 1.5, about: 'Strength of the pools of light: dim candle-low to a bright reading lamp.' },
    band: { default: 1, min: 0, max: 1.5, about: 'Strength of the pale band where two pools meet and drift; 0 for none.' },
    bandDrift: { default: 1, min: 0, max: 3, about: 'Bands that drift toward the far wall every 4 s, rounded to a whole number; 0 holds the band still.' },
    dust: { default: 4, min: 0, max: 14, about: 'Specks of dust turning in the light each second; 0 for none.' },
    beams: { default: 1, min: 0, max: 1.5, about: 'Strength of the cones of light between shade and pool; 0 for none.' },
  },
  variants: {
    brass: {
      about: 'Old brass lamps with warm amber light, for an archive after hours.',
      colors: ['#ffb43a', '#8a4a10', '#ffe08a', '#fff2cf'], params: { brightness: 0.9, dust: 8 },
    },
    cold: {
      about: 'A cold, blue-white night reading room with long, thin beams and a slow pale band.',
      colors: ['#7fd0ff', '#2c5f9c', '#d6f1ff', '#ffffff'], params: { beams: 1.5, bandDrift: 1, brightness: 1.2, lampHeight: 2 },
    },
    candle: {
      about: 'A single dim lamp pooled on one open book, no band and a lot of dust, for a lonely study.',
      params: { lamps: 1, brightness: 0.6, dust: 12, poolRadius: 0.9 }, parts: { band: { off: true } },
    },
    deskPulse: {
      about: 'A single desk lamp casts a warm amber pool that gently brightens and dims.',
      colors: ['#ffad47', '#af602b', '#ffd680', '#fff1c5'], speed: 1.6, scale: 1.3,
      params: { lamps: 1, poolRadius: 1.35, lampHeight: 1.35, shadeSize: 1.25, brightness: 0.95, beams: 0.75, band: 0, dust: 0 },
      parts: { pages: { off: true } },
    },
    grand: {
      about: 'A great hall table: five broad lamps whose pools run into one long band of light.',
      params: { lamps: 5, poolRadius: 1.2, apart: 1.1, shadeSize: 1.3, bandDrift: 2 },
    },
    paperPulse: {
      about: 'A single warm lamp pulses bright and dim across a pale sheet, for lamplight falling on a stack of paper.',
      colors: ['#ffcb63', '#a06a38', '#fff2cc', '#fffdf5'], speed: 2.25, scale: 1.5, glow: 1.1,
      params: { lamps: 1, poolRadius: 1.4, lampHeight: 1.1, shadeSize: 1.25, brightness: 1.45, beams: 1, band: 0, bandDrift: 0, dust: 3 },
      parts: { pages: { colors: { core: '#fffdf2', secondary: '#d8b47a' }, brightness: 1.12, glow: 1.5 }, pools: { glow: 1.2 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

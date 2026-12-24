import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';

type Param = 'length' | 'sway' | 'thickness' | 'coils' | 'haze' | 'drift' | 'height';

const TAU = Math.PI * 2;

function mist(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.pow(fx.intensity, 0.25);
  const half = p.length * 0.5;
  const sway = p.sway * (calm ? 0.25 : 1);
  const turns = Math.max(1, Math.round(p.coils));
  const close = { size: keys([0, 1], [0.58, 0]), alpha: keys([0, 1], [0.59, 1], [0.62, 0]) };

  // One serpentine band: slow waves along its length that travel once per period, so the loop closes.
  function band(name: string, lane: number, color: 'primary' | 'secondary' | 'accent' | readonly ['core', 'primary', 'secondary'], wid: number, alpha: number) {
    fx.ribbon({
      name, segments: 48,
      path: (s, u) => {
        const x = (s * 2 - 1) * half;
        const ph = u * TAU * p.drift;
        const wave = Math.sin(s * TAU * turns * 0.5 + ph + lane * 2.1) * 0.55 * sway
          + Math.sin(s * TAU * (turns + 1) * 0.5 - ph * 2 + lane) * 0.22 * sway;
        return [x, p.height + lane * 0.28 + wave * Math.sin(Math.PI * s)];
      },
      head: 1, tail: 0,
      width: fade(0.18, 0.2),
      taper: s => p.thickness * wid * Math.pow(Math.sin(Math.PI * s), 0.8) * (0.8 + 0.2 * Math.sin(s * TAU * 3 + lane)),
      color, alpha, glow: 0.12, close,
    });
  }
  band('backBand', -1, 'secondary', 1.3, 0.8);
  band('midBand', 0, ['core', 'primary', 'secondary'], 1.0, 0.7);
  band('frontBand', 1, 'accent', 0.85, 0.7);

  fx.sprites({
    name: 'haze', sprite: 'puff', rate: 9 * p.haze * k, life: [1.5, 3], from: { shape: 'box', w: p.length * 0.9, h: 0.5, at: [0, p.height] },
    dir: 0, spread: 0.6, speed: [0.03, 0.14], drag: 0.4,
    size: [0.9, 1.5] , sizeOver: keys([0, 0.5], [0.5, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.3, 0.55], [0.7, 0.45], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.2,
    gravity: -0.03,
    close: { size: keys([0, 1], [0.4, 0]) },
  });
  fx.sprites({
    name: 'wisps', sprite: 'mote', rate: 4 * p.haze * k, life: [1, 3 / 2], from: { shape: 'box', w: p.length * 0.9, h: 0.9, at: [0, p.height] },
    dir: Math.PI / 2, spread: 1, speed: [0.05, 0.25], drag: 0.5,
    size: [0.05, 0.12], sizeOver: fade(0.2, 0.8), color: ['core', 'accent'], glow: 0.8,
    gravity: -0.1,
    close: { size: keys([0, 1], [0.4, 0]) },
  });
  fx.sound('whoosh', { loop: true, volume: 0.08, pitch: 0.5 });
}

export default defineEffect({
  id: 'ambient.cold-mist-ribbon',
  title: 'Cold mist ribbon',
  category: 'ambient',
  use: 'Lay across a scene for a slow ribbon of cold blue mist that swirls and drifts, for example over water or a night graveyard.',
  find: {
    en: ['swirling cold mist ribbon', 'cold blue mist over water', 'ribbon of cold mist', 'drifting blue fog band'],
    zh: ['æ—‹è½¬çš„å†·é›¾å¸¦', 'æ°´é¢ä¸Šçš„è“è‰²å†·é›¾'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 6, release: 0.75,
  center: [0, 0.4], extent: 3.2, extentMax: 4.2,
  kind: 'fog', objects: [],
  params: {
    length: { default: 5, min: 3, max: 7, about: 'Full span of the mist band in units.' },
    sway: { default: 1, min: 0.3, max: 1.6, about: 'How far the band swings up and down as it swirls.' },
    thickness: { default: 0.9, min: 0.4, max: 1.4, about: 'Width of the ribbon of mist.' },
    coils: { default: 3, min: 1, max: 5, about: 'How many waves run along the band.' },
    haze: { default: 1, min: 0.3, max: 1.8, about: 'Amount of soft haze puffs and glints around it; 0.3 is sparse.' },
    drift: { default: 1, min: 1, max: 2, about: 'Whole turns of swirl each loop (1 is slow, 2 is brisk).' },
    height: { default: 0.4, min: 0, max: 1, about: 'Height of the band above the origin.' },
  },
  variants: {
    overWater: {
      about: 'A low, wide blue mist hovers just above a lake surface.',
      params: { length: 6.5, sway: 0.45, thickness: 1.25, coils: 2, height: 0, haze: 1.5 },
      colors: ['#7fb8e6', '#2d5a8c', '#b4e1ff', '#eefaff'],
    },
    graveyardWisp: {
      about: 'A thin pale ribbon of grey-green mist coils tightly and fast.',
      params: { length: 4, sway: 1.5, thickness: 0.55, coils: 5, drift: 2, haze: 0.6 },
      colors: ['#a9cdbf', '#3f5c58', '#c8f0e0', '#f4fffa'],
    },
    auroraVeil: {
      about: 'A high violet and teal band of haze swings slowly overhead.',
      params: { length: 6, sway: 1.2, thickness: 1.35, coils: 2, height: 1, haze: 0.5 },
      colors: ['#6a5cff', '#1fb7b0', '#b46bff', '#e8fbff'],
    },
    pastelWisps: {
      about: 'Soft pastel pink, lilac and pale blue wisps blend gently together for a moonlit sky.',
      params: { length: 5.5, sway: 1.1, thickness: 0.68, coils: 3, height: 0.7, haze: 1.8, drift: 1 },
      colors: ['#f2a9d4', '#a78bf0', '#a9dcff', '#fff0fa'],
      glow: 1,
    },
    ivoryBand: {
      about: 'One long rolling band of mist thins out into warm ivory as it drifts across.',
      params: { length: 6.5, sway: 1.15, thickness: 0.45, coils: 1, height: 0.5, haze: 0.35, drift: 1 },
      colors: ['#f2e6cd', '#d9cbae', '#fff6e2', '#fffdf6'],
    },
  },
  build(fx) { mist(fx, false); },
  reduced(fx) { mist(fx, true); },
});

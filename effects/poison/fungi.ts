import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { fungiCap } from '../../shapes/poison-fungi-cap.ts';

const UP = Math.PI / 2;
/** Seconds the cap stays before it shrinks away. */
const CAP_LIFE = 1.8;
/** Seconds the cap takes to shrink away at the end of its life, finished a moment before it. */
const CAP_OUT = 0.3;

export default defineEffect({
  id: 'poison.fungi',
  title: 'Spore dust plume',
  category: 'poison',
  kind: 'vapour',
  objects: ['cap'],
  use: 'A ripe mushroom is tapped, stepped on or struck: play it on the cap and a dense plume of spores bursts from the gills, specks catching the light, and rolls away.',
  find: {
    en: ['spore plume', 'mushroom puff', 'spore cloud', 'puffball', 'fungus burst', 'mushroom tap', 'dust plume', 'spores', 'toadstool'],
    zh: ['孢子云', '蘑菇喷发', '孢子粉', '蘑菇', '真菌爆发', '菌盖'],
  },
  events: ['hit.light', 'spawn', 'pickup.item'],
  timing: 'once',
  duration: 2.3,
  extent: 2.8,
  center: [0, 0.8],
  extentMax: 4,
  source: 'fungi/dust-plume',
  params: {
    puffSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of each puff of the plume: 0.5 a fine mist, 1.6 big billows.' },
    releaseSpeed: { default: 1, min: 0.4, max: 2, about: 'How fast the plume bursts from the gills: low a slow puff, high a violent jet.' },
    amount: { default: 22, min: 6, max: 60, about: 'Puffs in the plume.' },
    specks: { default: 24, min: 0, max: 60, about: 'Tiny bright spore specks riding the plume; 0 for none.' },
    spread: { default: 1.3, min: 0.4, max: 2.6, about: 'Width of the cone the plume bursts into, in radians: 0.4 a narrow jet, 2.6 almost a ring.' },
    rise: { default: 0.6, min: -0.4, max: 1.5, about: 'How buoyant the cloud is, in units per second squared: 1.5 climbs, 0 hangs, negative settles back down.' },
    linger: { default: 1, min: 0.5, max: 1.15, about: 'How long the cloud hangs, as a share of the usual time.' },
    capSize: { default: 1.3, min: 0.5, max: 1.8, about: 'Size of the mushroom cap in units.' },
    tap: { default: 1, min: 0, max: 1.5, about: 'How hard the cap squashes when tapped; 0 for none.' },
  },
  variants: {
    ripe: {
      about: 'A ripe brown puffball: dark brown dust with gold specks catching the backlight.',
      colors: ['#8a5a2b', '#4a2d14', '#ffd24a', '#fff4c2'], params: { specks: 40 },
    },
    toxic: {
      about: 'A poison mushroom: sickly green spores climbing fast and thick.',
      colors: ['#7fe05a', '#2f6b1f', '#d8ff4a', '#f4ffd0'], params: { rise: 1.1, amount: 38, puffSize: 1.2 },
    },
    gust: {
      about: 'A sharp gust: a narrow, fast jet of fine spores straight up.',
      params: { releaseSpeed: 2, spread: 0.5, amount: 14, puffSize: 0.7, specks: 40, rise: 0.2 },
    },
    settle: {
      about: 'A heavy dusk haze: slow, big puffs that sink back down onto the cap.',
      params: { releaseSpeed: 0.5, rise: -0.3, puffSize: 1.5, linger: 1.15, spread: 2.2 },
    },
    bare: {
      about: 'Only the spores: no cap and no haze, for a mushroom the game draws itself.',
      parts: { cap: { off: true }, haze: { off: true } },
    },
  },
  build(fx) {
    const { puffSize, releaseSpeed, amount, specks, spread, rise, linger, capSize, tap } = fx.p;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const H = 0.9 * capSize;
    // The cap sits so its gill rim is at the effect's origin, where the plume starts.
    const gillY = 0.1 * H;
    const halfCap = 0.78 * H;
    const P = puffSize / Math.sqrt(fx.look.chunk);

    // ---- the first shock: a ring of dust leaves the gill rim as the cap is hit.
    const ringRoom = 1.4 * halfCap + 0.6;
    if (soft) {
      fx.shape(ring, {
        name: 'shock', dur: 0.4, size: ringRoom, color: 'secondary', color2: 'accent', glow: 0.6,
        alpha: keys([0, 0.7], [1, 0]), p: { radius: ramp(0.15, 0.95, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 0.5 },
      });
    } else {
      fx.shape(solidRing, {
        name: 'shock', dur: 0.35, size: ringRoom, color: 'secondary', color2: 'accent', glow: 0,
        p: { radius: ramp(0.15, 0.9, ease.outCubic), width: keys([0, 0.1 * fx.look.chunk], [0.8, 0.03], [1, 0]) },
      });
    }

    // ---- a soft haze round the plume as it spreads, for soft-light themes.
    if (soft) {
      fx.shape(glow, {
        name: 'haze', at: 0.05, dur: 1.6 * linger, pos: [0, 0.9 * Math.sqrt(puffSize)], size: (u) => (0.6 + 0.9 * ease.outCubic(u)) * Math.sqrt(puffSize) * 1.5,
        color: 'secondary', color2: 'primary', glow: 0.4, alpha: keys([0, 0], [0.12, 0.34], [1, 0]), p: { power: 1.8 },
      });
    }

    // ---- the plume: dense puffs that jet out of the gills in a cone from under the cap's rim and swell as they cool; the cap is drawn over them, so they seem to come from its gills.
    fx.sprites({
      name: 'plume', sprite: 'puff', at: 0.04, count: amount * n, emit: 0.12, life: [0.8 * linger, 1.3 * linger],
      from: { shape: 'box', w: 1.4 * halfCap, h: 0.05, at: [0, -0.06 * H] }, dir: UP, spread,
      speed: [2 * releaseSpeed, 5 * releaseSpeed], drag: 2.2, gravity: -rise,
      size: [0.32 * P, 0.55 * P], sizeOver: ramp(0.55, 1.7, ease.outCubic), rot: [0, 6.28], spin: [-0.8, 0.8],
      color: ['secondary', 'primary', 'secondary', 'accent'], alphaOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : fade(0.08, 0.55), glow: 0.4,
      wobble: { amp: 0.1, freq: 1.2 },
    });

    // ---- the cloud rolling away: bigger, slower puffs thrown wide along the cap, drifting off as they thin.
    fx.sprites({
      name: 'roll', sprite: 'puff', at: 0.12, count: amount * 0.45 * n, emit: 0.25, life: [1.0 * linger, 1.6 * linger],
      from: { shape: 'box', w: 1.1 * halfCap, h: 0.1 }, dir: UP, spread: Math.min(3.1, spread + 1.2),
      speed: [0.8 * releaseSpeed, 2.4 * releaseSpeed], drag: 1.5, gravity: -rise * 0.8,
      size: [0.4 * P, 0.7 * P], sizeOver: ramp(0.6, 1.6, ease.out), rot: [0, 6.28], spin: [-0.4, 0.4],
      color: ['primary', 'secondary', 'accent'], alpha: 0.7, alphaOver: pix ? keys([0, 1], [0.6, 1], [1, 0]) : fade(0.15, 0.6), glow: 0.3,
      wobble: { amp: 0.15, freq: 0.9 },
    });

    // ---- the cap: pops in, is squashed by the tap, then shrinks away. Solid in every theme.
    const capEnd = CAP_LIFE / 1;
    fx.shape(fungiCap, {
      name: 'cap', dur: capEnd, pos: [0, -gillY],
      size: (u) => {
        if (u < 0.08) return H * ease.outBack(u / 0.08);
        const out = (u - (1 - CAP_OUT / capEnd)) / (CAP_OUT / capEnd - 0.04);
        return H * Math.max(0, 1 - ease.smooth(Math.min(1, Math.max(0, out))));
      },
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2,
      p: { squash: (u) => tap * keys([0, 0], [0.04, 1], [0.2, 0.15], [0.32, 0.3], [0.5, 0])(u), stalk: 0.13, dome: 0.6, spots: 1 },
    });

    // ---- specks: backlit spores, tiny bright points that ride the plume and twinkle out.
    if (specks >= 1) {
      fx.sprites({
        name: 'specks', sprite: 'mote', at: 0.06, count: specks * n, emit: 0.3, life: [1.0 * linger, 1.5 * linger],
        from: { shape: 'box', w: 1.3 * halfCap, h: 0.05 }, dir: UP, spread: spread + 0.3,
        speed: [1.2 * releaseSpeed, 4 * releaseSpeed], drag: 1.6, gravity: -rise * 0.6,
        size: [0.06, 0.11], sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.4),
        color: ['core', 'accent', 'core'], glow: 1, wobble: { amp: 0.12, freq: 1.5 },
      });
    }

    fx.light({
      name: 'light', dur: 1.6 * linger, pos: [0, 0.8], color: 'accent', radius: 3.5 * puffSize + 1,
      intensity: keys([0, 0], [0.1, 1.2], [0.5, 0.7], [1, 0]),
    });
    fx.sound('pop', { volume: 0.7 });
    fx.sound('whoosh', { at: 0.05, volume: 0.5 });
  },
});

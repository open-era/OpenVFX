import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { coffeeCup, crema, milkStripes } from '../../shapes/liquid-drinks.ts';

type Params = 'pourSpeed' | 'stripes' | 'crema' | 'cupSize' | 'swirl' | 'marble' | 'milkWidth' | 'pourAt' | 'bubbles';

/** Seconds the whole effect lasts. */
const DURATION = 3;
/** The quad is this much wider than the coffee's surface, to hold the saucer and handle. */
const FRAME = 1.65;
/** Where the milk lands: up and to the left of the middle (an angle, in radians). */
const POUR_ANGLE = (150 * Math.PI) / 180;
/** Share of the effect before the milk starts to fall. */
const START = 0.1;

/** Both versions share one builder. `calm` is the reduced-motion one: the milk is already spread, nothing splashes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const R = p.cupSize;
  const S = FRAME * R;
  const surface = R / S;
  const px = (p.pourAt * R * Math.cos(POUR_ANGLE)) / S;
  const py = (p.pourAt * R * Math.sin(POUR_ANGLE)) / S;
  // How far the milk has spread: it starts to fall at START and spreads over 0.7 of the effect, faster or slower by
  // the pour speed, then holds.
  const span = 0.7 / p.pourSpeed;
  const spread = (u: number): number => (calm ? 1 : ease.outCubic(clamp01((u - START) / span)));
  const pouring = (u: number): number => (u < START ? 0 : u < START + span ? 1 : clamp01(1 - (u - START - span) / 0.08));
  const shown = fade(0.1, 0.18);
  const box = { size: S, alpha: shown, glow: 0 };

  // ---- The cup and saucer.
  fx.shape(coffeeCup, { name: 'cup', ...box, color: 'primary', color2: 'core', color3: 'accent', p: { sr: 0.94, cr: 0.68 * (surface / 0.606), ir: surface } });

  // ---- The coffee: a dark skin of crema with a golden band at the rim.
  fx.shape(crema, { name: 'crema', ...box, color: 'secondary', color2: 'core', color3: 'accent', p: { r: surface, thick: p.crema } });

  // ---- The milk: pale stripes spreading from where it lands, bending and marbling as they go.
  fx.shape(milkStripes, {
    name: 'milk', ...box, color: 'core', color2: 'primary', color3: 'accent',
    p: { r: surface, px, py, n: Math.round(p.stripes), swirl: p.swirl, warp: p.marble, wid: p.milkWidth, prog: spread },
  });

  // ---- The pour: a bright thread where the milk lands, ringed by ripples while it falls.
  if (!calm) {
    const spot: [number, number] = [px * S, py * S];
    fx.shape(disc, {
      name: 'pour', pos: spot, size: 0.12 * R, color: 'core', color2: 'accent', glow: 0.8, alpha: pouring,
    });
    for (let k = 0; k < 3; k += 1) {
      const at = DURATION * START + k * 0.25;
      if (flat) {
        fx.shape(solidRing, {
          name: 'pour', at, dur: 0.5, pos: spot, size: 0.45 * R, color: 'core', color2: 'accent', glow: 0, alpha: keys([0, 1], [0.9, 1], [1, 0]),
          p: { radius: (u) => 0.2 + 0.7 * ease.outCubic(u), width: (u) => 0.14 * (1 - u) },
        });
      } else {
        fx.shape(ring, {
          name: 'pour', at, dur: 0.5, pos: spot, size: 0.45 * R, color: 'core', color2: 'accent', glow: 0.6, alpha: (u) => 0.9 * (1 - u),
          p: { radius: (u) => 0.2 + 0.7 * ease.outCubic(u), width: (u) => 0.1 * (1 - u) + 0.02 },
        });
      }
    }
    // Drops of milk thrown up where the stream lands, which fall back.
    fx.sprites({
      name: 'pour', at: DURATION * START, sprite: 'mote', count: 8 * fx.intensity, emit: 0.2, life: [0.25, 0.45], from: { shape: 'point', at: spot },
      dir: Math.PI / 2, spread: 1.4, speed: [0.5, 1.2], gravity: 4, size: [0.04, 0.07], sizeOver: (u) => 1 - 0.6 * u, color: ['core', 'accent'], glow: 0.6,
    });
  }

  // ---- Bubbles: tiny flecks of crema that drift and pop on the surface.
  if (p.bubbles > 0 && !calm) {
    fx.sprites({
      name: 'bubbles', at: DURATION * 0.25, sprite: 'mote', count: p.bubbles * fx.intensity, emit: 1.6, life: [0.5, 1], from: { shape: 'disc', r: R * 0.85 },
      speed: [0.03, 0.1], size: [0.025, 0.05], sizeOver: (u) => Math.sin(u * Math.PI), alphaOver: (u) => Math.sin(u * Math.PI),
      color: ['accent', 'core'], glow: 0.4,
    });
  }

  fx.sound('sweep', { at: DURATION * START, volume: 0.3, pitch: 1.2 });
}

export default defineEffect({
  id: 'liquid.drinks',
  title: 'Tiger-stripe crema',
  category: 'liquid',
  kind: 'liquid',
  objects: ['cup'],
  use: 'A coffee is made: milk is poured into an espresso and splits its dark crema into pale stripes that spread until the surface is marbled. Play it over a cup seen from above.',
  find: {
    en: ['coffee', 'espresso', 'crema', 'latte art', 'milk pour', 'tiger stripes', 'marble', 'cappuccino', 'drink', 'cafe'],
    zh: ['咖啡', '浓缩', '奶泡', '拉花', '倒牛奶', '大理石纹', '拿铁', '饮品'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.9,
  params: {
    pourSpeed: { default: 1, min: 0.5, max: 2, about: 'How quickly the milk spreads: 2 finishes in half the time and holds, 0.5 takes the whole effect.' },
    stripes: { default: 7, min: 3, max: 14, about: 'How many pale stripes the milk splits into (rounded).' },
    crema: { default: 0.2, min: 0.05, max: 0.45, about: 'Thickness of the golden crema band at the rim, as a share of the cup\'s radius.' },
    cupSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the cup, saucer and drink: 0.6 an espresso cup, 1.5 a big mug.' },
    swirl: { default: 1.2, min: -3, max: 3, about: 'How much the stripes curl as they spread; 0 runs them straight, negative curls them the other way.' },
    marble: { default: 0.55, min: 0, max: 1, about: 'How much the stripes wobble into marbling; 0 keeps them clean and even.' },
    milkWidth: { default: 0.42, min: 0.2, max: 0.9, about: 'How much of each stripe is milk: 0.2 thin white lines, 0.9 nearly all milk.' },
    pourAt: { default: 0.35, min: 0, max: 0.8, about: 'How far from the middle the milk lands, toward the upper left; 0 pours in the centre.' },
    bubbles: { default: 14, min: 0, max: 30, about: 'Tiny bubbles drifting and popping on the surface; 0 for none.' },
  },
  variants: {
    matcha: {
      about: 'A green matcha latte: dark green tea marbled with pale cream, fewer wide stripes.',
      colors: ['#3f6b2b', '#e8f0c8', '#b7d36a', '#f4ffe0'], params: { stripes: 4, milkWidth: 0.65, marble: 0.8, crema: 0.1 },
    },
    ristretto: {
      about: 'A short, strong ristretto: thick golden crema and thin, quick white lines of milk.',
      params: { crema: 0.4, milkWidth: 0.25, pourSpeed: 1.6, stripes: 10, cupSize: 0.7 },
    },
    latte: {
      about: 'A milky latte: wide soft stripes that nearly fill the cup, poured from the middle and slowly.',
      params: { milkWidth: 0.85, stripes: 5, pourAt: 0, pourSpeed: 0.6, crema: 0.1, swirl: 0.4 },
    },
    swirly: {
      about: 'A twisting pour: many thin stripes curling hard round the cup, a bold marble pattern.',
      params: { stripes: 13, swirl: 3, marble: 1, milkWidth: 0.4 },
    },
    affogato: {
      about: 'An affogato: hot espresso swirls through pale melting vanilla gelato, winding dark ribbons across its surface.',
      params: { stripes: 5, swirl: 2.6, marble: 0.92, milkWidth: 0.48, pourAt: 0.1, pourSpeed: 0.8, crema: 0.08, bubbles: 6 },
      parts: {
        cup: { colors: { primary: '#fff4e0', core: '#ffffff', accent: '#c99a63' } },
        crema: { colors: { secondary: '#fff2d0', accent: '#b89a6e' }, blend: 'add' },
        milk: { colors: { core: '#fff2d0', primary: '#3a1c0c', accent: '#7a4a24' } },
        pour: { colors: { core: '#2e1408', accent: '#6b3a1c' } },
        bubbles: { colors: { accent: '#fff4e0', core: '#f3d9ad' } },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

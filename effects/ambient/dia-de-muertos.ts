import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { altarPortrait } from '../../shapes/ambient-altar.ts';

/** One slow breath of the flames. 3 s is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 3;
const RELEASE = 0.7;
/** Seconds the candlelight takes to climb the glass at the start; the portrait then stands lit. */
const CLIMB = 2;
/** Half-width of the shelf the candles stand along, in units. */
const SHELF = 1.05;

export default defineEffect({
  id: 'ambient.dia-de-muertos',
  title: 'Candles at the portrait',
  category: 'ambient',
  kind: 'flame',
  objects: ['portrait', 'shelf', 'candles'],
  use: 'A remembrance altar: candles on a shelf light a framed photograph above them. Play it at the middle of the shelf, and stop it when the scene moves on.',
  find: {
    en: ['altar', 'ofrenda', 'candles', 'portrait', 'remembrance', 'day of the dead', 'dia de muertos', 'candlelight', 'memorial', 'shrine'],
    zh: ['祭坛', '蜡烛', '遗像', '亡灵节', '烛光', '纪念', '供桌'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.3,
  center: [0, 1.55],
  extentMax: 6,
  source: 'dia-de-muertos/candle-ring-at-the-portrait',
  params: {
    candles: { default: 5, min: 2, max: 9, about: 'Candles along the shelf. Rounded to a whole number.' },
    flame: { default: 1, min: 0.6, max: 1.6, about: 'Size of each flame.' },
    candleHeight: { default: 1, min: 0.5, max: 1.5, about: 'How tall the candles stand.' },
    halo: { default: 1, min: 0.5, max: 1.6, about: 'Size of the halo of light round the portrait and along the shelf.' },
    glow: { default: 1, min: 0.4, max: 1.6, about: 'How strong the candlelight is on the portrait.' },
    climb: { default: 0.85, min: 0.3, max: 1, about: 'How far up the glass the light reaches, as a share of the portrait.' },
    glassTint: { default: 0.4, min: 0, max: 1, about: 'How much the glass takes the colour of the flames; 0 leaves it clear.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How much the flames waver; 0 for steady flames.' },
    embers: { default: 6, min: 0, max: 20, about: 'Sparks rising off the flames per second; 0 for none.' },
    petals: { default: 6, min: 0, max: 20, about: 'Marigold petals drifting down per second; 0 for none.' },
    portrait: { default: 1, min: 0.6, max: 1.3, about: 'Size of the framed portrait.' },
  },
  variants: {
    midnight: {
      about: 'A cold blue vigil: pale candles, a deep glass tint and a high halo.',
      colors: ['#7fb2ff', '#2a4fb8', '#c7d8ff', '#f2f6ff'], params: { glassTint: 0.9, halo: 1.5, petals: 0 },
    },
    bright: {
      about: 'A crowded altar: nine tall candles throwing a strong light all the way up the glass.',
      params: { candles: 9, candleHeight: 1.4, glow: 1.5, climb: 1, embers: 14 },
    },
    single: {
      about: 'One lonely candle: a small flame, a dim climb and a small portrait.',
      params: { candles: 2, glow: 0.6, climb: 0.5, portrait: 0.8, embers: 2, petals: 2 }, parts: { halo: { size: 0.8 } },
    },
    marigold: {
      about: 'A festive altar: orange light, steady flames and a shower of marigold petals.',
      colors: ['#ff9a1f', '#d85a00', '#ffd23c', '#fff3cf'], params: { petals: 20, flicker: 0.4, glassTint: 0.7 },
    },
    dawn: {
      about: 'Dawn at the altar: rose and gold sunrise light, a small tight halo and the candles burnt low.',
      colors: ['#ffb347', '#ff7a59', '#ffdf9a', '#fff6e0'],
      params: { halo: 0.6, glow: 1, climb: 0.5, candleHeight: 0.5, flame: 0.7, flicker: 0.6, glassTint: 0.6, embers: 3, petals: 0 },
      parts: { halo: { size: 0.65 } },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.candles);
    const P = fx.p.portrait;
    const ch = 0.42 * fx.p.candleHeight;
    const fh = 0.5 * fx.p.flame;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const fl = fx.p.flicker;
    const climb = fx.p.climb * 1.1;
    // The portrait stands above the flames; its centre and the quad that holds it (the frame fills 0.62 x 0.8 of it).
    const top = ch + fh + 0.1;
    const cy = top + P;
    const Q = P / 0.8;
    const xs = (i: number): number => (n === 1 ? 0 : -SHELF + (2 * SHELF * i) / (n - 1));
    const shut = { size: keys([0, 1], [0.7, 0]) };
    const shutRibbon = { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) };
    const wobble = (i: number, k: number) => (u: number): number => Math.sin(2 * Math.PI * (k * u + i * 0.37));

    // The halo round the portrait and a pool of light along the shelf; flat styles draw a ring for it instead.
    if (soft) {
      fx.shape(glow, {
        name: 'halo', pos: [0, cy], size: [1.9 * P * fx.p.halo, 2.1 * P * fx.p.halo], color: 'primary', color2: 'accent', glow: 1,
        alpha: (u) => 0.32 * Math.min(1, fx.p.glow) * (1 + 0.1 * fl * wobble(0, 2)(u)), p: { power: 1.7 },
      });
      fx.shape(glow, {
        name: 'halo', pos: [0, 0.3], size: [(SHELF + 0.9) * fx.p.halo, 0.8 * fx.p.halo], color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => 0.4 * Math.min(1, fx.p.glow) * (1 + 0.1 * fl * wobble(1, 3)(u)), p: { power: 1.5 },
      });
    } else {
      fx.shape(solidRing, {
        name: 'halo', pos: [0, cy], size: 1.35 * P * fx.p.halo, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
        p: { radius: 0.92, width: 0.05 * chunk }, close: shut,
      });
    }

    // The portrait: the light climbs the glass once, then it stands lit.
    const lit = (extra: number) => ({ glow: fx.p.glow, tint: fx.p.glassTint, glare: 0.3 * Math.min(1, fx.p.glow) + 0.1, ...{ sweep: 0 }, lit: climb * extra });
    fx.shape(altarPortrait, {
      name: 'portrait', loop: false, dur: CLIMB, pos: [0, cy], size: Q, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.3,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { ...lit(1), lit: (u) => climb * ease.outCubic(u), sweep: (u) => u },
    });
    fx.shape(altarPortrait, {
      name: 'portrait', at: CLIMB, pos: [0, cy], size: Q, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.3,
      p: { ...lit(1), glow: (u) => fx.p.glow * (0.95 + 0.05 * fl * Math.sin(2 * Math.PI * u * 3)), sweep: (u) => u },
      close: shut,
    });

    // The shelf, the candles and their flames: all ribbons, so they stay put in any wind.
    const wax = 0.15 * Math.sqrt(chunk);
    fx.ribbon({
      name: 'shelf', path: (s) => [-SHELF - 0.35 + (2 * SHELF + 0.7) * s, -0.04], head: 1, tail: 0, width: 0.14 * Math.sqrt(chunk),
      taper: () => 1, color: ['secondary', 'accent'], glow: 0, segments: 3, close: shutRibbon,
    alpha: (u) => 0.95 + 0.05 * fl * Math.sin(2 * Math.PI * 3 * u),
    });
    for (let i = 0; i < n; i++) {
      fx.ribbon({
        name: 'candles', path: (e) => [xs(i), e * ch], head: 1, tail: 0, width: wax, taper: () => 1,
        color: ['secondary', 'core'], glow: 0.1, segments: 2, close: shutRibbon,
        alpha: (u) => 0.95 + 0.05 * fl * Math.sin(2 * Math.PI * (3 * u + i * 0.37)),
      });
    }
    for (let i = 0; i < n; i++) {
      const w0 = 0.2 * fx.p.flame * Math.sqrt(chunk);
      fx.ribbon({
        name: 'flames', path: (e, u) => [xs(i) + 0.05 * fl * e * (Math.sin(2 * Math.PI * (4 * u + i * 0.37)) + 0.5 * Math.sin(2 * Math.PI * (9 * u + i * 0.21))), ch + e * fh],
        head: 1, tail: 0, width: (u) => w0 * (1 + 0.16 * fl * Math.sin(2 * Math.PI * (7 * u + i * 0.37)) + 0.1 * fl * Math.sin(2 * Math.PI * (11 * u + i * 0.61))),
        taper: (e) => Math.pow(1 - e, 0.7) * Math.sqrt(Math.min(1, e * 5 + 0.08)), color: ['core', 'secondary', 'primary'], glow: 1, segments: 8, close: shutRibbon,
      });
    }

    // Sparks lifting off the flames, and marigold petals falling past the shelf.
    fx.sprites({
      name: 'embers', sprite: 'mote', rate: fx.p.embers * fx.intensity, life: [0.75, 1.5],
      from: { shape: 'line', from: [-SHELF, ch + fh * 0.8], to: [SHELF, ch + fh * 0.8] }, dir: Math.PI / 2, spread: 0.5, speed: [0.1, 0.3], gravity: -0.5, drag: 0.4,
      size: [0.035, 0.06], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : bump(0.2), alphaOver: pix ? undefined : fade(0.1, 0.5), wobble: { amp: 0.1, freq: 1.2 },
      color: ['core', 'accent', 'primary'], glow: 1, close: shut,
    });
    fx.sprites({
      name: 'petals', sprite: 'petal', rate: fx.p.petals * fx.intensity, life: [1, 1.5],
      from: { shape: 'box', w: 2 * SHELF + 0.8, h: 0.3, at: [0, top + 2 * P] }, dir: -Math.PI / 2, spread: 1.4, speed: [0.05, 0.3], gravity: 0.9, drag: 0.8,
      size: [0.07, 0.11], sizeOver: pix || flat ? keys([0, 1], [0.8, 1], [1, 0]) : bump(0.3), rot: [0, 6.28], spin: [-2, 2], alphaOver: pix || flat ? undefined : fade(0.15, 0.4),
      wobble: { amp: 0.2, freq: 1.3 }, color: ['accent', 'primary', 'secondary'], glow: 0.3, close: shut,
    });

    fx.light({ name: 'halo', pos: [0, cy * 0.6], color: 'primary', intensity: 0.8 * fx.p.glow, radius: 3 + 1.5 * fx.p.halo });
    fx.sound('rise', { volume: 0.25 });
    fx.sound('sparkle', { when: 'stop', volume: 0.25 });
  },
});

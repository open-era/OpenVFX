import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { lemonPaper, lemonWriting } from '../../shapes/light-lemonlines.ts';

/** Seconds the whole play lasts: the sheet arrives, warms and darkens, holds, then goes. */
const DURATION = 2.7;
/** Half-size of the quad that holds the sheet, in units at a sheet size of 1. The sheet fills 0.62 x 0.8 of it. */
const QUAD = 2.2;
/** Where the lamp hangs above the sheet, in quad coordinates, at a lamp height of 1. */
const LAMP_Y = 1.18;

export default defineEffect({
  id: 'light.espionage',
  title: 'Lemon-ink message',
  category: 'light',
  kind: 'creep',
  objects: ['paper', 'lamp'],
  use: 'A secret message is read by warming a blank sheet: pale strokes darken from their edges inward until the writing stands out. Play it where the note is found, or at the spot of a clue the player has revealed.',
  find: {
    en: ['invisible ink', 'lemon juice message', 'secret message', 'hidden writing', 'spy note reveal', 'warm paper reveal', 'clue reveal', 'espionage', 'cipher note'],
    zh: ['隐形墨水', '柠檬汁密信', '密信显现', '隐藏文字', '间谍情报', '加热显影'],
  },
  events: ['pickup.key', 'achievement', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  // The lamp hangs above the sheet, so the square that holds it all sits a little above the sheet's middle.
  extent: 3.2,
  center: [0, 0.3],
  // The sheet at 1.5 times its size with the lamp at its highest and its haze at its tallest, and the sheet turned.
  extentMax: 5.2,
  params: {
    warmth: { default: 0.8, min: 0, max: 2, about: 'How far the warmth spreads: 0 darkens the whole page together, higher lets the side near the lamp darken first and the far side last.' },
    inkDepth: { default: 0.6, min: 0.1, max: 1, about: 'How dark the strokes finally go: pale tan at the low end, deep brown at the high end.' },
    lines: { default: 5, min: 2, max: 6, about: 'Lines of writing on the sheet. Rounded to a whole number.' },
    letters: { default: 5, min: 3, max: 6, about: 'Letters to a line. Rounded to a whole number.' },
    pen: { default: 1, min: 0.6, max: 1.5, about: 'Width of the pen, as a share of the usual stroke.' },
    sheet: { default: 1, min: 0.7, max: 1.5, about: 'Size of the sheet and the lamp over it, as a share of the usual size.' },
    reveal: { default: 0.5, min: 0.25, max: 0.75, about: 'Share of the play the darkening takes: low is a quick scorch, high a slow creep.' },
    lamp: { default: -0.45, min: -1, max: 1, about: 'Side the lamp hangs on: -1 far left, 1 far right. The page darkens from that side.' },
    tilt: { default: 0.05, min: -0.3, max: 0.3, about: 'How far the sheet is turned, in radians; negative turns it the other way, 0 lays it square.' },
    haze: { default: 16, min: 4, max: 40, about: 'Warm motes that rise off the paper while it heats.' },
  },
  variants: {
    lemon: {
      about: 'Classic lemon ink: pale yellow-brown strokes on cream paper under a warm lamp.',
      colors: ['#b77a2e', '#5a2f0d', '#ffcf5c', '#fff3d4'], params: { inkDepth: 0.75 },
    },
    ultraviolet: {
      about: 'A violet lamp makes the writing glow a cold green on dark paper; the page lights evenly and quickly.',
      colors: ['#a6ffa0', '#7dff72', '#c6ffc0', '#2a1648'], params: { warmth: 0.2, reveal: 0.35, inkDepth: 0.1, haze: 30 },
      parts: { glints: { hue: 10 } },
    },
    coffee: {
      about: 'A slow tea-stain reveal: heavy dark brown strokes with a long creep from the lamp side.',
      colors: ['#7a4a22', '#33180a', '#c98a45', '#f2dfba'], params: { warmth: 1.6, reveal: 0.7, inkDepth: 1, pen: 1.4, haze: 8 },
    },
    dossier: {
      about: 'A small classified note: a short page with fewer, bolder lines, a quick sharp scorch and no haze.',
      colors: ['#c8c8c8', '#c0201a', '#ff6a3a', '#f2f2f2'], params: { sheet: 0.75, lines: 3, letters: 4, pen: 1.5, reveal: 0.35, warmth: 0.4 },
      parts: { warmth: { off: true } },
    },
    inkLamp: {
      about: 'A bright warm amber lamp shining over a square parchment page of dense dark ink writing.',
      colors: ['#241e2e', '#0d0a12', '#ffb838', '#f5e8cc'],
      params: { lamp: 0, tilt: 0, lines: 6, letters: 6, inkDepth: 1, pen: 0.85, warmth: 0.15, reveal: 0.25, haze: 14 },
      parts: {
        lamp: { offset: [0, -0.3], stretch: [1.15, 1.15], brightness: 1.2 },
        glow: { offset: [0, -0.25], stretch: [1.2, 1.2] },
        light: { offset: [0, -0.3] },
      },
    },
    glowInk: {
      about: 'Phosphorescent handwritten strokes glowing in the dark with a soft aura and drifting motes, with no paper or lamp.',
      colors: ['#24f0a8', '#008f6b', '#8effd4', '#d8fff0'],
      glow: 1.35,
      params: { lamp: 0, tilt: -0.06, sheet: 1.15, inkDepth: 0.45, reveal: 0.5, warmth: 0.45, lines: 6, letters: 6, pen: 1.4, haze: 24 },
      parts: {
        paper: { off: true },
        lamp: { off: true },
        glow: { offset: [0, -1.5], stretch: [1.1, 1.25] },
      },
    },
    greenGlass: {
      about: 'A secret message shows through a translucent pane of green glass, dark emerald ink standing out on frosted mint panes under a pale green lamp.',
      colors: ['#0a3d2b', '#7fe0b6', '#d8fff0', '#2c8a64'],
      params: { warmth: 0.5, reveal: 0.45, inkDepth: 0.8, sheet: 1.1, pen: 1.1, tilt: -0.04, haze: 16 },
      parts: { paper: { opacity: 0.62 }, glow: { opacity: 0.35 } },
    },
  },
  build(fx) {
    const S = fx.p.sheet;
    const Q = QUAD * S;
    const n = fx.intensity;
    // Flat styles keep their tints to a few steps and draw marks bigger; soft styles also get pools of light.
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const bands = flat ? 4 : 0;
    // The lamp, in quad coordinates (the shapes' own frame) and in units on screen.
    const lx = fx.p.lamp * 0.8;
    const ly = LAMP_Y;
    const lampPos: [number, number] = [lx * Q, ly * Q];

    // Heat over the play: nothing while the sheet arrives, then a smooth rise to full, then held.
    const t0 = 0.1;
    const t1 = Math.min(0.9, t0 + fx.p.reveal);
    const heat = (u: number): number => ease.inOut(Math.min(1, Math.max(0, (u - t0) / (t1 - t0))));
    // The sheet comes in with a small overshoot and leaves by shrinking, solid, so flat styles show no grey ghost.
    const grow = (u: number): number => {
      if (u < 0.1) return 0.55 + 0.45 * ease.outBack(u / 0.1);
      if (u > 0.86) return Math.max(0, 1 - ease.in((u - 0.86) / 0.14));
      return 1;
    };
    const sheetSize = (u: number): number => Q * grow(u);
    const frame = { heat, spread: fx.p.warmth, lx, ly, tilt: fx.p.tilt, bands };

    fx.shape(lemonPaper, {
      name: 'paper', size: sheetSize, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      // Over a light background every theme turns core deep, so the paper is lightened there to stay paper.
      p: { ...frame, warm: 1, scorch: 1, pale: fx.look.backdrop === 'light' ? 0.5 : 0 },
    });

    fx.shape(lemonWriting, {
      name: 'writing', size: sheetSize, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...frame, depth: fx.p.inkDepth, weight: 0.03 * fx.p.pen * Math.sqrt(chunk), cols: Math.round(fx.p.letters), rows: Math.round(fx.p.lines) },
    });

    // The lamp: a bulb that brightens while it warms the page, with rays; soft styles add a pool of light under it.
    const lampSize = (u: number): number => 0.4 * S * grow(u) * (0.8 + 0.3 * heat(u));
    fx.shape(burst, {
      name: 'lamp', pos: lampPos, size: (u) => 1.0 * S * grow(u) * (0.7 + 0.3 * heat(u)), color: 'accent', color2: 'core', glow: 0.8,
      p: { radius: 0.85, spikes: 12, sharp: 2.4, inner: 0.3, jitter: 0.2 }, rot: ramp(0, 0.5),
    });
    fx.shape(disc, {
      name: 'lamp', pos: lampPos, size: lampSize, color: 'accent', color2: 'core', glow: 1,
      p: { radius: 0.6, hole: 0, bloom: 0.6 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glow', pos: [lx * Q * 0.8, ly * Q * 0.55], size: (u) => 2.6 * S * grow(u), color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.45 * heat(u) * (1 - ease.in(Math.max(0, (u - 0.8) / 0.2))), p: { radius: 1, power: 1.6 },
      });
    }
    fx.light({
      name: 'light', pos: lampPos, color: 'accent', radius: 4.5 * S,
      intensity: (u) => 1.1 * heat(u) * (1 - ease.in(Math.max(0, (u - 0.86) / 0.14))),
    });

    // Warm motes rising off the paper as it heats. Buoyant (negative gravity), so a game's gravity and wind reach them.
    fx.sprites({
      name: 'warmth', sprite: 'mote', count: fx.p.haze * n, at: t0 * DURATION, emit: Math.max(0.3, fx.p.reveal * DURATION), life: [0.8, 1.3],
      from: { shape: 'box', w: 1.0 * Q * 0.6, h: 0.5 * Q * 0.6, at: [0, -0.2 * Q * 0.3] }, dir: Math.PI / 2, spread: 0.5, speed: [0.3 * S, 0.8 * S],
      gravity: -0.9 * S, drag: 0.5, size: [0.06, 0.12], sizeOver: keys([0, 0], [0.15, 1], [0.8, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.15, 0.4), wobble: { amp: 0.12, freq: 1.2 }, color: ['core', 'accent', 'primary'], glow: 1,
    });

    // As the message stands out in full, a few glints run over it.
    fx.sprites({
      name: 'glints', sprite: 'spark', count: 8 * n, at: t1 * DURATION, emit: 0.25, life: [0.25, 0.45],
      from: { shape: 'box', w: 0.5 * Q, h: 0.65 * Q }, dir: Math.PI / 2, spread: 3, speed: [0.3, 1.2], drag: 3,
      size: [0.05, 0.1], aspect: [1, 2], sizeOver: bump(0.3), color: ['core', 'accent'], glow: 1,
    });

    fx.sound('rise', { volume: 0.5 });
    fx.sound('sparkle', { at: t1 * DURATION, volume: 0.6 });
  },
});

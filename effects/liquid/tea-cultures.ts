import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chasenBowl, chasenFoam, chasenTea, chasenWhisk } from '../../shapes/liquid-chasen.ts';
import { solidRing } from '../../shapes/solid.ts';

const UP = Math.PI / 2;
const TOTAL = 2.7;
// The bowl, in units: half-width and depth outside, wall, foot, and where the tea stands below the rim.
const BOWL_W = 1.3;
const BOWL_H = 0.95;
const WALL = 0.16;
const FOOT = 0.1;
const LEVEL = -0.12;
// Half-sizes of the square quads the shapes are drawn in, and where the bowl's and the foam's quads sit.
const SB = 1.4;
const BOWL_AT = -0.45;
const SF = 1.3;
const FOAM_AT = 0.25;
const SW = 1.5;
// In the whisk's quad the handle's foot (where the tines start) is this far up from its middle, in quad units.
const WHISK_OY = 0.25;
const WHISK_TOP = 0.95;

/** Seconds into the play to a layer's own 0..1 for a layer that starts at `at` and lasts `dur`. */
const clock = (at: number, dur: number) => (u: number): number => at + u * dur;

type Param = 'tines' | 'fan' | 'froth' | 'reach' | 'rise' | 'curl' | 'wave' | 'spray' | 'steam';

export default defineEffect({
  id: 'liquid.tea-cultures',
  title: 'Tea Ceremonies of the World',
  category: 'liquid',
  kind: 'bubbles',
  objects: ['bowl', 'whisk'],
  use: 'A bowl of powdered green tea is whisked: a bamboo whisk presses in, its tines fan open and foam rises over the tea. Play it where the bowl stands, for a tea shop, a brewing minigame or a quiet reward.',
  find: {
    en: ['tea', 'matcha', 'tea ceremony', 'whisk', 'chasen', 'green tea', 'froth', 'foam', 'bamboo whisk', 'brewing', 'tea bowl'],
    zh: ['茶道', '抹茶', '茶筅', '打茶', '泡沫', '茶碗', '点茶'],
  },
  events: ['pickup.item', 'ui.confirm', 'reward.big'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.15,
  center: [0, 0.25],
  extentMax: 2.25,
  source: 'tea-cultures/chasen-tines-open',
  params: {
    tines: { default: 12, min: 6, max: 20, about: 'How many tines the whisk has: few is a coarse comb, many a dense brush. Rounded to a whole number.' },
    fan: { default: 100, min: 40, max: 130, about: 'The angle, in degrees, the tines splay open to across the whole fan.' },
    froth: { default: 1, min: 0.3, max: 2, about: 'How dense the froth is: how many bubbles crowd the foam and rise from it.' },
    reach: { default: 1, min: 0.7, max: 1.25, about: 'Length of the tines, as a share of the usual length.' },
    rise: { default: 1, min: 0.4, max: 1.8, about: 'How high the foam rises over the tea, as a share of the usual height.' },
    curl: { default: 1, min: 0, max: 2, about: 'How far the tine tips curl in toward the middle when open; 0 leaves them straight.' },
    wave: { default: 1, min: 0, max: 1.5, about: 'How strong the slow swell is that travels across the foam as it rises; 0 for an even dome.' },
    spray: { default: 12, min: 0, max: 30, about: 'Drops of tea thrown up as the whisk presses in; 0 for none.' },
    steam: { default: 6, min: 0, max: 14, about: 'Wisps of steam that rise off the bowl; 0 for none.' },
  },
  variants: {
    thick: {
      about: 'Thick ceremonial tea: a few stout tines stirring a dark, dense bowl with little foam and no steam.',
      params: { tines: 7, fan: 70, froth: 0.4, rise: 0.5, wave: 0.3, steam: 0, spray: 4 }, colors: ['#4e7a1d', '#2c4a0e', '#a3c25e', '#e8f2c6'],
    },
    latte: {
      about: 'A tea latte: warm cream colours under a tall, dense head of foam.',
      params: { froth: 1.9, rise: 1.7, wave: 1.3, spray: 5, steam: 12 }, colors: ['#c58b5c', '#7a4a2c', '#f2c9a0', '#fff1de'],
    },
    sakura: {
      about: 'A blossom tea in pink, a wide soft fan of fine tines and scarcely any spray.',
      params: { tines: 18, fan: 125, curl: 1.8, spray: 3, steam: 10 }, colors: ['#ff8fb4', '#d4457a', '#ffd0e0', '#fff4f8'],
    },
    mini: {
      about: 'A small cup for a quick sip: a short whisk, a low head of foam and a few drops.',
      scale: 0.6, params: { reach: 0.8, rise: 0.7, spray: 5, steam: 3 },
    },
    frenzy: {
      about: 'A frantic whisking: a wide brush of tines, tips curled hard, foam heaped high and tea flying.',
      params: { tines: 20, fan: 130, curl: 2, froth: 2, rise: 1.6, spray: 30, steam: 0 }, speed: 1.3,
    },
    frothyMilk: {
      about: 'White milk froth heaped high and overflowing a wooden bowl, with the whisk lifted away and no steam.',
      params: { froth: 2, rise: 1.8, wave: 1.1, spray: 0, steam: 0 },
      colors: ['#fffdf7', '#f0e2c8', '#7d4a20', '#ffffff'],
      parts: {
        whisk: { off: true },
        bowl: { colors: ['#b9834a', '#7d4a20'] },
        tea: { colors: ['#fffdf7', '#f0e2c8'] },
        foam: { colors: ['#fffdf7', '#f5e8d2', '#ffffff'] },
        ripple: { colors: ['#fffdf7', '#f5e8d2', '#ffffff'] },
        bubbles: { colors: ['#fffdf7', '#f5e8d2', '#ffffff'] },
      },
    },
    stiffPeaks: {
      about: 'Whipped foam beaten to firm standing peaks: a tall white crest pulled up over a pale bowl with no round bubbles, spray or steam.',
      params: { froth: 0.5, rise: 1.6, wave: 1.4, spray: 0, steam: 0 },
      speed: 0.85,
      colors: ['#fffefa', '#d9e1ea', '#8fa2b8', '#ffffff'],
      parts: {
        bubbles: { off: true },
        bowl: { colors: ['#c2cedb', '#6f8197'] },
        tea: { colors: ['#fffefa', '#d9e1ea'] },
        foam: { colors: ['#fffefa', '#e3eaf1', '#d2dde9'] },
        ripple: { colors: ['#fffefa', '#e3eaf1', '#d2dde9'] },
        whisk: { colors: ['#d8b98a', '#9c7444', '#f0dfc2'] },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const tines = Math.round(fx.p.tines);
    const half = (fx.p.fan * Math.PI) / 360;
    const reach = fx.p.reach;
    const L = 1.25 * reach;
    const rise = fx.p.rise;

    // Unrecoloured, the tea is green and the whisk bamboo, as the idea asks; the theme's own pink or violet would
    // not read as tea. Given colours, the tea takes primary, the foam core and primary, the bowl secondary and
    // accent, the whisk accent, so every colour of a list reaches something big.
    const tea: Role = fx.recoloured('tea') ? 'primary' : 'good';
    const teaFoam: Role = fx.recoloured('foam') ? 'primary' : 'good';
    const bamboo: Role = fx.recoloured('whisk') ? 'accent' : 'gold';
    const handle: Role = fx.recoloured('whisk') ? 'secondary' : 'gold';
    const thread: Role = fx.recoloured('whisk') ? 'primary' : 'dark';
    const recoloured = fx.recoloured('tea');
    const spraySrc: Role = fx.recoloured('bubbles') ? 'primary' : 'good';

    // ---- the whisk's motion, in seconds into the play
    const T = TOTAL - 0.1;
    const t = clock(0.05, T);
    // Where the handle's foot is (height above the rim): hangs above, presses in, stirs, then lifts out.
    const footY = (s: number): number => {
      if (s < 0.5) return 1.15 + (0.15 - 1.15) * ease.in(clamp01(s / 0.5));
      if (s < 0.62) return 0.15 - 0.07 * Math.sin((clamp01((s - 0.5) / 0.12)) * Math.PI);
      if (s < 2.0) return 0.15 + 0.04 * Math.sin((s - 0.62) * 9);
      return 0.15 + 1.0 * ease.in(clamp01((s - 2.0) / 0.5));
    };
    // The tines open as the whisk reaches the tea, breathe while it stirs and gather before it lifts.
    const splay = (s: number): number => {
      if (s < 0.5) return 0;
      if (s < 0.95) return ease.outBack(clamp01((s - 0.5) / 0.45)) * 0.97;
      if (s < 1.75) return 0.97 + 0.07 * Math.sin((s - 0.95) * 11);
      return 0.97 * (1 - ease.inOut(clamp01((s - 1.75) / 0.38)));
    };
    const sway = (s: number): number => 0.16 * Math.sin((s - 0.95) * 12) * clamp01((s - 0.95) / 0.2) * clamp01((1.85 - s) / 0.2);
    const whiskPos = (u: number): readonly [number, number] => {
      const s = t(u) - 0.05;
      return [sway(s), footY(s) - WHISK_OY * SW];
    };

    // ---- the bowl and the tea in it
    const bowl = { rimY: -BOWL_AT / SB, w: BOWL_W / SB, h: BOWL_H / SB, wall: WALL / SB };
    const shell = keys([0, 0], [0.05, 1], [0.9, 1], [1, 0]);
    fx.shape(chasenBowl, {
      name: 'bowl', dur: TOTAL, pos: [0, BOWL_AT], size: SB, color: 'accent', color2: 'secondary', alpha: shell, glow: 0.6,
      p: { ...bowl, foot: FOOT / SB },
    });
    fx.shape(chasenTea, {
      name: 'tea', dur: TOTAL, pos: [0, BOWL_AT], size: SB, color: tea, color2: recoloured ? 'secondary' : 'dark', color3: soft ? 'core' : teaFoam, alpha: shell, glow: 0.2,
      p: { ...bowl, lvl: LEVEL / SB, sh: 0.09 / SB },
    });

    // ---- ripples out from where the tines go in
    const ripple = (at: number, wide: number): void => {
      const ringShape = flat ? solidRing : ring;
      fx.shape(ringShape, {
        name: 'ripple', at, dur: 0.75, pos: [0, LEVEL], size: [1.1 * wide, 0.28 * wide], color: tea, color2: 'core', color3: 'accent',
        glow: flat ? 0 : 0.5, alpha: flat ? 1 : keys([0, 0], [0.15, 0.7], [1, 0]),
        p: flat
          ? { radius: ramp(0.2, 0.9, ease.outCubic), width: keys([0, 0.14 * chunk], [0.55, 0.1 * chunk], [1, 0]) }
          : { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.18, 0.04, ease.out), bloom: 0.5 },
      });
    };
    ripple(0.45, 1);
    ripple(0.95, 0.85);

    // ---- the foam: rises in a slow wave, then settles
    const FOAM_AT_T = 0.6;
    const FOAM_DUR = TOTAL - FOAM_AT_T;
    const ft = clock(FOAM_AT_T, FOAM_DUR);
    const foamW = 1.12 / SF;
    fx.shape(chasenFoam, {
      name: 'foam', at: FOAM_AT_T, dur: FOAM_DUR, pos: [0, FOAM_AT], size: SF, color: fx.look.backdrop === 'light' ? teaFoam : 'core', color2: teaFoam, color3: 'accent', glow: 0.15,
      alpha: keys([0, 0], [0.12, 1], [0.85, 1], [1, 0]),
      p: {
        sy: (LEVEL - FOAM_AT) / SF, w: foamW, hgt: (0.7 * rise) / SF, wamp: fx.p.wave, k: 5 + 6 * fx.p.froth, bub: (0.07 + 0.03 * fx.p.froth) / SF,
        dense: 5 + 3 * fx.p.froth,
        lvl: (u) => {
          const s = ft(u);
          return ease.outCubic(clamp01((s - 0.8) / 0.95)) * (1 - 0.18 * ease.smooth(clamp01((s - 2.0) / 0.6)));
        },
        crest: (u) => foamW * (-1.15 + 2.3 * ease.inOut(clamp01((ft(u) - 0.85) / 1.2))),
      },
    });

    // ---- the whisk
    fx.shape(chasenWhisk, {
      name: 'whisk', at: 0.05, dur: T, pos: whiskPos, size: SW, color: bamboo, color2: handle, color3: thread, glow: 0.1,
      alpha: keys([0, 0], [0.03, 1], [0.95, 1], [1, 0]),
      p: {
        oy: WHISK_OY, top: WHISK_TOP, len: L / SW, n: tines, splay: (u) => splay(t(u) - 0.05), fan: half, curl: fx.p.curl, wid: Math.max(0.1 * chunk ** 0.5, 0.11) / SW,
        hw: 0.14 / SW,
        rimY: (u) => (0 - whiskPos(u)[1]) / SW, w: BOWL_W / SW, h: BOWL_H / SW, wall: WALL / SW,
      },
    });

    // ---- bubbles lifted off the foam, and tea thrown up as the tines go in
    fx.sprites({
      name: 'bubbles', sprite: 'mote', at: 0.9, count: 16 * fx.p.froth * n, emit: 0.55, life: [0.7, 1.1],
      from: { shape: 'box', w: 1.8, h: 0.3, at: [0, 0.1] }, dir: UP, spread: 0.7, speed: [0.1, 0.4], gravity: -0.3, drag: 0.5,
      size: [0.04, 0.08], sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.9], [1, 0]), alphaOver: pix ? undefined : fade(0.15, 0.4),
      color: ['core', 'core', 'accent', 'primary'], glow: 0.6,
    });
    if (fx.p.spray >= 1) {
      fx.sprites({
        name: 'bubbles', sprite: 'drop', at: 0.5, count: fx.p.spray * n, emit: 0.12, life: [0.45, 0.8],
        from: { shape: 'box', w: 0.9, h: 0.05, at: [0, LEVEL] }, dir: UP, spread: 1.5, speed: [1.6, 3.6], gravity: 6, drag: 0.5,
        size: [0.05, 0.09], sizeOver: fall(0.5), alphaOver: pix ? undefined : fall(0.6), color: spraySrc, glow: 0.4,
      });
    }

    // Steam off the hot bowl, hanging above it.
    if (fx.p.steam >= 1) {
      fx.sprites({
        name: 'steam', sprite: 'puff', at: 1.0, count: fx.p.steam * n, emit: 0.55, life: [0.7, 1.05],
        from: { shape: 'box', w: 1.4, h: 0.1, at: [0, 0.4] }, dir: UP, spread: 0.5, speed: [0.35, 0.7], gravity: -0.2, drag: 0.3,
        size: [0.15, 0.26], sizeOver: ramp(0.6, 1.5), alpha: 0.35, alphaOver: bump(0.35), color: 'core', glow: 0.15, wobble: { amp: 0.1, freq: 1.2 },
      });
    }

    fx.light({ name: 'light', at: 0.4, dur: 1.9, pos: [0, 0.4], color: tea, intensity: keys([0, 0], [0.3, 0.7], [0.8, 0.5], [1, 0]), radius: 3.2 });

    fx.sound('sweep', { at: 0.5, volume: 0.6 });
    fx.sound('pop', { at: 1.3, volume: 0.3 });
    fx.sound('sparkle', { at: 2.0, volume: 0.3 });
  },
});

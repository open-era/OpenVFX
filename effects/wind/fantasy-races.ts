import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { moonpool } from '../../shapes/wind-moonpool.ts';

/** One footstep per cycle. 3 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds into the cycle when the pebble lands: it falls before that, the rings start from there. */
const LANDS = 0.3;
/** The pool's radius inside its quad, so reeds and glow have room round it. */
const FIT = 0.78;
/** Half-width of the lines (rings, bank, reeds) in units at default settings. */
const LINE = 0.085;

export default defineEffect({
  id: 'wind.fantasy-races',
  title: 'Moonpool rings',
  category: 'wind',
  use: 'A footstep or a dropped pebble sends rings over a still forest pool, slicing the moon\'s reflection before it knits back together; play it on the pool.',
  find: {
    en: ['moonpool', 'ripple', 'water rings', 'pond ripples', 'moon reflection', 'pebble in a pond', 'elven glade pool', 'footstep in water', 'reeds', 'still water'],
    zh: ['月池', '涟漪', '水波', '池塘波纹', '月亮倒影', '投石入水', '精灵林地'],
  },
  events: ['ambient.fireflies'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.8,
  attack: 0.3,
  extent: 2.2,
  extentMax: 3.6,
  params: {
    radius: { default: 1.6, min: 0.8, max: 2.6, about: 'Radius of the pool in units; 1.6 is a small pond a few characters wide.' },
    rippleSpacing: { default: 0.32, min: 0.16, max: 0.7, about: 'Distance between one ring and the next, in units; small gives many fine rings, large a few broad ones.' },
    rings: { default: 4, min: 1.5, max: 8, about: 'How many rings follow the leading one; more rings slice the moon into more arcs.' },
    moonAngle: { default: 60, min: 0, max: 360, about: 'Where the reflected moon sits round the pool, in degrees from the right: 90 is toward the far bank.' },
    moonSize: { default: 0.6, min: 0.25, max: 0.85, about: 'Radius of the reflected moon in units (kept inside the pool).' },
    dropSize: { default: 1, min: 0.4, max: 2, about: 'Size of the pebble: a bigger one throws a larger splash and bolder, deeper rings.' },
    rippleSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the rings widen toward the reeds.' },
    knit: { default: 0.9, min: 0.4, max: 1.2, about: 'Seconds the moon takes to knit back together once the rings have reached the reeds.' },
    reeds: { default: 14, min: 0, max: 26, about: 'Reeds along each bank; 0 for none. Rounded to a whole number.' },
    reedHeight: { default: 0.28, min: 0.12, max: 0.45, about: 'Height of the tallest reeds as a share of the pool radius.' },
    splash: { default: 10, min: 0, max: 24, about: 'Drops thrown up where the pebble lands; 0 for none.' },
    tilt: { default: 0.5, min: 0.3, max: 0.65, about: 'How flat the pool lies: 0.3 is seen almost edge on, 0.65 from high above.' },
  },
  variants: {
    toxic: {
      about: 'A sickly green swamp pool with a tall bank of reeds and fat, slow rings.',
      colors: ['#7dff3a', '#1d5a1e', '#e6ff6b', '#f4ffd0'],
      params: { rippleSpacing: 0.5, rings: 3, rippleSpeed: 0.7, reedHeight: 0.4, reeds: 22, moonSize: 0.55 },
    },
    blood: {
      about: 'A red moon in a dark pool, struck by a heavy stone that sends tight, fast rings out.',
      colors: ['#ff3355', '#3a0612', '#ff9a5a', '#ffe0d0'],
      params: { dropSize: 1.8, rippleSpacing: 0.2, rings: 6, rippleSpeed: 1.4, splash: 20, reeds: 8 },
    },
    mini: {
      about: 'A small puddle with one soft ring, a tiny moon and no reeds, for a drip or a light step.',
      params: { radius: 0.9, moonSize: 0.25, rippleSpacing: 0.2, rings: 2, dropSize: 0.5, splash: 3, reeds: 0 },
      scale: 0.8, volume: 0.6,
    },
    dawn: {
      about: 'A broad pale pool at first light: a big low sun-moon, wide slow rings and a fringe of short reeds.',
      colors: ['#ffb36b', '#3d5a8a', '#ffe08a', '#fff5e0'],
      params: { radius: 2.2, moonSize: 0.65, moonAngle: 140, rippleSpacing: 0.6, rings: 2.5, rippleSpeed: 0.7, reedHeight: 0.18, tilt: 0.4 },
    },
  },
  build(fx) {
    const R = fx.p.radius;
    const S = R / FIT;
    const chunk = fx.look.chunk;
    const tilt = fx.p.tilt;
    const lam = fx.p.rippleSpacing;
    const rings = fx.p.rings;
    const moonR = Math.min(fx.p.moonSize, 0.4 * R);
    // Where the moon sits, in pool coordinates (a circle, drawn squashed by the tilt): its centre is kept far enough
    // inside the bank to show whole.
    const reach = Math.max(0, R - 1.35 * moonR);
    const dist = Math.min(0.55 * R, reach);
    const around = (): number => (fx.input('moonAngle', fx.p.moonAngle) * Math.PI) / 180;
    const drop = (): number => fx.input('dropSize', fx.p.dropSize);
    const line = (LINE * chunk) / S;

    // The rings leave the pebble and keep widening until the last of them is past the bank. The packet is `rings` long.
    const far = R + (rings + 0.6) * lam;
    const run = 2 / fx.p.rippleSpeed;
    const front = (u: number): number => {
      const x = Math.min(1, Math.max(0, (u * PERIOD - LANDS) / run));
      return (far * (1.3 * x - 0.3 * x * x)) / S;
    };
    // The wave is strongest while the rings cross the pool, then dies away as the moon knits together.
    const held = 1.7;
    const strength = (u: number): number => {
      const bold = 0.6 + 0.4 * drop();
      const t0 = (LANDS + 0.14) / PERIOD;
      const k = keys([0, 0], [LANDS / PERIOD, 0], [t0, 1], [held / PERIOD, 1], [Math.min(0.98, (held + fx.p.knit) / PERIOD), 0], [1, 0]);
      return bold * k(u);
    };
    const pool = (part: number, rest: Record<string, number | ((u: number) => number)>): Record<string, number | ((u: number) => number)> => ({
      part, radius: FIT, tilt, lambda: lam / S, rings, front, amp: strength,
      mx: () => (Math.cos(around()) * dist) / S, my: () => (Math.sin(around()) * dist) / S, moonR: moonR / S,
      reedN: Math.round(fx.p.reeds), reedH: fx.p.reedHeight * FIT, lineW: line, ...rest,
    });
    // Everything that stands on the pool leaves by shrinking, so flat themes show no ghost.
    const goes = { size: keys([0, 1], [0.8, 1], [1, 0]) };

    // Lay the pool, reflected moon, ripples and bank reeds on the floor at stepped heights.
    fx.shape(moonpool, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.015], size: S, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.5, close: goes, p: pool(0, {}),
    });
    fx.shape(moonpool, {
      name: 'moon', space: 'ground', pos: [0, 0, 0.03], size: S, color: 'accent', color2: 'core', color3: 'primary', glow: 0.9, close: goes, p: pool(1, {}),
    });
    fx.shape(moonpool, {
      name: 'rings', space: 'ground', pos: [0, 0, 0.05], size: S, color: 'core', color2: 'primary', color3: 'accent', glow: 0.8, close: goes, p: pool(2, {}),
    });
    if (Math.round(fx.p.reeds) > 0) {
      fx.shape(moonpool, {
        name: 'reeds', space: 'ground', pos: [0, 0, 0.07], size: S, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.3, close: goes, p: pool(3, {}),
      });
    }

    // The pebble falls the last instant before each cycle's landing.
    const fallT = LANDS / PERIOD;
    fx.shape(disc, {
      name: 'splash', facing: 'upright', size: (u) => (u < fallT ? 0.13 * Math.sqrt(drop()) * (0.7 + 0.3 * (u / fallT)) : 0),
      pos: (u) => [0, u < fallT ? 1.1 * (1 - ease.in(u / fallT)) + 0.12 : 0, 0.05],
      color: 'secondary', color2: 'core', glow: 0.5, p: { radius: 0.8, hole: -1 },
    });
    // What the pebble throws up where it lands.
    const k = Math.sqrt(drop());
    fx.sprites({
      name: 'splash', at: LANDS, sprite: 'mote', count: fx.p.splash * fx.intensity * k, emit: 0.04, life: [0.45, 0.75],
      from: { shape: 'disc', r: 0.08 }, depthOffset: (p) => (p.r[3] - 0.5) * 0.65 * k * p.u,
      dir: Math.PI / 2, spread: 0.7, speed: [2 * k, 3.6 * k], gravity: 9, drag: 0.4,
      size: [0.05, 0.1], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1,
    });
    // Moonlight glitter wakes on the water as the moon knits, then goes out with the last ring.
    fx.sprites({
      name: 'glitter', at: held - 0.1, space: 'ground', sprite: 'flare', count: 7 * fx.intensity, emit: fx.p.knit * 0.6, life: [0.4, 0.8],
      from: { shape: 'box', w: 1.4 * R, h: 1.4 * R * tilt }, depthOffset: 0.06, speed: 0, size: [0.07, 0.13],
      sizeOver: keys([0, 0], [0.3, 1], [1, 0]), color: ['core', 'accent'], glow: 1,
    });
    fx.light({
      name: 'light', pos: [0, 0.1], color: 'core', radius: 2.4 * R,
      intensity: (u) => 0.25 + 0.25 * Math.min(1, strength(u)),
    });
    fx.sound('pop', { at: LANDS, volume: 0.5 });
    fx.sound('sparkle', { at: held, volume: 0.3 });
  },
});

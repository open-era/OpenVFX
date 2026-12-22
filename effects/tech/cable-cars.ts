import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { cableCabin, cablePylon } from '../../shapes/tech-cablecar.ts';

type Params = 'spanLength' | 'towerHeight' | 'cabinLoad' | 'cableTension' | 'cabins' | 'cabinSize' | 'sway' | 'twang' | 'flecks' | 'travel';

/** One round trip of every cabin. 3 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 3;
/** The cabin's share of its trip it spends docking in a pylon at each end (it shrinks into it, a new one grows out). */
const DOCK = 0.05;
/** Half-width of the pylons' base, in units. */
const FOOT = 0.55;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'tech.cable-cars',
  title: 'Cable car span',
  category: 'tech',
  kind: 'cord',
  objects: ['pylons', 'cabins'],
  use: 'A cable car carries cabins between two pylons: each loaded cabin pulls the steel cable into a curve and it springs taut again as the cabin docks. Place it between two towers.',
  find: {
    en: ['cable car', 'gondola', 'aerial tramway', 'ropeway', 'cable sag', 'funicular', 'pylon', 'ski lift', 'steel cable', 'transit line'],
    zh: ['缆车', '索道', '吊车', '钢缆', '空中缆车', '缆索下垂', '滑雪缆车'],
  },
  events: ['teleport.gate', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.6,
  attack: 0.4,
  extent: 4.8,
  center: [0, 1.9],
  extentMax: 7,
  params: {
    spanLength: { default: 8, min: 4, max: 12, about: 'Distance between the two pylons, in units.' },
    towerHeight: { default: 3.4, min: 2.6, max: 5, about: 'Height of the pylons, where the cable is anchored.' },
    cabinLoad: { default: 1, min: 0.3, max: 1.6, about: 'How heavy each cabin is: a heavier one drags the cable into a deeper curve.' },
    cableTension: { default: 1, min: 0.6, max: 2.5, about: 'How tight the cable is strung: high tension keeps it nearly straight and makes it ring when a cabin docks.' },
    cabins: { default: 1, min: 1, max: 3, about: 'Cabins on the span at once; every second one travels the other way. Rounded to a whole number.' },
    cabinSize: { default: 1.15, min: 0.6, max: 1.6, about: 'Size of the cabins.' },
    sway: { default: 1, min: 0, max: 2, about: 'How far the cabins swing on their grips; 0 hangs them dead still.' },
    twang: { default: 1, min: 0, max: 2, about: 'How hard the cable rings and the pylon flashes when a cabin docks; 0 for none.' },
    flecks: { default: 8, min: 0, max: 24, about: 'Rust and frost flecks shaken off the loaded cable each second; 0 for none.' },
    travel: { default: 1, min: 0.5, max: 1, about: 'How much of the span a cabin covers before it docks: 1 is pylon to pylon.' },
  },
  variants: {
    heavy: {
      about: 'A single, huge freight cabin that drags the cable deep and slow, with a loose cable that barely rings.',
      params: { cabinLoad: 1.6, cableTension: 0.7, cabinSize: 1.3, sway: 0.5, twang: 0.5, flecks: 18 }, speed: 0.8, shake: 1.5,
    },
    taut: {
      about: 'A tightly strung cable that barely dips under a light cabin and rings loudly at every docking.',
      params: { cabinLoad: 0.4, cableTension: 2.4, cabinSize: 0.8, twang: 2, flecks: 0, sway: 0.4 },
    },
    gondola: {
      about: 'A busy ski gondola: three small cabins crossing a long span in both directions.',
      colors: ['#ffd23a', '#3a6dff', '#ff5a3a', '#fff5cf'],
      params: { cabins: 3, cabinSize: 0.7, spanLength: 11, cabinLoad: 0.7, sway: 1.4 },
    },
    gorge: {
      about: 'A tall, windswept crossing: very high pylons, a deep curve and cabins that swing wildly on their grips.',
      colors: ['#7fd7ff', '#2a4a7a', '#bfe8ff', '#ffffff'],
      params: { towerHeight: 5, spanLength: 12, cabinLoad: 1.3, sway: 2, cabins: 2, flecks: 20 },
    },
    toy: {
      about: 'A tiny toy cable car with a short span, a small cabin and no flecks or ringing, for menus and kids\' games.',
      params: { spanLength: 5, towerHeight: 3, cabinSize: 1.3, cabinLoad: 0.6, twang: 0, flecks: 0 },
      colors: ['#ff7ab8', '#3a1a6a', '#ffe14a', '#fff5ff'], volume: 0.5,
    },
    wireSway: {
      about: 'A bare suspended wire without pylons or cabins that sags, pulls taut and sways across the span.',
      params: { spanLength: 10, towerHeight: 2.6, cabinLoad: 1.2, cableTension: 1.8, cabins: 1, cabinSize: 0.6, twang: 2, flecks: 0 },
      parts: {
        pylons: { off: true },
        cabins: { off: true },
        twang: { off: true },
        cable: { size: 2.8 },
      },
      colors: ['#e0b870', '#48607a', '#ffd27d', '#fff0c8'], glow: 1.8,
    },
    sketchedSag: {
      about: 'A bare sketched cable drawn alone in space, pulled into a deep, slow sag by one heavy hanging load, with no pylons, ringing or rust flecks.',
      colors: ['#efe9da', '#8a94a0', '#6d7c8c', '#fffdf4'],
      params: { spanLength: 9, towerHeight: 5, cabinLoad: 1.6, cableTension: 0.6, cabinSize: 1.1, cabins: 1, sway: 1, twang: 0, flecks: 0, travel: 1 },
      speed: 0.5,
      parts: {
        pylons: { off: true },
        twang: { off: true },
        flecks: { off: true },
        cable: { size: 2.6 },
      },
    },
  },
  build(fx) {
    const span = fx.p.spanLength;
    const half = span / 2;
    const H = fx.p.towerHeight;
    const cs = fx.p.cabinSize;
    const n = Math.max(1, Math.round(fx.p.cabins));
    const chunk = fx.look.chunk;
    const flat = fx.look.solid > 0;
    const trip = fx.p.travel;
    // Seconds the cable rings for, and how fast: tight cables ring faster.
    const hz = 2.2 * Math.sqrt(fx.p.cableTension);
    // The deepest dip the cable may make: its low point plus the cabin that hangs from it stays clear of the ground.
    const cap = Math.max(0.15, H - 1.55 * cs - 0.3);
    const dip = Math.min(cap, (0.17 * fx.p.cabinLoad * span) / fx.p.cableTension) / (1 + 0.5 * (n - 1));
    const swayAmp = 0.1 * fx.p.sway;

    // A cabin's phase over the period: cabin k is k / n of a trip ahead. Odd cabins run back the other way.
    const phase = (u: number, k: number): number => (u + k / n) % 1;
    const place = (v: number, k: number): number => {
      const c = smooth((v - DOCK) / (1 - 2 * DOCK)) * trip + (1 - trip) / 2;
      return k % 2 === 0 ? c : 1 - c;
    };
    // One cabin's weight at fraction c of the span pulls the cable down in a triangle with a rounded peak: deepest when it
    // is mid-span, none when it docks.
    const pull = (x: number, c: number): number => {
      const e = 0.14;
      const t = (x - c) / (x < c ? Math.max(c, 0.05) : Math.max(1 - c, 0.05));
      const f = Math.sqrt(t * t + e * e) - e;
      const top = Math.sqrt(1 + e * e) - e;
      return Math.max(0, 1 - f / top);
    };
    // Height of the cable at fraction x of the span, at layer time u: pulled down by every cabin, ringing after a docking.
    const cableY = (x: number, u: number): number => {
      let y = H;
      let ring = 0;
      for (let k = 0; k < n; k += 1) {
        const v = phase(u, k);
        const c = place(v, k);
        y -= dip * 4 * c * (1 - c) * pull(x, c);
        const t = v * PERIOD;
        ring += Math.sin(Math.PI * x) * Math.sin(TAU * hz * t) * Math.exp(-2.4 * t) * Math.min(1, t / 0.07);
      }
      return Math.max(0.6, y + 0.16 * fx.p.twang * Math.min(1.2, 0.6 + 0.5 * fx.p.cableTension) * ring);
    };

    const w = 0.06 * chunk;
    // Pylons: one at each end, on the ground. The cable's wheel sits at the pylon's top, on the cable's anchor.
    const sy = H / 1.74;
    const tower = (side: number): void => {
      fx.shape(cablePylon, {
        name: 'pylons', pos: [side * half, H - 0.84 * sy], size: [FOOT, sy], color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.5,
        close: { size: keys([0, 1], [0.7, 1], [1, 0]) }, p: { w, braces: 4 },
      });
    };
    tower(-1);
    tower(1);

    // The cable: a thin band from wheel to wheel; its path is a curve of the loads on it.
    fx.ribbon({
      name: 'cable', segments: 48,
      path: (s, u): Vec2 => [(s - 0.5) * span, cableY(s, u)],
      head: 1, tail: 0, width: w * 1.5, taper: () => 1, color: ['secondary', 'core', 'secondary'], alpha: 1, glow: 0.7,
      close: { size: keys([0, 1], [0.65, 1], [1, 0]), alpha: keys([0, 1], [0.8, 1], [1, 0]) },
    });

    // The cabins: each rides its place on the cable, grip on the line, swinging a little and docking into a pylon.
    for (let k = 0; k < n; k += 1) {
      const dock = (u: number): number => {
        const v = phase(u, k);
        return Math.min(1, v / (DOCK * 1.5), (1 - v) / (DOCK * 1.5));
      };
      fx.shape(cableCabin, {
        name: 'cabins', size: (u) => 0.8 * cs * dock(u),
        pos: (u): Vec2 => {
          const c = place(phase(u, k), k);
          return [(c - 0.5) * span, cableY(c, u) - 0.86 * 0.8 * cs];
        },
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.6,
        close: { size: keys([0, 1], [0.6, 1], [1, 0]) },
        p: {
          w: 0.075 * chunk,
          swing: (u) => {
            const v = phase(u, k);
            const t = v * PERIOD;
            const lurch = Math.sin(TAU * 2.6 * t) * Math.exp(-1.8 * t) * 0.6;
            return swayAmp * (Math.sin(TAU * (2 * v + k * 0.37)) + lurch);
          },
        },
      });
      // The pylon the cabin docks at flashes and rings once, as it arrives.
      const side = k % 2 === 0 ? 1 : -1;
      const at = k === 0 ? 0 : PERIOD * ((n - k) / n);
      const tw = fx.p.twang;
      const grow = (u: number): number => clamp01((u * PERIOD) / 0.45);
      // The flash builds over its first 0.1 s, so it is never switched on at the loop's joint.
      const come = (u: number): number => clamp01((u * PERIOD) / 0.1);
      if (flat) {
        fx.shape(solidRing, {
          name: 'twang', at, pos: [side * half, H], size: 1.5, color: 'primary', color2: 'core', glow: 0,
          p: { radius: (u) => (u * PERIOD < 0.45 ? 0.15 + 0.8 * smooth(grow(u)) : 0), width: (u) => (u * PERIOD < 0.45 ? 0.16 * tw * (1 - grow(u)) * come(u) : 0) },
          close: { size: keys([0, 1], [0.5, 0]) },
        });
      } else {
        fx.shape(ring, {
          name: 'twang', at, pos: [side * half, H], size: 1.5, color: 'primary', color2: 'core', glow: 0.9,
          alpha: (u) => (u * PERIOD < 0.45 ? Math.min(1, tw) * (1 - grow(u)) * come(u) : 0),
          p: { radius: (u) => 0.15 + 0.8 * smooth(grow(u)), width: (u) => 0.13 * (1 - 0.7 * grow(u)) },
          close: { size: keys([0, 1], [0.5, 0]) },
        });
      }
    }

    // Flecks of rust and frost shaken off the loaded cable: they fall, and a game's gravity and wind reach them.
    fx.sprites({
      name: 'flecks', sprite: 'mote', rate: fx.p.flecks * fx.intensity, life: [0.6, 1.0],
      from: { shape: 'box', w: span * 0.7, h: 0.1, at: [0, H - 0.6 * dip] }, speed: [0, 0.5], gravity: 4.5, drag: 0.4,
      size: [0.04, 0.08], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['accent', 'core', 'secondary'], glow: 0.8,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // The light brightens when the cable is deepest.
    fx.light({
      name: 'light', pos: [0, H * 0.7], color: 'core', radius: span * 0.6, intensity: (u) => 0.25 + 0.4 * (1 - Math.abs(2 * phase(u, 0) - 1)) ** 2,
    });
    fx.sound('sweep', { volume: 0.25, loop: true });
    fx.sound('pop', { when: 'stop', volume: 0.5 });
  },
});

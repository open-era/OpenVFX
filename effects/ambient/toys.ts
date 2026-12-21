import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { tinTopBarrel, tinTopCap, tinTopGloss, toyBoards } from '../../shapes/ambient-toy-top.ts';

type Params =
  | 'size' | 'spinRate' | 'wobbleAngle' | 'tinGloss' | 'stripes' | 'precession' | 'ringReach' | 'sparks' | 'dust' | 'boards';

/** One slow wobble. 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 2;
// Seconds the top takes to be set spinning, and seconds it takes to wind down and topple after stop().
const ATTACK = 0.4;
const RELEASE = 0.8;
// A ring that grows past its own radius gets a quad this much bigger, so its glow is never cut into flat sides.
const ROOM = 1.3;
// The top's quad is 1.5 units of top per half-size: its height (tip to knob) is 1.5 x its half-size.
const HEIGHT = 1.5;
// The shapes put the tip this far below the middle of their quad, as a share of the half-size.
const TIP = 0.85;
// The widest the lean may reach in a quad, in radians: the top still fits it as it topples.
const TOPPLE = 1.6;

/** Both versions share one builder; `calm` is the reduced-motion one: the lean holds still, the stripes stand. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size / HEIGHT;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const sway = Math.round(fx.p.precession);
  const turns = Math.round(fx.p.spinRate * 2);
  // Painted stripes come in pairs round the barrel; the turn closes in whole pairs, so the loop has no jump.
  const cells = 2 * Math.round(fx.p.stripes);
  // Faster spin smears the stripes: slow it and the paint stands out, speed it and it is one pale belt.
  const smear = 0.9 * Math.min(1, Math.max(0, (fx.p.spinRate - 1.5) / 3.5));
  const L = (fx.p.wobbleAngle * Math.PI) / 180;

  // The lean over one period: it leans into the wobble (never quite upright) and the axis swings round it.
  const lean = (u: number): number => L * (0.35 + (calm ? 0.2 : 0.65 * Math.sin(TAU * sway * u)));
  const phase = (u: number): number => (calm ? 0 : u * turns * cells);
  // The way it ends: the wobble opens up as the spin dies, the paint resolves, then it tips out of sight.
  const toppling = {
    size: keys([0, 1], [0.6, 1], [0.92, 0]),
  };
  const topple = keys([0, 1], [0.75, TOPPLE]);
  const clears = keys([0, 1], [0.6, 0.15]);
  const pos: [number, number] = [0, TIP * S];

  // Open: it is set down spinning, springs to its size and settles to the standing lean.
  const open = (u: number): number => 0.3 + 0.7 * ease.outBack(u);
  const settle = (u: number): number => lean(0) * ease.out(u);

  const parts = (loop: boolean): void => {
    const size = loop ? S : open;
    const leanCurve = loop ? lean : settle;
    const dur = loop ? undefined : ATTACK;
    const timing = loop ? { at: ATTACK } : { loop: false, dur };
    const close = loop
      ? { ...toppling, p: { lean: topple, blur: clears } }
      : undefined;
    const sizeOf = typeof size === 'number' ? size : (u: number): number => S * (size as (v: number) => number)(u);
    const alpha = loop ? undefined : (u: number): number => (u < 1 ? 1 : 0);
    const common = { ...timing, pos, size: sizeOf, alpha, close } as const;
    fx.shape(tinTopBarrel, {
      ...common, name: 'top', color: 'primary', color2: 'accent', color3: 'core', glow: 0.15,
      p: { lean: leanCurve, phase: loop ? phase : 0, cells, blur: smear },
    });
    fx.shape(tinTopCap, {
      ...common, name: 'top', color: 'secondary', color2: 'core', glow: 0.15, p: { lean: leanCurve },
    });
    fx.shape(tinTopGloss, {
      ...common, name: 'gloss', color: 'core', glow: 0.7, p: { lean: leanCurve, gloss: fx.p.tinGloss },
    });
  };

  // ---- the floor: boards it spins on, and a soft shadow under it
  const reach = 0.55 * S * fx.p.ringReach;
  const boardsHalf = Math.max(0.95 * S, 1.2 * reach);
  fx.shape(toyBoards, {
    name: 'boards', space: 'ground', size: boardsHalf, color: 'secondary', color2: 'primary', glow: 0,
    p: { planks: Math.round(fx.p.boards), width: 0.009 * chunk, radius: 0.97, tone: 0.2 },
    close: { size: keys([0, 1], [0.5, 1], [0.9, 0]) },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'shadow', space: 'ground', size: [reach * 1.15, reach * 1.15], color: 'dark', color2: 'dark', glow: 0, alpha: 0.35, p: { power: 1.3 },
    });
  }

  // ---- the pale ring: the blurred rim of the spinning barrel, drawn on the floor. It narrows as the top settles,
  // breathes with the wobble, and draws in to the tip as the top topples.
  const breathe = (u: number): number => 1 + (calm ? 0 : 0.07 * Math.sin(TAU * sway * u + 0.9));
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', loop: false, dur: ATTACK, space: 'ground', size: reach * ROOM, color: 'core', color2: 'primary', glow: 0,
      p: { radius: (u) => (1 + 0.9 * (1 - ease.outCubic(u))) / ROOM, width: ramp(0.12 * chunk, 0.07 * chunk) },
    });
    fx.shape(solidRing, {
      name: 'ring', at: ATTACK, space: 'ground', size: reach * ROOM, color: 'core', color2: 'primary', glow: 0,
      p: { radius: (u) => breathe(u) / ROOM, width: 0.07 * chunk },
      close: { size: keys([0, 1], [0.8, 0.6], [0.95, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, dur: ATTACK, space: 'ground', size: reach * ROOM, color: 'core', color2: 'primary', glow: 0.9,
      alpha: keys([0, 0.2], [0.4, 0.8], [1, 0.75]),
      p: { radius: (u) => (1 + 0.9 * (1 - ease.outCubic(u))) / ROOM, width: ramp(0.1, 0.05), bloom: 0.8 },
    });
    fx.shape(ring, {
      name: 'ring', at: ATTACK, space: 'ground', size: reach * ROOM, color: 'core', color2: 'primary', glow: 0.9,
      alpha: (u) => 0.55 + 0.2 * (calm ? 0.5 : Math.sin(TAU * sway * u)),
      p: { radius: (u) => breathe(u) / ROOM, width: 0.05, bloom: 0.8 },
      close: { size: keys([0, 1], [0.8, 0.6], [0.95, 0]), alpha: keys([0, 1], [0.8, 1], [1, 0]) },
    });
  }

  // ---- the top itself: set spinning, then standing
  parts(false);
  parts(true);

  // ---- the tip scrapes the boards: a few small sparks, thrown out on both sides and falling back
  fx.sprites({
    name: 'sparks', sprite: 'spark', rate: fx.p.sparks * k, life: [0.12, 0.25], from: { shape: 'point' }, dir: Math.PI / 2, spread: Math.PI * 0.95,
    speed: [0.8 * S + 0.4, 2.2 * S + 0.8], gravity: 6, drag: 1.5, size: [0.035, 0.065], aspect: [2, 3.5], sizeOver: fall01(),
    color: ['core', 'accent'], glow: 1,
  });

  // ---- dust the rim lifts off the boards
  fx.sprites({
    name: 'dust', sprite: 'puff', rate: fx.p.dust * k, life: [0.6, 1],
    from: { shape: 'box', w: reach * 2.1, h: reach * 0.5, at: [0, 0.03] }, dir: Math.PI / 2, spread: 1.3, speed: [0.1, 0.4], gravity: -0.25, drag: 0.3,
    size: [0.05, 0.09], sizeOver: pix ? keys([0, 0.4], [0.3, 1], [1, 0]) : keys([0, 0.4], [0.3, 1], [1, 0.6]), alphaOver: pix ? undefined : fade(0.2, 0.5),
    color: ['secondary', 'accent'], glow: 0.4, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.light({ name: 'light', pos: [0, 0.6 * S], color: 'primary', intensity: (u) => 0.3 + 0.12 * (calm ? 0.5 : 0.5 + 0.5 * Math.sin(TAU * Math.max(1, Math.abs(sway)) * u)), radius: 2.6 * S + 1 });

  // The hum of a spinning tin, and the clink of its rim as it lies down.
  fx.sound('sweep', { loop: true, volume: 0.3, pitch: 1.4 });
  fx.sound('hit', { when: 'stop', at: RELEASE * 0.55, volume: 0.35, pitch: 1.5 });
}

function fall01(): (u: number) => number {
  return keys([0, 1], [0.6, 0.8], [1, 0]);
}

export default defineEffect({
  id: 'ambient.toys',
  title: 'Spinning tin top',
  category: 'ambient',
  objects: ['boards', 'top'],
  use: 'A tin top spins on a wooden floor in a nursery or toy shop scene. Play it where the tip touches the boards and stop it when the toy is knocked over or put away.',
  find: {
    en: ['spinning top', 'tin top', 'toy top', 'wobbling top', 'toy', 'nursery', 'playthings', 'precession', 'retro toy', 'spinning toy'],
    zh: ['陀螺', '锡制陀螺', '旋转玩具', '玩具', '摇摆陀螺', '儿童房'],
  },
  events: ['ambient.dust'],
  source: 'toys/tin-top-precession',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.2,
  center: [0, 0.5],
  extentMax: 2.3,
  params: {
    size: { default: 1.3, min: 0.7, max: 2, about: 'Height of the top from tip to knob, in units; 1.3 suits a toy next to a one-unit character.' },
    spinRate: { default: 4, min: 1, max: 8, about: 'How fast the top spins: slow shows its painted stripes, fast smears them into a pale belt and ring.' },
    wobbleAngle: { default: 16, min: 3, max: 23, about: 'How far the axis leans over, in degrees; the wobble and the ending topple grow from it.' },
    tinGloss: { default: 1, min: 0, max: 2, about: 'Shine of the tin: how wide and bright the glints on the belly and cap are; 0 for none.' },
    stripes: { default: 4, min: 2, max: 6, about: 'Pairs of painted stripes round the belly. Rounded to a whole number.' },
    precession: {
      default: 1, min: -2, max: 2,
      about: 'Wobbles the axis makes every 2 s; negative leans the other way round, 0 holds the lean still. Rounded to a whole number.',
    },
    ringReach: { default: 1, min: 0.5, max: 1.8, about: 'Width of the pale ring and the floor it sweeps, as a share of the usual width.' },
    sparks: { default: 6, min: 0, max: 20, about: 'Sparks the tip scrapes off the boards each second; 0 for none.' },
    dust: { default: 5, min: 0, max: 16, about: 'Puffs of dust the rim lifts off the floor each second; 0 for none.' },
    boards: { default: 6, min: 3, max: 12, about: 'Floorboards across the patch under the top; more boards are narrower. Rounded to a whole number.' },
  },
  variants: {
    slow: {
      about: 'A top nearly out of spin: bold painted stripes you can follow and a deep, slow lean.',
      params: { spinRate: 1.2, wobbleAngle: 21, precession: 1, sparks: 2, dust: 2 },
    },
    brass: {
      about: 'A polished brass top that gleams, for a keepsake or a rich nursery shelf.',
      colors: ['#d9a441', '#8a5a14', '#ffe9a8'], params: { tinGloss: 2, stripes: 2, dust: 3 },
    },
    candy: {
      about: 'A bright candy-striped top spinning fast with a spray of sparks, for a toy-box or fair scene.',
      colors: ['#ff4d8d', '#37c8ff', '#ffe14d'], params: { stripes: 5, spinRate: 5, sparks: 14, ringReach: 1.3 },
    },
    yellowRose: {
      about: 'Yellow and rose bands blend along the rim as the tin top spins.',
      colors: ['#ffdf19', '#b52b56', '#ff3979'],
      params: { size: 1.5, spinRate: 3.5, stripes: 6, wobbleAngle: 12, tinGloss: 0.65, sparks: 0, dust: 2 },
      parts: { ring: { opacity: 0.45 } },
    },
    mini: {
      about: 'A tiny top for a shelf or table, with a quiet hum.',
      params: { size: 0.7, sparks: 3, dust: 2, boards: 4 }, volume: 0.6,
    },
    rusty: {
      about: 'A rusted, dull old tin top thrown up dust on bare boards.',
      colors: ['#8a4b2a', '#5b2e1b', '#d6b48a'], params: { tinGloss: 0, dust: 14, sparks: 1, boards: 9 },
      parts: { ring: { opacity: 0.6 } },
    },
    gust: {
      about: 'A hard gust buffets the wobbling top: it leans far over, dust streams sideways and it tips onto its side.',
      colors: ['#a9c6dd', '#3f5a78', '#f4e8cc'],
      speed: 0.8, intensity: 1.3, particleSize: 1.35, wind: 6.5,
      params: { wobbleAngle: 23, precession: 2, spinRate: 1.6, dust: 16, sparks: 9, tinGloss: 0.7, ringReach: 1.2 },
      parts: { ring: { opacity: 0.55 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

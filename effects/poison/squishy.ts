import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { jellyTier } from '../../shapes/poison-jelly.ts';
import { solidRing } from '../../shapes/solid.ts';

/** The whole play, in seconds. */
const DUR = 1.8;
/** When the spoon taps. */
const TAP = 0.12;
/** Each tier: half-width and half-height in units at size 1, how much of the wobble it takes, and how slowly it settles. */
const TIERS = [
  { w: 0.95, h: 0.24, amp: 0.35, slow: 1.4 },
  { w: 0.78, h: 0.24, amp: 0.6, slow: 1.15 },
  { w: 0.6, h: 0.24, amp: 1, slow: 1 },
] as const;
/** Half-height of the dish under it. */
const DISH = 0.07;
/** The widest the wobble leans a tier: the shape holds up to 0.25. */
const LEAN = 0.22;

/** One tier's place at a moment: where its middle is, how big its box is, how far it leans. */
interface Tier { x: number; y: number; w: number; h: number; lean: number }

const NONE: Tier = { x: 0, y: 0, w: 0, h: 0, lean: 0 };

export default defineEffect({
  id: 'poison.squishy',
  title: 'Jelly wobble',
  category: 'poison',
  kind: 'jolt',
  objects: ['dish', 'base', 'middle', 'top'],
  use: 'A spoon taps a dish of jelly: a ring runs across its top and the layers sway one after another, the top furthest, the base last, until it settles. Play it on the dessert or a soft body when it is poked.',
  find: {
    en: ['jelly wobble', 'jelly', 'jiggle', 'gelatin', 'soft body', 'slime wobble', 'squishy', 'dessert', 'pudding', 'wobbly', 'poke'],
    zh: ['果冻晃动', '果冻', '弹跳', '软体', '布丁', '晃动', '戳一下'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DUR,
  extent: 1.7,
  // The jelly stands on the ground, so the square that holds it sits above the origin.
  center: [0, 0.9],
  // At size 1.5 the dessert is about 2.3 units tall and its layers sway out about a unit.
  extentMax: 2.8,
  source: 'squishy/dessert-quake',
  params: {
    ringSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the ring runs out across the top: 0.5 a slow ripple, 2 a snap.' },
    overshoot: { default: 1, min: 0.3, max: 2, about: 'How far the top layer overshoots as it sways: 0.3 a shiver, 2 a big lurch. The layers below sway less.' },
    settleTime: { default: 0.8, min: 0.4, max: 0.9, about: 'Seconds the wobble takes to die away: 0.4 stops at once, 0.9 keeps sloshing.' },
    firmness: { default: 4.5, min: 2.5, max: 7, about: 'Sways per second: 2.5 a slow, loose jelly, 7 a stiff, quick one.' },
    lag: { default: 0.08, min: 0.03, max: 0.15, about: 'Seconds each layer lags behind the one above it before it starts to sway.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the dessert as a share of the usual one, about 1.9 units wide and 1.6 tall.' },
    droplets: { default: 6, min: 0, max: 16, about: 'Droplets flicked off the top by the tap; 0 for none.' },
  },
  variants: {
    wobbly: {
      about: 'A very loose jelly: a big lurch, slow sways with long lags, and a long slosh before it rests.',
      params: { overshoot: 2, settleTime: 0.9, firmness: 3, lag: 0.15, droplets: 10 },
    },
    stiff: {
      about: 'A firm set jelly: a small, fast shiver that stops almost at once.',
      params: { overshoot: 0.4, settleTime: 0.45, firmness: 7, lag: 0.04, droplets: 2 },
    },
    lime: {
      about: 'A lime jelly, bright green, with a quick ring and a lively wobble.',
      colors: ['#7dff5a', '#2fb83a', '#f4ffa8', '#fffde0'], params: { ringSpeed: 1.5, firmness: 5.5, overshoot: 1.4 },
    },
    mini: {
      about: 'A small, quick jelly cup, for a crowd of them.',
      params: { size: 0.65, droplets: 3, firmness: 6 }, speed: 1.25,
    },
    gelatinRim: {
      about: 'A translucent aqua ripple traces the rim of a single wobbling layer of gelatin.',
      colors: ['#0a4159', '#157f91', '#369ca7', '#bdfff6'], glow: 0.35,
      params: { size: 1.4, overshoot: 1.6, settleTime: 0.9, firmness: 3.2, ringSpeed: 0.5, droplets: 0 },
      parts: {
        base: { off: true }, middle: { off: true }, dish: { off: true },
        tap: { off: true }, drops: { off: true }, ring: { size: 0.54 },
      },
    },
    bare: {
      about: 'Only the three layers and the ring: no dish, flash or droplets, to sit on the game\'s own plate.',
      parts: { dish: { off: true }, tap: { off: true }, drops: { off: true } },
    },
    grape: {
      about: 'A purple grape jelly on its plate that bounces hard on impact, its three stacked layers jiggling and flicking drops.',
      colors: ['#9d4edd', '#5a189a', '#e0aaff', '#f8edff'],
      params: { size: 0.85, overshoot: 1.7, firmness: 5, settleTime: 0.85, lag: 0.07, ringSpeed: 1.4, droplets: 12 },
      speed: 1.05,
    },
  },
  build(fx) {
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const { overshoot, firmness, lag, size: s } = fx.p;
    // The sway dies as e^(-4 t / settleTime): 2% left at the settle time.
    const tau = fx.p.settleTime / 4;
    // It rests a moment once the sway has died, then shrinks away to nothing by `end`, a little before DUR, so a
    // stepped theme's last drawing is empty.
    const gone = TAP + 2 * lag + fx.p.settleTime + 0.1;
    const end = gone + 0.2;

    // Everything is a function of time alone, so a restyle or a seek draws the same.
    const k = (t: number): number => {
      const born = 0.6 + 0.4 * Math.min(1, t / 0.05);
      const away = t < gone ? 1 : 1 - ease.in(Math.min(1, (t - gone) / (end - gone)));
      return born * away;
    };
    // Sway of tier i: a damped swing that starts after the tap, one lag later for each tier down.
    const swing = (i: number, slow: number, t: number): { sin: number; cos: number; e: number } => {
      const tk = t - TAP - (2 - i) * lag;
      if (tk <= 0) return { sin: 0, cos: 1, e: 0 };
      const e = Math.exp(-tk / (tau * slow));
      const a = Math.PI * 2 * firmness * tk;
      return { sin: Math.sin(a), cos: Math.cos(a), e };
    };
    const tiers = (t: number): Tier[] => {
      const out: Tier[] = [];
      const kk = k(t);
      let floor = 2 * DISH * s;
      for (const [i, T] of TIERS.entries()) {
        const sw = swing(i, T.slow, t);
        const wave = sw.sin * sw.e;
        // A little squash and stretch with the swing.
        const sy = 1 + 0.14 * overshoot * T.amp * sw.cos * sw.e;
        const h = T.h * s * sy;
        const w = T.w * s * (1 - 0.5 * (sy - 1));
        const dx = 0.36 * overshoot * T.amp * wave * s;
        const lean = Math.max(-LEAN, Math.min(LEAN, 0.7 * overshoot * T.amp * wave));
        out.push({ x: dx * kk, y: (floor + h) * kk, w: w * kk, h: h * kk, lean });
        floor += 2 * h - 0.08 * s;
      }
      return out;
    };
    const tier = (name: string, i: number, color: 'secondary' | 'primary' | 'accent', shade: 'primary' | 'secondary'): void => {
      const at = (u: number): Tier => tiers(u * DUR)[i] ?? NONE;
      fx.shape(jellyTier, {
        name, pos: (u) => [at(u).x, at(u).y], size: [(u) => 1.4 * at(u).w, (u) => at(u).h],
        color, color2: 'core', color3: shade, alpha: soft ? 0.88 : 1, glow: 0.4,
        p: { round: 0.75, lean: (u) => at(u).lean, gloss: 1 },
      });
    };

    // ---- the dish it stands on
    fx.shape(jellyTier, {
      name: 'dish', pos: (u) => [0, DISH * s * k(u * DUR)],
      size: [(u) => 1.4 * 1.15 * s * k(u * DUR), (u) => DISH * s * k(u * DUR)],
      color: 'core', color2: 'core', color3: 'secondary', alpha: 1, glow: 0.2, p: { round: 1, lean: 0, gloss: 0 },
    });

    // ---- the three layers: the base sloshes last, the top furthest
    tier('base', 0, 'secondary', 'primary');
    tier('middle', 1, 'primary', 'secondary');
    tier('top', 2, 'accent', 'primary');

    // ---- the ring that runs out across the top surface from the tap
    const ringDur = 0.6 / fx.p.ringSpeed;
    const ringTime = (u: number): number => TAP + u * ringDur;
    const ringPos = (u: number): [number, number] => {
      const t = tiers(ringTime(u))[2] ?? NONE;
      return [t.x, t.y + t.h * 0.9];
    };
    const ringSize: [(u: number) => number, (u: number) => number] = [
      (u) => 1.25 * s * k(ringTime(u)), (u) => 0.45 * s * k(ringTime(u)),
    ];
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', at: TAP, dur: ringDur, pos: ringPos, size: ringSize, color: 'core', color2: 'accent', glow: 0,
        p: { radius: ramp(0.13, 0.8, ease.outCubic), width: ramp(0.2, 0.03) },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', at: TAP, dur: ringDur, pos: ringPos, size: ringSize, color: 'core', color2: 'accent', alpha: fall(0.3), glow: 0.8,
        p: { radius: ramp(0.13, 0.8, ease.outCubic), width: ramp(0.18, 0.04, ease.out) },
      });
    }

    // ---- the tap itself: a flash where the spoon lands, and droplets flicked up off the top
    fx.sprites({
      name: 'tap', sprite: 'flare', at: TAP, count: 1, life: 0.14, from: { shape: 'point', at: [0, 1.6 * s] },
      size: 0.35 * s, sizeOver: fall(0), color: 'core', glow: 1, alphaOver: flat ? undefined : fade(0, 0.6),
    });
    fx.sprites({
      name: 'drops', sprite: 'drop', at: TAP, count: fx.p.droplets * n, emit: 0.06, life: [0.35, 0.6],
      from: { shape: 'box', w: 0.8 * s, h: 0.1, at: [0, 1.6 * s] }, dir: Math.PI / 2, spread: 1.3, speed: [1.5, 3.2], gravity: 9, drag: 0.4,
      size: [0.07, 0.12], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['accent', 'primary', 'core'], glow: 0.6,
      alphaOver: flat ? undefined : fade(0, 0.3),
    });

    fx.sound('pop', { at: TAP, volume: 0.6 });
  },
});

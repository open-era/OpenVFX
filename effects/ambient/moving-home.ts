import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { carton, tapeGun } from '../../shapes/ambient-carton.ts';

type Param = 'tapeTime' | 'stripe' | 'pressure' | 'boxSize' | 'openness' | 'proportion' | 'shine' | 'dust' | 'gunSize';

// The tape starts at this second; the flaps fold shut just before it.
const FOLD_FROM = 0.1;
const FOLD_TO = 0.5;
const TAPE_AT = 0.55;
// The whole play, in seconds. The sealed box stays a moment, then goes.
const DURATION = 1.9;
// The carton is laid in a quad this much bigger than its half-width, so the open flaps have room.
const ROOM = 1.3;

/**
 * One play: the carton stands open, its flaps fold shut, a tape dispenser drags a clear strip across the seam from
 * one edge to the other with a spark of light at the roller, the strip lands with a press and a puff of cardboard
 * dust, a sheen runs along it, and the sealed box leaves. The reduced-motion version is the same idea without the
 * dust and the sweeping glint.
 */
function pack(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const size = fx.p.boxSize;
  // Half-width and half-height of the carton in units; the quad that holds it follows its proportions.
  const wb = size;
  const hb = 0.78 * size * fx.p.proportion;
  const quad = ROOM * size * Math.max(1, 0.95 * fx.p.proportion);
  const sweep = fx.p.tapeTime;
  const seal = TAPE_AT + sweep;
  const pressure = fx.p.pressure;
  const stripe = fx.p.stripe * size;
  const closed = 1 - fx.p.openness;

  // The tape's overhang past both edges of the box.
  const reach = wb * 1.06;
  const uSeal = seal / DURATION;
  // How hard the box is pressed, as a 0..1 pulse that starts as the tape lands and lasts a fifth of a second.
  const pressed = (u: number): number => {
    const x = (u - uSeal) / (0.22 / DURATION);
    return x <= 0 || x >= 1 ? 0 : bump(0.3)(x);
  };
  // The flaps' fold: from open (or part open) to shut, with a small push past shut that settles.
  const fold = (u: number): number => {
    const t = (u * DURATION - FOLD_FROM) / (FOLD_TO - FOLD_FROM);
    const s = t <= 0 ? 0 : t >= 1 ? 1 : ease.outBack(t);
    return Math.min(1.04, closed + (1 - closed) * s);
  };
  // Fades by alpha in soft themes; the flat ones turn it into shrinking by themselves.
  const life = keys([0, 0], [0.04, 1], [0.8, 1], [1, 0]);
  // The box also shrinks away at the very end, so a flat theme leaves nothing behind.
  const leave = (u: number): number => (u > 0.88 ? Math.max(0, 1 - (u - 0.88) / 0.12) : 1);

  // ---- the carton, from open to sealed (lies flat on the floor/table in 3D)
  fx.shape(carton, {
    name: 'box', dur: DURATION, pos: [0, 0, 0], facing: 'floor', size: [
      (u) => quad * leave(u) * (1 + 0.04 * pressure * pressed(u)),
      (u) => quad * leave(u) * (1 - 0.07 * pressure * pressed(u)) * (u < 0.04 && !pix ? 0.94 + 1.5 * u : 1),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: life, glow: 0.15,
    p: { w: wb / quad, h: hb / quad, fold, seam: 0.03 },
  });

  // ---- the strip of tape, drawn from the left edge to the right behind the roller
  const head = (u: number): number => {
    const t = (u * (sweep + 0.1) - 0) / sweep;
    return ease.inOut(Math.min(1, Math.max(0, t)));
  };
  fx.ribbon({
    name: 'tape', space: 'ground', at: TAPE_AT, dur: sweep + 0.1, path: (s) => [-reach + 2 * reach * s, 0, 0.03], head, tail: 0,
    width: (u) => stripe * (0.9 + 0.1 * Math.min(1, u * 8)), taper: () => 1, color: ['accent', 'core', 'accent'], alpha: 1, glow: 0.3,
    segments: 12,
  });
  // The strip keeps its place until the box leaves. This copy is the same band, whole, and goes with the box.
  fx.ribbon({
    name: 'tape', space: 'ground', at: TAPE_AT + sweep, dur: DURATION - seal, path: (s) => [-reach + 2 * reach * s, 0, 0.03], head: 1, tail: 0,
    width: (u) => stripe * (1 + 0.08 * pressure * bump(0.15)(u * 4)) * (u > 0.6 ? Math.max(0, 1 - (u - 0.6) / 0.28) : 1),
    taper: () => 1, color: ['accent', 'core', 'accent'], alpha: (u) => (u > 0.6 ? Math.max(0, 1 - (u - 0.6) / 0.28) : 1), glow: 0.3, segments: 12,
  });

  // ---- the dispenser, coming in over the left edge, riding the strip and lifting away
  const gun = 0.75 * fx.p.gunSize;
  const gunLen = sweep + 0.2;
  const gunHead = (u: number): number => head(Math.min(1, (u * gunLen) / (sweep + 0.1)));
  fx.shape(tapeGun, {
    name: 'gun', at: TAPE_AT - 0.06, dur: gunLen + 0.06,
    pos: (u) => {
      const a = gunHead(Math.max(0, (u * (gunLen + 0.06) - 0.06) / gunLen));
      const lift = u > 0.8 ? 0.8 * ease.in((u - 0.8) / 0.2) * gun : 0;
      return [-reach + 2 * reach * a, 0.7 * gun + lift, 0.04];
    },
    facing: 'upright',
    size: (u) => gun * (u < 0.1 ? ease.outBack(u / 0.1) : u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1),
    color: 'secondary', color2: 'accent', color3: 'core', alpha: keys([0, 0], [0.1, 1], [0.84, 1], [1, 0]), glow: 0.2,
    p: { lean: 0 },
  });

  // ---- the glint: a spark at the roller while the strip lands, then a sheen that runs along the finished strip
  const flash = fx.p.shine;
  fx.shape(burst, {
    name: 'glint', at: TAPE_AT, dur: sweep + 0.1,
    pos: (u) => [-reach + 2 * reach * head(u), 0.05, 0], size: (0.22 * flash + 0.02) * Math.max(1, Math.sqrt(chunk)),
    rot: (u) => u * 4, color: 'core', color2: 'accent', alpha: (u) => Math.min(1, u * 10) * (u > 0.9 ? Math.max(0, (1 - u) / 0.1) : 1) * (0.8 + 0.2 * Math.sin(u * 40)), glow: 1,
    p: { spikes: 4, sharp: 1.8, inner: 0.12, jitter: 0 },
  });
  if (!calm) {
    // The landing: a larger flash at the far edge as the strip is pressed down, and the sheen along the strip.
    fx.shape(burst, {
      name: 'glint', at: seal, dur: 0.24, pos: [reach * 0.96, 0.05, 0], size: ramp(0.3 * flash, 0.5 * flash, ease.out) , rot: 0.4,
      color: 'core', color2: 'accent', alpha: fall(0.3, ease.out), glow: 1, p: { spikes: 4, sharp: 1.6, inner: 0.15, jitter: 0 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glint', space: 'ground', at: seal + 0.04, dur: 0.4, pos: (u) => [-reach + 2 * reach * ease.inOut(u), 0, 0.05],
        size: [0.55 * flash, Math.max(0.12, stripe * 0.9)], color: 'core', color2: 'accent', glow: 1,
        alpha: keys([0, 0], [0.25, 0.7], [0.75, 0.7], [1, 0]), p: { power: 1.4 },
      });
    }
  }

  // ---- the press: dust knocked out of the seam as the strip is pressed on
  if (!calm && fx.p.dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: seal, count: fx.p.dust * n * (0.5 + 0.5 * pressure), emit: 0.06, life: [0.35, 0.6],
      from: { shape: 'line', from: [-reach * 0.8, 0], to: [reach * 0.8, 0] }, dir: Math.PI / 2, spread: 1.4, speed: [0.5 * size, 1.5 * size], drag: 2.5,
      gravity: 1.2, size: [0.07 * size + 0.02, 0.13 * size + 0.02], sizeOver: ramp(0.7, 1.3), alpha: 0.7,
      depthOffset: (p) => (p.r[3]! - 0.5) * 1.15 * size * p.u,
      alphaOver: pix ? undefined : keys([0, 0], [0.15, 1], [1, 0]), color: ['primary', 'core', 'secondary'], glow: 0.1,
    });
  }

  fx.light({ name: 'light', at: seal - 0.1, dur: 0.6, pos: [0, 0], color: 'accent', intensity: keys([0, 0], [0.3, 0.9], [1, 0]), radius: 3 * size });
  fx.sound('whoosh', { at: TAPE_AT - 0.05, volume: 0.7 });
  fx.sound('pop', { at: seal, volume: 0.8 });
}

export default defineEffect({
  id: 'ambient.moving-home',
  title: 'Moving home',
  category: 'ambient',
  kind: 'trace',
  objects: ['box', 'gun'],
  use: 'A box is packed and sealed: a tape dispenser drags a clear strip across the folding flaps. Play it on the box in a moving, packing or delivery scene.',
  find: {
    en: ['packing tape', 'tape gun', 'seal box', 'moving box', 'cardboard box', 'moving home', 'packing', 'parcel', 'tape stripe'],
    zh: ['封箱', '胶带', '打包', '搬家', '纸箱', '封箱胶带'],
  },
  source: 'moving-home/tape-gun-stripe',
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  // The carton is about 1.3 units from its middle to the edge of its quad; the dispenser stands off the right edge
  // and a little above the seam.
  extent: 2.2,
  extentMax: 3.8,
  params: {
    tapeTime: { default: 0.45, min: 0.25, max: 0.8, about: 'Seconds the tape takes to cross the box: short is a fast drag, long a slow careful one.' },
    stripe: { default: 0.36, min: 0.12, max: 0.6, about: 'Width of the tape strip, in units at box size 1.' },
    pressure: { default: 1, min: 0, max: 2, about: 'How hard the strip is pressed on: how far the box squashes and how much dust it knocks out; 0 for none.' },
    boxSize: { default: 1, min: 0.7, max: 1.6, about: 'Size of the whole box, tape and dispenser, as a share of the usual size.' },
    openness: { default: 1, min: 0.3, max: 1, about: 'How far open the flaps stand when it starts: 1 splayed flat out, 0.3 already nearly shut.' },
    proportion: { default: 1, min: 0.6, max: 1.4, about: 'How tall the box is for its width: low and wide, or deep and nearly square.' },
    shine: { default: 1, min: 0.4, max: 2, about: 'How big the sparks of light are where the strip lands, and how bright the sheen along it runs.' },
    dust: { default: 10, min: 0, max: 30, about: 'Puffs of cardboard dust knocked up when the strip is pressed on; 0 for none.' },
    gunSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the tape dispenser.' },
  },
  variants: {
    parcel: {
      about: 'A small brown parcel with a slim strip, quick and neat.',
      colors: { primary: '#c89a62', secondary: '#7a5230', accent: '#f4d9a0', core: '#fff4dd' },
      scale: 0.8, params: { tapeTime: 0.3, stripe: 0.18, dust: 5, proportion: 0.7 },
    },
    fragile: {
      about: 'A fragile-goods carton taped slowly and firmly, with a broad red strip and a heavy press.',
      colors: { primary: '#e8cfa8', secondary: '#8f6a42', accent: '#ff5a4d', core: '#fff0e0' },
      params: { tapeTime: 0.75, stripe: 0.5, pressure: 2, dust: 22, shine: 0.6 },
    },
    moveOut: {
      about: 'A big moving carton and a huge dispenser, with a long sweep and a wide cloud of dust.',
      params: { boxSize: 1.5, gunSize: 1.4, tapeTime: 0.65, dust: 28, pressure: 1.6, proportion: 1.2 },
    },
    shiny: {
      about: 'A glossy gift box in violet, no dust, with a long bright sparkle along the strip.',
      colors: ['#b58cff', '#5c34c8', '#fff36b', '#ffffff'], params: { shine: 2, dust: 0, pressure: 0.4, openness: 0.6 },
      parts: { dust: { off: true } },
    },
  },
  build(fx) {
    pack(fx, false);
  },
  reduced(fx) {
    pack(fx, true);
  },
});

import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { bowHair, bowString } from '../../shapes/ambient-romani.ts';

type Params = 'strokes' | 'sweep' | 'dust' | 'lift' | 'weight' | 'glitter' | 'glintSize' | 'strands' | 'hairLength' | 'hairWidth';

/** The whole loop, in seconds: a multiple of 1/3 s, so stepped themes (12 and 15 drawings a second) close exactly. */
const PERIOD = 3;
/** The longest a speck lives. A stream repeats every longest life, so it divides PERIOD, and one bow rhythm fills one such cycle. */
const CYCLE = 1.5;
/** Seconds the ending takes after stop(): the bow lets go and the last specks drift down. */
const RELEASE = 1.2;
/** Half the width of the patch of hair that touches the string, in units: where the rosin lifts. */
const TOUCH = 0.22;

/**
 * How hard the bow bites at the moment a speck is let go, 0 to 1. A stroke is one slide of the hair through the string;
 * the bow is quick in the middle of it and stops for a moment as it turns, so rosin lifts in a pulse per stroke and not
 * evenly. A speck's number `i` out of `n` is when in the cycle it left the hair, so no clock is needed.
 */
function bite(p: Particle, strokes: number): number {
  const v = Math.abs(Math.cos(TAU * strokes * ((p.i + 0.5) / p.n)));
  return Math.min(1, Math.max(0, (v - 0.12) / 0.5));
}

/** Both versions share one builder; `calm` is the reduced-motion one: the bow holds still and the dust drifts steadily. */
function make(fx: Fx<Params>, calm: boolean): void {
  const strokes = Math.round(fx.p.strokes);
  const th = fx.p.hairWidth;
  const len = fx.p.hairLength;
  // How far the hair slides through the string either way. It never leaves the string: the touch point stays on the hair.
  const slide = calm ? 0 : fx.p.sweep * (len - 0.4);
  const k = fx.intensity;
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const lift = fx.p.lift * (calm ? 0.7 : 1);
  // Soft themes draw a mote or a star at the size given with no boost, so what the flat themes get from `chunk` they get here.
  const soft = 1 + 0.7 * fx.look.edge;
  const touch = { shape: 'box', w: 2 * TOUCH, h: th * 0.5, at: [0, th * 0.9] } as const;
  // The bow slides to and fro: `strokes` times back and forth in every cycle, so the loop closes with no jump.
  const along = (u: number): number => slide * Math.sin(TAU * 2 * strokes * u);

  // ---- the string, and over it the bow. The lamp stays where the string is: the hair slides through its light.
  fx.shape(bowString, {
    name: 'string', size: [() => 0.3, () => 1.1], pos: [0, th * 0.2], color: 'accent', color2: 'core', glow: 0.5,
    p: { len: 1, width: 0.05 * chunk, glint: 0.6 },
    close: { size: keys([0, 1], [0.25, 1], [0.55, 0]) },
  });
  const quadY = th + 0.35;
  fx.shape(bowHair, {
    name: 'hair', size: [() => len + 0.12, () => quadY], pos: (u) => [along(u), 0],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.5,
    p: {
      len: () => len, thick: () => th, strands: () => fx.p.strands, sheen: (u) => -along(u), sheenW: () => 0.45,
      shine: () => (flat ? 0.85 : 0.75), gap: () => 0.1,
    },
    close: { size: keys([0, 1], [0.3, 1], [0.7, 0]) },
  });

  // ---- rosin lifting off the hair where it touches the string: soft motes that rise, slow in the air and drift down.
  // They are let go in pulses, one per stroke (`bite`). Past the end of the release they are all gone.
  const specks = (p: Particle): void => {
    p.size *= calm ? 1 : bite(p, strokes);
  };
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: fx.p.dust * k, life: [0.8, CYCLE], from: touch, dir: Math.PI / 2, spread: 1.8,
    speed: [1 * lift, 2.8 * lift], drag: 2.3, gravity: fx.p.weight, size: [0.06 * soft, 0.12 * soft],
    sizeOver: keys([0, 0.5], [0.12, 1], [1, 0.45]), alphaOver: fade(0.1, 0.5), color: ['gold', 'accent', 'core'], glow: 0.7,
    each: specks, close: { size: keys([0, 1], [0.45, 0.6], [0.75, 0]) },
  });

  // ---- glints: the specks that catch the lamp. Each is a small star that flares and dies, over and over, as it drifts.
  const glint = (p: Particle): void => {
    const t = 0.5 + 0.5 * Math.sin(TAU * (p.age * (2.5 + 2.5 * p.r[1]) + p.r[0]));
    p.size *= (0.2 + 0.8 * t * t) * (calm ? 1 : bite(p, strokes));
  };
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: fx.p.glitter * k, life: [0.8, CYCLE], from: touch, dir: Math.PI / 2, spread: 1.7,
    speed: [0.6 * lift, 2.2 * lift], drag: 2, gravity: fx.p.weight * 0.7, size: [0.11 * soft * fx.p.glintSize, 0.2 * soft * fx.p.glintSize],
    rot: [0, TAU], spin: pixel ? 0 : [-2, 2], sizeOver: keys([0, 0.6], [0.2, 1], [1, 0.5]), alphaOver: fade(0.08, 0.4),
    color: ['core', 'accent', 'primary'], glow: 1, each: glint, close: { size: keys([0, 1], [0.4, 0.5], [0.7, 0]) },
  });

  // ---- when the bow stops: a last puff lifts and the specks settle down, in every theme by shrinking.
  fx.sprites({
    name: 'dust', when: 'stop', sprite: 'mote', count: Math.round(fx.p.dust * 0.6 * k), emit: 0.15, life: [0.5, 0.95], from: touch,
    dir: Math.PI / 2, spread: 2.2, speed: [0.3 * lift, 1.1 * lift], drag: 2.8, gravity: fx.p.weight * 1.4, size: [0.05 * soft, 0.1 * soft],
    sizeOver: keys([0, 0.7], [0.3, 1], [1, 0]), color: ['gold', 'accent', 'core'], glow: 0.7,
  });

  fx.sound('sweep', { loop: true, volume: 0.3 });
  fx.sound('sparkle', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.romani',
  title: 'Bow hair sparkle',
  category: 'ambient',
  kind: 'glints',
  objects: ['string', 'hair'],
  use: 'A fiddler plays: rosin dust lifts from the horsehair with each stroke and glitters under a warm lamp until the bow slows. Place it where the bow meets the string and stop it when the music stops.',
  find: {
    en: ['bow hair sparkle', 'rosin dust', 'violin bow', 'fiddle', 'dust motes', 'glitter dust', 'music ambience', 'romani music', 'string music'],
    zh: ['弓毛火花', '松香粉', '小提琴', '琴弓', '尘埃微光', '音乐氛围'],
  },
  events: ['ambient.dust'],
  source: 'romani/bow-hair-sparkle',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.4,
  center: [0, 0.3],
  // Hair length 2 with a full sweep slides the hair 1.6 units either way; the rosin lifts about 2 units at lift 2.
  extentMax: 3.9,
  params: {
    strokes: { default: 1, min: 1, max: 3, about: 'Strokes of the bow, back and forth, every 1.5 s: 1 is a slow draw, 3 a lively fiddle. Rounded to a whole number so the loop closes.' },
    sweep: { default: 0.6, min: 0.2, max: 1, about: 'How far the bow slides through the string each stroke, as a share of its hair: 0.2 a small shuffle, 1 the whole length.' },
    dust: { default: 40, min: 8, max: 70, about: 'Specks of rosin dust let go each second.' },
    lift: { default: 1, min: 0.5, max: 2, about: 'How hard the dust is thrown up: 0.5 a puff that barely rises, 2 a plume.' },
    weight: { default: 0.5, min: 0.1, max: 1.5, about: 'How fast the dust sinks again, in units per second squared: 0.1 hangs in the air, 1.5 falls quickly.' },
    glitter: { default: 18, min: 0, max: 50, about: 'Glints of light off the dust each second; 0 for none.' },
    glintSize: { default: 1, min: 0.6, max: 2, about: 'Size of the glints: 0.6 fine pinpricks, 2 bold stars.' },
    strands: { default: 6, min: 3, max: 12, about: 'Strands of hair drawn across the bow, as long as they are wide enough to tell apart.' },
    hairLength: { default: 1.5, min: 1, max: 2, about: 'Half the length of the bow hair, in units.' },
    hairWidth: { default: 0.16, min: 0.09, max: 0.28, about: 'Half the thickness of the bow hair, in units.' },
  },
  variants: {
    lamplit: {
      about: 'A warm amber glow: dust and hair in lamp-lit golds, with more glitter, for a tavern or camp.',
      colors: ['#ffb347', '#ff7a1a', '#fff1c2'], params: { glitter: 34, glintSize: 1.3 },
    },
    fiddle: {
      about: 'A lively reel: three quick strokes, long sweeps and a thick spray of dust.',
      params: { strokes: 3, sweep: 1, dust: 55, lift: 1.5 },
    },
    adagio: {
      about: 'A slow, held note: one long stroke, dust that rises high and hangs in the air.',
      params: { strokes: 1, sweep: 0.9, lift: 1.6, weight: 0.15, glitter: 30 }, speed: 0.8,
    },
    silver: {
      about: 'Cold moonlit rosin: pale blue-white dust and hair under a silver glow.',
      colors: ['#cfe8ff', '#6f9dff', '#ffffff'], params: { glitter: 26, weight: 0.35 },
    },
    dustOnly: {
      about: 'Only the dust and its glints, with no bow or string, to lay over your own art.',
      params: { dust: 70, glitter: 40, glintSize: 1.5, lift: 1.3 }, particleSize: 1.5, parts: { hair: { off: true }, string: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

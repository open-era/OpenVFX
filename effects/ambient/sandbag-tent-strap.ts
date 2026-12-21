import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pinnedSandbag, tentCorner, tentStrap } from '../../shapes/sandbag-tent-strap.ts';

type Params = 'height' | 'sag' | 'thickness' | 'sackSize' | 'plump' | 'whip' | 'drop' | 'dust' | 'puff' | 'ring';

const DURATION = 1.5;
/** Seconds when the sack lands on the strap and pins it to the ground. */
const LANDING = 0.28;
/** The pinned scene contracts smoothly into its pin point before the end, so every theme ends empty. */
const EXIT_FROM = 1.04;
const EXIT_TO = 1.44;
const FOCUS: Vec2 = [0.0, 0.18];
const TENT_POS: Vec2 = [-1.87, 1.52];
const TENT_HALF: Vec2 = [0.55, 1.20];
const STRAP_POS: Vec2 = [-0.035, 0.77];
const STRAP_HALF: Vec2 = [1.79, 1.25];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number, a: number, b: number) => {
  const r = clamp01((x - a) / (b - a));
  return r * r * (3 - 2 * r);
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { height, sag, thickness, sackSize, plump, whip, drop, dust, puff, ring: ringR } = fx.p;
  const k = Math.sqrt(fx.intensity);

  // Seed picks that reach the silhouette at every moment: the kink under the sack, its slight tilt, and the snap phase.
  const seedPhase = fx.rand.next() * TAU;
  const seedTilt = (fx.rand.next() - 0.5) * 0.07;
  const seedShift = (fx.rand.next() - 0.5) * 0.09;
  const seedWob = fx.rand.next() * TAU;

  const fallDrop = drop * (calm ? 0.28 : 1);
  const bagHalf = 0.92 * sackSize;
  const restY = 0.46 * sackSize;
  const startY = restY + fallDrop;

  const fallEase = (t: number) => {
    if (t >= LANDING) return 1;
    const r = clamp01(t / LANDING);
    return Math.pow(r, calm ? 1.6 : 2.1);
  };

  const bagY = (t: number) => {
    if (t <= LANDING) return startY - (startY - restY) * fallEase(t);
    const x = t - LANDING;
    const bounce = 0.032 * (calm ? 0.25 : 1) * Math.exp(-7 * x) * Math.pow(Math.sin(17 * x), 2);
    return restY + bounce;
  };

  const preSquash = -(calm ? 0.04 : 0.15);
  const squashAt = (t: number) => {
    if (t <= LANDING) {
      const r = clamp01(t / LANDING);
      return preSquash * r * r;
    }
    const x = t - LANDING;
    const peak = calm ? 0.45 : 1.0;
    let v = preSquash + (peak - preSquash) * smooth(x, 0.0, 0.055);
    v += ((calm ? -0.02 : -0.12) - v) * smooth(x, 0.065, 0.16);
    v += ((calm ? 0.16 : 0.24) - v) * smooth(x, 0.17, 0.35);
    v += ((calm ? 0.11 : 0.13) - v) * smooth(x, 0.37, 0.72);
    return v;
  };

  const leanAt = (t: number) => {
    const x = Math.max(0, t - LANDING);
    const wob = (calm ? 0.018 : 0.045) * Math.exp(-(calm ? 5 : 6.5) * x) * Math.sin((calm ? 9 : 14) * x + seedWob);
    return seedTilt + (t > LANDING ? wob : 0);
  };

  const pinAt = (t: number) => {
    if (t <= LANDING) return 0;
    const x = t - LANDING;
    const snap = 1 - Math.exp(-(calm ? 12 : 24) * x);
    const over = (calm ? 0.02 : 0.09) * Math.exp(-8 * x) * Math.sin(22 * x);
    return snap + over;
  };

  const whipAt = (t: number) => {
    if (t <= LANDING) return 0;
    const x = t - LANDING;
    const amp = 0.22 * whip * (calm ? 0.20 : 1);
    return amp * Math.exp(-3.8 * x) * (1 - Math.exp(-22 * x));
  };

  const phaseAt = (t: number) => 24 * Math.max(0, t - LANDING) + seedPhase;

  const pullAt = (t: number) => {
    if (t <= LANDING) return 0;
    const x = t - LANDING;
    const onset = 1 - Math.exp(-26 * x);
    const osc = 0.26 + 0.74 * Math.exp(-5.2 * x) * Math.cos(11 * x);
    return onset * osc * (calm ? 0.45 : 1);
  };

  const exitAt = (u: number) => {
    const t = u * DURATION;
    if (t <= EXIT_FROM) return 1;
    const r = clamp01((t - EXIT_FROM) / (EXIT_TO - EXIT_FROM));
    return 1 - r * r * (3 - 2 * r);
  };

  const focus: Vec2 = [FOCUS[0] * k, FOCUS[1] * k];
  const place = (base: Vec2, u: number): Vec2 => {
    const ex = exitAt(u);
    return [focus[0] + (base[0] * k - focus[0]) * ex, focus[1] + (base[1] * k - focus[1]) * ex];
  };

  // ---- Tent corner: canvas wedge with hem, grommet and folds that get yanked as the strap snaps taut.
  fx.shape(tentCorner, {
    name: 'tent',
    pos: (u) => place(TENT_POS, u),
    size: [(u) => TENT_HALF[0] * k * exitAt(u), (u) => TENT_HALF[1] * k * exitAt(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { height, pull: (u) => pullAt(u * DURATION) },
  });

  // ---- Tent strap: sags loose, then the sack pins it at the kink and the tent side snaps taut and vibrates.
  fx.shape(tentStrap, {
    name: 'strap',
    pos: (u) => place(STRAP_POS, u),
    size: [(u) => STRAP_HALF[0] * k * exitAt(u), (u) => STRAP_HALF[1] * k * exitAt(u)],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      height, sag, thickness,
      pinX: seedShift,
      pin: (u) => pinAt(u * DURATION),
      whip: (u) => whipAt(u * DURATION),
      phase: (u) => phaseAt(u * DURATION),
      pull: (u) => pullAt(u * DURATION),
    },
  });

  // ---- Sandbag: drops, squashes on the strap, rebounds once and settles, then leaning a little.
  fx.shape(pinnedSandbag, {
    name: 'sandbag',
    pos: (u) => place([seedShift, bagY(u * DURATION)], u),
    size: (u) => bagHalf * k * exitAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      plump,
      squash: (u) => squashAt(u * DURATION),
      lean: (u) => leanAt(u * DURATION),
    },
  });

  // ---- Ground shock ring under the sack as it weighs the strap down.
  const ringR0 = 0.95 * ringR * k;
  fx.shape(ring, {
    name: 'thump',
    space: 'ground',
    at: LANDING,
    dur: 0.46,
    pos: [seedShift * k, 0.03],
    size: ringR0 * 1.15,
    color: 'primary', color2: 'core', glow: 0.45,
    alpha: keys([0, 1], [0.45, 0.85], [0.85, 0.2], [1, 0]),
    p: {
      radius: ramp(0.18, 0.78, ease.outCubic),
      width: keys([0, 0.30], [0.20, 0.16], [0.62, 0.085], [0.88, 0.03], [1, 0]),
      bloom: 0.8,
    },
  });

  // ---- Dust: puffs and grit thrown off the sack's footprint at the landing.
  const dustN = Math.max(2, Math.round(dust * fx.intensity));
  const puffCount = Math.max(1, Math.round(dustN * 0.60));
  const grainCount = Math.max(2, Math.round(dustN * 1.15));
  const halfW = 0.52 * sackSize * k;
  const baseX = seedShift * k;
  const calmScale = calm ? 0.55 : 1;

  fx.sprites({
    name: 'dust', sprite: 'puff', at: LANDING, emit: 0.035,
    count: puffCount,
    life: [0.45, 0.82],
    from: { shape: 'line', from: [baseX - halfW, 0.06], to: [baseX + halfW, 0.06] },
    dir: Math.PI / 2, spread: 2.45,
    speed: [0.60 * calmScale, 2.0 * calmScale],
    gravity: 1.4, drag: 2.2,
    size: [puff * 0.85 * k, puff * 1.55 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.68, 0.92], [1, 0.06]),
    alpha: 0.78,
    alphaOver: keys([0, 1], [0.42, 0.82], [0.78, 0.38], [1, 0]),
    rot: [0, TAU], spin: [-1.8, 1.8],
    color: ['core', 'primary', 'secondary'], glow: 0.05,
  });

  fx.sprites({
    name: 'dust', sprite: 'mote', at: LANDING + 0.005, emit: 0.03,
    count: grainCount,
    life: [0.32, 0.62],
    from: { shape: 'box', w: halfW * 1.7, h: 0.08, at: [baseX, 0.09] },
    dir: Math.PI / 2, spread: 2.35,
    speed: [1.3 * calmScale, 3.0 * calmScale],
    gravity: 8.5, drag: 1.6,
    size: [puff * 0.30 * k, puff * 0.62 * k],
    aspect: [1.1, 2.1], rot: 'velocity',
    sizeOver: keys([0, 1], [0.55, 0.85], [1, 0.18]),
    alphaOver: keys([0, 1], [0.5, 0.9], [1, 0]),
    color: ['core', 'accent', 'secondary'], glow: 0.1,
  });

  // ---- Weight, sound and a small camera thud.
  if (!calm) fx.feel({ at: LANDING, shake: 0.15 + 0.05 * Math.min(1, sackSize - 0.82), zoom: 0.015 });
  fx.sound('whoosh', { at: 0.02, volume: 0.26, pitch: 1.3 });
  fx.sound('heavy', { at: LANDING, volume: 0.62, pitch: 0.9 });
  fx.sound('click', { at: LANDING + 0.07, volume: 0.28, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.sandbag-tent-strap',
  title: 'Sandbag pins tent strap',
  category: 'ambient',
  use: 'Place on a tent guy strap when a sandbag is dropped onto it to weigh the strap down and pull it taut.',
  find: {
    en: ['sandbag pinning down tent strap', 'sandbag on guy strap', 'weigh down a tent strap', 'sack dropped on tent line', 'tent strap held by a sandbag'],
    zh: ['沙袋压住帐篷绑带', '沙袋压帐篷拉带', '用沙袋压住帐篷绳', '帐篷拉带被沙袋压住'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 2.78,
  center: [0, 0.08],
  kind: 'cord',
  objects: ['tent', 'strap', 'sandbag'],
  params: {
    height: { default: 1.35, min: 1.0, max: 1.7, about: 'Height of the tent corner grommet where the strap is tied.' },
    sag: { default: 0.78, min: 0.35, max: 1.1, about: 'How low the slack strap hangs before the sack weighs it down.' },
    thickness: { default: 0.105, min: 0.075, max: 0.14, about: 'Half-width of the webbing strap.' },
    sackSize: { default: 1, min: 0.82, max: 1.22, about: 'Size of the sandbag relative to the strap.' },
    plump: { default: 0.85, min: 0.55, max: 1, about: 'How full and bulging the sack is.' },
    whip: { default: 0.6, min: 0.15, max: 1, about: 'How hard the strap snaps and vibrates after the sack lands.' },
    drop: { default: 1.0, min: 0.45, max: 1.35, about: 'Height from which the sack drops onto the strap.' },
    dust: { default: 18, min: 6, max: 34, about: 'Number of dust puffs and grit grains kicked up at the landing.' },
    puff: { default: 0.17, min: 0.11, max: 0.26, about: 'Size of the dust puffs and grit.' },
    ring: { default: 0.95, min: 0.5, max: 1.4, about: 'Reach of the ground shock ring under the sack.' },
  },
  variants: {
    canvas: {
      about: 'A sun-bleached canvas corner with a brass buckle and a plump pale burlap sack.',
      colors: ['#d8b872', '#6e4a26', '#ffd679', '#fff2c8'],
      params: { height: 1.45, sag: 0.92, sackSize: 1.08, plump: 0.96, puff: 0.19 },
    },
    mini: {
      about: 'A small light sandbag dropped from close on a low short strap with a quick little puff.',
      colors: ['#9fc6d8', '#2f4a5e', '#d6f0ff', '#ffffff'],
      params: { height: 1.05, sag: 0.42, thickness: 0.085, sackSize: 0.84, plump: 0.64, whip: 0.45, drop: 0.5, dust: 8, puff: 0.13, ring: 0.62 },
      speed: 1.2,
    },
    heavy: {
      about: 'A huge swollen sandbag slamming down on a tall strap, whipping it hard with a wide ring of dust.',
      colors: ['#c96a3e', '#52251a', '#ffc36b', '#fff0c4'],
      params: { height: 1.6, sag: 0.95, thickness: 0.14, sackSize: 1.2, plump: 1, whip: 1, drop: 1.32, dust: 32, puff: 0.25, ring: 1.32 },
      speed: 0.88,
    },
    pale: {
      about: 'A cold pale canvas and a pale grey-blue sack that settle quietly with fine grit.',
      colors: ['#a8bccd', '#3a4a5c', '#dcecff', '#f5fbff'],
      params: { height: 1.15, sag: 0.9, whip: 0.82, dust: 24, puff: 0.16, ring: 0.85 },
      speed: 1.1,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});

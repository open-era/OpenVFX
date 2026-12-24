import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU, type Fx, type Vec2, type Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { inkPool, reservoirInk } from '../../shapes/pen-reservoir.ts';

type Params = 'fillLevel' | 'surgeTime' | 'swirl' | 'drops' | 'poolRadius' | 'penSize' | 'column' | 'wave';

const DURATION = 2.4;
const INK_AT = 0.12;
const INK_DUR = 2.25;
// Reservoir interior in pen units: the ink card spans it from below the brim to above the grip.
const RES_BOT = 0.68;
const RES_TOP = 1.7;
const RES_MID = (RES_BOT + RES_TOP) / 2;
const RES_HALF_H = (RES_TOP - RES_BOT) / 2;
const INK_HALF_W = 0.22;

// Pen profiles in pen units (radius, height, bottom to top). Lathe solids are one draw item each.
const NIB_PROFILE: readonly Vec2[] = [[0, 0], [0.055, 0.14], [0.085, 0.3], [0.1, 0.4]];
const GRIP_PROFILE: readonly Vec2[] = [[0.1, 0.4], [0.115, 0.46], [0.125, 0.58], [0.13, 0.62]];
const BARREL_PROFILE: readonly Vec2[] = [
  [0.13, 0.62], [0.215, 0.7], [0.235, 0.95], [0.235, 1.45], [0.22, 1.68], [0.14, 1.74],
];
const CAP_PROFILE: readonly Vec2[] = [[0.15, 1.74], [0.205, 1.8], [0.205, 1.92], [0.12, 1.97], [0, 1.99]];

export default defineEffect({
  id: 'liquid.pen-reservoir-surge',
  title: 'Ink surging into pen reservoir',
  category: 'liquid',
  use: 'Play at a standing pen when ink surges up from its nib and visibly fills the clear reservoir of the barrel.',
  find: {
    en: [
      'ink surging into pen reservoir', 'ink filling pen reservoir', 'fountain pen refill surge',
      'ink rushing into pen barrel', 'pen reservoir fills with ink', 'ink sucked into pen',
    ],
    zh: ['墨水涌入笔杆', '钢笔储墨仓灌满', '墨水注入笔囊', '钢笔吸水', '墨汁冲进笔管', '墨水上涌笔尖'],
  },
  events: ['ui.confirm', 'spell.cast', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.95,
  center: [0, 0.65],
  kind: 'liquid',
  objects: ['pen'],
  elemental: true,
  params: {
    fillLevel: { default: 0.86, min: 0.5, max: 1, about: 'How high the ink fills the reservoir; 1 is the brim.' },
    surgeTime: { default: 0.78, min: 0.55, max: 1.15, about: 'Seconds the ink takes to surge up from the nib and fill the reservoir.' },
    swirl: { default: 0.62, min: 0.12, max: 1, about: 'How tightly the ink stream and the inner swirl wind around the barrel.' },
    drops: { default: 38, min: 14, max: 60, about: 'Number of ink droplets drawn into the reservoir.' },
    poolRadius: { default: 0.62, min: 0.35, max: 0.95, about: 'Radius of the ink pool spreading on the floor under the nib.' },
    penSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of the pen: nib, reservoir and cap together.' },
    column: { default: 1, min: 0.72, max: 1.08, about: 'Width of the ink column inside the reservoir.' },
    wave: { default: 0.12, min: 0.03, max: 0.24, about: 'Chop of the ink surface as it rises.' },
  },
  variants: {
    blueRush: {
      about: 'A fast bright blue fountain ink floods the reservoir with a thick stream and a wide spray of droplets.',
      colors: ['#3fb8ff', '#123c9e', '#9fe8ff', '#f0fbff'], speed: 1.08,
      params: { surgeTime: 0.58, swirl: 0.95, drops: 60, poolRadius: 0.85, fillLevel: 0.98 },
    },
    slowGold: {
      about: 'A thick golden ink crawls up the barrel in a slow wide column and brims the reservoir.',
      colors: ['#ffc23d', '#8a4a08', '#ffe9a8', '#fff6dc'],
      params: { surgeTime: 1.12, swirl: 0.3, drops: 14, poolRadius: 0.42, fillLevel: 1, column: 1.08, wave: 0.06 },
    },
    mini: {
      about: 'A small compact pen with a tiny puddle and a short quick surge, for tight UI spaces.',
      scale: 0.62,
      params: { penSize: 0.8, poolRadius: 0.36, drops: 18, surgeTime: 0.65, fillLevel: 0.78 },
    },
    deepPurple: {
      about: 'A choppy violet ink rises only part way up a broad barrel over a large flooded pool.',
      colors: ['#b06bff', '#3a1478', '#e9d0ff', '#f8efff'],
      params: { fillLevel: 0.7, poolRadius: 0.95, swirl: 0.8, drops: 38, column: 1.08, surgeTime: 0.95, wave: 0.22 },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});

/** Shared builder: `calm` is the reduced-motion version, which rises smoothly without spinning the stream. */
function buildLayers(fx: Fx<Params>, calm: boolean): void {
  const { fillLevel, surgeTime, swirl, drops, poolRadius, penSize, column, wave } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const pen = penSize * k;
  const uRise = surgeTime / INK_DUR;
  const phase = fx.rand.range(0, TAU);
  const solid = fx.look.solid > 0;
  const ok = (u: number) => Math.min(1, u / 0.03) * (1 - clamp01((u - 0.85) / 0.15));
  const levelAt = (u: number): number => {
    const t = clamp01(u / Math.max(0.04, uRise));
    const rise = calm ? ease.smooth(t) : keys([0, 0], [0.45, 0.78], [0.74, 1.05], [0.88, 0.975], [1, 1])(t);
    return clamp01(fillLevel * rise);
  };
  const surfY = (u: number): number => (RES_MID + (-1 + 1.9 * levelAt(u)) * RES_HALF_H) * pen;

  // --- the pen: nib, grip, clear reservoir barrel and cap standing upright with the nib point on the floor ---
  fx.mesh({
    name: 'pen', geometry: { kind: 'lathe', segments: 12, profile: NIB_PROFILE }, size: pen, pos: [0, 0, 0],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.75, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'pen', geometry: { kind: 'lathe', segments: 12, profile: GRIP_PROFILE }, size: pen, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'pen', geometry: { kind: 'lathe', segments: 16, profile: BARREL_PROFILE }, size: pen, pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.06,
    alpha: solid ? 1 : 0.2, fallback: 'none',
  });
  fx.mesh({
    name: 'pen', geometry: { kind: 'lathe', segments: 14, profile: CAP_PROFILE }, size: pen, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.7, emissive: 0.08, fallback: 'none',
  });

  // --- the ink filling the clear reservoir: an upright liquid body inside the barrel, its liquid surface on top ---
  fx.shape(reservoirInk, {
    name: 'ink', at: INK_AT, dur: INK_DUR,
    pos: [0, RES_MID * pen, 0], facing: 'upright',
    size: [INK_HALF_W * pen * column, RES_HALF_H * pen],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: ok,
    p: { level: u => levelAt(u), wave, swirl, bubbles: calm ? 0.35 : 0.75 },
  });
  fx.shape(ring, {
    name: 'ink', at: INK_AT, dur: INK_DUR,
    pos: (u: number): Vec3 => [0, surfY(u), 0], facing: 'floor',
    size: 0.225 * pen * column,
    color: 'core', color2: 'accent',
    alpha: (u: number) => ok(u) * 0.9,
    glow: 0.8,
    p: { radius: 0.62, width: u => 0.1 + 0.04 * Math.sin(u * 18) },
  });

  // --- the surge: a helical feed stream climbing from the nib into the reservoir, then a swirl turning inside it ---
  const feedDur = surgeTime + 0.62;
  const uHead = surgeTime / feedDur;
  const feedTurns = 1.3 + swirl * 1.8;
  const feedTop = (RES_MID + (-1 + 1.9 * fillLevel) * RES_HALF_H) * pen;
  const feed = (s: number, u: number): Vec3 => {
    const y = 0.03 * pen + (feedTop - 0.03 * pen) * s;
    const r = (0.028 + 0.15 * ease.smooth(clamp01(s * 1.35))) * pen * column;
    const a = s * feedTurns * TAU + phase + (calm ? 0 : 1.6 * u);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  fx.ribbon({
    name: 'surge', at: 0.04, dur: feedDur, segments: 34,
    path: feed,
    head: u => ease.outCubic(clamp01(u / Math.max(0.08, uHead))),
    tail: u => (calm ? 0 : clamp01((u - 0.72) / 0.28)),
    width: u => 0.048 * pen * column * Math.min(1, u / 0.1),
    taper: s => 0.25 + 0.75 * Math.sin(Math.PI * clamp01(s)),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: u => (calm ? Math.min(1, u / 0.1) * (1 - clamp01((u - 0.78) / 0.22)) : 1),
    glow: 0.55,
  });
  const spin = calm ? 1.4 : 7;
  const swirlPath = (s: number, u: number): Vec3 => {
    const lvl = Math.max(0.06, levelAt(u));
    const r = 0.115 * pen * column * (0.72 + 0.28 * Math.sin(Math.PI * s));
    const a = s * 2.2 * TAU + spin * u + phase;
    const yBot = (RES_MID - 0.9 * RES_HALF_H) * pen;
    const yTop = (RES_MID + (-1 + 1.9 * lvl) * RES_HALF_H) * pen - clamp01(lvl * 0.1) * pen;
    return [Math.cos(a) * r, yBot + Math.max(0, yTop - yBot) * s, Math.sin(a) * r];
  };
  fx.ribbon({
    name: 'surge', at: INK_AT, dur: INK_DUR, segments: 30,
    path: swirlPath, head: 1, tail: 0,
    width: u => 0.04 * pen * column * Math.min(1, levelAt(u) / 0.35),
    taper: s => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)),
    color: ['primary', 'accent', 'core'],
    alpha: u => Math.min(1, levelAt(u) / 0.25) * (1 - clamp01((u - 0.84) / 0.16)),
    glow: 0.5,
  });

  // --- droplets: a spatial cloud around the barrel, drawn in toward the reservoir ---
  fx.sprites({
    name: 'drops', sprite: 'mote', at: 0.04, emit: 0.72,
    count: Math.max(4, Math.round(drops * fx.intensity)),
    life: [0.6, 1.0],
    from: { shape: 'ring', r: 0.58 * pen, at: [0, 0.9 * pen] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.9 * pen, 0], r: 0.5 * pen }, tilt: 0.12, dragZ: 1.6, flowZ: 0.4 },
    pull: { to: [0, 0.95 * pen], over: u => u * u },
    gravity: -0.5, drag: 1.6,
    size: [0.034 * pen, 0.085 * pen],
    sizeOver: u => (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (1 - clamp01((u - 0.72) / 0.28)),
    alphaOver: u => Math.min(1, u / 0.12) * (1 - clamp01((u - 0.68) / 0.32)),
    color: ['core', 'primary', 'accent'],
    glow: 0.5,
  });

  // --- the contact mark on the floor: a wet pool under the nib and a ripple rolling out from it ---
  fx.shape(inkPool, {
    name: 'pool', at: 0, dur: 1.95, space: 'ground', pos: [0, 0.012, 0],
    size: u => poolRadius * k * ease.outCubic(clamp01(u / 0.32)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: fade(0.07, 0.28),
    p: { radius: 0.86, edge: 0.16, sheen: 0.55 },
  });
  fx.shape(ring, {
    name: 'pool', at: 0, dur: 0.95, space: 'ground', pos: [0, 0.02, 0],
    size: 1.02 * poolRadius * k,
    color: 'accent', color2: 'primary',
    alpha: fall(0.5, ease.in),
    glow: 0.7,
    p: { radius: ramp(0.25, 0.86, ease.outCubic), width: ramp(0.16, 0.02, ease.out) },
  });

  fx.sound('splash', { at: 0, volume: 0.4, pitch: 1.2 });
  fx.sound('rise', { at: 0.08, volume: 0.45, pitch: 1.05 });
  fx.sound('bubble', { at: 0.12 + surgeTime * 0.55, volume: 0.3 });
  fx.sound('sparkle', { at: 0.12 + surgeTime * 1.02, volume: 0.35, pitch: 1.15 });
}

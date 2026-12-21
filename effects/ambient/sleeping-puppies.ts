import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sleepingPup, pupContact, pupWarmth } from '../../shapes/sleeping-puppies.ts';

type Params = 'litter' | 'size' | 'spread' | 'breath' | 'inhale' | 'lag' | 'ears' | 'curl' | 'markings' | 'puffs' | 'motes' | 'warmth';

const PERIOD = 4;
const RELEASE = 0.6;

/** Where each pup lies in the litter (fractions of the litter half-size), its facing and relative build. */
const SLOTS = [
  { x: 0.183, y: 0.343, rot: -1.60, scale: 1.05 },
  { x: -0.297, y: -0.268, rot: 1.194, scale: 0.98 },
  { x: -0.268, y: 0.297, rot: -0.375, scale: 1.00 },
  { x: 0.432, y: 0.015, rot: -2.645, scale: 0.96 },
  { x: 0.171, y: -0.350, rot: 2.486, scale: 0.88 },
];

interface Pup {
  x: number; y: number; rot: number; w: number; phase: number;
  ear: number; curl: number; mark: number;
}

function litter(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { litter: count, size, spread, breath, inhale, lag, ears, curl, markings, puffs, motes, warmth } = fx.p;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const S = size * k;
    const Sf = S / 1.92;
    const n = Math.max(2, Math.min(SLOTS.length, Math.round(count)));
    const calmK = calm ? 0.42 : 1;

    // Draw every random choice up front in a fixed order, so a restyle while the play runs rebuilds the same litter.
    const jit = SLOTS.map(() => ({
      x: fx.rand.range(-0.035, 0.035), y: fx.rand.range(-0.035, 0.035),
      rot: fx.rand.range(-0.10, 0.10), build: fx.rand.range(0.96, 1.04),
      ear: fx.rand.range(0.86, 1.14), curl: fx.rand.range(-0.6, 0.6), mark: fx.rand.range(-0.16, 0.16),
    }));
    const tilt = fx.rand.range(-0.055, 0.055);
    const shiftX = fx.rand.range(-0.035, 0.035);
    const shiftY = fx.rand.range(-0.035, 0.035);
    const cycle = fx.rand.range(0, 0.06);
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    // Breath cycle: full chest at u = 0, a slow exhale, then a quicker inhale back to full.
    const air = (u: number, phase: number): number => {
      let t = u - phase;
      t -= Math.floor(t);
      const f = t < inhale ? t / inhale : (1 - t) / (1 - inhale);
      return f * f * (3 - 2 * f);
    };

    const pups: Pup[] = [];
    for (let i = 0; i < n; i += 1) {
      const slot = SLOTS[i]!;
      const j = jit[i]!;
      const px = (slot.x * spread + j.x * 0.8) * S;
      const py = (slot.y * spread + j.y * 0.8) * S;
      pups.push({
        x: px * cosT - py * sinT + shiftX * S,
        y: px * sinT + py * cosT + shiftY * S,
        rot: slot.rot + tilt + j.rot,
        w: 0.42 * S * slot.scale * j.build,
        phase: cycle + ((i + 0.5) / n - 0.5) * 2 * lag - inhale,
        ear: ears * j.ear,
        curl: Math.max(0.06, Math.min(0.98, curl + j.curl * 0.22)),
        mark: Math.max(0.08, Math.min(0.98, markings + j.mark)),
      });
    }
    // Far pups first so the ones nearest the camera rest on top in the 2D view.
    pups.sort((a, b) => b.y - a.y);

    const close = {
      size: keys([0, 1], [0.28, 0.86], [0.72, 0.34], [0.94, 0]),
      alpha: keys([0, 1], [0.55, 0.55], [0.92, 0]),
    };
    const warmK = 0.78 + 0.22 * warmth;

    // ---- The floor itself: a warm pool of light (or a soft mat in flat styles) under the whole litter.
    fx.shape(pupWarmth, {
      name: 'warmth', space: 'ground', pos: [shiftX * S * 0.45, shiftY * S * 0.45],
      size: [0.98 * S * warmK, 0.86 * S * warmK],
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.35, close,
      p: { air: (u: number) => air(u, cycle - inhale), heat: 0.5 + 0.5 * warmth },
    });

    // ---- Contact shade under every pup, laid on the floor and widening a little as the pup settles.
    for (const p of pups) {
      fx.shape(pupContact, {
        name: 'contact', space: 'ground', pos: [p.x, p.y], rot: p.rot,
        size: p.w * 1.06,
        color: 'secondary', color2: 'primary',
        glow: 0, close,
        p: { air: (u: number) => air(u, p.phase), depth: 1 },
      });
    }

    // ---- The litter: each pup drawn lying on the floor, backs swelling and settling together.
    for (const p of pups) {
      fx.shape(sleepingPup, {
        name: 'puppies', space: 'ground', pos: [p.x, p.y], rot: p.rot,
        size: p.w,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0, close,
        p: {
          swell: breath * calmK,
          air: (u: number) => air(u, p.phase),
          ear: p.ear,
          curl: p.curl,
          mark: p.mark,
        },
      });
    }

    // ---- Breath mist: a soft puff cloud leaving the litter on each exhale, in 3D above the floor.
    const exhaleAt = Math.max(0.04, cycle * D + 0.04);
    const puffCount = Math.max(1, Math.round(puffs * k));
    fx.field({
      name: 'breath', sprite: 'puff', count: puffCount,
      at: exhaleAt, emit: 0.82, life: [0.6, 1.0],
      from3d: { shape: 'box', at: [0, 0.30 * Sf, 0], w: 2.3 * Sf, h: 0.12 * Sf, d: 2.4 * Sf },
      from: { shape: 'box', at: [0, 0.30 * Sf], w: 2.3 * Sf, h: 0.14 * Sf },
      dir: Math.PI / 2, spread: 1.05, speed: [0.16 * Sf, 0.42 * Sf],
      gravity: -0.16 * Sf, drag: 1.0,
      flow: { strength: 0.10 * Sf, scale: 0.55 * Sf, scroll: 0.6, z: 0.06 },
      size: [0.13 * Sf, 0.23 * Sf],
      sizeOver: keys([0, 0.5], [0.38, 1], [1, 1.55]),
      alphaOver: keys([0, 0], [0.12, 0.90], [0.58, 0.66], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.20,
    });

    // ---- Warm motes hanging in the air over the litter, drifting slowly up through the volume.
    const moteRate = Math.max(2, motes * k * (calm ? 0.7 : 1) * 0.33);
    fx.field({
      name: 'motes', sprite: 'mote', rate: moteRate, life: [2, 4],
      from3d: { shape: 'box', at: [0, 0.78 * Sf, 0.04 * Sf], w: 2.4 * Sf, h: 0.75 * Sf, d: 2.6 * Sf },
      from: { shape: 'box', at: [0, 0.78 * Sf], w: 2.4 * Sf, h: 0.75 * Sf },
      dir: Math.PI / 2, spread: 0.9, speed: [0.02 * Sf, 0.09 * Sf],
      gravity: -0.035 * Sf, drag: 0.35,
      flow: { strength: 0.09 * Sf, scale: 0.55 * Sf, scroll: 0.5, z: 0.05 },
      size: [0.032 * Sf, 0.07 * Sf],
      sizeOver: keys([0, 0.4], [0.55, 1], [1, 0.82]),
      alphaOver: keys([0, 0], [0.18, 0.85], [0.72, 0.6], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.7,
    });

    fx.sound('wind', { loop: true, volume: 0.06, pitch: 0.55 });
    fx.sound('whoosh', { at: exhaleAt + 0.1, volume: 0.035, pitch: 0.44 });
  };
}

export default defineEffect({
  id: 'ambient.sleeping-puppies',
  title: 'Sleeping puppies',
  category: 'ambient',
  use: 'Place on the floor where a litter of pups is curled up asleep so they rise and fall together with warm breath and drifting motes.',
  find: {
    en: ['sleeping puppies breathing together', 'litter of sleeping pups', 'puppies asleep in a pile', 'pile of sleeping puppies', 'sleeping puppies', 'breathing puppies', 'sleeping litter', 'newborn puppies asleep'],
    zh: ['一起呼吸的熟睡小狗', '睡成一团的小狗', '一窝熟睡的小狗', '小狗呼吸起伏', '熟睡的小狗们'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.08, extentMax: 2.9,
  kind: 'deform', objects: ['puppies'],
  params: {
    litter: { default: 4, min: 2, max: 5, about: 'Number of sleeping pups curled in the litter.' },
    size: { default: 1.92, min: 1.4, max: 2.4, about: 'Half-size of the litter on the floor, in world units.' },
    spread: { default: 1, min: 0.74, max: 1.22, about: 'How far the pups lie from the middle: 0.74 a tight cuddle, 1.22 a loose sprawl.' },
    breath: { default: 0.085, min: 0.035, max: 0.15, about: 'How far each pup\'s back swells out on an inhale, as a share of its own half-size.' },
    inhale: { default: 0.42, min: 0.28, max: 0.62, about: 'Share of each breath spent drawing air in before the slow exhale.' },
    lag: { default: 0.03, min: 0, max: 0.12, about: 'How far each pup trails its littermates in the breath cycle: 0 they breathe as one, 0.12 a loose ripple.' },
    ears: { default: 1, min: 0.72, max: 1.28, about: 'Length and droop of the floppy ears.' },
    curl: { default: 0.55, min: 0.1, max: 0.95, about: 'How tightly each tail curls around its body.' },
    markings: { default: 0.55, min: 0.15, max: 0.95, about: 'Size of the pale saddle and crown patches on each coat.' },
    puffs: { default: 14, min: 3, max: 30, about: 'Breath mist puffs that drift up from the litter on each exhale.' },
    motes: { default: 48, min: 10, max: 120, about: 'Warm dust motes drifting in the air above the puppies.' },
    warmth: { default: 1, min: 0.55, max: 1.5, about: 'Size and strength of the warm pool of light under the litter.' },
  },
  variants: {
    newborn: {
      about: 'A tiny tight litter of three newborns breathing fast and shallow in a small warm patch.',
      scale: 0.88, speed: 1.35,
      params: { litter: 3, size: 1.55, spread: 0.78, breath: 0.06, inhale: 0.34, puffs: 10, motes: 28, warmth: 0.85 },
    },
    deepSleep: {
      about: 'A big pile of four heavy sleepers taking slow deep breaths together under a broad dim glow.',
      speed: 0.72,
      params: { breath: 0.14, inhale: 0.52, lag: 0, puffs: 7, motes: 34, warmth: 1.32, size: 2.12, markings: 0.8 },
    },
    frosty: {
      about: 'A cold morning litter breathing small clouds of pale mist into the frosty air.',
      colors: ['#a9c8f5', '#33457a', '#eaf6ff'], speed: 0.9,
      params: { puffs: 26, warmth: 0.72, motes: 72, breath: 0.095, ears: 1.1 },
    },
    sunny: {
      about: 'A sunlit golden litter with a wide warm pool and plenty of bright motes.',
      colors: ['#ffd27a', '#b3542c', '#fff1c9'], speed: 1.05,
      params: { motes: 100, warmth: 1.42, breath: 0.1, size: 2.05, markings: 0.72 },
    },
  },
  build: litter(false),
  reduced: litter(true),
});

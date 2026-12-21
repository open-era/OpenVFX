import { bump, clamp01, defineEffect, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { eerieDoor } from '../../shapes/cosmic-cosmic-horror.ts';

type Param = 'stepCount' | 'twist' | 'returnSpeed' | 'radius' | 'height' | 'doorSize' | 'tread' | 'dust';

/** One round of the stair, in seconds: a whole number of drawings at every stepped frame rate. */
const PERIOD = 2;
const RELEASE = 0.6;
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Turned central newel post with flared foot, collar ring and finial sphere (scaled by 0.68 * height).
const NEWEL_PROFILE: readonly Vec2[] = [
  [0, -0.8],
  [0.095, -0.8],
  [0.078, -0.72],
  [0.042, -0.67],
  [0.042, 0.68],
  [0.07, 0.71],
  [0.046, 0.74],
  [0.088, 0.79],
  [0.094, 0.83],
  [0.068, 0.88],
  [0, 0.91],
];
const NEWEL_GEOMETRY = { kind: 'lathe' as const, profile: NEWEL_PROFILE, segments: 12 };
// Arched doorway outline matching eerieDoor (scaled by doorSize).
const DOOR_OUTLINE: readonly Vec2[] = [
  [-0.3, -0.469],
  [0.3, -0.469],
  [0.3, 0.11],
  [0.277, 0.237],
  [0.212, 0.344],
  [0.115, 0.416],
  [0, 0.441],
  [-0.115, 0.416],
  [-0.212, 0.344],
  [-0.277, 0.237],
  [-0.3, 0.11],
];

/** The stair that climbs twice. `calm` is the reduced-motion one: it climbs one slow step a round and drops the dust. */
function stair(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const H = fx.p.height;
  const n = fx.intensity;
  const count = Math.round(fx.p.stepCount);
  // Steps climbed in one round: a whole number, so the last round joins the first.
  const climb = calm ? 1 : Math.round(fx.p.returnSpeed);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const D = fx.p.doorSize;
  const twist = fx.p.twist;
  const phase = -0.55 + fx.rand.range(-0.35, 0.35);
  const stairH = 0.68 * H;
  // Lift the stair so the newel post base rests cleanly on the floor (z = 0 in three.js).
  const baseY = 0.55 * H;
  const shrink = { size: keys([0, 1], [1, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.85, 0], [1, 0]), alpha: keys([0, 1], [0.7, 1], [0.93, 0], [1, 0]) };
  const doorY = baseY + 0.3 * H;
  const doorBackZ = -0.32 * R;

  if (soft) {
    fx.shape(glow, {
      name: 'void', facing: 'upright', pos: [0, baseY, -0.58 * R],
      size: [1.5 * R + 0.5, 0.75 * H + 0.4], color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u) => 0.2 + 0.12 * pulse(1)(u), p: { power: 1.5 }, close: { size: keys([0, 1], [1, 0.6]), alpha: keys([0, 1], [1, 0]) },
    });
  }

  // The door the stair keeps arriving at: extruded arched frame behind the steps with the swinging door leaf flush on front.
  fx.mesh({
    name: 'door', pos: [0, -doorBackZ, doorY], variation: 0, rot: 0, size: D,
    geometry: { kind: 'extrude', outline: DOOR_OUTLINE, depth: 0.2 * D, bevel: 0.02 * D },
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: fade(0.1, 0.1), rim: 0.72, emissive: soft ? 0.22 : 0.08,
    close: shrink, fallback: 'none',
  });
  fx.shape(eerieDoor, {
    name: 'door', facing: 'upright', pos: [0, doorY, doorBackZ + 0.105 * D],
    size: [0.725 * D, 0.8 * D], color: 'accent', color2: 'core', color3: 'secondary', glow: 0.7,
    alpha: fade(0.1, 0.1), p: { open: keys([0, 0], [0.6, 0], [0.8, 1], [0.94, 1], [1, 0]), frame: 0.12, bloom: 1 }, close: shrink,
  });

  // The wrong-way counter-helix behind and around the stair, wrapping opposite to the climbing treads.
  fx.ribbon({
    name: 'echo', segments: 40,
    path: (q, u): Vec3 => {
      const s = q * Math.max(3, count - 1);
      const a = -(s + (1 - climb * u)) * 0.9 * twist + phase + 2.1;
      const rad = 1.04 * R;
      const y = baseY + (-0.56 + 1.12 * q) * (stairH * 1.08);
      return [rad * Math.cos(a), y, rad * Math.sin(a)];
    },
    head: 1, tail: 0,
    width: (u) => 0.145 * fx.p.tread * Math.sqrt(chunk) * (0.85 + 0.15 * pulse(1)(u)),
    taper: (q) => Math.sin(Math.PI * q) ** 0.5,
    color: ['accent', 'secondary', 'core'],
    glow: 0.4, alpha: soft ? 0.56 : 0.92,
    close: ribbonClose,
  });

  // Central turned newel post with finial sphere.
  fx.mesh({
    name: 'stairs', pos: [0, 0, baseY], variation: 0, rot: 0, size: stairH,
    geometry: NEWEL_GEOMETRY,
    color: 'secondary', color2: 'core', color3: 'primary',
    rim: 0.75, emissive: soft ? 0.34 : 0.12,
    close: shrink, fallback: 'none',
  });

  // Eight looping wedge treads turning around the central post in full 3D space.
  const stepS = (i: number, u: number): number => (((i - climb * u) % 8) + 8) % 8;
  const stepVis = (s: number): number => smooth(0, 0.8, s) * (1 - smooth(count - 1, count, s));
  for (let i = 0; i < 8; i += 1) {
    fx.ribbon({
      name: 'stairs', segments: 4,
      path: (q, u): Vec3 => {
        const s = stepS(i, u);
        const a = s * twist + phase;
        const y = baseY + (-0.62 + (1.24 * Math.min(s, count)) / count) * stairH;
        const reach = q * R * 0.98;
        // Subtle vertical dip keeps the 2D tangent nonzero when a step points straight toward or away from the viewer.
        return [reach * Math.cos(a), y - 0.08 * reach * Math.sin(a), reach * Math.sin(a)];
      },
      head: 1, tail: 0,
      width: (u) => {
        const s = stepS(i, u);
        const vis = stepVis(s);
        const dep = 0.5 + 0.5 * Math.sin(s * twist + phase);
        return vis > 0.01 ? 0.2 * fx.p.tread * Math.sqrt(chunk) * vis * (0.72 + 0.28 * dep) : 0;
      },
      taper: (q) => 0.45 + 0.85 * q,
      color: ['secondary', 'primary', 'accent'],
      glow: 0.65,
      close: ribbonClose,
    });
  }

  if (!calm && fx.p.dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: fx.p.dust * n, life: [1, PERIOD],
      from: { shape: 'ring', r: 0.95 * R, at: [0, baseY] },
      depthOffset: (p) => Math.sin(p.age * 1.4 + p.r[3] * TAU) * R * 0.9,
      speed: [0.05, 0.25], drag: 0.4, gravity: -0.15, wobble: { amp: 0.14 * R, freq: 1.2 },
      size: [0.04, 0.09], sizeOver: bump(0.3),
      alphaOver: fade(0.25, 0.35), color: ['accent', 'primary', 'core'], glow: 1, close: shrink,
    });
  }

  fx.light({
    name: 'light', pos: [0, doorY], color: 'accent', radius: 3 * R + 1,
    intensity: keys([0, 0.2], [0.6, 0.2], [0.82, 1.4], [0.95, 1], [1, 0.2]),
  });
  fx.sound('portal', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'cosmic.cosmic-horror',
  title: 'Endless staircase',
  category: 'cosmic',
  kind: 'orbit',
  use: 'An impossible place: a spiral stair that climbs and climbs, and always comes back to the same door. Play it behind a haunted or cosmic scene and stop it when the place lets go.',
  find: {
    en: ['endless staircase', 'cosmic horror', 'spiral stairs', 'impossible stairs', 'liminal', 'haunted house', 'non-euclidean', 'stairs loop', 'eldritch', 'creepy door'],
    zh: ['无尽楼梯', '宇宙恐怖', '螺旋楼梯', '不可能的楼梯', '闹鬼', '怪异之门'],
  },
  events: ['ambient.dust', 'portal.open'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  source: 'cosmic-horror/stair-that-climbs-twice',
  extent: 1.8,
  center: [0, 0.95],
  extentMax: 3.2,
  params: {
    stepCount: { default: 6, min: 3, max: 8, about: 'How many steps are in sight at once. Rounded to a whole number.' },
    twist: { default: 0.75, min: 0.35, max: 1.2, about: 'How far each step turns round the newel post from the one below, in radians: small is a gentle curve, large a tight corkscrew.' },
    returnSpeed: { default: 1, min: 1, max: 3, about: 'Steps climbed in each round before it comes back to the door: 1 is slow, 3 a rush. Rounded to a whole number.' },
    radius: { default: 0.9, min: 0.5, max: 1.4, about: 'How far the steps reach out from the newel post, in units.' },
    height: { default: 1.8, min: 1.2, max: 2.6, about: 'How tall the stair stands, in units.' },
    doorSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the door at the top, as a share of the usual size.' },
    tread: { default: 1, min: 0.6, max: 1.8, about: 'Thickness of each step, as a share of the usual thickness.' },
    dust: { default: 8, min: 0, max: 30, about: 'Specks drifting round the stair each second; 0 for none.' },
  },
  variants: {
    haunted: {
      about: 'A pale haunted house: ghost-white steps with a sickly green door.',
      colors: { primary: '#cfd8dc', secondary: '#37474f', accent: '#7bd88f', core: '#f4fff6' }, params: { dust: 16, twist: 0.6 },
    },
    abyss: {
      about: 'A tight corkscrew sinking into violet dark, climbing fast and with many steps.',
      colors: ['#8a5cff', '#2a0f66', '#ff4fa3', '#ffe3ff'], params: { twist: 1.1, stepCount: 8, returnSpeed: 2 },
    },
    attic: {
      about: 'A small, dim attic stair: a few thick warm steps, a big door and no dust.',
      colors: ['#e0a458', '#6b3f1d', '#ffd9a0', '#fff1d6'], params: { stepCount: 4, tread: 1.6, doorSize: 1.4, dust: 0 }, scale: 0.8,
    },
    still: {
      about: 'The stair held in the moment before the door opens: no echo and no dust.',
      params: { dust: 0, returnSpeed: 1 }, parts: { echo: { off: true }, dust: { off: true } },
    },
  },
  build(fx) {
    stair(fx, false);
  },
  reduced(fx) {
    stair(fx, true);
  },
});

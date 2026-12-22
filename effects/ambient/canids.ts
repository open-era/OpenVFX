import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { canidRidge, canidWolf, howlArc, valleyRing } from '../../shapes/ambient-canid.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'ringSpeed' | 'range' | 'rings' | 'pitch' | 'snow' | 'flurry' | 'moonSize' | 'wolfSize';

const DURATION = 3.6;
// The head is up and the howl begins here, in seconds.
const HOWL = 0.55;
// The scene draws in on itself over the last FADE seconds, solid, so no theme ends on a pop or leaves a ghost.
const FADE = 0.35;
const LAST = DURATION - 0.1;
// The wolf stands here on the ridge; the scene's square is centred here.
const WX = -1.7;
// The wolf is drawn this many times its own units, so it reads at game size.
const SCALE = 1.4;
const CX = 0.3;
const CY = 1.85;
const Q = 2.9;
const MOON: [number, number] = [1.55, 3.0];
/** The ridge's height: the same function the ridge shape draws (shapes/ambient-canid.ts). */
const ridgeY = (x: number): number => 0.1 * Math.sin(0.9 * x + 0.4) + 0.04 * Math.sin(2.3 * x);
const clamp01 = (u: number): number => Math.min(1, Math.max(0, u));
const DIR = Math.atan2(MOON[1] - (ridgeY(WX) - 0.02 + 1.31 * SCALE), MOON[0] - (WX + 1.5 * SCALE));

export default defineEffect({
  id: 'ambient.canids',
  title: 'Lone howl',
  category: 'ambient',
  kind: 'rings',
  objects: ['ridge', 'wolf'],
  use: 'A wolf on a snowy ridge raises its muzzle to the moon and a pale ring of sound spreads over the valley, curling the falling snow. Play it where the wolf stands.',
  find: {
    en: ['wolf howl', 'howling wolf', 'lone howl', 'moonlit wolf', 'sound ring', 'winter night', 'snow valley', 'wolf call', 'wild dog'],
    zh: ['狼嚎', '嚎叫', '月夜', '雪谷', '孤狼', '声波'],
  },
  events: ['enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [CX, CY],
  extentMax: 3.7,
  params: {
    ringSpeed: { default: 1, min: 0.7, max: 1.8, about: 'How fast the rings of sound spread: 0.7 a slow roll, 1.8 a quick snap across the valley.' },
    range: { default: 2.4, min: 1.4, max: 3.2, about: 'How far the rings spread before they fade, in units.' },
    rings: { default: 3, min: 1, max: 4, about: 'Rings of sound the howl sends out. Rounded to a whole number.' },
    pitch: { default: 1, min: 0.7, max: 1.6, about: 'Pitch of the howl: low gives broad rings far apart, high gives thin rings close together.' },
    snow: { default: 16, min: 0, max: 40, about: 'Snowflakes falling through the scene each second; 0 for none.' },
    flurry: { default: 5, min: 0, max: 12, about: 'Flakes the front of the first ring flings into curls each step as it passes; 0 for none.' },
    moonSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the full moon.' },
    wolfSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the wolf; the rings leave from its muzzle wherever that is.' },
  },
  variants: {
    blizzard: {
      about: 'A hard winter night: thick snow and lots of curling flakes behind quick, thin rings.',
      params: { snow: 40, flurry: 12, ringSpeed: 1.4, pitch: 1.3 },
    },
    elder: {
      about: 'An old, deep howl: a big wolf, a large moon and four broad, slow rings.',
      params: { wolfSize: 1.3, moonSize: 1.4, rings: 4, pitch: 0.7, ringSpeed: 0.8 },
    },
    pup: {
      about: 'A small wolf with one thin, quick ring and only a little snow.',
      params: { wolfSize: 0.7, rings: 1, pitch: 1.6, ringSpeed: 1.6, snow: 6, flurry: 2 },
    },
    aurora: {
      about: 'A cold green night with a pale moon and rings that spread wide and far.',
      colors: ['#6cf0c0', '#2a6f8f', '#38e08a', '#eafff6'], params: { range: 3.1, rings: 4, moonSize: 0.8 },
    },
    clear: {
      about: 'A still, clear night: no falling snow and no flurries, just the wolf, the moon and the rings.',
      params: { snow: 0, flurry: 0 }, parts: { snow: { off: true } },
    },
    silhouette: {
      about: 'A stark dark wolf silhouette standing on a bright snowy ridge beneath a pale moon.',
      colors: ['#d8e8f8', '#0c1018', '#8aa6c4', '#f4f9ff'],
      params: { wolfSize: 1.2, moonSize: 1.3, snow: 10, flurry: 0 },
      parts: { howl: { off: true } },
    },
    moonlitSteel: {
      about: 'Cold moonlight catches the silver edges of a gunmetal wolf as it lifts its muzzle.',
      colors: ['#87a8c7', '#3b4b60', '#101e38', '#e3f7ff'],
      params: { wolfSize: 1.28, moonSize: 1.26, snow: 3, flurry: 0 },
      parts: { howl: { off: true } },
    },
    swallowEcho: {
      about: 'A wolf swallows silver waves of sound as they shrink into its raised muzzle.',
      reverse: true,
      colors: ['#ccd6e3', '#405777', '#8495ac', '#fbfdff'],
      params: { wolfSize: 1.06, rings: 4, pitch: 0.72, range: 2.05, ringSpeed: 1.12, snow: 0, flurry: 1 },
      parts: { moon: { off: true } },
    },
  },
  build(fx) {
    const s = fx.p.wolfSize * SCALE;
    const range = fx.p.range;
    const rings = Math.round(fx.p.rings);
    const pitch = fx.p.pitch;
    const speed = fx.p.ringSpeed;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const wy = ridgeY(WX) - 0.02;
    // Where the muzzle is with the head raised: every ring leaves from here.
    const mx = WX + 1.5 * s;
    const my = wy + 1.31 * s;
    const pos: [number, number] = [CX, CY];
    const shrink = keys([0, 1], [(DURATION - FADE) / DURATION, 1], [0.97, 0]);
    const sz = (v: number) => (u: number): number => v * shrink(u);
    const toMoon = Math.hypot(MOON[0] - mx, MOON[1] - my) || 1;

    // ---- the hills and the snowy ridge
    fx.shape(canidRidge, { name: 'ridge', facing: 'upright', size: sz(Q), pos: [CX, CY, -0.08], color: 'primary', color2: 'accent', color3: 'core', glow: 0, p: { q: Q, ox: CX, oy: CY, mark: chunk } });

    // ---- the moon: a pale disc with a halo (soft themes) or a ring (flat themes)
    const moonR = 0.4 * fx.p.moonSize;
    if (!flat) {
      fx.shape(glow, { name: 'moon', facing: 'upright', size: sz(2.2 * moonR * 2), pos: [MOON[0], MOON[1], -0.98], color: 'primary', color2: 'core', glow: 1, alpha: 0.5, p: { power: 1.6 } });
    } else {
      fx.shape(solidRing, { name: 'moon', facing: 'upright', size: sz(1.5 * moonR), pos: [MOON[0], MOON[1], -0.98], color: 'primary', color2: 'core', glow: 0, p: { radius: 0.9, width: 0.09 * chunk } });
    }
    fx.shape(disc, { name: 'moon', facing: 'upright', size: sz(moonR / 0.7), pos: [MOON[0], MOON[1], -0.93], color: 'core', color2: 'core', glow: 0.6, p: { radius: 0.7, bloom: 0.2 } });
    fx.light({ name: 'moon', pos: MOON, color: 'core', intensity: 0.6, radius: 5 });

    // ---- the wolf: the head lifts to the moon, holds the howl, and lowers a little as the sound dies
    fx.shape(canidWolf, {
      name: 'wolf', facing: 'upright', size: sz(Q), pos: [CX, CY, 0.02], color: 'secondary', color2: 'core', glow: 0,
      p: {
        q: Q, ox: CX, oy: CY, wx: WX, wy, s, mark: chunk, lx: (MOON[0] - mx) / toMoon, ly: (MOON[1] - my) / toMoon,
        lift: keys([0, 0], [HOWL, 1], [2.7, 1], [DURATION - 0.1, 0.25]),
      },
    });

    // ---- the howl: rings of sound leave the muzzle in arcs, and the same rings roll across the snow
    const gap = 0.3 / pitch;
    const thick = (0.12 / pitch) * Math.max(1, 0.8 * chunk);
    const S = range * 1.02 + 0.1;
    for (let k = 0; k < rings; k += 1) {
      const start = HOWL + k * gap;
      const dur = Math.min(1.9 / speed, LAST - start);
      const rad = (u: number): number => ease.out(clamp01(u));
      fx.shape(howlArc, {
        name: 'howl', facing: 'upright', at: start, dur, size: S, pos: [mx, my, 0.08 + k * 0.06], color: 'primary', color2: 'core', glow: 0.8, alpha: fade(0.06, 0.5),
        p: { dir: DIR, spread: 1.5, radius: (u) => (range * rad(u)) / S, width: (u) => (thick * (1 - 0.65 * u)) / S },
      });
      // The ring's quad runs from just behind its centre to just past its largest radius.
      const behind = 0.3 * range;
      const hw = (range + 0.2 + behind) / 2;
      const c = (range + 0.2 - behind) / 2;
      const hh = 0.18 * range + 0.15;
      fx.shape(valleyRing, {
        name: 'howl', facing: 'upright', at: start, dur, size: [hw, hh], pos: [WX + 0.5 + c, -0.2, 0.08 + k * 0.05], color: 'core', color2: 'accent', glow: 0.7,
        alpha: fade(0.1, 0.55), p: { rx: (u) => Math.max(0.05, range * rad(u)), flat: 0.18, width: (u) => 0.9 * thick * (1 - 0.6 * u), c, hw, hh },
      });
    }

    // ---- snow falling through the scene, already falling when the howl begins
    const area = { shape: 'box' as const, w: 5.4, h: 3.4, at: [CX, 1.9] as [number, number] };
    const snowLook = {
      sprite: 'mote' as const, life: [1.4, 2.5] as [number, number], from: area, dir: -Math.PI / 2, spread: 0.6, speed: [0.05, 0.2] as [number, number],
      gravity: 0.6, drag: 1.2, size: [0.035, 0.07] as [number, number], wobble: { amp: 0.07, freq: 0.8 },
      depthOffset: (pt: { r: readonly number[] }) => (pt.r[3]! - 0.5) * 2.0,
      sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 1], [1, 0]), alphaOver: pix || flat ? undefined : fade(0.15, 0.4),
      color: ['core', 'primary', 'accent'] as const, glow: 1,
    };
    fx.sprites({ ...snowLook, name: 'snow', count: fx.p.snow * 1.8 * fx.intensity, emit: 0 });
    fx.sprites({ ...snowLook, name: 'snow', rate: fx.p.snow * fx.intensity, dur: 1.1 });

    // ---- flakes at the front of the first ring: each step of its spread flings a handful into curls
    if (fx.p.flurry > 0) {
      const span = Math.min(1.9 / speed, LAST - HOWL);
      for (let t = HOWL + 0.08; t < HOWL + span * 0.8; t += 0.12) {
        const r = range * ease.out(clamp01((t - HOWL) / span));
        fx.sprites({
          name: 'flurry', at: t, sprite: 'mote', count: fx.p.flurry * fx.intensity, emit: 0.04, life: [0.5, 0.9],
          from: { shape: 'arc', r, a0: -0.5, a1: 2.3, at: [mx, my] }, speed: [0.2, 0.5], drag: 2, gravity: 0.15,
          depthOffset: (pt) => 0.12 + (pt.r[3]! - 0.5) * 0.55,
          size: [0.04, 0.075], sizeOver: keys([0, 0.4], [0.2, 1], [0.6, 1], [1, 0]), spin: [-6, 6], wobble: { amp: 0.16, freq: 2.4 },
          alphaOver: pix || flat ? undefined : fade(0.1, 0.4), color: ['core', 'accent'], glow: 1,
        });
      }
    }

    fx.sound('rise', { at: HOWL - 0.1, pitch: 0.55, volume: 0.6 });
    fx.sound('sparkle', { at: HOWL + 0.3, pitch: 0.8, volume: 0.2 });
  },
});

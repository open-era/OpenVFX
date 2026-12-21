import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceSailCrust } from '../../shapes/ice-sail-crust.ts';

type Param =
  | 'span'
  | 'flex'
  | 'panels'
  | 'grain'
  | 'split'
  | 'crackTime'
  | 'shards'
  | 'throwSpeed'
  | 'thickness'
  | 'flake';

const DURATION = 2.0;
const HALF_W = 0.86;
const HALF_H = 0.74;

/** Shared builder for the normal and reduced-motion plays; `calm` dampens the flex and the flung chips. */
function buildSail(fx: Fx<Param>, calm: boolean): void {
  const { span, flex, panels, grain, split, crackTime, shards, throwSpeed, thickness, flake } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const wavePhase = fx.rand.next() * TAU;
  const quad = (span / HALF_W) * k;
  const crackFrac = Math.max(0.05, (crackTime / DURATION) * (calm ? 0.74 : 1));
  const crackAt = DURATION * 0.07;
  const flexGain = flex * (calm ? 0.62 : 1);

  // The sail snaps taut under the gust, then eases back as the crust breaks away.
  const belly = (u: number): number => flexGain * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u / 0.80)));
  // A ripple travelling up the weave and the crust while the cloth flexes.
  const ripple = (u: number): number => wavePhase + (calm ? 1.4 : 5.6) * u;
  // Fracture front shoots out from its seeds and slows toward the corners.
  const front = (u: number): number => 0.78 * ease.out(clamp01((u - 0.07) / crackFrac));
  // Plates flake away once the fracture has run.
  const breach = (u: number): number => 1.55 * flake * ease.inOut(clamp01((u - 0.18) / 0.62));
  // The whole sail swells in, holds, and shrinks shut before the end so flat themes leave no ghost.
  const open = (u: number): number => ease.outCubic(clamp01(u / 0.075)) * (1 - ease.inCubic(clamp01((u - 0.78) / 0.16)));
  const size = (u: number): number => quad * open(u);
  const shapeP = { flex: belly, wave: ripple, panels, grain, split, front, breach, phase };

  fx.shape(iceSailCrust, {
    name: 'sail', dur: DURATION, size,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...shapeP, pass: 0 },
  });
  fx.shape(iceSailCrust, {
    name: 'crust', dur: DURATION, size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { ...shapeP, pass: 1 },
  });
  fx.shape(iceSailCrust, {
    name: 'cracks', dur: DURATION, size,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.72,
    p: { ...shapeP, pass: 2 },
  });

  const sailHalfW = (span / HALF_W) * 0.68;
  const sailHalfH = (span / HALF_W) * HALF_H * 0.68;
  const box = { shape: 'box' as const, w: sailHalfW * 2, h: sailHalfH * 2 };
  const throwK = throwSpeed * (calm ? 0.5 : 1);

  // Ice chips knocked out of the cracked plates: they tumble and fall off the cloth.
  fx.sprites({
    name: 'shards', sprite: 'shard', count: Math.round(shards * fx.intensity),
    at: crackAt + 0.14, emit: 0.72, life: [0.36, 0.6], from: box,
    speed: [0.5, throwK], drag: 1.2, gravity: 5.5,
    rot: [0, TAU], spin: calm ? [-2.5, 2.5] : [-8, 8],
    size: [thickness * 0.55, thickness * 0.95], aspect: [1.2, 2.0],
    alphaOver: fade(0.05, 0.5),
    color: ['primary', 'accent', 'secondary'], glow: 0.22,
  });
  // Fine frost powder shaken loose along the fractures.
  fx.sprites({
    name: 'powder', sprite: 'mote', count: Math.round(shards * 2 * fx.intensity),
    at: crackAt + 0.08, emit: 0.74, life: [0.32, 0.62], from: box,
    speed: [0.2, throwK * 0.6], drag: 1.6, gravity: 3.4,
    size: [thickness * 0.28, thickness * 0.58],
    alphaOver: fade(0.08, 0.55),
    color: ['primary', 'accent'], glow: 0.55,
  });
  // Bright glints pop where the fracture tips run.
  fx.sprites({
    name: 'glints', sprite: 'spark', count: Math.round(grain * 4 * fx.intensity),
    at: crackAt + 0.04, emit: crackTime * 0.85 + 0.18, life: [0.18, 0.36], from: box,
    speed: [0.2, 0.95], drag: 2.0, rot: [0, TAU], aspect: [1.3, 2.6],
    size: [thickness * 0.35, thickness * 0.7],
    alphaOver: fade(0.05, 0.75),
    color: ['accent', 'core'], glow: 1,
  });

  fx.feel({ at: crackAt, shake: calm ? 0 : 0.08 });
  fx.sound('wind', { at: 0.01, pitch: 0.82, volume: 0.24 });
  fx.sound('hit', { at: crackAt, pitch: 1.35, volume: 0.42 });
  fx.sound('sparkle', { at: crackAt + crackTime * 0.85, pitch: 1.3, volume: 0.38 });
}

export default defineEffect({
  id: 'ice.sail-crust-crack',
  title: 'Ice crust cracking on a sail',
  category: 'ice',
  use: 'Place at the centre of a frozen sail when a gust or a blow cracks its ice crust loose along the flexing cloth.',
  find: {
    en: ['ice crust cracking on sail', 'frozen sail cracking', 'ice cracking along sailcloth', 'sail ice crust shatter', 'rime breaking on a flexing sail'],
    zh: ['船帆冰壳开裂', '帆布上的冰层裂开', '风帆结冰碎裂', '冰壳沿船帆破碎', '结冰的帆裂开'],
  },
  events: ['hit.heavy', 'break.glass'],
  timing: 'once', duration: DURATION, extent: 2.0, extentMax: 2.5,
  kind: 'branch', objects: ['sail'], elemental: true,
  params: {
    span: { default: 1.25, min: 0.95, max: 1.6, about: 'Half-width of the sail in game units.' },
    flex: { default: 0.75, min: 0.25, max: 1, about: 'How hard the wind bows and ripples the cloth.' },
    panels: { default: 5, min: 3, max: 8, about: 'Cloth panels across the sail, divided by seams.' },
    grain: { default: 4.2, min: 2.4, max: 6.2, about: 'Ice plates across the sail; higher splits the crust finer.' },
    split: { default: 0.05, min: 0.02, max: 0.1, about: 'How far the ice plates pull apart at a fracture.' },
    crackTime: { default: 0.56, min: 0.3, max: 0.85, about: 'Seconds for the fracture to reach the corners of the sail.' },
    shards: { default: 24, min: 6, max: 40, about: 'Ice chips knocked loose from the cracked crust.' },
    throwSpeed: { default: 1.25, min: 0.5, max: 1.5, about: 'How hard the loose chips are flung off the cloth.' },
    thickness: { default: 0.12, min: 0.07, max: 0.18, about: 'Size of the falling ice chips and frost powder.' },
    flake: { default: 0.5, min: 0.15, max: 0.95, about: 'Share of the crust plates that break away after cracking.' },
  },
  variants: {
    gale: {
      about: 'A sharp gust whips the sail hard and the fine crust breaks loose in a quick flurry.',
      params: { flex: 1, panels: 4, grain: 5.2, split: 0.075, crackTime: 0.32, shards: 34, throwSpeed: 1.48, thickness: 0.095, flake: 0.85 },
    },
    glaze: {
      about: 'A thin glossy frost splinters slowly across a nearly still, finely panelled sail.',
      params: { flex: 0.3, panels: 7, grain: 5.6, split: 0.025, crackTime: 0.8, shards: 8, throwSpeed: 0.65, thickness: 0.075, flake: 0.22 },
      colors: ['#bfe9ff', '#4f8fd6', '#f0fbff'],
    },
    squall: {
      about: 'A heavy coarse crust shears into thick slabs and sheds big chunks, with no sparkle.',
      params: { flex: 0.95, panels: 3, grain: 2.5, split: 0.09, crackTime: 0.46, shards: 40, throwSpeed: 1.3, thickness: 0.17, flake: 0.95 },
      parts: { glints: { off: true } },
    },
    hologram: {
      about: 'A glowing cyan hologram sail splits into luminous projection plates and sheds bright shards that drift off into the air.',
      colors: ['#1cd4f0', '#062468', '#8ff4ff', '#ffffff'],
      params: { flex: 0.5, panels: 7, grain: 6.2, split: 0.08, crackTime: 0.4, shards: 38, throwSpeed: 1.5, thickness: 0.16, flake: 0.95 },
      gravity: -0.12,
      glow: 1,
      parts: {
        sail: { glow: 0.85, brightness: 0.78 },
        crust: { glow: 1.15, brightness: 0.9 },
        cracks: { glow: 1.8, brightness: 1.1 },
        shards: { glow: 4, brightness: 1.45, size: 2.8, colors: ['#f2ffff', '#ffffff', '#1cd4f0'] },
        powder: { glow: 2.2, size: 1.2, density: 0.4 },
        glints: { glow: 1.6, size: 1.4, density: 0.55 },
      },
    },
  },
  build(fx) {
    buildSail(fx, false);
  },
  reduced(fx) {
    buildSail(fx, true);
  },
});

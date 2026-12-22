import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { hungerBadge, hungerBowl, hungerRays, hungerRing, hungerSteam } from '../../shapes/hunger-warning-pulse.ts';

type Params = 'size' | 'heap' | 'steamRise' | 'swell' | 'sustain' | 'ringReach' | 'rays' | 'rayLength' | 'ringWidth';

// Half-sizes (effect units before the play scale) of the layers' quads.
const BADGE_QUAD = 0.86;
const ICON_QUAD = 0.62;
const RAY_QUAD = 1.12;

function pulse(fx: Fx<Params>, calm: boolean): void {
  const { size, heap, steamRise, swell, sustain, ringReach, rays, rayLength, ringWidth } = fx.p;
  const unit = size * Math.sqrt(fx.intensity);
  const offset = 0.06 * fx.rand.next();
  const turn = (fx.rand.next() - 0.5) * 0.7;
  const phase = 0.22 + offset;
  const beat = (u: number): number => (0.5 + 0.5 * Math.cos(TAU * (u - phase))) ** sustain;
  const glow = (u: number): number => (calm ? 0.42 + 0.16 * (0.5 + 0.5 * Math.cos(TAU * (u - phase))) : beat(u));
  const breath = (u: number): number => 1 + swell * (calm ? 0.3 : beat(u)) * 0.75;
  const count = Math.round(rays);
  const ringEnd = 0.86 + ringReach;
  const ringQuad = ringEnd + 0.10;
  const close = { size: keys([0, 1], [0.14, 1.04], [0.62, 0.24], [0.86, 0]) };

  // Warning ripple: grows out from behind the badge rim on each beat, thinning until it is gone.
  fx.shape(hungerRing, {
    name: 'ring', close, size: ringQuad * unit,
    color: 'bad', color2: 'core', glow: 0.45,
    p: calm
      ? {
          radius: (0.78 + 0.5 * ringReach) / ringQuad,
          width: (u: number): number => (ringWidth * (0.75 + 0.18 * Math.sin(TAU * (u + offset)))) / ringQuad,
        }
      : {
          radius: (u: number): number => {
            const prog = (((u - 0.16 - offset) % 1) + 1) % 1;
            return (0.72 + (ringEnd - 0.72) * (1 - (1 - prog) ** 2.2)) / ringQuad;
          },
          width: (u: number): number => {
            const prog = (((u - 0.16 - offset) % 1) + 1) % 1;
            return (ringWidth * (1 - prog) * (0.35 + 0.65 * (1 - prog))) / ringQuad;
          },
        },
  });

  // Alarm rays around the badge, reaching longer and thicker at the beat.
  fx.shape(hungerRays, {
    name: 'rays', close, size: RAY_QUAD * unit,
    color: 'bad', color2: 'core', glow: 0.4,
    p: {
      rays: count, inner: 0.66, turn,
      length: rayLength / RAY_QUAD,
      extra: (u: number): number => (calm ? 0 : (0.5 * swell * beat(u)) / RAY_QUAD),
      width: (u: number): number => 0.034 + 0.016 * glow(u),
    },
  });

  // Round warning medallion, swelling on each heartbeat.
  fx.shape(hungerBadge, {
    name: 'badge', close, size: (u: number): number => BADGE_QUAD * unit * breath(u),
    color: 'secondary', color2: 'accent', color3: 'bad', glow: 0.25,
    p: { heat: (u: number): number => glow(u) },
  });

  // Food bowl with its mound, sitting inside the medallion.
  fx.shape(hungerBowl, {
    name: 'bowl', close, size: (u: number): number => ICON_QUAD * unit * breath(u),
    color: 'gold', color2: 'accent', color3: 'core', glow: 0.14,
    p: { heap },
  });

  // Steam curling above the meal, lifting a little on the beat.
  fx.shape(hungerSteam, {
    name: 'steam', close, size: (u: number): number => ICON_QUAD * unit * breath(u),
    pos: (u: number): Vec2 => [0, 0.02 * unit * (calm ? 0.35 + 0.15 * Math.sin(TAU * (u + offset)) : beat(u))],
    color: 'core', color2: 'accent', glow: 0.55,
    p: { reach: steamRise, puff: (u: number): number => glow(u) },
  });

  fx.sound('hit', { at: phase, volume: 0.22, pitch: 0.68 });
}

export default defineEffect({
  id: 'ui.hunger-warning-pulse',
  title: 'Hunger warning pulse',
  category: 'ui',
  use: 'Center on the hunger meter or status slot when a character is starving, and stop once it is fed.',
  find: {
    en: ['hunger icon warning pulse', 'starving warning badge', 'low hunger indicator', 'food needed warning', 'pulsing meal icon'],
    zh: ['饥饿图标警告跳动', '饥饿提示脉冲', '食物不足警告', '饥饿图标闪烁', '需要进食提示'],
  },
  events: ['debuff.curse'],
  timing: 'loop', duration: 1, release: 0.38,
  kind: 'hud', objects: ['badge', 'bowl', 'steam'],
  extent: 1.15, extentMax: 1.6,
  params: {
    size: { default: 1, min: 0.7, max: 1.25, about: 'Resting scale of the whole warning badge.' },
    heap: { default: 0.6, min: 0.35, max: 0.85, about: 'How heaped the mound of food sits above the bowl.' },
    steamRise: { default: 0.68, min: 0.5, max: 0.85, about: 'Reach of the steam wisps above the bowl.' },
    swell: { default: 0.1, min: 0.04, max: 0.2, about: 'Growth of the badge and rays at the crest of each beat.' },
    sustain: { default: 2.6, min: 1.2, max: 5, about: 'Higher values shorten the bright part of each beat.' },
    ringReach: { default: 0.2, min: 0.08, max: 0.34, about: 'Extra distance the warning ring travels outward.' },
    rays: { default: 8, min: 4, max: 12, about: 'Number of warning rays around the badge.' },
    rayLength: { default: 0.12, min: 0.06, max: 0.2, about: 'Length of each warning ray.' },
    ringWidth: { default: 0.085, min: 0.05, max: 0.14, about: 'Starting thickness of the warning ring.' },
  },
  variants: {
    starving: {
      about: 'A sharp crimson beat with long, thick alarm rays for urgent starvation.',
      colors: ['#ff3b30', '#5e1020', '#ffcf5a'],
      params: { swell: 0.17, sustain: 4.2, ringReach: 0.3, ringWidth: 0.12, rayLength: 0.16 },
      speed: 1.35,
    },
    feast: {
      about: 'A full golden bowl with slow, generous steam and a lazy warm pulse.',
      colors: ['#ffb534', '#8a4a12', '#fff0a0'],
      params: { heap: 0.82, steamRise: 0.82, swell: 0.06, sustain: 1.8, ringReach: 0.12, ringWidth: 0.07, rays: 6 },
      speed: 0.8,
    },
    mini: {
      about: 'A small icy badge with four short rays fits a crowded status row.',
      colors: ['#41d8ff', '#2a3f9e', '#e8ffff'],
      params: { size: 0.72, rays: 4, rayLength: 0.07, ringReach: 0.1, ringWidth: 0.058, steamRise: 0.55 },
      speed: 1.1,
    },
    cold: {
      about: 'A cold empty bowl with no steam slows the warning to a dim blue pulse.',
      colors: ['#8fd3ff', '#25406b', '#dff4ff'],
      params: { heap: 0.36, steamRise: 0.5, sustain: 1.5, swell: 0.14, ringReach: 0.16 },
      parts: { steam: { off: true } },
      speed: 0.75,
    },
  },
  build: (fx) => pulse(fx, false),
  reduced: (fx) => pulse(fx, true),
});

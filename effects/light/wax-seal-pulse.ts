import { defineEffect } from '../../core/index.ts';
import { heartDie, pouredSeal, sealAura } from '../../shapes/wax-seal-pulse.ts';

export default defineEffect({
  id: 'light.wax-seal-pulse',
  title: 'Pulsing red wax seal',
  category: 'light',
  use: 'Place on an unopened letter laid flat to make its intact wax seal pulse until the player reads it.',
  find: {
    en: ['wax seal pulsing red', 'beating wax heart', 'glowing letter seal', 'enchanted sealing wax', 'pulsing signet stamp'],
    zh: ['红色火漆印章脉动', '发光的信封封蜡', '心形火漆印', '跳动的蜡封'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 1, attack: 0, release: 0.4,
  extent: 1.52, extentMax: 2.28,
  kind: 'glow', objects: ['wax', 'heart'],
  params: {
    radius: { default: 1, min: 0.7, max: 1.35, about: 'Size of the seal and the light cast around it.' },
    pour: { default: 1, min: 0.35, max: 1.32, about: 'Unevenness of the wax pushed out by the die.' },
    die: { default: 0.58, min: 0.51, max: 0.62, about: 'Radius of the pressed area relative to the wax.' },
    beads: { default: 22, min: 12, max: 32, about: 'Number of pin impressions around the heart.' },
    strength: { default: 0.9, min: 0.45, max: 1, about: 'Brightness and expansion at the peak of each beat.' },
    linger: { default: 3.2, min: 1.3, max: 6, about: 'Sharpness of each pulse, from a long glow to a quick beat.' },
    spread: { default: 1.5, min: 1.29, max: 1.68, about: 'Reach of the red light in seal radii.' },
  },
  variants: {
    loveLetter: { about: 'A small rose seal that breathes slowly on a love letter.', colors: ['#ed3d70', '#8f1247', '#ffb99e'], speed: 0.72, params: { radius: 0.8, linger: 1.5, beads: 14 } },
    urgent: { about: 'A brisk double-time warning with a wide scarlet echo.', speed: 1.8, colors: ['#fc2420', '#980825', '#ffb24f'], params: { strength: 1, spread: 1.68, linger: 5.2, pour: 1.27 } },
    royal: { about: 'A broad violet seal with a fine gilt border for a royal summons.', colors: ['#9436bc', '#42146e', '#ffce73'], params: { radius: 1.22, beads: 32, pour: 0.42, die: 0.62 } },
  },
  build(fx) {
    const { radius, pour, die, beads, strength, linger, spread } = fx.p as Record<'radius' | 'pour' | 'die' | 'beads' | 'strength' | 'linger' | 'spread', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const rot = fx.rand.range(-0.16, 0.16);
    const beat = (t: number) => strength * (fx.reduced ? 0.32 + 0.19 * Math.sin(t * Math.PI * 2) :
      (0.5 + 0.5 * Math.cos(2 * Math.PI * (t - 0.27))) ** linger);
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.82) ** 1.6 };
    const base = { space: 'ground' as const, close, rot };
    const pulse = (u: number) => beat(u - 0.1);
    const paint = (part: string) => fx.recoloured(part) ? 'primary' as const : 'bad' as const;
    const shade = (part: string) => fx.recoloured(part) ? 'secondary' as const : 'bad' as const;
    const gleam = (part: string) => fx.recoloured(part) ? 'accent' as const : 'core' as const;
    fx.shape(sealAura, {
      ...base, name: 'pulse', size: scale * spread, glow: 0.62,
      color: paint('pulse'), color2: shade('pulse'), color3: gleam('pulse'),
      p: { heat: pulse, reach: u => 0.39 + 0.48 * pulse(u) },
    });
    fx.shape(pouredSeal, {
      ...base, name: 'wax', size: scale, glow: 0,
      color: paint('wax'), color2: shade('wax'), color3: gleam('wax'),
      p: { pour, die, beads: Math.round(beads), phase, heat: u => beat(u - 0.052) },
    });
    fx.shape(heartDie, {
      ...base, name: 'heart', size: u => scale * (die - 0.14) * (1 + 0.13 * beat(u)), glow: 0,
      color: fx.recoloured('heart') ? 'accent' : 'bad', color2: shade('heart'), color3: fx.recoloured('heart') ? 'primary' : 'core', p: { heat: beat },
    });
    fx.light({ name: 'pulse', space: 'ground', radius: scale * spread, color: paint('pulse'), intensity: u => 0.75 * pulse(u) });
    fx.sound('hit', { volume: 0.17, pitch: 0.72, at: 0.22 });
  },
});

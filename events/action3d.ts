// Action pack for 3D games with a top-down or three-quarter camera. These events are sized and timed to read
// across a whole room when a character is about one world unit wide. With the three.js host:
//   mountThree(THREE, { ..., unit: 1, events: ACTION3D.events, combos: ACTION3D.combos })
//   fx.cue('explode', { x, y: 0, z })
// Each cue accepts the usual overrides (colors, scale, ...). `ids` lists the effects to install.
import type { Combo } from '../core/options.ts';
import type { Binding } from '../core/types.ts';

export const ACTION3D: {
  readonly ids: readonly string[];
  readonly combos: Readonly<Record<string, Combo>>;
  readonly events: Readonly<Record<string, Binding>>;
} = {
  ids: ['muzzle.pistol-flash', 'projectile.bolt', 'impact.hit-spark', 'impact.heavy-hit', 'explosion.blast', 'smoke.dust-cloud',
    'pickup.coin', 'heal.burst', 'heal.aura', 'shield.bubble', 'summon.magic-circle', 'screen.damage-vignette',
    'ambient.embers', 'ambient.dust-motes', 'transition.iris', 'reward.level-up'],
  combos: {
    'pack.explode': { steps: [
      { effect: 'explosion.blast', scale: 2, speed: 0.62, colors: ['#ff9a2e', '#ff4a1c', '#fff2c0'], params: { shockwave: 4.4, debris: 36, smoke: 26, fireball: 26 } },
      { effect: 'smoke.dust-cloud', delay: 0.15, scale: 0.6, opacity: 0.7, speed: 1.2, colors: ['#6a6470', '#322e38', '#9a94a0'], params: { radius: 3, height: 1.6 } },
    ] },
    'pack.hurt': { steps: [
      { effect: 'impact.heavy-hit', scale: 1.3, colors: ['#ff4060', '#ff9a3c', '#fff0d0'] },
      { effect: 'screen.damage-vignette', variant: 'critical', colors: ['#ff2040', '#7a0018', '#ff8090'] },
    ] },
    'pack.heal': { steps: [
      { effect: 'heal.burst', scale: 1.7, speed: 0.6, params: { height: 3.4, crosses: 20, motes: 28 } },
      { effect: 'heal.aura', scale: 1.6, hold: 1.2, params: { amount: 30, rise: 1.5, marks: 12 } },
    ] },
    'pack.ambient': { steps: [
      { effect: 'ambient.embers', offset: 4, scale: 4.5, colors: ['#ffb347', '#ff7a2e', '#fff0c0'], params: { area: 4.5, density: 2.3, emberSize: 0.5, flares: 0 }, parts: { heatGlow: { off: true }, light: { off: true } } },
      { effect: 'ambient.dust-motes', offset: 4, scale: 3.4, opacity: 0.7, params: { area: 6.5, density: 2.2, size: 0.65 } },
    ] },
  },
  events: {
    muzzle: { effect: 'muzzle.pistol-flash', scale: 2.6, variant: 'plasma', params: { flashTime: 0.12 } },
    bolt: { effect: 'projectile.bolt', params: { size: 0.36, trail: 0.4, flight: 0.36, impact: 1.15, embers: 110 } },
    hit: { effect: 'impact.hit-spark', scale: 1.5, variant: 'heavy', speed: 0.55, colors: ['#ffd36b', '#ff8a2e', '#fff6d8'], params: { sparks: 28, sparkLength: 1.8, spread: 6.28, ringSize: 0.9 } },
    explode: { effect: 'pack.explode' },
    pickup: { effect: 'pickup.coin', scale: 2, speed: 0.75, variant: 'jackpot', params: { numberSize: 1.7, rise: 1.5 } },
    heal: { effect: 'pack.heal' },
    shield: { effect: 'shield.bubble', scale: 1.8, params: { rim: 1.6, sparks: 24 } },
    spawn: { effect: 'summon.magic-circle', scale: 1.55, params: { pillarHeight: 4, motes: 48 } },
    hurt: { effect: 'pack.hurt' },
    ambient: { effect: 'pack.ambient' },
    gameover: { effect: 'transition.iris', variant: 'defeat' },
    levelup: { effect: 'reward.level-up', scale: 1.7 },
  },
};
